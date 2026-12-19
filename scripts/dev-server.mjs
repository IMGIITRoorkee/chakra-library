#!/usr/bin/env node
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { contentType } from './lib/mime.mjs';
import { isRewritable, rewriteOrigins } from './lib/rewrite.mjs';
import {
  PREVIEW_PREFIX,
  fragmentIndexHtml,
  fragmentPreviewHtml,
  isFragmentPath,
  listFragments,
} from './lib/fragments.mjs';

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const GALLERY_PATH = '/test/index.html';

const HOST_HEADER = /^(?:[a-z0-9.-]+|\[[0-9a-f:.]+\])(?::\d{1,5})?$/i;

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Returns the repo-relative path a request may read, or throws an HttpError.
export function resolveRequestPath(root, rawUrl) {
  const rawPath = rawUrl.split(/[?#]/, 1)[0];
  if (!rawPath.startsWith('/')) throw new HttpError(400, 'Bad request');
  let decoded;
  try {
    decoded = decodeURIComponent(rawPath);
  } catch {
    throw new HttpError(400, 'Bad request');
  }
  if (decoded.includes('\0')) throw new HttpError(400, 'Bad request');
  const segments = decoded.split(/[\\/]+/);
  if (segments.some((s) => s === '..')) throw new HttpError(403, 'Forbidden');
  if (segments.some((s) => s.startsWith('.') && s !== '.')) throw new HttpError(404, 'Not found');
  const absolute = path.resolve(root, `.${path.sep}${segments.join(path.sep)}`);
  if (absolute !== root && !absolute.startsWith(root + path.sep)) {
    throw new HttpError(403, 'Forbidden');
  }
  return {
    absolute,
    relative: path.relative(root, absolute).split(path.sep).join('/'),
    trailingSlash: decoded.endsWith('/'),
  };
}

function send(res, status, headers, body, method) {
  const payload = typeof body === 'string' ? Buffer.from(body) : body;
  res.writeHead(status, {
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Content-Length': payload ? payload.length : 0,
    ...headers,
  });
  res.end(method === 'HEAD' ? undefined : payload);
}

function sendText(res, status, message, method) {
  send(res, status, { 'Content-Type': 'text/plain; charset=utf-8' }, `${message}\n`, method);
}

function redirect(res, status, location, method) {
  send(res, status, { Location: location, 'Content-Type': 'text/plain; charset=utf-8' }, `Redirecting to ${location}\n`, method);
}

async function statOrNull(file) {
  try {
    return await stat(file);
  } catch (err) {
    if (err.code === 'ENOENT' || err.code === 'ENOTDIR') return null;
    throw err;
  }
}

async function handlePreview(root, rel, origin) {
  const inner = rel.slice(PREVIEW_PREFIX.length + 1);
  if (inner === '' || inner === 'index.html') {
    return rewriteOrigins(fragmentIndexHtml(await listFragments(root)), origin);
  }
  if (!isFragmentPath(inner)) return null;
  const file = path.join(root, ...inner.split('/'));
  const info = await statOrNull(file);
  if (!info?.isFile()) return null;
  const fragment = await readFile(file, 'utf8');
  return rewriteOrigins(fragmentPreviewHtml(inner, fragment), origin);
}

async function serveFile(res, file, size, origin, method) {
  const type = contentType(file);
  if (isRewritable(file)) {
    const body = rewriteOrigins(await readFile(file, 'utf8'), origin);
    send(res, 200, { 'Content-Type': type }, body, method);
    return;
  }
  res.writeHead(200, {
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Content-Type': type,
    'Content-Length': size,
  });
  if (method === 'HEAD') {
    res.end();
    return;
  }
  const stream = createReadStream(file);
  stream.on('error', () => res.destroy());
  stream.pipe(res);
}

function requestOrigin(req, fallback) {
  const host = req.headers.host;
  return host && HOST_HEADER.test(host) ? `http://${host}` : fallback;
}

function createHandler(root, getFallbackOrigin) {
  return async (req, res) => {
    const method = req.method;
    try {
      if (method !== 'GET' && method !== 'HEAD') {
        send(res, 405, { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' }, 'Method not allowed\n', method);
        return;
      }
      const target = resolveRequestPath(root, req.url ?? '/');
      const origin = requestOrigin(req, getFallbackOrigin());

      if (target.relative === '') {
        redirect(res, 302, GALLERY_PATH, method);
        return;
      }
      if (target.relative === PREVIEW_PREFIX || target.relative.startsWith(`${PREVIEW_PREFIX}/`)) {
        if (target.relative === PREVIEW_PREFIX && !target.trailingSlash) {
          redirect(res, 301, `/${PREVIEW_PREFIX}/`, method);
          return;
        }
        const rel = target.trailingSlash ? `${target.relative}/` : target.relative;
        const page = await handlePreview(root, rel, origin);
        if (page === null) sendText(res, 404, 'Not found', method);
        else send(res, 200, { 'Content-Type': 'text/html; charset=utf-8' }, page, method);
        return;
      }

      let file = target.absolute;
      let info = await statOrNull(file);
      if (info?.isDirectory()) {
        if (!target.trailingSlash) {
          redirect(res, 301, `/${target.relative}/`, method);
          return;
        }
        file = path.join(file, 'index.html');
        info = await statOrNull(file);
      }
      if (!info?.isFile()) {
        sendText(res, 404, 'Not found', method);
        return;
      }
      await serveFile(res, file, info.size, origin, method);
    } catch (err) {
      if (err instanceof HttpError) {
        sendText(res, err.status, err.message, method);
        return;
      }
      console.error(err);
      if (!res.headersSent) sendText(res, 500, 'Internal server error', method);
      else res.destroy();
    }
  };
}

function displayHost(host) {
  if (host === '0.0.0.0' || host === '::' || host === '') return '127.0.0.1';
  return host.includes(':') ? `[${host}]` : host;
}

export async function startServer({ port = 8080, root = REPO_ROOT, host = '127.0.0.1' } = {}) {
  const resolvedRoot = path.resolve(root);
  let url = '';
  const server = createServer(createHandler(resolvedRoot, () => url));
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      server.off('error', reject);
      resolve();
    });
  });
  url = `http://${displayHost(host)}:${server.address().port}`;
  const close = () =>
    new Promise((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
      server.closeAllConnections();
    });
  return { url, close, server };
}

