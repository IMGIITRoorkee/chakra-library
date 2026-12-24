import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from '../../scripts/dev-server.mjs';

test('sorting keeps each table on its own page of the sorted records', async t => {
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
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  await page.route('**/*', route => route.request().url().startsWith(server.url) ? route.continue() : route.abort());
  await page.goto(server.url + '/test/components/table.html');

  const tables = page.locator('.ui.table-container');
  const first = tables.first();
  const second = tables.nth(1);
  const ids = table => table.locator('tr:visible .table-value:first-child').evaluateAll(
    cells => cells.map(cell => Number(cell.textContent.split('/').pop()))
  );
  const number = first.locator('.table-head').first();
  await number.click();
  const seen = await ids(first);
  for (let i = 1; i < 8; i++) {
    await first.getByText('Next').click();
    seen.push(...await ids(first));
  }
  assert.deepEqual(seen, Array.from({ length: 30 }, (_, i) => 60 - i));
  await number.click();
  assert.deepEqual(await ids(first), [59, 60]);

  // Give the second table a different length before recalculating its page count.
  await second.locator('table').evaluate(table => {
    while (table.rows.length > 14) table.deleteRow(-1);
  });
  await second.locator('select').selectOption('6');
  const labels = await second.locator('.pageNavPosition span').allTextContents();
  assert.deepEqual(labels.filter(label => /^\d+$/.test(label)), ['1', '2', '3']);
  await second.getByText('Next').click();
  await second.locator('.table-head').first().click();
  assert.deepEqual(await ids(second), [37, 36, 35, 34, 33, 32]);
  await second.locator('select').selectOption('all');
  assert.equal((await ids(second)).length, 13);
  assert.deepEqual(await ids(first), [59, 60]);
  assert.deepEqual(errors, []);
});
