import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const SOURCE = readFileSync(
  new URL('../../library/javascript/components/search_function.js', import.meta.url),
  'utf8'
);
const DEFAULT_ENDPOINT = 'https://elastic.channeli.in/xmlpages-000001/_search';

function fakeElement() {
  return {
    style: {},
    attributes: {},
    innerHTML: '',
    listeners: {},
    classList: { add() {}, remove() {} },
    setAttribute(name, value) { this.attributes[name] = String(value); },
    getAttribute(name) { return this.attributes[name] ?? null; },
    removeAttribute(name) { delete this.attributes[name]; },
    addEventListener(type, handler) { this.listeners[type] = handler; },
    appendChild() {},
    remove() {},
  };
}

// Runs search_function.js as the browser would and answers its fetch with `hits`.
function loadSearch({ hits = [], globals = {} } = {}) {
  const input = fakeElement();
  const appended = [];
  const requests = [];
  const byId = { 'search-input': input };
  const document = {
    baseURI: 'https://iitr.ac.in/departments/page.html',
    body: { appendChild: (el) => appended.push(el), style: {} },
    getElementById: (id) => (id in byId ? byId[id] : id === 'search-modal' ? null : fakeElement()),
    getElementsByClassName: () => [{ getBoundingClientRect: () => ({ bottom: 120 }) }],
    querySelectorAll: () => [],
    createElement: () => fakeElement(),
  };
  const response = { hits: { total: { value: hits.length }, hits: hits.map((h) => ({ _source: h })) } };
  let settle;
  const done = new Promise((resolve) => { settle = resolve; });
  const fetch = (url, options) => {
    requests.push({ url, options });
    return Promise.resolve({
      json: () => {
        setTimeout(settle, 0);
        return Promise.resolve(response);
      },
    });
  };
  const context = { document, fetch, URL, Headers, crypto: globalThis.crypto, console, setTimeout, ...globals };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(SOURCE, context, { filename: 'search_function.js' });

  const run = async (words) => {
    input.listeners.keydown({ key: 'Enter', target: { value: words } });
    await done;
    const results = appended.find((el) => el.attributes.id === 'results-list');
    return { html: results ? results.innerHTML : '', request: requests[0] };
  };
  return { run, context };
}

const MALICIOUS_HITS = [
  {
    title: '<img src=x onerror="window.pwned=1">',
    description: '<script>window.pwned=2</script>',
    page_link: 'javascript:window.pwned=3',
  },
  {
    title: 'Quote breakout',
    description: 'ok',
    page_link: 'https://iitr.ac.in/a" onmouseover="window.pwned=4',
  },
  { title: 'Spaced javascript', description: 'ok', page_link: '  JaVa\tScRiPt:alert(1)' },
  { title: 'Data URL', description: 'ok', page_link: 'data:text/html,<script>alert(1)</script>' },
  { title: 'Library', description: 'Central Library', page_link: 'https://iitr.ac.in/Library.html' },
  { title: 'Relative', description: 'ok', page_link: '/institute/pages/Relative.html' },
];

function hrefs(html) {
  return [...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1]);
}

test('escapes Elasticsearch fields and the visitor query', async () => {
  const { run } = loadSearch({ hits: MALICIOUS_HITS });
  const { html } = await run('<script>window.pwned=5</script>');

  assert.doesNotMatch(html, /<script/i);
  assert.doesNotMatch(html, /<img/i);
  assert.match(html, /&lt;img src=x onerror=&quot;window\.pwned=1&quot;&gt;/);
  assert.match(html, /&lt;script&gt;window\.pwned=2&lt;\/script&gt;/);
  assert.match(html, /Showing search results for <span[^>]*>&lt;script&gt;window\.pwned=5&lt;\/script&gt;<\/span>/);
  assert.doesNotMatch(html, /onmouseover="/);
});

test('only http(s) result links survive', async () => {
  const { run } = loadSearch({ hits: MALICIOUS_HITS });
  const { html } = await run('library');

  assert.deepEqual(hrefs(html), [
    '#',
    'https://iitr.ac.in/a%22%20onmouseover=%22window.pwned=4',
    '#',
    '#',
    'https://iitr.ac.in/Library.html',
    'https://iitr.ac.in/institute/pages/Relative.html',
  ]);
});

test('keeps the result markup the page CSS expects', async () => {
  const { run } = loadSearch({ hits: MALICIOUS_HITS.slice(4) });
  const { html } = await run('library');

  assert.equal((html.match(/class="publicationListItem"/g) || []).length, 2);
  assert.match(html, /<div class="ui intro-text">Library<\/div>/);
  assert.match(html, /class="ui button" target='_blank'>View<\/a>/);
  assert.match(html, /id="pagination-numbers"/);
});

test('sends a cookie-less simple_query_string request', async () => {
  const { run } = loadSearch({ hits: MALICIOUS_HITS.slice(4) });
  const { request } = await run('library AND (title:*');
  const body = JSON.parse(request.options.body);

  assert.equal(request.url, DEFAULT_ENDPOINT);
  assert.equal(request.options.method, 'POST');
  assert.equal(request.options.credentials, 'omit');
  assert.deepEqual(Object.keys(request.options.headers).sort(), ['Accept', 'Content-Type']);
  assert.equal(body.query.query_string, undefined);
  assert.deepEqual(body.query.simple_query_string, {
    fields: ['search_keywords'],
    query: 'library AND (title:*',
  });
  assert.equal(body.size, 10);
  assert.equal(body.from, 0);
});

test('caps the query at 200 characters', async () => {
  const { run } = loadSearch();
  const { request, html } = await run('a'.repeat(5000));

  assert.equal(JSON.parse(request.options.body).query.simple_query_string.query.length, 200);
  assert.match(html, /No search results/);
});

test('honours a string CHAKRA_SEARCH_ENDPOINT override', async () => {
  const { run } = loadSearch({ globals: { CHAKRA_SEARCH_ENDPOINT: '/api/search' } });
  const { request } = await run('library');
  assert.equal(request.url, '/api/search');
});

test('ignores a clobbered CHAKRA_SEARCH_ENDPOINT element', async () => {
  const clobbered = { href: 'https://evil.example/', toString: () => 'https://evil.example/' };
  const { run } = loadSearch({ globals: { CHAKRA_SEARCH_ENDPOINT: clobbered } });
  const { request } = await run('library');
  assert.equal(request.url, DEFAULT_ENDPOINT);
});

test('script can be loaded twice, as search.js does on each open', () => {
  const { context } = loadSearch();
  assert.doesNotThrow(() => vm.runInContext(SOURCE, context));
});