function parseArgs(argv, env) {
  const options = { port: env.PORT ? Number(env.PORT) : 8080, host: env.HOST || '127.0.0.1' };
  for (let i = 0; i < argv.length; i++) {
    const [flag, inline] = argv[i].split('=', 2);
    const value = () => inline ?? argv[++i];
    if (flag === '--port' || flag === '-p') options.port = Number(value());
    else if (flag === '--host') options.host = value();
    else if (flag === '--help' || flag === '-h') options.help = true;
    else throw new Error(`Unknown option: ${argv[i]}`);
  }
  if (!Number.isInteger(options.port) || options.port < 0 || options.port > 65535) {
    throw new Error('Port must be a whole number between 0 and 65535');
  }
  return options;
}

async function main() {
  let options;
  try {
    options = parseArgs(process.argv.slice(2), process.env);
  } catch (err) {
    console.error(err.message);
    process.exit(2);
  }
  if (options.help) {
    console.log('Usage: npm run dev -- [--port 8080] [--host 127.0.0.1]\nPORT and HOST environment variables also work.');
    return;
  }
  let server;
  try {
    server = await startServer({ port: options.port, host: options.host });
  } catch (err) {
    if (err.code === 'EADDRINUSE') {
      console.error(`Port ${options.port} is already in use. Try: npm run dev -- --port ${options.port + 1}`);
      process.exit(1);
    }
    throw err;
  }
  console.log(`Component gallery:  ${server.url}${GALLERY_PATH}`);
  console.log(`Header fragments:   ${server.url}/${PREVIEW_PREFIX}/`);
  console.log('Links to cmsredesign.channeli.in are served from this checkout. Press Ctrl+C to stop.');
  const stop = () => server.close().then(() => process.exit(0));
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main();
}
