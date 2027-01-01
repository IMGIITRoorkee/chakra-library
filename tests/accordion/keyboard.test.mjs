import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';

import { startServer } from '../../scripts/dev-server.mjs';

let server;
let browser;
let unavailable = false;

before(async () => {
  try {
    const { chromium } = await import('playwright');
    browser = await chromium.launch();
  } catch (err) {
    unavailable = `needs Playwright's Chromium: ${err.message.split('\n')[0]}`;
    return;
  }
  server = await startServer({ port: 0 });
});

after(async () => {
  await browser?.close();
  await server?.close();
});

function accordionTest(name, path, run) {
  test(name, async (t) => {
    if (unavailable) return t.skip(unavailable);
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    try {
      const errors = [];
      page.on('pageerror', (err) => errors.push(err.message));
      await page.route((url) => url.origin !== server.url, (route) => route.abort());
      await page.goto(`${server.url}${path}`);
      await run({ page });
      assert.deepEqual(errors, []);
    } finally {
      await page.close();
    }
  });
}

accordionTest(
  'normal accordion items open and close with Tab, Enter, and Space',
  '/test/components/normal-accordion.html',
  async ({ page }) => {
    const headings = page.locator('.ui.accordion > .item > .ui.sub-heading');
    const count = await headings.count();
    assert.equal(count, 8);

    for (let i = 0; i < count; i++) {
      const heading = headings.nth(i);
      assert.equal(await heading.getAttribute('role'), 'button');
      assert.equal(await heading.getAttribute('tabindex'), '0');
      assert.equal(await heading.getAttribute('aria-expanded'), 'false');
      assert.ok(await heading.getAttribute('aria-controls'));
    }

    await page.keyboard.press('Tab');
    assert.equal(await headings.nth(0).evaluate((el) => el === document.activeElement), true);

    await page.keyboard.press('Enter');
    assert.equal(await headings.nth(0).getAttribute('aria-expanded'), 'true');
    const firstDescriptions = page.locator('.ui.accordion').first().locator('> .item').first().locator('> .ui.description');
    assert.equal(await firstDescriptions.first().isVisible(), true);

    await page.keyboard.press('Space');
    assert.equal(await headings.nth(0).getAttribute('aria-expanded'), 'false');
    assert.equal(await firstDescriptions.first().isVisible(), false);

    await page.keyboard.press('Tab');
    assert.equal(await headings.nth(1).evaluate((el) => el === document.activeElement), true);
    await page.keyboard.press('Enter');
    assert.equal(await headings.nth(1).getAttribute('aria-expanded'), 'true');
  },
);

accordionTest(
  'image accordion items open and close with Tab, Enter, and Space without turning nested list headings into buttons',
  '/test/components/image-accordion.html',
  async ({ page }) => {
    const headings = page.locator('.ui.image-accordion > .item > .content > .ui.sub-heading');
    assert.equal(await headings.count(), 2);

    const nestedHeading = page.locator('.ui.image-accordion .listItem > .ui.sub-heading').first();
    assert.equal(await nestedHeading.getAttribute('role'), null);

    await page.keyboard.press('Tab');
    assert.equal(await headings.nth(0).evaluate((el) => el === document.activeElement), true);
    assert.equal(await headings.nth(0).getAttribute('aria-expanded'), 'false');

    await page.keyboard.press('Enter');
    assert.equal(await headings.nth(0).getAttribute('aria-expanded'), 'true');
    assert.equal(await page.locator('.ui.image-accordion > .item').first().locator('> .content > .ui.description').isVisible(), true);

    await page.keyboard.press('Space');
    assert.equal(await headings.nth(0).getAttribute('aria-expanded'), 'false');
    assert.equal(await page.locator('.ui.image-accordion > .item').first().locator('> .content > .ui.description').isVisible(), false);
  },
);

accordionTest(
  'opening a normal accordion in dark mode and switching to light keeps light-section data-icon',
  '/test/components/normal-accordion.html',
  async ({ page }) => {
    const firstItem = page.locator('.ui.accordion').nth(2).locator('> .item').first();
    const heading = firstItem.locator('> .ui.sub-heading');
    const arrow = heading.locator('img.icon');

    await page.evaluate(() => {
      document.body.classList.add('dark');
      if (typeof loadIcons === 'function') loadIcons();
    });

    await heading.click();
    assert.equal(await heading.getAttribute('aria-expanded'), 'true');
    assert.equal(await arrow.getAttribute('data-icon'), 'accessibility_up_arrow');

    await page.evaluate(() => {
      document.body.classList.remove('dark');
      if (typeof loadIcons === 'function') loadIcons();
    });

    assert.equal(await arrow.getAttribute('data-icon'), 'up_arrow');
  },
);


