import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { build, check, compile, escapeHtml, render, renderAll } from '../../scripts/build-headers.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SCRIPT = path.join(ROOT, 'scripts/build-headers.mjs');
const FIXTURES = path.join(ROOT, 'tests/headers/fixtures');

// Copies just what the generator reads and writes, so tests never touch the checkout.
function tempRepo(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'headers-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const sub of ['headers', 'library/html', 'Hindi/library/html']) {
    fs.cpSync(path.join(ROOT, sub), path.join(dir, sub), { recursive: true });
  }
  return dir;
}

function editJson(file, fn) {
  const value = JSON.parse(fs.readFileSync(file, 'utf8'));
  fn(value);
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
}

function runCli(root, ...args) {
  return spawnSync(process.execPath, [SCRIPT, '--root', root, ...args], { encoding: 'utf8', env: { ...process.env, GITHUB_ACTIONS: '' } });
}

test('committed header fragments match what headers/ generates', () => {
  const result = check(ROOT);
  assert.deepEqual(result.stale, [], 'generated files differ; run npm run headers:build');
  assert.deepEqual(result.unknown, [], 'header files that are neither generated nor hand-maintained');
  assert.ok(result.generated >= 90, `only ${result.generated} files generated`);
});

test('--check exits 0 on the repository', () => {
  const res = runCli(ROOT, '--check');
  assert.equal(res.status, 0, res.stderr);
  assert.match(res.stdout, /generated files up to date/);
});
test('institute fragments are generated for both languages with translations and embeds', () => {
  const generated = new Map(renderAll().map(({ out, content }) => [out, content]));

  const enHeader = generated.get('library/html/header.html');
  const hiHeader = generated.get('Hindi/library/html/header.html');
  const enFooter = generated.get('library/html/footer.html');
  const hiFooter = generated.get('Hindi/library/html/footer.html');

  assert.ok(enHeader);
  assert.ok(hiHeader);
  assert.ok(enFooter);
  assert.ok(hiFooter);

  assert.match(enHeader, /lang="hi"/);
  assert.match(hiHeader, /संपर्क करें/);
  assert.match(hiHeader, /lang="en"/);

  assert.match(hiFooter, /प्रशासन/);
  assert.match(hiFooter, /त्वरित पहुँच/);
  assert.match(hiFooter, /maps\.google\.com/);
  assert.match(hiFooter, /forecast7\.com/);
  assert.match(hiFooter, /weather-widget\.js/);
  assert.match(hiFooter, /lang="en"/);

  assert.ok(enFooter.includes('{{CONTACT_PHONE|+91-1332-285311}}'));
  assert.ok(enFooter.includes('{{CONTACT_EMAIL|registrar@iitr.ac.in}}'));
  assert.doesNotMatch(enFooter, /maps\.google\.com|weather-widget\.js/);
});

test('--check catches a hand edit to an institute fragment', (t) => {
  const dir = tempRepo(t);
  const file = path.join(dir, 'Hindi/library/html/footer.html');

  fs.writeFileSync(
    file,
    fs.readFileSync(file, 'utf8').replace('footer-container', 'changed-footer-container'),
  );

  const result = check(dir);

  assert.deepEqual(result.stale, [
    { out: 'Hindi/library/html/footer.html', reason: 'differs' },
  ]);
});
test('a new department in the data produces the expected fragment in both languages', (t) => {
  const dir = tempRepo(t);
  editJson(path.join(dir, 'headers/data/departments.json'), (d) => {
    d.testing = {
      en: { name: 'DEPARTMENT OF TESTING', url: 'https://test.iitr.ac.in/' },
      hi: { name: 'परीक्षण विभाग', url: 'https://test.iitr.ac.in/Hindi/' },
    };
  });

  const before = runCli(dir, '--check');
  assert.equal(before.status, 1);
  assert.match(before.stderr, /library\/html\/department_headers\/header_testing\.html: missing/);

  const { written } = build(dir);
  assert.deepEqual(written.sort(), [
    'Hindi/library/html/department_headers/header_testing.html',
    'library/html/department_headers/header_testing.html',
  ]);
  const en = fs.readFileSync(path.join(dir, 'library/html/department_headers/header_testing.html'), 'utf8');
assert.equal(
  en.replace(/\r\n/g, '\n'),
  fs.readFileSync(path.join(FIXTURES, 'header_testing.expected'), 'utf8').replace(/\r\n/g, '\n'),
);

  const hi = fs.readFileSync(path.join(dir, 'Hindi/library/html/department_headers/header_testing.html'), 'utf8');
  assert.match(hi, /<a href="https:\/\/iitr\.ac\.in\/Hindi\/" class="link-content">/);
  assert.match(hi, /<a href="https:\/\/test\.iitr\.ac\.in\/Hindi\/" class="link-content">\n\s+<div class="ui section-heading">\n\s+परीक्षण विभाग\n/);
  assert.match(hi, /भारतीय प्रौद्योगिकी संस्थान रुड़की/);

  assert.equal(runCli(dir, '--check').status, 0);
});

