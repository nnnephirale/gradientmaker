/* Records the clips and pictures shown in changelog.html from the real app, and writes
   them into the media block at the end of that page.

     node nodes/scripts/changes-clips.mjs        every clip
     node nodes/scripts/changes-clips.mjs add    only that one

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
/* the app as it was at a time, e.g. before_('index.html', '2026-12-27T13:30') */
const { was } = await import(pathToFileURL(path.join(os.homedir(), 'dotclaude/skills/project-docs/scripts/before.mjs')));
const before_ = (f, when) => pathToFileURL(path.join(was(path.dirname(ROOT), when), f)).href;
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
  /* zooming can change a frame by a pixel; without reinit_filter ffmpeg would start the fade again */
  await run('ffmpeg', ['-y', '-v', 'error', '-framerate', FPS, '-reinit_filter', '0', '-i', path.join(dir, '%04d.jpg'),
    '-vf', `scale=${out}:${H}:flags=lanczos,fade=in:0:6:color=0xf4f4f4,fade=out:${n - 6}:6:color=0xf4f4f4,format=yuv420p`,
    '-c:v', 'libx264', '-preset', 'slow', '-crf', crf, '-movflags', '+faststart', '-an', file]);
  const still = path.join(dir, String(Math.round(n * .45)).padStart(4, '0') + '.jpg');
  return { mp4: b64(file), poster: await jpg(still, 640), w: out, h: H };
}
const b64 = f => fs.readFileSync(f).toString('base64');
const run = (c, a) => new Promise((ok, no) => { const p = spawn(c, a.map(String), { stdio: ['ignore', 'inherit', 'inherit'] }); p.on('exit', x => x ? no(new Error(`${c} stopped with ${x}`)) : ok()); });
const jpg = async (f, w, q = 5) => { const o = f + '.small.jpg'; await run('ffmpeg', ['-y', '-v', 'error', '-i', f, '-vf', `scale=${w}:-2:flags=lanczos`, '-q:v', q, o]); return b64(o); };

/* stills: small pictures of one part of a page. list: [url, setup or null, [x, y, w, h], width in pixels] */
async function stills(browser, name, list) {
  const out = [];
  for (const [i, [url, setup, [x, y, width, height], w]] of list.entries()) {
    const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 2, colorScheme: 'light' });
    await page.goto(url); await page.evaluate(() => document.fonts.ready); if (setup) await (Array.isArray(setup) ? page.evaluate(...setup) : page.evaluate(setup)); await page.waitForTimeout(300);
    const f = path.join(TMP, `${name}-${i}.png`); await page.screenshot({ path: f, clip: { x, y, width, height } }); out.push(await jpg(f, w, 3)); await page.close();
  }
  return out;
}

/* ── this project's clips: the only part to edit ──
   A clip runs 4 to 12 seconds and shows one thing being used, on made-up content.
   view is small on purpose, so the controls read at page width; zoom(x, y, width) moves in further. */
/* APP_FILE films another copy of the app, for when the real one is being worked on */
const APP = { url: process.env.APP_FILE ? pathToFileURL(process.env.APP_FILE).href : page_('../gradient-nodes.html'), view: [1120, 700] };
/* open a flow, with one node chosen. The clock here is slow on purpose, so the app is told not to
   save effort by shrinking its picture. extra: more to do once the flow is open */
