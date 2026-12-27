/* node --test tests/*.test.mjs — cheap checks that the docs and the built page keep up
   with src/. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, buildPage } from '../scripts/build.mjs';
import { buildNodes } from '../scripts/build-nodes.mjs';

const filesIn = top => {
  const out = [];
  const walk = dir => {
    for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
      const rel = `${dir}/${e.name}`;
      e.isDirectory() ? walk(rel) : out.push(rel);
    }
  };
  walk(top);
  return out.sort();
};

for (const top of ['src', 'nodes']) test(`every ${top}/ file is mapped in ARCHITECTURE.md, and every mapped file exists`, () => {
  const doc = fs.readFileSync(path.join(ROOT, 'ARCHITECTURE.md'), 'utf8');
  const mapped = new Set([...doc.matchAll(/`([a-z]+\/[^`…]*[^`/…])`/g)].map(m => m[1]).filter(f => f.startsWith(`${top}/`)));
  const files = filesIn(top).filter(f => !f.endsWith('.DS_Store') && !f.endsWith('changelog-comments.json') && !path.basename(f).startsWith('._'));
  assert.deepEqual(files.filter(f => !mapped.has(f)), [], `${top}/ files missing from ARCHITECTURE.md`);
  assert.deepEqual([...mapped].filter(f => !files.includes(f)), [], 'ARCHITECTURE.md names files that do not exist');
});

test('index.html matches a fresh build of src/', () => {
  const disk = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(disk === buildPage(), 'index.html is stale — run: node scripts/build.mjs');
});

test('gradient-nodes.html matches a fresh build of nodes/', () => {
  const disk = fs.readFileSync(path.join(ROOT, 'gradient-nodes.html'), 'utf8');
  assert.ok(disk === buildNodes(), 'gradient-nodes.html is stale — run: node scripts/build-nodes.mjs');
});
