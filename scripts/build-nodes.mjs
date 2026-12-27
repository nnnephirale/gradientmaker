#!/usr/bin/env node
/* Joins nodes/ into gradient-nodes.html, one self-contained page to
   double-click. Works like build.mjs, with two additions: `@@ ../src/js/…`
   borrows a piece of Gradient Studio unchanged, so the two apps share their
   colour maths, shaders and presets; `@@ font` sets Geist into the page.

     node scripts/build-nodes.mjs          write gradient-nodes.html
     node scripts/build-nodes.mjs --check  exit 1 if it is not a fresh build
     node scripts/build-nodes.mjs --force  overwrite a hand-edited page */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'nodes'), OUT = path.join(ROOT, 'gradient-nodes.html'), STAMP = path.join(ROOT, 'scripts', '.built-nodes.json');
const sha = s => crypto.createHash('sha256').update(s).digest('hex');

export function buildNodes() {
  const used = new Set();
  const out = fs.readFileSync(path.join(SRC, 'page.html'), 'utf8').replace(/^@@ (\S+)\n/gm, (_, rel) => {
    if (rel === 'font') return `@font-face{font-family:"Geist";src:url(data:font/woff2;base64,${fs.readFileSync(path.join(SRC, 'geist.woff2')).toString('base64')}) format("woff2");font-weight:100 900;font-display:block}\n`;
    const file = path.join(SRC, rel);
    if (!fs.existsSync(file)) throw new Error(`nodes/page.html includes ${rel}, which does not exist`);
    used.add(rel);
    const text = fs.readFileSync(file, 'utf8');
    return text.endsWith('\n') ? text : text + '\n';
  });
  for (const dir of ['css', 'js']) for (const f of fs.readdirSync(path.join(SRC, dir)))
    if (!used.has(`${dir}/${f}`)) throw new Error(`nodes/${dir}/${f} is not included in nodes/page.html`);
  /* every piece shares one scope, where a second function of the same name quietly replaces the first */
  const seen = new Set();
  for (const [, name] of out.matchAll(/^(?:async )?function\*? ?(\w+)/gm)) { if (seen.has(name)) throw new Error(`Two functions are called ${name}. Rename one`); seen.add(name); }
  try { for (const m of out.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Function(m[1]); } catch (e) { throw new Error(`The page's script does not run: ${e.message}`); }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = new Set(process.argv.slice(2)), fresh = buildNodes(), disk = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : null;
  if (disk === fresh) { console.log('gradient-nodes.html is current.'); process.exit(0); }
  if (args.has('--check')) { console.error('gradient-nodes.html is stale. Run: node scripts/build-nodes.mjs'); process.exit(1); }
  const last = fs.existsSync(STAMP) ? JSON.parse(fs.readFileSync(STAMP, 'utf8')).sha256 : null;
  if (disk !== null && last && sha(disk) !== last && !args.has('--force')) {
    console.error('gradient-nodes.html was edited by hand since the last build. Move the change into nodes/, or pass --force to overwrite it.'); process.exit(1);
  }
  fs.writeFileSync(OUT, fresh); fs.writeFileSync(STAMP, JSON.stringify({ sha256: sha(fresh) }, null, 2) + '\n');
  console.log(`Wrote gradient-nodes.html (${(Buffer.byteLength(fresh) / 1024).toFixed(1)} KB).`);
}
