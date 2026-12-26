import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { htmlClasses, cssClasses } from '../../scripts/check-fragment-classes.mjs';

const SCRIPT = fileURLToPath(new URL('../../scripts/check-fragment-classes.mjs', import.meta.url));
const BASELINE = 'scripts/fragment-class-baseline.json';

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'fragment-classes-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const write = (file, contents) => {
    const target = path.join(root, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, contents);
  };
  write('library/html/nested/header.html', '<div class="ui header legacy legacy weatherwidget-io"></div>');
  write('Hindi/library/html/header.html', '<div class="ui header"></div>');
  write('library/css/components/header.css', '.ui.header { color: red; }');
  write(BASELINE, JSON.stringify([['library/html/nested/header.html', 'legacy']]));
  return {
    write,
    run: (...args) => spawnSync(process.execPath, [SCRIPT, '--root', root, ...args], { encoding: 'utf8' }),
    baseline: () => JSON.parse(fs.readFileSync(path.join(root, BASELINE), 'utf8')),
    baselineBytes: () => fs.readFileSync(path.join(root, BASELINE)),
  };
}

test('HTML class attributes support different quoting and ignore comments and attribute values', () => {
  const html = `<!-- <div class="commented"> -->
    <div data-class="no" title="class='also-no' >" CLASS='ui
      header header' classless="no"></div>
    <span class=plain></span>
    <script class="script-hook">const html = '<div class="fake">';</script>`;
  assert.deepEqual([...htmlClasses(html)], ['ui', 'header', 'plain', 'script-hook']);
});

test('HTML character references are decoded before splitting classes', () => {
  const html = `<div class="foo&#32;bar f&#111;o f&#x6F;o hex&#x20;space"></div>
    <div class='tab&Tab;newline&NewLine;numeric&#9;cr&#13;ff&#12;end'></div>
    <div class=unquoted&#32;attribute></div>
    <div class="non&nbsp;breaking numeric&#160;nbsp &#x1F600;
      a&amp;b &AMP; &lt; &gt; &quot; &apos; &amp;#32; literal&"></div>`;
  assert.deepEqual([...htmlClasses(html)], [
    'foo', 'bar', 'hex', 'space', 'tab', 'newline', 'numeric', 'cr', 'ff', 'end',
    'unquoted', 'attribute', 'non\u00a0breaking', 'numeric\u00a0nbsp', '😀',
    'a&b', '&', '<', '>', '"', "'", '&#32;', 'literal&',
  ]);
});

test('HTML ignores raw text and duplicate attributes and preserves non-ASCII whitespace', () => {
  const html = `<div class="first" CLASS="ignored"></div>
    <div class=non\u00a0breaking></div>
    <iframe class="embedded"><div class="fallback"></div></iframe>
    <script class="script"><div class="script-content">`;
  assert.deepEqual([...htmlClasses(html)], ['first', 'non\u00a0breaking', 'embedded', 'script']);
});

test('unsupported or ambiguous class references fail with file and attribute context', () => {
  const file = 'library/html/header.html';
  const references = [
    '&copy;', '&notit;', '&amp', '&#32', '&#x;', '&#xZ;', '&#;', '&#-1;',
    '&#0;', '&#xD800;', '&#1114112;', '&#x80;', '&#1;',
  ];
  for (const reference of references) {
    const value = `foo${reference}bar`;
    assert.throws(() => htmlClasses(`<div class="${value}"></div>`, file), error => {
      assert.ok(error.message.includes(file));
      assert.ok(error.message.includes('class attribute'));
      assert.ok(error.message.includes(JSON.stringify(value)));
      return true;
    });
  }
});

test('CSS classes come from selector preludes, including compound and nested selectors', () => {
  const css = String.raw`
    @import url("theme.fake.css");
    /* .commented {} */
    .ui.header, #id > .link:hover, .outer:is(.inner, .other) {
      content: ".fake { }"; background: url(/assets/.image.png); margin: .5rem;
    }
    @media (min-width: 1px) { .inside[data-value=".no"] .child {} }
    @supports (display: grid) { .grid {} }
    .escaped\:name, .\31 23 {}
    @keyframes spin { 0.5% { opacity: .5; } to { opacity: 1; } }
  `;
  assert.deepEqual([...cssClasses(css)], [
    'ui', 'header', 'link', 'outer', 'inner', 'other', 'inside', 'child', 'grid', 'escaped:name', '123',
  ]);
});

test('existing file/class pairs and documented script hooks pass', t => {
  const repo = fixture(t);
  const result = repo.run();
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /1 baseline entries/);
});

test('decoded classes match CSS and new debt uses the decoded class name', t => {
  const repo = fixture(t);
  repo.write('Hindi/library/html/header.html', '<div class="u&#105;&#32;head&#x65;r"></div>');
  const styled = repo.run();
  assert.equal(styled.status, 0, styled.stderr);
  repo.write('Hindi/library/html/header.html', '<div class="ui&#32;header typo&#45;name"></div>');
  const missing = repo.run();
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /Hindi\/library\/html\/header\.html: unstyled class "typo-name"/);
});

test('an existing class in a different fragment is new debt', t => {
  const repo = fixture(t);
  repo.write('Hindi/library/html/header.html', '<div class="ui header legacy typo typo"></div>');
  const result = repo.run();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Hindi\/library\/html\/header\.html: unstyled class "legacy"/);
  assert.match(result.stderr, /Hindi\/library\/html\/header\.html: unstyled class "typo"/);
  assert.equal(result.stderr.match(/unstyled class "typo"/g).length, 1);
  assert.deepEqual(repo.baseline(), [['library/html/nested/header.html', 'legacy']]);
});

test('pruning removes fixed entries and never adds new debt', t => {
  const repo = fixture(t);
  repo.write('library/css/components/header.css', '.ui.header, .legacy {}');
  const stale = repo.run();
  assert.equal(stale.status, 1);
  assert.match(stale.stdout, /--prune/);
  repo.write('Hindi/library/html/header.html', '<div class="ui header typo"></div>');
  const prune = repo.run('--prune');
  assert.equal(prune.status, 1);
  assert.match(prune.stderr, /Hindi\/library\/html\/header\.html: unstyled class "typo"/);
  assert.match(prune.stdout, /removed from baseline/);
  assert.deepEqual(repo.baseline(), []);
  repo.write('Hindi/library/html/header.html', '<div class="ui header"></div>');
  assert.equal(repo.run().status, 0);
  assert.equal(repo.run('--prune').status, 0);
});

test('extraction errors fail both check and pruning without changing the baseline', t => {
  const repo = fixture(t);
  repo.write('library/css/components/header.css', '.ui.header, .legacy {}');
  repo.write('library/html/unsupported.html', '<div class="ui &copy;"></div>');
  const baseline = repo.baselineBytes();
  for (const args of [[], ['--prune']]) {
    const result = repo.run(...args);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /library\/html\/unsupported\.html: unsupported or ambiguous HTML character reference "&copy;" in class attribute "ui &copy;"/);
    assert.deepEqual(repo.baselineBytes(), baseline);
    assert.doesNotMatch(result.stdout, /removed from baseline/);
  }
});
