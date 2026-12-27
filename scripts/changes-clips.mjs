/* Records the clips and pictures shown in changelog.html from the real app, and writes
   them into the media block at the end of that page.

     node scripts/changes-clips.mjs              every clip
     node scripts/changes-clips.mjs thermal flow only those

   Needs Google Chrome, ffmpeg and Playwright (borrowed from the design-dissect skill,
   or set PLAYWRIGHT to another copy). The page itself needs none of them.

   Each clip runs on a clock this script owns: the page moves on one frame, a picture
   is taken, and so on. Nothing drops frames, and a camera can move in on the part
   that matters without losing sharpness. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PW = process.env.PLAYWRIGHT || path.join(os.homedir(), 'dotclaude/skills/design-dissect/scripts/node_modules/playwright/index.mjs');
const { chromium } = await import(pathToFileURL(PW));
const page_ = f => pathToFileURL(path.join(ROOT, f)).href;
const FPS = 25, TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'clips-'));

/* a clock the script moves by hand, and a pointer the pictures can see */
const inPage = () => {
  let t = 0, n = 0, q = new Map();
  performance.now = () => t;
  window.requestAnimationFrame = f => (q.set(++n, f), n);
  window.cancelAnimationFrame = i => q.delete(i);
  const seen = new WeakMap();
  window.__tick = dt => {
    t += dt; const run = [...q.values()]; q.clear(); run.forEach(f => f(t));
    document.getAnimations().forEach(a => {
      const at = (seen.get(a) ?? 0) + dt; seen.set(a, at);
      try { const end = a.effect.getComputedTiming().endTime; if (at >= end) a.finish(); else { a.pause(); a.currentTime = at; } } catch {}
    });
  };
  addEventListener('DOMContentLoaded', () => {
    const c = document.createElement('div');
    c.id = '__cur'; c.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;width:0;height:0';
    c.innerHTML = `<i style="position:absolute;left:-14px;top:-14px;width:28px;height:28px;border-radius:50%;box-shadow:0 0 0 1.5px #0006,0 0 0 2.5px #fff6;opacity:0"></i>
      <svg width="20" height="24" viewBox="0 0 20 24" style="position:absolute;left:-2px;top:-2px;overflow:visible;transform-origin:2px 2px"><path d="M2 2v16.5l4.3-4 2.9 6.6 3-1.3-2.9-6.4h6z" fill="#2b2b2b" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
    document.documentElement.append(c);
    window.__cursor = (x, y, press, ring, show) => {
      c.style.transform = `translate(${x}px,${y}px)`; c.style.opacity = show ? 1 : 0;
      c.lastElementChild.style.transform = `scale(${press ? .88 : 1})`;
      const i = c.firstElementChild; i.style.opacity = ring < 1 ? (1 - ring) : 0; i.style.transform = `scale(${.5 + ring * .9})`;
    };
  });
};
const ease = u => u < .5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2;

/* view: the page's size. out: the clip's width in pixels, twice what the page shows */
async function film(name, browser, { url, view: [vw, vh], out = 1280, crf = 27, setup, cursor = [vw * .5, vh * .5], start, theme = 'light' }, act) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 2, colorScheme: theme });
  const page = await ctx.newPage(); page.on('pageerror', e => { throw e; });
  await page.addInitScript(inPage); await page.goto(url); await page.evaluate(() => document.fonts.ready);
  if (setup) await page.evaluate(setup[0] ?? setup, setup[1]);
  const cdp = await ctx.newCDPSession(page), dir = path.join(TMP, name); fs.mkdirSync(dir);
  let n = 0, cur = [...cursor], press = false, ring = 1, show = true, cam = start ? [...start] : [0, 0, vw], pan = null;
  const ratio = vh / vw;
  const fit = ([x, y, w]) => [Math.min(Math.max(0, x), vw - w), Math.min(Math.max(0, y), vh - w * ratio), w];
  cam = fit(cam);
  const shot = async () => {
    if (pan) { pan.at = Math.min(1, pan.at + 1 / pan.n); const u = ease(pan.at); cam = pan.a.map((v, i) => v + (pan.b[i] - v) * u); if (pan.at === 1) pan = null; }
    if (ring < 1) ring = Math.min(1, ring + 1 / (FPS * .45));
    const down = await page.evaluate(([x, y, p, r, s, dt]) => { __cursor(x, y, p, r, s); __tick(dt); return scrollY; }, [...cur, press, ring, show, 1000 / FPS]);
    const [x, y, w] = cam;
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 96, clip: { x, y: y + down, width: w, height: w * ratio, scale: out / (w * 2) } });
    fs.writeFileSync(path.join(dir, String(n++).padStart(4, '0') + '.jpg'), Buffer.from(data, 'base64'));
  };
  const spot = async (to, at = [.5, .5]) => { if (Array.isArray(to)) return to;
    const b = await page.locator(to).first().boundingBox(); if (!b) throw new Error(`${name}: nothing at ${to}`); return [b.x + b.width * at[0], b.y + b.height * at[1]]; };
  const f = {
    page,
    wait: async s => { for (let i = 0, m = Math.round(s * FPS); i < m; i++) await shot(); },
    move: async (to, s = .7, at) => { const a = [...cur], b = await spot(to, at), m = Math.round(s * FPS);
      for (let i = 1; i <= m; i++) { const u = ease(i / m); cur = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; await page.mouse.move(...cur); await shot(); } },
    down: async () => { press = true; ring = 0; await page.mouse.down(); await shot(); },
    up: async () => { press = false; await page.mouse.up(); await shot(); },
    click: async (to, s, at) => { if (to) await f.move(to, s, at); await f.down(); await shot(); await f.up(); },
    key: async k => { await page.keyboard.press(k); await shot(); },
    type: async (t, gap = 3) => { for (const c of t) { await page.keyboard.type(c); for (let i = 0; i < gap; i++) await shot(); } },
    zoom: (x, y, w, s = .9) => { pan = { a: [...cam], b: fit([x, y, w]), at: 0, n: Math.round(s * FPS) }; },
    hide: on => { show = !on; },
  };
  await f.page.evaluate(() => __tick(40)); await act(f); await ctx.close();
  /* the first and last quarter second pass through the page's tile grey, so the repeat never jumps */
  const file = path.join(TMP, name + '.mp4'), H = Math.round(out * ratio / 2) * 2;
  await run('ffmpeg', ['-y', '-v', 'error', '-framerate', FPS, '-i', path.join(dir, '%04d.jpg'),
    '-vf', `scale=${out}:${H}:flags=lanczos,fade=in:0:6:color=0xf4f4f4,fade=out:${n - 6}:6:color=0xf4f4f4,format=yuv420p`,
    '-c:v', 'libx264', '-preset', 'slow', '-crf', crf, '-movflags', '+faststart', '-an', file]);
  const still = path.join(dir, String(Math.round(n * .45)).padStart(4, '0') + '.jpg');
  return { mp4: b64(file), poster: await jpg(still, 640), w: out, h: H };
}
const b64 = f => fs.readFileSync(f).toString('base64');
const run = (c, a) => new Promise((ok, no) => { const p = spawn(c, a.map(String), { stdio: ['ignore', 'inherit', 'inherit'] }); p.on('exit', x => x ? no(new Error(`${c} stopped with ${x}`)) : ok()); });
const jpg = async (f, w, q = 5) => { const o = f + '.small.jpg'; await run('ffmpeg', ['-y', '-v', 'error', '-i', f, '-vf', `scale=${w}:-2:flags=lanczos`, '-q:v', q, o]); return b64(o); };

/* stills straight from the app's own canvas */
async function stills(browser, name, file, list) {
  const page = await browser.newPage({ viewport: { width: 900, height: 700 }, colorScheme: 'light' }); await page.goto(page_(file)); await page.evaluate(() => document.fonts.ready);
  const out = [];
  for (const [i, [setup, arg, crop, w]] of list.entries()) {
    const url = await page.evaluate(([src, arg, crop]) => {
      (0, eval)(`(${src})`)(arg);
      const c = document.createElement('canvas'); c.width = crop[2]; c.height = crop[3];
      c.getContext('2d').drawImage(cv, crop[0], crop[1], crop[2], crop[3], 0, 0, crop[2], crop[3]); return c.toDataURL('image/png');
    }, [setup.toString(), arg, crop]);
    const f = path.join(TMP, `${name}-${i}.png`); fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); out.push(await jpg(f, w, 3));
  }
  await page.close(); return out;
}
const APP = { url: page_('index.html'), view: [760, 475] };
/* open the app on a style, scrolled so the part in use is on screen */
const open = ([o, top]) => { playing = true; S.bank[S.style] = pickLook(S); S.style = o.style; Object.assign(S, S.bank[S.style], { mode: 'multi', outW: 1200, outH: 1200 }, o);
  syncStyle(); renderTiles(); syncControls(); build(); resize(); syncPlay();
  if (o.made) useMade(o.made); if (o.quiet) document.getElementById('toast').style.display = 'none';
  if (top) { const b = document.querySelector('.rail-body'); b.scrollTop = document.querySelector(top).getBoundingClientRect().top - b.getBoundingClientRect().top - 14; } };
const STYLE = '#styleSeg';
const VELVET = ['#1C260C', '#3D5417', '#6E7D22', '#C9A93A', '#FFE6A0'], IRIS = ['#35d07a', '#1aa0b8', '#2340c8', '#a060e0', '#e8a0e8', '#3a2410', '#c89a30'];
const LAGOON = ['#7fe8ff', '#2a8fe0', '#0a1c58', '#1c1404', '#b87a1c', '#f2c25a', '#0c2a4a'];

/* a made-up evening by the sea, for Image to study */
const PICTURE = () => { const c = document.createElement('canvas'); c.width = 900; c.height = 640; const x = c.getContext('2d');
  let g = x.createLinearGradient(0, 0, 0, 400); [['#1d2a5c', 0], ['#7a4a8c', .4], ['#f0805a', .78], ['#ffd08a', 1]].forEach(([h, s]) => g.addColorStop(s, h)); x.fillStyle = g; x.fillRect(0, 0, 900, 400);
  g = x.createRadialGradient(620, 330, 0, 620, 330, 260); g.addColorStop(0, '#fff2c0'); g.addColorStop(.2, '#ffd88acc'); g.addColorStop(1, '#ffb06000'); x.fillStyle = g; x.fillRect(0, 0, 900, 400);
  x.fillStyle = '#fff6d8'; x.beginPath(); x.arc(620, 330, 46, 0, 7); x.fill();
  g = x.createLinearGradient(0, 400, 0, 640); g.addColorStop(0, '#f0a070'); g.addColorStop(.35, '#4a6a9a'); g.addColorStop(1, '#122048'); x.fillStyle = g; x.fillRect(0, 400, 900, 240);
  for (let i = 0; i < 46; i++) { const y = 404 + i * 5, w = 34 + i * 3 + 40 * Math.abs(Math.sin(i * 2.3)); x.fillStyle = `rgba(255,226,160,${.75 - i * .014})`; x.fillRect(620 - w / 2 + 14 * Math.sin(i * 1.7), y, w, 2.4); }
  x.fillStyle = '#2a2450'; x.beginPath(); x.moveTo(0, 402); [[0, 250], [90, 210], [180, 262], [260, 300], [340, 352], [450, 402]].forEach(p => x.lineTo(...p)); x.fill();
  x.fillStyle = '#141a38'; x.beginPath(); x.moveTo(0, 420); [[0, 330], [70, 318], [150, 352], [230, 392], [300, 420]].forEach(p => x.lineTo(...p)); x.fill(); return c; };

const TOUCH = { view: [760, 475], cursor: [70, 420] };
const CLIPS = {
  comments: b => film('comments', b, { url: page_('changelog.html'), view: [1240, 775], cursor: [700, 560], start: [390, 200, 620],
    setup: () => { localStorage.clear(); document.querySelector('#c-own-look').scrollIntoView({ block: 'center' }); } }, async f => {
    const box = await f.page.evaluate(() => { const n = document.querySelector('#c-own-look p').firstChild, r = document.createRange(); r.setStart(n, 0); r.setEnd(n, n.length); const b = r.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; });
    const y = (box[1] + box[3]) / 2, top = y - 230;
    await f.wait(.4); await f.move([box[0] - 1, y], .7); await f.down(); await f.move([box[2] + 6, y], .8); await f.up(); await f.wait(.3);
    await f.click('.cm-add', .5); f.zoom(260, top, 960, .9); await f.wait(.8); await f.type('remove this line', 2); await f.wait(.8);
    await f.click('.cm-card [data-a=post]', .6); await f.wait(1.6);
  }),
  samples: b => film('samples', b, { url: page_('thermal-ideas.html'), view: [1180, 926], out: 1280, crf: 28, cursor: [560, 470], setup: () => { document.querySelector('.bar').style.display = 'none'; } }, async f => {
    await f.wait(.5); await f.move([590, 230], .9); await f.move([640, 190], .8); await f.wait(.3); await f.move([950, 220], .9); await f.move([1000, 260], .7); await f.wait(.3);
    await f.move([600, 640], 1.1); await f.move([540, 690], .7); await f.move([230, 640], 1); await f.wait(.5);
  }),
  thermal: b => film('thermal', b, { ...APP, setup: [open, [{ style: 'thermal', colors: IRIS, shape: 'drops', word: 'hey', speed: .8 }, STYLE]], cursor: [300, 330] }, async f => {
    await f.wait(1); await f.click('#shapeSeg [data-v=field]', .7); await f.wait(1.2); await f.click('#shapeSeg [data-v=word]', .4); await f.wait(.7);
    await f.click('#wordIn', .4); await f.key('Meta+A'); await f.type('glow', 5); f.hide(true); await f.wait(1.4); f.hide(false);
    await f.click('#presetRow [data-p=Lagoon]', .6); await f.wait(1.3); await f.click('#presetRow [data-p=Ember]', .5); await f.wait(1.4);
  }),
  touch: b => film('touch', b, TOUCH, async f => {
    await f.move([250, 250], .9); await f.move([330, 215], .7); await f.move([470, 260], .9); await f.move([560, 215], .8); await f.wait(.4); await f.move([400, 270], .9); await f.move([720, 440], .9); await f.wait(.8);
  }),
  image: b => film('image', b, { ...APP, setup: [open, [{ style: 'image', made: 'Infra' }, STYLE]], cursor: [430, 420] }, async f => {
    await f.page.evaluate(`(async()=>{const c=(${PICTURE})();const b=await new Promise(r=>c.toBlob(r,'image/png'));window.__pic=new File([b],'evening.png',{type:'image/png'});})()`);
    await f.wait(.7); await f.move('#picDrop', .7); await f.down(); await f.up(); await f.page.evaluate(() => usePicture(__pic)); await f.wait(1.8);
    f.zoom(0, 0, 640, .8); await f.move('#picImg', .7, [.5, .28]); await f.down(); await f.move('#picImg', 1, [.93, .85]); await f.up(); f.zoom(0, 0, 760, .8); await f.wait(2.4);
  }),
  timeline: b => film('timeline', b, { ...APP, view: [960, 600], setup: [open, [{ style: 'thermal', colors: LAGOON, shape: 'drops', dur: 4, speed: .5, quiet: 1 }, '#presetRow']], cursor: [420, 200] }, async f => {
    await f.wait(.4); await f.click('#toggleTl', .7); await f.wait(.6); f.zoom(330, 206, 630, .9); await f.click('#tlKey', .8); await f.wait(.4);
    await f.move('#tlLane', .6, [.1, .5]); await f.down(); await f.move('#tlLane', .9, [1, .5]); await f.up(); await f.wait(.2);
    f.zoom(0, 0, 960, .7); await f.click('#presetRow [data-p=Ember]', .8); await f.wait(.6); await f.click('#tlPlay', .9); await f.wait(4.6);
  }),
  sky: b => film('sky', b, { ...APP, setup: [open, [{ style: 'sky', colors: ['#00BD3E', '#5FBA8D', '#D2B5D6', '#FEB2F7', '#EED4A4', '#E7D1DF'], speed: .5 }, STYLE]], cursor: [300, 330] }, async f => {
    await f.wait(.8); for (const p of ['Daydream', 'Party', 'Bubblegum', 'Wins']) { await f.click(`#presetRow [data-p=${p}]`, .5); await f.wait(1.1); }
  }),
  flow: b => film('flow', b, { ...APP, crf: 28, setup: [open, [{ style: 'flow', colors: ['#120838', '#3A1FA0', '#6B3FE0', '#B48CFF', '#EADCFF'], direction: 325, speed: .7, contrast: 1.1, folds: 1.4 }, '#ctlFlow']], cursor: [420, 330] }, async f => {
    const drag = async (k, a, b) => { const s = `#ctlFlow [aria-label=${k}]`; await f.move(s, .7, [a, .6]); await f.down(); await f.move(s, 1.3, [b, .6]); await f.up(); };
    await f.wait(1); await drag('Folds', .17, .55); await f.wait(.6); await drag('Warp', .48, .85); await f.wait(1.4);
  }),
  loop: async b => { const page = await b.newPage({ viewport: { width: 900, height: 700 } }); await page.goto(APP.url); const o = {};
    for (const [k, on] of [['on', true], ['off', false]]) {
      const dir = path.join(TMP, 'loop-' + k); fs.mkdirSync(dir);
      await page.evaluate(([src, on, c]) => { (0, eval)(`(${src})`)([{ style: 'thermal', colors: c, shape: 'drops', dur: 4, loop: on, speed: .9, outW: 560, outH: 560 }]); playing = false; cancelAnimationFrame(raf); raf = 0; cv.width = cv.height = 560; }, [open.toString(), on, IRIS]);
      for (let i = 0; i < 100; i++) { const u = await page.evaluate(t => { ftime = flowTimeAt(t); gclock = t; rebuildLight(); return cv.toDataURL('image/jpeg', .95); }, i / FPS);
        fs.writeFileSync(path.join(dir, String(i).padStart(4, '0') + '.jpg'), Buffer.from(u.split(',')[1], 'base64')); }
      const file = path.join(TMP, `loop-${k}.mp4`); await run('ffmpeg', ['-y', '-v', 'error', '-framerate', FPS, '-i', path.join(dir, '%04d.jpg'), '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', 27, '-movflags', '+faststart', file]);
      o[k] = { mp4: b64(file), poster: await jpg(path.join(dir, '0000.jpg'), 320), w: 560, h: 560 };
    } await page.close(); return o; },
  range: async b => { const set = c => { S.style = 'flow'; S.mode = 'multi'; Object.assign(S, S.bank.flow, { colors: c, outW: 800, outH: 800, scale: 1, fwarp: 1.9, stretch: 2.4, direction: 340, contrast: 1.1, sheen: .35, folds: 2.2, grain: .1, seed: 7412, speed: 0 }); syncStyle(); playing = false; ftime = 3; cv.width = cv.height = 800; build(); cv.width = cv.height = 800; rebuildLight(); };
    const crop = [0, 0, 800, 800]; return [...await stills(b, 'before', 'gradient-studio-v8.html', [[set, VELVET, crop, 640]]), ...await stills(b, 'after', 'index.html', [[set, VELVET, crop, 640]])]; },
  hatch: b => stills(b, 'hatch', 'index.html', [[c => { S.style = 'flow'; S.mode = 'multi'; Object.assign(S, S.bank.flow, { colors: c, outW: 1600, outH: 1600, hatch: 1, hatchGap: 9, grain: .1, direction: 325, contrast: 1.1 }); syncStyle(); playing = false; ftime = 3; build(); cv.width = cv.height = 1600; rebuildLight(); }, ['#120838', '#3A1FA0', '#6B3FE0', '#B48CFF', '#EADCFF'], [0, 330, 700, 394], 1100]]),
  grain: b => stills(b, 'grain', 'index.html', [0, 1, 2, 3].map(g => [g => { S.style = 'soft'; S.mode = 'multi'; Object.assign(S, S.bank.soft, { colors: ['#FF4A12', '#FF8A2A', '#FFC46B'], outW: 1200, outH: 1200, grain: .9, grainSize: 1.6, grainType: g, direction: 140 }); syncStyle(); build(); cv.width = cv.height = 1200; build(); cv.width = cv.height = 1200; rebuildLight(); }, g, [420, 420, 160, 160], 320])),
};

