import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { launch } from './support.mjs';

let browser;
before(async () => { browser = await launch(); });
after(() => browser.close());

const look = (page) => page.evaluate(() => {
  const icon = document.querySelector('#hamBurger img');
  return {
    theme: document.documentElement.className,
    background: getComputedStyle(document.body).backgroundColor,
    name: icon.getAttribute('data-icon'),
    file: icon.getAttribute('src').split('/').pop(),
  };
});

test('contrast_dark() switches the theme and the icons, and contrast_light() switches them back', () => browser.withPage('menu', {}, async (page) => {
  const light = await look(page);
  assert.equal(light.theme, 'light');
  assert.equal(light.name, 'hamburger');

  await page.evaluate(() => contrast_dark());
  const dark = await look(page);
  assert.equal(dark.theme, 'dark');
  assert.equal(dark.name, 'accessibility_hamburger');
  assert.notEqual(dark.file, light.file);
  assert.notEqual(dark.background, light.background);

  await page.evaluate(() => contrast_light());
  assert.deepEqual(await look(page), light);
}));