test('--check catches a hand edit to a generated file', (t) => {
  const dir = tempRepo(t);
  const file = path.join(dir, 'library/html/department_headers/header_cse.html');
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('COMPUTER SCIENCE', 'COMPUTING'));

  const res = runCli(dir, '--check');
  assert.equal(res.status, 1);
  assert.match(res.stderr, /library\/html\/department_headers\/header_cse\.html: differs/);
  assert.match(res.stderr, /npm run headers:build/);
  assert.deepEqual(check(dir).stale, [{ out: 'library/html/department_headers/header_cse.html', reason: 'differs' }]);
});

test('CRLF checkout passes without rewriting generated files', (t) => {
  const dir = tempRepo(t);
  const out = 'library/html/department_headers/header_cse.html';
  const file = path.join(dir, out);
  const original = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const crlf = original.replace(/\n/g, '\r\n');
  fs.writeFileSync(file, crlf);

  assert.deepEqual(check(dir).stale, []);
  assert.deepEqual(build(dir).written, []);
  assert.equal(fs.readFileSync(file, 'utf8'), crlf);

  fs.appendFileSync(file, '\r\n');
  assert.deepEqual(check(dir).stale, [{ out, reason: 'differs' }]);
});

test('--check prints a GitHub annotation in Actions', (t) => {
  const dir = tempRepo(t);
  const file = path.join(dir, 'Hindi/library/html/center_headers/header_cec.html');
  fs.appendFileSync(file, '\n');
  const res = spawnSync(process.execPath, [SCRIPT, '--root', dir, '--check'], {
    encoding: 'utf8',
    env: { ...process.env, GITHUB_ACTIONS: 'true' },
  });
  assert.equal(res.status, 1);
  assert.match(res.stdout, /^::error file=Hindi\/library\/html\/center_headers\/header_cec\.html::.*headers\//m);
});

test('--check flags a header file added by hand instead of through the data', (t) => {
  const dir = tempRepo(t);
  fs.copyFileSync(
    path.join(dir, 'library/html/center_headers/header_cra.html'),
    path.join(dir, 'library/html/center_headers/header_new.html'),
  );
  const res = runCli(dir, '--check');
  assert.equal(res.status, 1);
  assert.match(res.stderr, /header_new\.html: not generated from headers\//);
});

test('escapeHtml escapes markup but keeps a bare "& " as the existing files do', () => {
  assert.equal(escapeHtml('R&D <Lab> "x"'), 'R&amp;D &lt;Lab&gt; &quot;x&quot;');
  assert.equal(escapeHtml('SPONSORED RESEARCH & INDUSTRIAL CONSULTANCY'), 'SPONSORED RESEARCH & INDUSTRIAL CONSULTANCY');
  assert.equal(escapeHtml('A &amp; B'), 'A &amp;amp; B');
  assert.equal(escapeHtml('ends with &'), 'ends with &');
});

test('names with & and < are escaped in the generated fragment', (t) => {
  const dir = tempRepo(t);
  editJson(path.join(dir, 'headers/data/centres.json'), (d) => {
    d.rnd = { en: { name: 'R&D <CELL> & LABS', url: 'https://iitr.ac.in/?a=1&b=2' } };
  });
  const out = renderAll(dir).find((r) => r.out === 'library/html/center_headers/header_rnd.html');
  assert.ok(out, 'header_rnd.html was not rendered');
  assert.match(out.content, /R&amp;D &lt;CELL&gt; & LABS/);
  assert.match(out.content, /href="https:\/\/iitr\.ac\.in\/\?a=1&amp;b=2"/);
  assert.doesNotMatch(out.content, /<CELL>/);
});

test('legacy whitespace overrides cannot change content', (t) => {
  const dir = tempRepo(t);
  editJson(path.join(dir, 'headers/legacy-format.json'), (f) => {
    f.files['library/html/department_headers/header_cse.html'] = { whitespace: [['COMPUTER', 'COMPUTING']] };
  });
  assert.throws(() => renderAll(dir), /may only change whitespace/);
});

test('render handles sections, inverted sections and indented partials', () => {
  const item = compile('{{#list}}\n<li>{{v}}{{#on}}!{{/on}}{{^on}}?{{/on}}</li>\n{{/list}}\n');
  const out = render('<ul>\n  {{> item}}\n</ul>\n', { on: true, list: [{ v: 1 }, { v: 2 }] }, { item });
  assert.equal(out, '<ul>\n  <li>1!</li>\n  <li>2!</li>\n</ul>\n');
  assert.equal(render('{{^on}}off{{/on}}', { on: false }), 'off');
  assert.throws(() => render('{{missing}}', {}), /no value for \{\{missing\}\}/);
});
