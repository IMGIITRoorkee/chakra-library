import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { resolveRequestPath, startServer } from '../../scripts/dev-server.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

let server;

before(async () => {
  server = await startServer({ port: 0, root: ROOT });
});

after(async () => {
  await server?.close();
});

// fetch() normalises "/../", so raw requests are needed to send hostile paths unchanged.
function rawRequest(rawPath, { method = 'GET', headers = {} } = {}) {
  const { hostname, port } = new URL(server.url);
  return new Promise((resolve, reject) => {
    const req = http.request({ hostname, port, path: rawPath, method, headers }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString() }));
    });
    req.on('error', reject);
    req.end();
  });
}

test('startServer on port 0 reports the real port', () => {
  assert.match(server.url, /^http:\/\/127\.0\.0\.1:\d+$/);
  assert.notEqual(new URL(server.url).port, '0');
});

test('/ redirects to the gallery index', async () => {
  const res = await fetch(`${server.url}/`, { redirect: 'manual' });
  assert.equal(res.status, 302);
  assert.equal(res.headers.get('location'), '/test/index.html');
  assert.equal(res.headers.get('cache-control'), 'no-store');
});

test('gallery index is served as HTML', async () => {
  const res = await fetch(`${server.url}/test/index.html`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'text/html; charset=utf-8');
  assert.match(await res.text(), /components\/header\.html/);
});

test('test pages point at this server instead of production', async () => {
  for (const page of ['header.html', 'menu.html', 'search.html', 'department-header.html', 'iitr.html']) {
    const body = await (await fetch(`${server.url}/test/components/${page}`)).text();
    assert.doesNotMatch(body, /cmsredesign\.channeli\.in/, page);
    assert.doesNotMatch(body, /localhost:5500/, page);
  }
  const header = await (await fetch(`${server.url}/test/components/header.html`)).text();
  assert.ok(header.includes(`src="${server.url}/library/javascript/components/header.js`));
});

test('rewrites use the Host the browser asked for', async () => {
  const { port } = new URL(server.url);
  const res = await rawRequest('/test/components/header.html', { headers: { Host: `localhost:${port}` } });
  assert.ok(res.body.includes(`src="http://localhost:${port}/library/javascript/components/header.js`));
  const odd = await rawRequest('/test/components/header.html', { headers: { Host: 'evil"><script>' } });
  assert.ok(odd.body.includes(`src="${server.url}/library/`));
});

test('library JavaScript and CSS are rewritten and typed correctly', async () => {
  const js = await fetch(`${server.url}/library/javascript/components/accordion.js`);
  assert.equal(js.headers.get('content-type'), 'text/javascript; charset=utf-8');
  const jsBody = await js.text();
  assert.doesNotMatch(jsBody, /cmsredesign/);
  assert.ok(jsBody.includes(`'${server.url}/'`));

  const css = await fetch(`${server.url}/library/css/index.css`);
  assert.equal(css.status, 200);
  assert.equal(css.headers.get('content-type'), 'text/css; charset=utf-8');

  const header = await (await fetch(`${server.url}/library/css/components/header.css`)).text();
  assert.ok(header.includes(`url("${server.url}/library/assets/images/IITRLogo-dark.png")`));
});

test('fragments are rewritten too', async () => {
  const res = await fetch(`${server.url}/library/html/header.html`);
  assert.equal(res.status, 200);
  assert.doesNotMatch(await res.text(), /cmsredesign/);
});

test('binary files keep their bytes and type', async () => {
  const res = await fetch(`${server.url}/library/assets/images/IITR_Logo.svg`);
  assert.equal(res.headers.get('content-type'), 'image/svg+xml; charset=utf-8');
  const png = await fetch(`${server.url}/library/assets/images/Indian_Institute_of_Technology_Roorkee_logo%201.png`);
  assert.equal(png.status, 200);
  assert.equal(png.headers.get('content-type'), 'image/png');
  const bytes = new Uint8Array(await png.arrayBuffer());
  assert.deepEqual([...bytes.slice(0, 4)], [0x89, 0x50, 0x4e, 0x47]);
  assert.equal(Number(png.headers.get('content-length')), bytes.length);
});

