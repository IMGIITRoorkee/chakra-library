import { chromium } from 'playwright';
import { startServer } from '../../scripts/dev-server.mjs';

const PRODUCTION_HOSTS = new Set(['cmsredesign.channeli.in', 'localhost:5500', '127.0.0.1:5500']);
const START = new Date('2026-01-15T10:00:00+05:30').getTime();

export const PHONE = { width: 390, height: 844 };
export const LAPTOP = { width: 1440, height: 900 };

// Starts the dev server and Chromium once for a test file.
export async function launch() {
  const server = await startServer({ port: 0 });
  const browser = await chromium.launch();
  const local = new URL(server.url);

  // The library's own URLs come from this checkout. Every other host is blocked so runs never depend on the network.
  async function route(request) {
    const url = new URL(request.request().url());
    if (url.host === local.host) return request.continue();
    if (PRODUCTION_HOSTS.has(url.host)) {
      return request.fulfill({ response: await request.fetch({ url: `${server.url}${url.pathname}${url.search}` }) });
    }
    return request.abort('blockedbyclient');
  }

  // Opens a gallery page and runs `use` on it. Any uncaught page error fails the test, except the ones listed in `allow`.
  // With `clock`, page timers stand still until the test advances them with page.clock.runFor().
  async function withPage(name, { size = LAPTOP, phone = false, clock = false, allow = [] } = {}, use) {
    const context = await browser.newContext({
      viewport: size,
      hasTouch: phone,
      isMobile: phone,
      colorScheme: 'light',
      reducedMotion: 'no-preference',
      serviceWorkers: 'block',
    });
    try {
      await context.route('**/*', (request) => route(request).catch(() => request.abort().catch(() => {})));
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      if (clock) {
        await page.clock.install({ time: START });
        await page.clock.pauseAt(START + 1000);
      }
      await page.goto(`${server.url}/test/components/${name}.html`, { waitUntil: 'load' });
      await use(page);
      const unexpected = errors.filter((message) => !allow.includes(message));
      if (unexpected.length) throw new Error(`${name}.html threw in the page: ${unexpected.join('; ')}`);
    } finally {
      await context.close();
    }
  }

  return { withPage, close: async () => { await browser.close(); await server.close(); } };
}
