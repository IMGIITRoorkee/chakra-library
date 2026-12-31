import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { launch } from './support.mjs';

let browser;
before(async () => { browser = await launch(); });
after(() => browser.close());

// Known error on load that this page throws today. Remove it once the page is fixed.
const options = { clock: true, allow: ["Cannot read properties of null (reading 'getAttribute')"] };

const shown = (page) => page.evaluate(() => ({
  slide: [...document.querySelectorAll('.ui.carousel .ui.image')].findIndex((image) => getComputedStyle(image).display !== 'none'),
  dot: [...document.querySelectorAll('.dot')].findIndex((dot) => dot.classList.contains('active')),
}));

test('shows the first slide with one dot for each slide', () => browser.withPage('carousel', options, async (page) => {
  assert.equal(await page.locator('.dot').count(), 5);
  assert.deepEqual(await shown(page), { slide: 0, dot: 0 });
}));

test('the arrows change the slide and go round at both ends', () => browser.withPage('carousel', options, async (page) => {
  await page.locator('.next').click();
  assert.deepEqual(await shown(page), { slide: 1, dot: 1 });
  await page.locator('.prev').click();
  await page.locator('.prev').click();
  assert.deepEqual(await shown(page), { slide: 4, dot: 4 });
  await page.locator('.next').click();
  assert.deepEqual(await shown(page), { slide: 0, dot: 0 });
}));

test('a dot shows its slide', () => browser.withPage('carousel', options, async (page) => {
  await page.locator('.dot').nth(3).click();
  assert.deepEqual(await shown(page), { slide: 3, dot: 3 });
}));

test('it moves on by itself every four seconds', () => browser.withPage('carousel', options, async (page) => {
  await page.clock.runFor(3999);
  assert.equal((await shown(page)).slide, 0);
  await page.clock.runFor(1);
  assert.equal((await shown(page)).slide, 1);
  await page.clock.runFor(8000);
  assert.equal((await shown(page)).slide, 3);
}));

test('the pause button stops it moving on, and pressing it again starts it', () => browser.withPage('carousel', options, async (page) => {
  const button = page.locator('.carousel-pause');
  assert.equal(await button.getAttribute('aria-label'), 'Pause carousel');
  await button.click();
  await page.mouse.move(0, 0);
  assert.equal(await button.getAttribute('aria-label'), 'Play carousel');
  await page.clock.runFor(12000);
  assert.equal((await shown(page)).slide, 0);

  await button.click();
  await page.mouse.move(0, 0);
  assert.equal(await button.getAttribute('aria-label'), 'Pause carousel');
  await page.clock.runFor(4000);
  assert.equal((await shown(page)).slide, 1);
}));

test('clicking an arrow does not stop it moving on, but keyboard focus on an arrow does', () => browser.withPage('carousel', options, async (page) => {
  await page.locator('.next').click();
  await page.mouse.move(0, 0);
  await page.clock.runFor(4000);
  assert.equal((await shown(page)).slide, 2);

  await page.keyboard.press('Shift+Tab');
  assert.ok(await page.evaluate(() => document.activeElement.matches('.prev')));
  await page.clock.runFor(8000);
  assert.equal((await shown(page)).slide, 2);
}));
