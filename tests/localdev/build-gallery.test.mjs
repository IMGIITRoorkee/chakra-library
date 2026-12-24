import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildGallery, normaliseBasePrefix } from '../../scripts/build-gallery.mjs';
import { startServer } from '../../scripts/dev-server.mjs';
import { listFragments } from '../../scripts/lib/fragments.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const BASE = '/chakra-library/';

// Already broken in the source page (a Live Server URL missing "library/"), not caused by the build.
const KNOWN_MISSING = new Set(['javascript/components/list.js']);

let tmp;
let out;
let result;

before(async () => {
  tmp = await mkdtemp(path.join(os.tmpdir(), 'chakra-gallery-'));
  out = path.join(tmp, 'chakra-library');
  result = await buildGallery({ out, base: BASE, root: ROOT });
});

after(async () => {
  await rm(tmp, { recursive: true, force: true });
});

async function textFiles(dir) {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });
  return entries
    .filter((e) => e.isFile() && /\.(html|css|js|svg|json|xml)$/i.test(e.name))
    .map((e) => path.join(e.parentPath ?? e.path, e.name));
}

test('normaliseBasePrefix', () => {
  assert.equal(normaliseBasePrefix('/'), '/');
  assert.equal(normaliseBasePrefix('/chakra-library'), '/chakra-library/');
  assert.equal(normaliseBasePrefix('//chakra-library//'), '/chakra-library/');
  assert.equal(normaliseBasePrefix('https://example.test/x'), 'https://example.test/x/');
  assert.throws(() => normaliseBasePrefix('chakra-library'));
});

test('build copies library, Hindi and test plus Pages extras', () => {
  for (const p of [
    'library/css/index.css',
    'Hindi/library/html',
    'test/index.html',
    'test/components/header.html',
    'preview/index.html',
    'preview/library/html/header.html',
    'index.html',
    '.nojekyll',
  ]) {
    assert.ok(existsSync(path.join(out, p)), p);
  }
  assert.ok(!existsSync(path.join(out, 'package.json')));
  assert.ok(!existsSync(path.join(out, 'scripts')));
  assert.ok(result.files > 300);
  assert.ok(result.rewritten > 50);
});

test('no production URLs remain in any output text file', async () => {
  assert.deepEqual(result.leftovers, []);
  const offenders = [];
  for (const file of await textFiles(out)) {
    const text = await readFile(file, 'utf8');
    if (/cmsredesign\.channeli\.in|localhost:5500/i.test(text)) offenders.push(path.relative(out, file));
  }
  assert.deepEqual(offenders, []);
});

test('production URLs are rewritten to the base prefix', async () => {
  const header = await readFile(path.join(out, 'test/components/header.html'), 'utf8');
  assert.ok(header.includes(`src="${BASE}library/javascript/components/header.js`));
  const accordion = await readFile(path.join(out, 'library/javascript/components/accordion.js'), 'utf8');
  assert.match(accordion, /var src = '\/chakra-library\/'/);
  const css = await readFile(path.join(out, 'library/css/components/header.css'), 'utf8');
  assert.ok(css.includes(`url("${BASE}library/assets/images/IITRLogo-dark.png")`));
});

test('every rewritten URL points at a file in the build', async () => {
  const missing = new Set();
  for (const file of await textFiles(out)) {
    const text = await readFile(file, 'utf8');
    for (const m of text.matchAll(/\/chakra-library\/([^"'()\s?#]*)/g)) {
      const rel = decodeURIComponent(m[1]);
      if (rel === '' || KNOWN_MISSING.has(rel)) continue;
      if (!existsSync(path.join(out, rel))) missing.add(`${path.relative(out, file)} -> ${rel}`);
    }
  }
  assert.deepEqual([...missing], []);
});

test('source files are not modified by the build', async () => {
  const source = await readFile(path.join(ROOT, 'test/components/header.html'), 'utf8');
  assert.match(source, /https:\/\/cmsredesign\.channeli\.in\/library/);
});

test('a preview page exists for every fragment', async () => {
  const fragments = await listFragments(ROOT);
  assert.ok(fragments.length > 50);
  for (const rel of fragments) assert.ok(existsSync(path.join(out, 'preview', rel)), rel);
  const index = await readFile(path.join(out, 'preview/index.html'), 'utf8');
  assert.match(index, /href="library\/html\/department_headers\/header_ece\.html"/);
});

test('root index redirects relatively so it works under any sub-path', async () => {
  const index = await readFile(path.join(out, 'index.html'), 'utf8');
  assert.match(index, /url=test\/index\.html/);
});

test('the built gallery works when served under a sub-path', async () => {
  const server = await startServer({ port: 0, root: tmp });
  try {
    const page = await fetch(`${server.url}${BASE}test/components/department-header.html`);
    assert.equal(page.status, 200);
    const body = await page.text();
    const assets = [...body.matchAll(/(?:src|href)="(\/chakra-library\/[^"?]+)/g)].map((m) => m[1]);
    assert.ok(assets.length >= 5);
    for (const asset of assets) {
      assert.equal((await fetch(`${server.url}${asset}`)).status, 200, asset);
    }
    const css = await fetch(`${server.url}${BASE}test/components/../../library/css/index.css`);
    assert.equal(css.status, 200);
    const preview = await fetch(`${server.url}${BASE}preview/library/html/center_headers/header_icars.html`);
    assert.equal(preview.status, 200);
  } finally {
    await server.close();
  }
});

test('refuses to overwrite a directory it did not create', async () => {
  const foreign = path.join(tmp, 'foreign');
  await mkdir(foreign);
  await writeFile(path.join(foreign, 'keep.txt'), 'x');
  await assert.rejects(buildGallery({ out: foreign, base: BASE, root: ROOT }), /not empty/);
  assert.ok(existsSync(path.join(foreign, 'keep.txt')));
  await assert.rejects(buildGallery({ out: ROOT, base: BASE, root: ROOT }), /over the repository/);
  await assert.rejects(buildGallery({ out: path.join(ROOT, 'test/out'), base: BASE, root: ROOT }), /inside test/);
});

test('rebuilding into its own output directory works', async () => {
  const again = await buildGallery({ out, base: BASE, root: ROOT });
  assert.equal(again.files, result.files);
});
