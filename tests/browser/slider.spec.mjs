import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { launch } from './support.mjs';

let browser;
before(async () => { browser = await launch(); });
after(() => browser.close());

// Cards in the gallery page are coloured boxes, so the colour names the card.
const visibleCards = (page) => page.evaluate(() => [...document.querySelector('.ui.slider .container').children]
  .filter((card) => getComputedStyle(card).display !== 'none')
  .map((card) => card.style.backgroundColor));

test('the right arrow moves to the next card and the left arrow comes back', () => browser.withPage('slider', { clock: true }, async (page) => {
  const [first] = await visibleCards(page);
  assert.equal(first, 'aliceblue');
  await page.locator('.right-arrow-container img').click();
  await page.clock.runFor(1000);
  const next = await visibleCards(page);
  assert.notEqual(next[0], first);
  await page.locator('.left-arrow-container img').click();
  await page.clock.runFor(1000);
  assert.equal((await visibleCards(page))[0], first);
}));

test('the left arrow goes round to the last card', () => browser.withPage('slider', { clock: true }, async (page) => {
  await page.locator('.left-arrow-container img').click();
  await page.clock.runFor(1000);
  assert.equal((await visibleCards(page))[0], 'brown');
}));

test('it moves on by itself after five seconds', () => browser.withPage('slider', { clock: true }, async (page) => {
  await page.clock.runFor(4900);
  assert.equal((await visibleCards(page))[0], 'aliceblue');
  await page.clock.runFor(1200);
  assert.notEqual((await visibleCards(page))[0], 'aliceblue');
}));

test('the pause button stops it moving on, and pressing it again starts it', () => browser.withPage('slider', { clock: true }, async (page) => {
  const button = page.locator('.slider-pause');
  assert.equal(await button.getAttribute('aria-label'), 'Pause slider');
  await button.click();
  await page.mouse.move(0, 0);
  assert.equal(await button.getAttribute('aria-label'), 'Play slider');
  await page.clock.runFor(15000);
  assert.equal((await visibleCards(page))[0], 'aliceblue');

  await button.click();
  await page.mouse.move(0, 0);
  assert.equal(await button.getAttribute('aria-label'), 'Pause slider');
  await page.clock.runFor(6000);
  assert.notEqual((await visibleCards(page))[0], 'aliceblue');
}));

test('clicking an arrow does not stop it moving on, but keyboard focus on an arrow does', () => browser.withPage('slider', { clock: true }, async (page) => {
  await page.locator('.right-arrow-container img').click();
  await page.mouse.move(0, 0);
  await page.clock.runFor(1000);
  const [afterClick] = await visibleCards(page);
  await page.clock.runFor(6000);
  assert.notEqual((await visibleCards(page))[0], afterClick);

  await page.keyboard.press('Shift+Tab');
  assert.ok(await page.evaluate(() => document.activeElement.matches('.left-arrow-container img')));
  const [focused] = await visibleCards(page);
  await page.clock.runFor(15000);
  assert.equal((await visibleCards(page))[0], focused);
}));
