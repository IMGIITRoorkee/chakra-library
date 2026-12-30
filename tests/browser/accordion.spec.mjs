import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { launch } from './support.mjs';

let browser;
before(async () => { browser = await launch(); });
after(() => browser.close());

test('the arrow opens and closes an item and leaves the others alone', () => browser.withPage('normal-accordion', {}, async (page) => {
  const items = page.locator('.ui.accordion').first().locator('.item');
  const text = (item) => item.locator('.description').first();
  assert.ok(await items.count() > 1);
  assert.equal(await text(items.nth(0)).isVisible(), false);
  await items.nth(0).locator('.sub-heading img').click();
  assert.equal(await text(items.nth(0)).isVisible(), true);
  assert.equal(await text(items.nth(1)).isVisible(), false);
  await items.nth(0).locator('.sub-heading img').click();
  assert.equal(await text(items.nth(0)).isVisible(), false);
}));

// Clicking the heading text throws in the page today, so this only reports.
test('clicking the heading text opens an item', { todo: 'it throws parentItem is not defined' }, () => browser.withPage('normal-accordion', {}, async (page) => {
  const item = page.locator('.ui.accordion .item').first();
  await item.locator('.sub-heading').click({ position: { x: 8, y: 8 } });
  assert.equal(await item.locator('.description').first().isVisible(), true);
}));

test('on the image accordion the heading and the arrow both open and close an item', () => browser.withPage('image-accordion', {}, async (page) => {
  const item = page.locator('.ui.image-accordion .item').first();
  const heading = item.locator('.sub-heading');
  const text = item.locator('.description');
  assert.equal(await text.isVisible(), false);
  await heading.click({ position: { x: 8, y: 8 } });
  assert.equal(await text.isVisible(), true);
  assert.equal(await item.locator('.divider').isVisible(), true);
  await heading.click({ position: { x: 8, y: 8 } });
  assert.equal(await text.isVisible(), false);
  await item.locator('img.arrow').click();
  assert.equal(await text.isVisible(), true);
  await item.locator('img.arrow').click();
  assert.equal(await text.isVisible(), false);
}));
