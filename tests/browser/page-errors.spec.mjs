import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { launch } from './support.mjs';

let browser;
before(async () => { browser = await launch(); });
after(() => browser.close());

test('an uncaught error in the page fails the test', async () => {
  await assert.rejects(
    browser.withPage('flexbox', {}, async (page) => {
      await page.evaluate(() => setTimeout(() => { throw new Error('broken on purpose'); }));
      await page.waitForTimeout(100);
    }),
    /flexbox\.html threw in the page: broken on purpose/,
  );
});

test('only the errors a test lists are let through', async () => {
  await assert.rejects(
    browser.withPage('flexbox', { allow: ['one'] }, async (page) => {
      await page.evaluate(() => setTimeout(() => { throw new Error('two'); }));
      await page.waitForTimeout(100);
    }),
    /two/,
  );
});
