import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { launch } from './support.mjs';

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