test('query strings used for cache busting are ignored', async () => {
  const res = await fetch(`${server.url}/library/javascript/components/menu.js?rndstr='22SmQfdqa8'`);
  assert.equal(res.status, 200);
});

test('path traversal is rejected', async () => {
  const attempts = [
    '/../package.json',
    '/test/../../package.json',
    '/%2e%2e/package.json',
    '/%2E%2E/%2e%2e/etc/passwd',
    '/test/%2e%2e%2f%2e%2e%2fetc/passwd',
    '/test/..%5c..%5cpackage.json',
    '/library/..%2f..%2f..%2fetc%2fpasswd',
  ];
  for (const attempt of attempts) {
    const res = await rawRequest(attempt);
    assert.ok([400, 403].includes(res.status), `${attempt} -> ${res.status}`);
    assert.doesNotMatch(res.body, /"name": "chakra-library"|root:/);
  }
});

test('NUL bytes and malformed escapes are rejected', async () => {
  assert.equal((await rawRequest('/test/index.html%00.png')).status, 400);
  assert.equal((await rawRequest('/test/%00')).status, 400);
  assert.equal((await rawRequest('/test/%E0%A4%A')).status, 400);
});

test('dotfiles such as .git are not served', async () => {
  assert.equal((await rawRequest('/.git/HEAD')).status, 404);
  assert.equal((await rawRequest('/.github/workflows/unit-tests.yml')).status, 404);
  assert.equal((await rawRequest('/%2egit/HEAD')).status, 404);
});

test('unknown paths are 404 and other methods are 405', async () => {
  assert.equal((await fetch(`${server.url}/test/components/nope.html`)).status, 404);
  const post = await fetch(`${server.url}/test/index.html`, { method: 'POST', body: 'x' });
  assert.equal(post.status, 405);
  assert.equal(post.headers.get('allow'), 'GET, HEAD');
});

test('HEAD returns headers without a body', async () => {
  const res = await rawRequest('/test/index.html', { method: 'HEAD' });
  assert.equal(res.status, 200);
  assert.equal(res.body, '');
  assert.ok(Number(res.headers['content-length']) > 0);
});

test('directories redirect to a trailing slash and serve index.html', async () => {
  const res = await fetch(`${server.url}/test`, { redirect: 'manual' });
  assert.equal(res.status, 301);
  assert.equal(res.headers.get('location'), '/test/');
  const index = await fetch(`${server.url}/test/`);
  assert.equal(index.status, 200);
  assert.match(await index.text(), /CMS Component Library/);
  assert.equal((await fetch(`${server.url}/library/`)).status, 404);
});

test('fragment previews wrap a header in a page using local assets', async () => {
  const list = await fetch(`${server.url}/preview/`);
  assert.equal(list.status, 200);
  const listBody = await list.text();
  assert.match(listBody, /href="library\/html\/department_headers\/header_ece\.html"/);

  const res = await fetch(`${server.url}/preview/library/html/department_headers/header_ece.html`);
  assert.equal(res.status, 200);
  const body = await res.text();
  assert.match(body, /class="ui header department"/);
  assert.ok(body.includes(`href="${server.url}/library/css/index.css"`));
  assert.ok(body.includes(`src="${server.url}/library/javascript/components/header.js"`));
  assert.doesNotMatch(body, /cmsredesign/);

  assert.equal((await fetch(`${server.url}/preview/library/html/missing.html`)).status, 404);
  assert.equal((await fetch(`${server.url}/preview/package.json`)).status, 404);
  assert.equal((await rawRequest('/preview/../package.json')).status, 403);
});

test('resolveRequestPath keeps results under the root', () => {
  const root = path.resolve('/srv/repo');
  assert.equal(resolveRequestPath(root, '/library/a.css').absolute, path.join(root, 'library', 'a.css'));
  assert.equal(resolveRequestPath(root, '/').relative, '');
  assert.equal(resolveRequestPath(root, '/a%20b.png?x=1#y').relative, 'a b.png');
  assert.throws(() => resolveRequestPath(root, '/../x'), { status: 403 });
  assert.throws(() => resolveRequestPath(root, 'library/a.css'), { status: 400 });
});

test('close() resolves and frees the port', async () => {
  const extra = await startServer({ port: 0, root: ROOT });
  await extra.close();
  await assert.rejects(fetch(`${extra.url}/test/index.html`));
});
