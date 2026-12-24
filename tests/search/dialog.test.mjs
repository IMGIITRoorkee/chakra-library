import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from '../../scripts/dev-server.mjs';

test('search keeps a working exit and ignores late responses', async t => {
  let browser;
  try {
    const { chromium } = await import('playwright');
    browser = await chromium.launch();
  } catch (err) {
    return t.skip(`needs Playwright's Chromium: ${err.message.split('\n')[0]}`);
  }
  t.after(() => browser.close());
  const server = await startServer({ port: 0 });
  t.after(() => server.close());
  const page = await browser.newPage({ viewport: { width: 1440, height: 700 } });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  await page.route(url => url.origin !== server.url, route => route.abort());
  await page.goto(server.url + '/test/components/search.html');
  await page.evaluate(() => {
    document.body.style.overflow = 'auto';
    // Resolve even aborted requests to exercise the response guard.
    window.pending = [];
    window.fetch = (url, { signal }) => new Promise(resolve => {
      window.pending.push({
        signal,
        fail: () => resolve({ ok: false }),
        finish: (hits = [], total = hits.length) => resolve({
          ok: true,
          json: async () => ({ hits: { total: { value: total }, hits } }),
        }),
      });
    });
  });
  const input = page.locator('#search-input');
  const trigger = page.locator('.page-search img');
  const back = page.getByRole('button', { name: 'Go back' });
  const submit = async (words, count) => {
    await input.fill(words);
    await input.press('Enter');
    await page.waitForFunction(n => window.pending.length === n, count);
  };
  const checkClosed = async () => {
    assert.equal(await page.locator('#search-modal').count(), 0);
    assert.equal(await page.evaluate(() => document.body.style.overflow), 'auto');
    assert.ok(await trigger.evaluate(el => el === document.activeElement));
  };

  await trigger.press('Enter');
  await page.keyboard.press('Escape');
  await checkClosed();
  await trigger.click();
  await submit('no matches', 1);
  await page.evaluate(() => window.pending[0].finish());
  await page.getByText('No search results').waitFor();
  await page.keyboard.press('Escape');
  await checkClosed();

  await trigger.press('Space');
  await submit('slow', 2);
  await back.press('Enter');
  await checkClosed();
  await trigger.click();
  await input.fill('new query');
  assert.ok(await page.evaluate(() => window.pending[1].signal.aborted));
  await page.evaluate(() => window.pending[1].finish());
  assert.equal(await input.inputValue(), 'new query');
  assert.equal(await page.locator('#results-list').textContent(), '');

  await submit('first', 3);
  await submit('second', 4);
  await page.evaluate(() => window.pending[3].finish([{ _source: { title: 'Current', page_link: '/current' } }], 11));
  await page.getByText('Current').waitFor();
  await page.evaluate(() => window.pending[2].finish());
  assert.match(await page.locator('#results-list').textContent(), /Current/);
  await page.getByRole('button', { name: 'Next page' }).click();
  await page.waitForFunction(() => window.pending.length === 5);
  await page.evaluate(() => window.pending[4].fail());
  await page.getByText(/Search is unavailable/).waitFor();
  await page.getByRole('button', { name: 'Next page' }).click();
  await page.waitForFunction(() => window.pending.length === 6);
  await page.evaluate(() => window.pending[5].finish([{ _source: { title: 'Last', page_link: '/last' } }], 11));
  await page.getByText('Last', { exact: true }).waitFor();
  assert.ok(await page.getByRole('button', { name: 'Next page' }).isDisabled());
  await back.press('Space');
  await checkClosed();
  assert.equal(await page.locator('script[src*="search_function.js"]').count(), 1);

  const position = await page.evaluate(() => {
    window.scrollTo(0, 100);
    const y = window.scrollY;
    open_search();
    close_search();
    return [y, window.scrollY];
  });
  assert.ok(position[0] > 0);
  assert.equal(position[0], position[1]);
  assert.deepEqual(errors, []);
});
