import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const SOURCE = readFileSync(
  new URL('../../library/javascript/components/search_function.js', import.meta.url),
  'utf8'
);
const DEFAULT_ENDPOINT = 'https://elastic.channeli.in/xmlpages-000001/_search';

// Exercise the same request and result rendering functions used by the search dialog.
function loadSearch({ hits = [], globals = {} } = {}) {
  const requests = [];
  const document = {
    baseURI: 'https://iitr.ac.in/departments/page.html',
    createElement: () => ({ setAttribute() {}, classList: { add() {} } }),
  };
  const fetch = async (url, options) => {
    requests.push({ url, options });
    return {
      ok: true,
      json: async () => ({ hits: { total: { value: hits.length }, hits: hits.map(h => ({ _source: h })) } }),
    };
  };
  const context = { document, fetch, URL, ...globals };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(SOURCE, context, { filename: 'search_function.js' });

  const run = async (words) => {
    const results = { querySelector: () => ({ appendChild() {} }) };
    const data = await context.searchPages(words, 1);
    context.renderSearchResults(results, words, 1, data);
    return { html: results.innerHTML, request: requests[0] };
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

test('script can be loaded twice', () => {
  const { context } = loadSearch();
  assert.doesNotThrow(() => vm.runInContext(SOURCE, context));
});
