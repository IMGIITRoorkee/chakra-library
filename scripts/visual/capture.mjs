import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { AxeBuilder } from '@axe-core/playwright';
import { startServer } from '../dev-server.mjs';
import { AXE_TAGS } from './axe-baseline.mjs';

const FIXED_TIME = new Date('2026-01-15T10:00:00+05:30').getTime();
const PROD_HOSTS = new Set(['cmsredesign.channeli.in', 'localhost:5500']);
const ALLOWED_HOSTS = new Set(['fonts.googleapis.com', 'fonts.gstatic.com']);

// Stands in for blocked remote images so layouts keep a real image box.
const PLACEHOLDER_IMAGE = '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800">'
  + '<rect width="1200" height="800" fill="#c9ced6"/><path d="M0 0L1200 800M1200 0L0 800" stroke="#aab1bc" stroke-width="6"/></svg>';

// Seeded so components that make random ids render the same on every run.
const SEED_RANDOM = `(() => {
  let s = 0x2f6b3c1d;
  Math.random = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
})();`;

// Full-page capture briefly resizes the viewport; scripts reacting to that would change the page mid-capture.
const HOLD_LAYOUT_EVENTS = `(() => {
  let held = false;
  Object.defineProperty(window, '__holdLayoutEvents', { value: () => { held = true; } });
  const stop = (event) => { if (held) event.stopImmediatePropagation(); };
  window.addEventListener('resize', stop, true);
  const matchMedia = window.matchMedia;
  window.matchMedia = function (query) {
    const list = matchMedia.call(window, query);
    list.addEventListener('change', stop, true);
    return list;
  };
})();`;

const FREEZE_CSS = `*, *::before, *::after {
  animation-delay: 0s !important; animation-duration: 0s !important;
  transition-duration: 0s !important; transition-delay: 0s !important;
  caret-color: transparent !important; scroll-behavior: auto !important;
}`;

function withTimeout(promise, ms) {
  let timer;
  const expire = new Promise((resolve) => { timer = setTimeout(resolve, ms); });
  return Promise.race([promise.catch(() => {}), expire]).finally(() => clearTimeout(timer));
}

// fonts.ready can resolve before layout has asked for a face, so wait until it stays settled.
async function waitForFonts(page) {
  const deadline = Date.now() + 15000;
  let quiet = 0;
  while (quiet < 3 && Date.now() < deadline) {
    const status = await withTimeout(page.evaluate(() => {
      void document.body?.offsetHeight;
      return document.fonts.ready.then(() => document.fonts.status);
    }), 5000);
    quiet = status === 'loaded' ? quiet + 1 : 0;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

// The page clock is paused, so every wait here is bounded from the Node side.
async function settle(page) {
  await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
  await waitForFonts(page);
  await page.addStyleTag({ content: FREEZE_CSS }).catch(() => {});
  await page.clock.runFor(1000);
  await withTimeout(page.evaluate(() => Promise.all([...document.images].map((img) => {
    img.loading = 'eager';
    if (img.complete) return null;
    return new Promise((resolve) => {
      img.addEventListener('load', resolve, { once: true });
      img.addEventListener('error', resolve, { once: true });
    });
  }))), 10000);
  await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
}

function simplifyViolations(violations) {
  return violations.map((v) => ({
    id: v.id,
    impact: v.impact ?? null,
    help: v.help,
    helpUrl: v.helpUrl,
    targets: v.nodes.map((n) => n.target.flat(Infinity).join(' ')).sort(),
  })).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

const FONT_CACHE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../node_modules/.cache/chakra-visual-fonts');
const fontCache = new Map();

async function downloadFont(route, url) {
  const file = path.join(FONT_CACHE_DIR, crypto.createHash('sha256').update(url).digest('hex'));
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'), (k, v) => (k === 'body' ? Buffer.from(v, 'base64') : v));
  } catch {}
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await route.fetch({ timeout: 15000 });
      if (response.status() !== 200) throw new Error(`HTTP ${response.status()}`);
      const entry = { contentType: response.headers()['content-type'] ?? '', body: await response.body() };
      await fs.mkdir(FONT_CACHE_DIR, { recursive: true });
      await fs.writeFile(file, JSON.stringify({ ...entry, body: entry.body.toString('base64') }));
      return entry;
    } catch (err) {
      if (attempt === 3) throw err;
    }
  }
}

// A font that fails to download once would change every page's text, so fonts are fetched once, retried and kept on disk.
async function fulfilFont(route) {
  const url = route.request().url();
  if (!fontCache.has(url)) {
    const pending = downloadFont(route, url);
    fontCache.set(url, pending);
    pending.catch(() => fontCache.delete(url));
  }
  const { contentType, body } = await fontCache.get(url);
  return route.fulfill({ status: 200, contentType, body, headers: { 'access-control-allow-origin': '*' } });
}

