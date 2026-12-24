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

// Sorts a column by clicking its heading and returns its texts after each click.
async function sorted(cells, clicks = 1) {
  const page = await browser.newPage();
  try {
    const rows = cells.map((cell) => `<tr><td>x</td><td>${cell}</td></tr>`).join('');
    await page.setContent(`<table><tr><td onclick="sortTable(this)">Name </td><td onclick="sortTable(this)">Seats </td></tr>${rows}</table>`);
    await page.addScriptTag({ path: TABLE_JS });
    const orders = [];
    for (let i = 0; i < clicks; i++) {
      await page.locator('tr:first-child td').nth(1).click();
      orders.push(await page.locator('tr:not(:first-child) td:nth-child(2)').allInnerTexts());
    }
    return orders;
  } finally {
    await page.close();
  }
}

function sortingTest(name, cells, ...expected) {
  test(name, async (t) => {
    if (unavailable) return t.skip(unavailable);
    assert.deepEqual(await sorted(cells, expected.length), expected);
  });
}

sortingTest('numbers sort by value, both ways', ['100', '8', '25'], ['8', '25', '100'], ['100', '25', '8']);

sortingTest('commas, decimals, signs, rupees and percentages are numbers', ['1,20,000', '-3.5', '₹900', '1,500', '80%', '9.25'],
  ['-3.5', '9.25', '80%', '₹900', '1,500', '1,20,000']);

sortingTest('empty cells come first in a column of numbers', ['100', '', '25'], ['', '25', '100']);

sortingTest('a column with any other text still sorts as text', ['100', '8 seats', '25', 'NA'], ['100', '25', '8 seats', 'NA']);

sortingTest('months and years sort by date, both ways', ['3-2025', '12-2025', '12-2024'],
  ['12-2024', '3-2025', '12-2025'], ['12-2025', '3-2025', '12-2024']);

sortingTest('full dates sort by date, day first', ['05/01/2025', '10/12/2024', '31/01/2025', '1/2/2025'],
  ['10/12/2024', '05/01/2025', '31/01/2025', '1/2/2025']);

sortingTest('dates can be written in different ways', ['15 Mar 2025', 'April 2025', 'March 2, 2025', '2025-03-10', '1st Sept. 2024', '20.3.2025', ''],
  ['', '1st Sept. 2024', 'March 2, 2025', '2025-03-10', '15 Mar 2025', '20.3.2025', 'April 2025']);

sortingTest('codes and dates that cannot exist sort as text', ['12-2024', '3-2025', '13-2023', '1.2.3'],
  ['1.2.3', '12-2024', '13-2023', '3-2025']);

sortingTest('years and academic years keep their order', ['2025-26', '2010-11', '2024-25'], ['2010-11', '2024-25', '2025-26']);

sortingTest('text ignores capitals', ['banana', 'Cherry', 'apple'], ['apple', 'banana', 'Cherry'], ['Cherry', 'banana', 'apple']);

sortingTest('links sort by the words people see', ['<a href="/a">Zoology</a>', '<a href="/z">Architecture</a>', 'Physics'],
  ['Architecture', 'Physics', 'Zoology']);
