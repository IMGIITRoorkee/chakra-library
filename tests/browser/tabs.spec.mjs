import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { launch } from './support.mjs';

let browser;
before(async () => { browser = await launch(); });
after(() => browser.close());

// The panels of the first set of tabs, as the visitor sees them.
const state = (page) => page.evaluate(() => {
  const set = document.querySelector('.ui.tabs-container');
  return {
    active: [...set.querySelectorAll(':scope > .tabs > .tab')].map((tab) => tab.classList.contains('active')),
    shown: [...set.querySelectorAll(':scope > .contents > .content')].map((panel) => getComputedStyle(panel).display !== 'none'),
  };
});

test('the first panel shows on load and no other', () => browser.withPage('tabs', {}, async (page) => {
  const { active, shown } = await state(page);
  assert.equal(shown.length, 4);
  assert.deepEqual(active, [true, false, false, false]);
  assert.deepEqual(shown, [true, false, false, false]);
}));

test('clicking a tab shows its panel and hides the one before', () => browser.withPage('tabs', {}, async (page) => {
  const tabs = page.locator('.ui.tabs-container').first().locator(':scope > .tabs > .tab');
  await tabs.nth(2).click();
  assert.deepEqual(await state(page), { active: [false, false, true, false], shown: [false, false, true, false] });
  await tabs.nth(0).click();
  assert.deepEqual(await state(page), { active: [true, false, false, false], shown: [true, false, false, false] });
}));