const open = ([flow, pick, extra]) => {
  const tick = __tick; window.__tick = dt => { slow = 0; tick(dt); };
  if (flow !== G.name) { startFrom(flow); delete FLOWS[Object.keys(FLOWS).find(k => FLOWS[k].name === 'Singing plate')]; }
  if (extra === 'empty') { G.nodes = []; G.wires = []; G.show = null; rebuildAll(); commit(); }
  if (extra === 'sky') { const g = nodeOf(G.show), s = addNode('gradient', g.x - 460, g.y + 290, { style: 'Sky' }); drawWires(); }
  /* the same five shuffles every time it is filmed */
  if (extra === 'steady') { const real = NODES.symbol.shuffle, was = Math.random; let s = 70, i = 0; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const five = Array.from({ length: 5 }, () => real(defaultsOf('symbol'))); Math.random = was; NODES.symbol.shuffle = p => ({ ...five[i++ % 5], ...Object.fromEntries(['cf', 'cg', 'ce', 'paper'].map(k => [k, p[k]])) }); }
  fitView(true); setSel(pick ? [G.nodes.find(n => n.type === pick).id] : []); wake(true);
};
/* the socket a node's picture leaves by, and the middle of a node */
const socket = (f, type) => f.page.evaluate(t => { const n = G.nodes.filter(n => n.type === t).pop(), b = els[n.id].el.querySelector('.port.out').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; }, type);
const middle = (f, type) => f.page.evaluate(t => { const n = G.nodes.filter(n => n.type === t).pop(), b = els[n.id].el.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; }, type);
/* the save window floats above everything, so the pointer has to move into it; then wait for the sizes */
const inSaver = async f => { await f.page.evaluate(() => saver.append(document.getElementById('__cur'))); await f.page.waitForFunction(() => !document.querySelector('#svActs .wait'), null, { polling: 50 }); };
/* a page of small pictures drawn by the app itself. list: [what to draw it with, its caption or nothing] */
const sheet = ([across, w, h, list, extra]) => {
  busy = true; const g = document.createElement('div'); g.id = 'sheet'; document.body.append(g);
  g.style.cssText = `position:absolute;left:0;top:0;z-index:999;background:#fff;display:grid;grid-template-columns:repeat(${across},${w}px);gap:6px;font:500 13px Geist;color:#171717`;
  for (const [i, p] of (list || Object.keys(SYMCOLS).flatMap(k => extra.map(e => ({ ...e, ...SYMCOLS[k] })))).entries()) { const c = small(w, h); c.style.display = 'block'; c.style.borderRadius = '10px'; paintPreview(c, 'symbol', { ...defaultsOf('symbol'), ...p }, [], w / h, .2); g.append(c); }
};
const PLAIN = { cf: '#171717', cg: '#F4F2EC', ce: '#171717', paper: '#F4F2EC', corners: 'Sharp', edge: .012, gap: .01, weight: .9 };
const WAYS = [{ sym: 'Star', points: 4 }, { sym: 'Star', points: 6 }, { sym: 'Star', points: 8 }, { sym: 'Quad', spread: 0 }, { sym: 'Mirror', spread: 0 }, { sym: 'Star', points: 6 }];
/* scroll the sidebar until something in it sits in the middle, a little each frame */
const glide = async (f, sel, s = .8) => {
  const by = await f.page.locator(sel).first().evaluate(e => { let b = e.parentElement; while (b && !(b.scrollHeight > b.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(b).overflowY))) b = b.parentElement; window.__box = b; if (!b) return 0; const r = e.getBoundingClientRect(), q = b.getBoundingClientRect(); return r.y + r.height / 2 - q.y - q.height / 2; });
  const m = Math.round(s * 20); for (let i = 0; i < m; i++) { await f.page.evaluate(d => { if (__box) __box.scrollTop += d; }, by / m); await f.wait(.05); }
};
const CLIPS = {
  burn: b => film('burn', b, { ...APP, setup: [open, ['Kaleidoscope', 'grain']], cursor: [420, 470] }, async f => {
    await f.wait(.4); await f.click('#addBtn', .7); f.zoom(0, 0, 860, .9); await f.wait(.6); await f.type('fuzzy', 3); await f.wait(1.5); await f.click('.looks button:has-text("Oval")', .8); f.zoom(240, 0, 880, .9); await f.wait(1.3); await glide(f, '.ctl[data-k=edge]', .7);
    await f.move('.ctl[data-k=edge]', .7, [.24, .5]); await f.down(); await f.move('.ctl[data-k=edge]', 1.3, [.6, .5]); await f.move('.ctl[data-k=edge]', .9, [.3, .5]); await f.up(); await f.move([660, 600], .6); await f.wait(1.2);
  }),
  hues: b => film('hues', b, { ...APP, setup: [open, ['Crest', 'symbol', 'sky']], cursor: [560, 600] }, async f => {
    const s = await socket(f, 'gradient'), t = await f.page.evaluate(() => { const n = G.nodes.find(n => n.type === 'symbol'), r = [...els[n.id].el.querySelectorAll('.port')].find(p => p.dataset.at === 'pal' || p.dataset.k === 'pal').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
    await f.wait(.7); await f.move(s, .8); await f.down(); await f.move(t, 1.2); await f.wait(.3); await f.up(); await f.wait(1.8); f.zoom(420, 110, 700, .9); await f.click('#controls button:has-text("Moss")', .9); await f.wait(1.1); await f.click('#controls button:has-text("From picture")', .6); await f.wait(1.5);
  }),
  symbols: b => stills(b, 'symbols', [[APP.url, [sheet, [12, 94, 94, Array.from({ length: 84 }, (_, seed) => ({ ...PLAIN, seed, spread: -.15, ...WAYS[seed % 6] }))]], [0, 0, 1194, 694], 1800]]),
  symbolcols: b => stills(b, 'symbolcols', [[APP.url, [sheet, [4, 210, 128, null, [{ sym: 'Mirror', seed: 52, corners: 'Sharp' }, { from: 'Shape', shape: 'Moon', sym: 'Spin', points: 7 }]]], [0, 0, 858, 530], 1500]]),
  shuffle: b => film('shuffle', b, { ...APP, setup: [open, ['Crest', 'symbol', 'steady']], cursor: [640, 560], start: [240, 0, 880] }, async f => {
    await f.wait(.6); await f.move('#controls button:has-text("Shuffle")', .7); for (let i = 0; i < 5; i++) { await f.down(); await f.up(); await f.wait(.85); }
    for (const c of ['Oxblood', 'Pine', 'Rosewood']) { await f.click(`#controls button:has-text("${c}")`, .5); await f.wait(.8); }
  }),
  colour: b => film('colour', b, { ...APP, setup: [open, ['Crest', 'symbol']], cursor: [560, 590], start: [240, 0, 880] }, async f => {
    await f.wait(.3); await glide(f, '.colrow'); f.zoom(420, 262, 700, .9); await f.click('.colrow .swb', .8); await f.wait(.8); await f.type('E8A33D', 4); await f.wait(.9);
    await f.move('.ti-hue', .7, [.5, .88]); await f.down(); await f.move('.ti-hue', 1.6, [.5, .52]); await f.up(); await f.wait(.5); f.zoom(240, 0, 880, .8); await f.click([330, 610], .8); await f.wait(1.3);
  }),
  zoom: b => film('zoom', b, { ...APP, setup: [open, ['Singing plate']], cursor: [560, 560] }, async f => {
    const at = await f.page.evaluate(() => { const r = els[G.nodes.find(n => n.type === 'waves').id].cv.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
    const go = async (to, s) => { const z0 = await f.page.evaluate(() => V.z), m = Math.round(s * FPS); for (let i = 1; i <= m; i++) { await f.page.evaluate(([x, y, z]) => zoomAt(x, y, z), [...at, z0 * (to / z0) ** ease(i / m)]); await f.wait(1 / FPS); } };
    await f.wait(.4); await f.move(at, .8); await go(2.5, 3.2); await f.wait(1.6); await go(.8, 1.8); await f.wait(.9);
  }),
  sticker: b => film('sticker', b, { ...APP, setup: [open, ['Peeled sticker', 'sticker']], cursor: [640, 560] }, async f => {
    await f.wait(.4); await glide(f, '.ctl[data-k=peel]'); await f.move('.ctl[data-k=peel]', .8, [.32, .5]); await f.down(); await f.move('.ctl[data-k=peel]', 1.1, [.6, .5]); await f.move('.ctl[data-k=peel]', 1, [.2, .5]); await f.up(); await f.wait(.6);
    await f.click('#controls .seg button:has-text("Holo")', .7); await f.wait(2.2);
  }),
  save: b => film('save', b, { ...APP, setup: [open, ['Singing plate']], cursor: [700, 560] }, async f => {
    await f.wait(.4); await f.click('#save', .8); await inSaver(f); await f.wait(1); await f.click('#svRows .seg button:nth-of-type(4)', .8); await f.wait(.3); await inSaver(f); await f.wait(1.2);
    await f.click('#svClose', .8); await f.page.evaluate(() => document.documentElement.append(document.getElementById('__cur'))); await f.wait(.3); await f.click('#video', .8); await inSaver(f); await f.wait(.9); await f.click('#svActs [data-f=mp4]', .7); await f.wait(3.2);
  }),
  suggest: b => film('suggest', b, { ...APP, setup: [open, ['Singing plate', null, 'empty']], cursor: [420, 520] }, async f => {
    await f.wait(.7); await f.move('.ghost:has-text("Cymatics")', .8, [.5, .4]); await f.wait(.7); await f.down(); await f.up(); await f.wait(1.2);
    await f.click('.ghost:has-text("Recolour")', .7, [.5, .4]); await f.wait(1.2); await f.move('.ghost:has-text("Mirror")', .7, [.5, .4]); await f.wait(.6); await f.down(); await f.up(); await f.wait(1.9);
  }),
  styles: b => film('styles', b, { ...APP, setup: [open, ['Silk print', 'gradient']], cursor: [640, 560], start: [240, 0, 880] }, async f => {
    await f.wait(.6); for (const s of ['Sky', 'Thermal', 'Soft', 'Flow']) { await f.click(`#controls .seg button:has-text("${s}")`, .6); await f.wait(1.3); }
  }),
  recolour: b => film('recolour', b, { ...APP, setup: [open, ['Singing plate', 'colour']], cursor: [640, 560], start: [240, 0, 880] }, async f => {
    await f.wait(.5); for (const i of [2, 5, 9, 1]) { await f.click(`.sets button:nth-child(${i})`, .6); await f.wait(1); }
  }),
  add: b => film('add', b, { ...APP, setup: [open, ['Singing plate', 'colour']], cursor: [420, 470] }, async f => {
    await f.wait(.5); await f.click('#addBtn', .7); f.zoom(0, 0, 860, .9); await f.wait(1.9);
    await f.type('flower', 3); await f.wait(.9); await f.move('.looks button:has-text("Kaleido")', .8); await f.wait(1.1);
    await f.down(); await f.up(); f.zoom(0, 0, 1120, .8); await f.wait(2.4);
  }),
  pull: b => film('pull', b, { ...APP, setup: [open, ['Singing plate']], cursor: [560, 560] }, async f => {
    const s = await socket(f, 'grain'); await f.wait(.4); await f.move(s, .8); await f.down(); await f.move([330, 480], 1.1); await f.up(); f.zoom(250, 160, 860, .8); await f.wait(.9);
    for (const n of ['Ripple', 'Warp', 'Bars']) { await f.move(`.tile:has-text("${n}")`, .5); await f.wait(.9); }
    await f.down(); await f.up(); f.zoom(0, 0, 1120, .8); await f.wait(2.4);
  }),
  settings: b => film('settings', b, { ...APP, setup: [open, ['Singing plate', 'waves']], cursor: [640, 560] }, async f => {
    await f.wait(.4); f.zoom(420, 262, 700, .9); await f.move('.ctl[data-k=r1]', .8, [.5, .5]); await f.wait(1.4); await f.move('.ctl[data-k=s1]', .5, [.5, .5]); await f.wait(1.4);
    f.zoom(0, 0, 1120, .9); await f.move('.ctl[data-k=s1]', .4, [.38, .5]); await f.down(); await f.move('.ctl[data-k=s1]', 1.2, [.8, .5]); await f.up(); await f.wait(1.4);
  }),
  motion: b => film('motion', b, { ...APP, setup: [open, ['Pleats', 'bars']], cursor: [420, 560] }, async f => {
    const s = await socket(f, 'signal'); await f.wait(.5); await f.move(s, .8); await f.down(); await f.move('.ctl[data-k=curve]', 1.4, [.4, .5]); await f.wait(.4); await f.up(); f.zoom(300, 60, 820, .9); await f.wait(4);
  }),
  blend: b => film('blend', b, { ...APP, setup: [open, ['Singing plate', null, 'sky']], cursor: [760, 560] }, async f => {
    const s = await socket(f, 'grain'), t = await middle(f, 'gradient'); await f.wait(.4); await f.move(s, .8); await f.down(); await f.move(t, 1); await f.up(); await f.wait(.9);
    await f.click('#toast button', .7); await f.wait(1.5); f.zoom(420, 0, 700, .9); await f.click('#controls button:has-text("Screen")', .9); await f.move([900, 640], .6); await f.wait(2.2);
  }),
  studio: b => film('studio', b, { ...APP, setup: [open, ['Singing plate']], cursor: [560, 330] }, async f => {
    await f.wait(.6); await f.click('#views [data-v=studio]', .7); await f.wait(.6); await glide(f, '#controls .sets'); await f.move('#controls .sets button:nth-child(10)', .9); await f.down(); await f.up(); await f.wait(1.3);
    await f.click('#views [data-v=nodes]', .9); await f.wait(1.8);
  }),
};

/* ── go ── */
const want = process.argv.slice(2).filter(a => !a.startsWith('-')), names = want.length ? want : Object.keys(CLIPS);
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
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
