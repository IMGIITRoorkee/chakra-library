import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  isRewritable,
  normaliseBase,
  rewriteForBase,
  rewriteOrigins,
  rewriteRootRelative,
} from '../../scripts/lib/rewrite.mjs';

const ORIGIN = 'http://127.0.0.1:8080';

test('rewrites https URLs with a path', () => {
  assert.equal(
    rewriteOrigins('<link href="https://cmsredesign.channeli.in/library/css/index.css">', ORIGIN),
    '<link href="http://127.0.0.1:8080/library/css/index.css">',
  );
});

test('keeps the trailing slash JavaScript concatenates onto', () => {
  assert.equal(
    rewriteOrigins("var src = 'https://cmsredesign.channeli.in/'", ORIGIN),
    "var src = 'http://127.0.0.1:8080/'",
  );
  assert.equal(rewriteOrigins("var src = 'https://cmsredesign.channeli.in/'", '/'), "var src = '/'");
});

test('adds a slash when the bare origin is used', () => {
  assert.equal(rewriteOrigins('href="https://cmsredesign.channeli.in"', ORIGIN), 'href="http://127.0.0.1:8080/"');
  assert.equal(rewriteOrigins('href="https://cmsredesign.channeli.in"', '/'), 'href="/"');
  assert.equal(rewriteOrigins('href="https://cmsredesign.channeli.in?x=1"', '/sub/'), 'href="/sub/?x=1"');
});

test('rewrites http, protocol-relative and CSS url() forms', () => {
  assert.equal(rewriteOrigins('src="http://cmsredesign.channeli.in/a.js"', '/'), 'src="/a.js"');
  assert.equal(rewriteOrigins('src="//cmsredesign.channeli.in/a.js"', '/'), 'src="/a.js"');
  assert.equal(
    rewriteOrigins("src: url('https://cmsredesign.channeli.in/library/f.woff')", '/g/'),
    "src: url('/g/library/f.woff')",
  );
  assert.equal(rewriteOrigins('url(//cmsredesign.channeli.in/x.png)', '/'), 'url(/x.png)');
});

test('is case-insensitive and rewrites every occurrence', () => {
  const input = 'HTTPS://CMSREDESIGN.CHANNELI.IN/a https://cmsredesign.channeli.in/b';
  assert.equal(rewriteOrigins(input, '/'), '/a /b');
});

test('rewrites the Live Server origin old test pages hard-code', () => {
  assert.equal(rewriteOrigins('href="http://localhost:5500/library/css/index.css"', '/'), 'href="/library/css/index.css"');
  assert.equal(rewriteOrigins('href="http://127.0.0.1:5500/x"', '/'), 'href="/x"');
  assert.equal(rewriteOrigins('href="http://localhost:3000/x"', '/'), 'href="http://localhost:3000/x"');
});

test('leaves look-alike hosts and other schemes alone', () => {
  const untouched = [
    'https://cmsredesign.channeli.in.evil.example/x',
    'https://cmsredesign.channeli.info/x',
    'https://cmsredesign.channeli.in-x.example/x',
    'https://notcmsredesign.channeli.in/x',
    'https://elastic.channeli.in/x',
    'https://iitr.ac.in/',
    'ftp://cmsredesign.channeli.in/x',
    'https://cmsredesign.channeli.in:8443/x',
  ];
  for (const url of untouched) assert.equal(rewriteOrigins(url, '/'), url, url);
});

test('stops before sentence punctuation', () => {
  assert.equal(rewriteOrigins('see https://cmsredesign.channeli.in.', '/x/'), 'see /x/.');
});

test('works when called repeatedly (global regex state is reset)', () => {
  for (let i = 0; i < 3; i++) {
    assert.equal(rewriteOrigins('https://cmsredesign.channeli.in/a', '/'), '/a');
  }
});

test('custom host list replaces the default one', () => {
  assert.equal(
    rewriteOrigins('https://cmsredesign.channeli.in/a https://example.test/b', '/', { hosts: ['example.test'] }),
    'https://cmsredesign.channeli.in/a /b',
  );
});

test('normaliseBase strips trailing slashes and rejects empty input', () => {
  assert.equal(normaliseBase('/'), '');
  assert.equal(normaliseBase('/chakra-library/'), '/chakra-library');
  assert.equal(normaliseBase('http://127.0.0.1:1/'), 'http://127.0.0.1:1');
  assert.throws(() => normaliseBase(''), TypeError);
  assert.throws(() => normaliseBase(undefined), TypeError);
});

test('rewriteRootRelative prefixes only repo directories', () => {
  const html = [
    '<link href="/library/css/index.css">',
    "<img src='/Hindi/library/a.svg'>",
    '<a href="/test/index.html">',
    '<a href="/institute/pages/about.html">',
    'url(/library/assets/x.png)',
    'url("/library/assets/y.png")',
    '<a href="//cdn.example/library/x">',
  ].join('\n');
  assert.equal(
    rewriteRootRelative(html, '/chakra-library/'),
    [
      '<link href="/chakra-library/library/css/index.css">',
      "<img src='/chakra-library/Hindi/library/a.svg'>",
      '<a href="/chakra-library/test/index.html">',
      '<a href="/institute/pages/about.html">',
      'url(/chakra-library/library/assets/x.png)',
      'url("/chakra-library/library/assets/y.png")',
      '<a href="//cdn.example/library/x">',
    ].join('\n'),
  );
  assert.equal(rewriteRootRelative(html, '/'), html);
});

test('rewriteForBase does not prefix twice when the base looks like a repo directory', () => {
  assert.equal(
    rewriteForBase('<script src="https://cmsredesign.channeli.in/library/a.js"></script>', '/library/'),
    '<script src="/library/library/a.js"></script>',
  );
  assert.equal(rewriteForBase('<link href="/library/a.css">', '/library/'), '<link href="/library/library/a.css">');
});

test('isRewritable covers text formats only', () => {
  for (const f of ['a.html', 'a.HTM', 'b.css', 'c.js', 'd.mjs', 'e.svg', 'f.json', 'g.xml']) {
    assert.ok(isRewritable(f), f);
  }
  for (const f of ['a.png', 'b.woff', 'c.eot', 'd.jpg', 'e.md', 'noext']) {
    assert.ok(!isRewritable(f), f);
  }
});