// Production library URLs are served from the checkout; other hosts are blocked so runs repeat exactly.
async function handleRoute(route, serverUrl, localHost, blocked, broken) {
  const url = new URL(route.request().url());
  const isImage = route.request().resourceType() === 'image';
  const placeholder = () => route.fulfill({ status: 200, contentType: 'image/svg+xml', body: PLACEHOLDER_IMAGE });
  if (ALLOWED_HOSTS.has(url.host)) return fulfilFont(route);
  if (url.host === localHost || PROD_HOSTS.has(url.host)) {
    const response = await route.fetch({ url: `${serverUrl}${url.pathname}${url.search}` });
    // Broken images render differently depending on when the error lands, so they get the placeholder too.
    if (isImage && response.status() >= 400) {
      broken.add(`${response.status()} ${url.pathname}`);
      return placeholder();
    }
    if (response.status() >= 400) broken.add(`${response.status()} ${url.pathname}`);
    return route.fulfill({ response });
  }
  blocked.set(url.host, (blocked.get(url.host) ?? 0) + 1);
  return isImage ? placeholder() : route.abort('blockedbyclient');
}

// Activates dark mode the same way a visitor does (contrast_dark() from color_change.js),
// falling back to adding the `dark` body class and calling loadIcons() when that script is absent.
async function enableDarkMode(page) {
  await page.evaluate(() => {
    if (typeof window.contrast_dark === 'function') {
      try {
        window.contrast_dark();
        return;
      } catch {
        // Fall through when a page loads color_change.js without loadIcons().
      }
    }
    document.body?.classList.remove('light');
    document.body?.classList.add('dark');
    if (typeof window.loadIcons === 'function') window.loadIcons();
  });
}

async function captureOne(browser, server, task, outDir, blocked) {
  const { page: name, width, theme = 'light', variant = theme === 'dark' ? `${width}-dark` : String(width), withAxe } = task;
  const context = await browser.newContext({
    viewport: { width, height: 900 },
    deviceScaleFactor: 1,
    locale: 'en-US',
    timezoneId: 'Asia/Kolkata',
    colorScheme: 'light',
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  });
  const local = new URL(server.url);
  await context.addInitScript(SEED_RANDOM);
  await context.addInitScript(HOLD_LAYOUT_EVENTS);
  const broken = new Set();
  let recordTo = broken;
  await context.route('**/*', (route) => handleRoute(route, server.url, local.host, blocked, recordTo).catch(() => route.abort().catch(() => {})));
  const page = await context.newPage();
  const result = { page: name, width, theme, variant };
  try {
    await page.clock.install({ time: FIXED_TIME });
    await page.clock.pauseAt(FIXED_TIME + 60000);
    await page.goto(`${server.url}/test/components/${name}.html`, { waitUntil: 'load', timeout: 30000 });
    await settle(page);
    if (theme === 'dark') {
      await enableDarkMode(page);
      await settle(page);
    }
    const file = path.join(outDir, name, `${variant}.png`);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await page.evaluate(() => window.__holdLayoutEvents());
    await page.screenshot({ path: file, fullPage: true, animations: 'disabled', caret: 'hide', timeout: 30000 });
    if (withAxe) {
      // axe schedules its own timers, so the clock must run; stop page timers first so carousels hold still.
      await page.evaluate(() => {
        const last = setTimeout(() => {}, 0);
        for (let id = Math.max(1, last - 100000); id <= last; id++) { clearTimeout(id); clearInterval(id); }
      });
      await page.clock.resume();
      // axe fetches the stylesheets again and resolves nested @imports against the page, so its 404s aren't the page's.
      recordTo = new Set();
      const axe = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
      result.violations = simplifyViolations(axe.violations);
    }
  } catch (err) {
    result.error = String(err?.message ?? err).split('\n')[0];
  } finally {
    await context.close();
  }
  if (broken.size) result.broken = [...broken].sort();
  return result;
}

export async function capture({ root, pages, widths, darkWidths = [], axeWidth, darkAxeWidth = null, outDir, jobs, log = console.log }) {
  const server = await startServer({ port: 0, root });
  const browser = await chromium.launch();
  const blocked = new Map();
  const tasks = pages.flatMap((page) => [
    ...widths.map((width) => ({ page, width, theme: 'light', variant: String(width), withAxe: width === axeWidth })),
    ...darkWidths.map((width) => ({ page, width, theme: 'dark', variant: `${width}-dark`, withAxe: width === darkAxeWidth })),
  ]);
  const results = [];
  let next = 0;
  let done = 0;
  const worker = async () => {
    while (next < tasks.length) {
      const task = tasks[next++];
      const result = await captureOne(browser, server, task, outDir, blocked);
      results.push(result);
      done += 1;
      if (result.error) log(`  ${task.page} @${task.variant}: ${result.error}`);
      if (done % 25 === 0 || done === tasks.length) log(`  ${done}/${tasks.length} screenshots`);
    }
  };
  try {
    await Promise.all(Array.from({ length: Math.max(1, jobs) }, worker));
  } finally {
    await browser.close();
    await server.close();
  }
  return { results, blocked: Object.fromEntries([...blocked].sort(([a], [b]) => (a < b ? -1 : 1))) };
}
