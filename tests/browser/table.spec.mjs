import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { launch, PHONE } from './support.mjs';

let browser;
before(async () => { browser = await launch(); });
after(() => browser.close());

// The page has three tables that share ids, so every step stays inside the first.
const first = (page) => page.locator('.ui.table-container').first();

// The text of one column for every row, in order, and which of those rows are showing.
const column = (page, index) => first(page).evaluate((box, i) => {
  const rows = [...box.querySelectorAll('table tr')].slice(1);
  return {
    all: rows.map((row) => row.cells[i].textContent.trim()),
    shown: rows.map((row) => getComputedStyle(row).display !== 'none'),
  };
}, index);

const shownCount = async (page) => (await column(page, 0)).shown.filter(Boolean).length;

test('shows the first page of rows', () => browser.withPage('table', {}, async (page) => {
  const { all, shown } = await column(page, 0);
  assert.equal(all.length, 30);
  assert.equal(await first(page).locator('.listDisplayPerPg').inputValue(), '4');
  assert.deepEqual(shown, all.map((_, i) => i < 4));
}));

test('clicking a column sorts the rows, and clicking again reverses them', () => browser.withPage('table', {}, async (page) => {
  const heading = first(page).locator('.table-head').nth(1);
  const ascending = (a, b) => (a.toLowerCase() < b.toLowerCase() ? -1 : 1);
  const before = (await column(page, 1)).all;
  await heading.click();
  const up = await column(page, 1);
  assert.deepEqual(up.all, [...before].sort(ascending));
  assert.deepEqual(up.shown, up.all.map((_, i) => i < 4));
  await heading.click();
  assert.deepEqual((await column(page, 1)).all, [...before].sort(ascending).reverse());
}));

test('Next and Prev change the page of rows', () => browser.withPage('table', {}, async (page) => {
  const pages = (await column(page, 0)).all;
  const box = first(page);
  await box.locator('#pagerpgNext').click();
  assert.deepEqual((await column(page, 0)).shown, pages.map((_, i) => i >= 4 && i < 8));
  assert.equal(await box.locator('.pg-selected').textContent(), '2');
  await box.locator('#pagerpgPrev').click();
  assert.deepEqual((await column(page, 0)).shown, pages.map((_, i) => i < 4));
  assert.equal(await box.locator('.pg-selected').textContent(), '1');
}));

test('choosing how many entries to show changes the number of rows', () => browser.withPage('table', {}, async (page) => {
  const choose = first(page).locator('.listDisplayPerPg');
  await choose.selectOption('2');
  assert.equal(await shownCount(page), 2);
  await choose.selectOption('8');
  assert.equal(await shownCount(page), 8);
  await choose.selectOption('all');
  assert.equal(await shownCount(page), 30);
}));

const TABLET = { width: 768, height: 1024 };
const scroller = (page) => first(page).locator('.table-scroll');
const pageScrollsSideways = (page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
const scrolled = (page) => scroller(page).evaluate((box) => ({ left: box.scrollLeft, most: box.scrollWidth - box.clientWidth }));
const edges = (page) => scroller(page).evaluate((box) => ['more-left', 'more-right'].filter((name) => box.classList.contains(name)));

for (const size of [PHONE, TABLET]) {
  test(`a wide table scrolls by keyboard without moving the page at ${size.width} px`, () => browser.withPage('table', { size, phone: true }, async (page) => {
    assert.equal(await pageScrollsSideways(page), false);
    assert.deepEqual(await edges(page), ['more-right']);

    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Table, scrolls sideways');
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(() => document.activeElement.scrollLeft > 0);

    await scroller(page).evaluate((box) => { box.scrollLeft = box.scrollWidth; });
    await page.waitForFunction(() => !document.querySelector('.table-scroll').classList.contains('more-right'));
    assert.deepEqual(await edges(page), ['more-left']);
    const { left, most } = await scrolled(page);
    assert.ok(most > 0 && Math.abs(left - most) <= 1, `${left} of ${most}`);
    assert.equal(await page.evaluate(() => window.scrollX), 0);
  }));
}

test('the page buttons stay in view while the table is scrolled', () => browser.withPage('table', { size: PHONE, phone: true }, async (page) => {
  const buttons = first(page).locator('.pagination-form');
  const before = await buttons.boundingBox();
  await scroller(page).evaluate((box) => { box.scrollLeft = 200; });
  assert.deepEqual(await buttons.boundingBox(), before);
  assert.ok(before.x >= 0 && before.x + before.width <= PHONE.width);
  await first(page).locator('#pagerpgNext').click();
  assert.equal(await first(page).locator('.pg-selected').textContent(), '2');
}));

test('a table that fits gets no extra Tab stop, until the window is too narrow for it', () => browser.withPage('table', {}, async (page) => {
  assert.deepEqual(await edges(page), []);
  assert.equal(await scroller(page).getAttribute('tabindex'), null);
  assert.equal(await scroller(page).getAttribute('role'), null);
  await page.setViewportSize(PHONE);
  await page.waitForFunction(() => document.querySelector('.table-scroll').tabIndex === 0);
  assert.deepEqual(await edges(page), ['more-right']);
}));
