import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const TEST_DIR = path.join(ROOT, 'test');
const index = readFileSync(path.join(TEST_DIR, 'index.html'), 'utf8');
const links = [...index.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);

test('every page in test/components is linked from test/index.html', () => {
  const linked = new Set(
    links.filter((l) => l.startsWith('./components/')).map((l) => l.slice('./components/'.length)),
  );
  const pages = readdirSync(path.join(TEST_DIR, 'components')).filter((f) => f.endsWith('.html'));
  const missing = pages.filter((p) => !linked.has(p));
  assert.deepEqual(missing, [], `Add these to test/index.html: ${missing.join(', ')}`);
});

test('every component link in test/index.html points at a real file', () => {
  const broken = links
    .filter((l) => l.startsWith('./components/'))
    .filter((l) => !existsSync(path.join(TEST_DIR, l)));
  assert.deepEqual(broken, []);
});

test('no page is listed twice', () => {
  const componentLinks = links.filter((l) => l.startsWith('./components/'));
  const dupes = componentLinks.filter((l, i) => componentLinks.indexOf(l) !== i);
  assert.deepEqual(dupes, []);
});

test('the index links to the fragment previews with a relative URL', () => {
  assert.ok(links.includes('../preview/index.html'));
  assert.ok(links.every((l) => !l.startsWith('/')), 'root-relative links break under a sub-path');
});
