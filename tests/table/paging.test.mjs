import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const TABLE_JS = fileURLToPath(new URL('../../library/javascript/components/table.js', import.meta.url));

let browser;
let unavailable = false;

before(async () => {
  try {
    const { chromium } = await import('playwright');
    browser = await chromium.launch();
  } catch (err) {
    unavailable = `needs Playwright's Chromium: ${err.message.split('\n')[0]}`;
  }
});

after(() => browser?.close());

function tableHtml(id, records) {
  const rows = Array.from({ length: records }, (_, i) => `<tr><td>${id} ${i + 1}</td></tr>`).join('');
  return `<div class="ui table-container" id="${id}"><form>
    <table class="ui table tadminViewReport"><tr><td class="ui table-head">Name</td></tr>${rows}</table>
    <div class="ui pagination-form">
      <div class="pageNavPosition"></div>
      <div class="select"><select class="listDisplayPerPg" onchange="changeNumberOfPages(this)">
        <option value="4">Show:</option><option value="2">2 Entries</option><option value="all">Show all</option>
      </select></div>
    </div>
  </form></div>`;
}

function pagingTest(name, tables, run) {
  test(name, async (t) => {
    if (unavailable) return t.skip(unavailable);
    const page = await browser.newPage();
    t.after(() => page.close());
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await page.setContent(Object.entries(tables).map(([id, records]) => tableHtml(id, records)).join(''));
    await page.addScriptTag({ path: TABLE_JS });
    await run(page);
    assert.deepEqual(errors, []);
  });
}

const buttons = (page, id) => page.locator(`#${id} .pageNavPosition .pg-normal:visible, #${id} .pageNavPosition .pg-selected`).allInnerTexts()
  .then((texts) => texts.map((text) => text.trim()).filter((text) => /^\d+$/.test(text)));
const shownRows = (page, id) => page.locator(`#${id} tr:visible`).allInnerTexts().then((rows) => rows.slice(1).map((row) => row.trim()));
const press = (page, id, name) => page.locator(`#${id} .pageNavPosition`).getByText(name).click();

pagingTest('each table on a page counts its own rows', { short: 3, long: 42 }, async (page) => {
  assert.deepEqual(await buttons(page, 'short'), ['1']);
  assert.deepEqual(await buttons(page, 'long'), ['1', '2', '3', '11']);

  await press(page, 'long', 'Next');
  assert.deepEqual(await shownRows(page, 'long'), ['long 5', 'long 6', 'long 7', 'long 8']);
  await press(page, 'long', '11');
  assert.deepEqual(await shownRows(page, 'long'), ['long 41', 'long 42']);
  assert.deepEqual(await shownRows(page, 'short'), ['short 1', 'short 2', 'short 3']);
});

pagingTest('a short table below a long one gets no empty pages', { long: 42, short: 3 }, async (page) => {
  assert.deepEqual(await buttons(page, 'short'), ['1']);
  assert.deepEqual(await buttons(page, 'long'), ['1', '2', '3', '11']);
});

pagingTest('changing the page size counts the rows of that table', { long: 42, short: 3 }, async (page) => {
  await page.locator('#short select').selectOption('2');
  assert.deepEqual(await buttons(page, 'short'), ['1', '2']);

  await page.locator('#short select').selectOption('all');
  assert.deepEqual(await buttons(page, 'short'), ['1']);
  assert.deepEqual(await shownRows(page, 'short'), ['short 1', 'short 2', 'short 3']);
});

pagingTest('a table without records does not stop the tables after it', { long: 42, empty: 0, last: 9 }, async (page) => {
  assert.deepEqual(await buttons(page, 'empty'), ['1']);
  assert.deepEqual(await buttons(page, 'last'), ['1', '2', '3']);
  assert.equal((await shownRows(page, 'last')).length, 4);
});