/* ── go ── */
const want = process.argv.slice(2).filter(a => !a.startsWith('-')), names = want.length ? want : Object.keys(CLIPS);
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
/* the website clip films the code that Copy code gives, on a plain page */
if (names.includes('touch')) {
  const p = await browser.newPage(); await p.goto(APP.url);
  const code = await p.evaluate(([src, c]) => { (0, eval)(`(${src})`)([{ style: 'thermal', colors: c, shape: 'word', word: 'hello', outW: 1600, outH: 1000, radius: 0, speed: .5 }]); return new Promise(r => setTimeout(() => r(embedCode()), 300)); }, [open.toString(), LAGOON]);
  const f = path.join(TMP, 'touch.html'); fs.writeFileSync(f, `<!doctype html><style>body{margin:0;background:#050407}</style>${code}`); await p.close();
  TOUCH.url = pathToFileURL(f).href;
}
const made = {}, todo = [...names];
await Promise.all([1, 2, 3, 4].map(async () => { while (todo.length) { const n = todo.shift(); made[n] = await CLIPS[n](browser); console.log(n, Math.round(JSON.stringify(made[n]).length / 1024) + ' KB'); } }));
await browser.close();

const file = path.join(ROOT, 'changelog.html'), html = fs.readFileSync(file, 'utf8');
const RE = /(<script type="application\/json" id="media">)([\s\S]*?)(<\/script>)/, m = html.match(RE);
if (!m) throw new Error('changelog.html has no media block');
const media = { ...JSON.parse(m[2] || '{}'), ...made };
const body = '{\n' + Object.keys(media).sort().map(k => JSON.stringify(k) + ':' + JSON.stringify(media[k])).join(',\n') + '\n}';
fs.writeFileSync(file, html.replace(RE, (_, a, __, c) => a + body + c));
if (process.argv.includes('--keep')) console.log(TMP); else fs.rmSync(TMP, { recursive: true });
