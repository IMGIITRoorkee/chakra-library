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

// Runs in the page: what has focus, whether it can be seen, and which submenus are open.
async function readMenu() {
  const moving = document.getAnimations().filter((a) => a.effect.target.closest('.menuContainer'));
  await Promise.all(moving.map((a) => a.finished.catch(() => {})));
  const name = (link) => link.textContent.trim().replace(/\s+/g, ' ');
  const active = document.activeElement;
  const triggers = [...document.querySelectorAll('.menuItem > a[aria-expanded]')];
  return {
    focus: active.closest('.menuContainer') ? name(active) : null,
    href: active.getAttribute('href'),
    seen: active.checkVisibility({ visibilityProperty: true }) && active.getBoundingClientRect().width > 0,
    expanded: triggers.filter((t) => t.getAttribute('aria-expanded') === 'true').map(name),
    shown: triggers.filter((t) => getComputedStyle(t.nextElementSibling).visibility === 'visible').map(name),
  };
}

function menuTest(name, width, run) {
  test(name, async (t) => {
    if (unavailable) return t.skip(unavailable);
    const page = await browser.newPage({ viewport: { width, height: 900 }, hasTouch: width <= 1024 });
    try {
      const errors = [];
      page.on('pageerror', (err) => errors.push(err.message));
      await page.route((url) => url.origin !== server.url, (route) => route.abort());
      await page.goto(`${server.url}/test/components/menu.html`);
      const press = async (key) => {
        await page.keyboard.press(key);
        return page.evaluate(readMenu);
      };
      await run({ page, press, menu: () => page.evaluate(readMenu) });
      assert.deepEqual(errors, []);
    } finally {
      await page.close();
    }
  });
}

async function tabTo(press, name) {
  for (let i = 0; i < 100; i++) {
    const state = await press('Tab');
    if (state.focus === name) return state;
  }
  throw new Error(`Tab never reached ${name}`);
}

menuTest('Tab opens every submenu and only lands on links that can be seen', 1440, async ({ page, press }) => {
  const links = await page.$$eval('.menuContainer .menuItem > a', (all) => all.map((a) => a.getAttribute('href')));
  const triggers = await page.$$eval('.menuItem > a[aria-expanded]', (all) => all.length);
  const opened = new Set();
  const visited = [];
  let state = await tabTo(press, 'Institute');
  while (state.focus) {
    assert.ok(state.seen, `${state.focus} has focus but is hidden`);
    assert.deepEqual(state.expanded, state.shown);
    state.expanded.forEach((name) => opened.add(name));
    visited.push(state.href);
    state = await press('Tab');
  }
  assert.deepEqual(visited, links);
  assert.equal(opened.size, triggers);
  assert.deepEqual(state.shown, [], 'leaving the menu closes it');
});

menuTest('Escape closes one level at a time, and Down opens it again', 1440, async ({ press }) => {
  await tabTo(press, 'IITR By Numbers');
  let state = await press('Escape');
  assert.equal(state.focus, 'About the Institute');
  assert.deepEqual(state.shown, ['Institute']);
  state = await press('ArrowDown');
  assert.deepEqual(state.expanded, ['Institute', 'About the Institute']);
  await press('Escape');
  state = await press('Escape');
  assert.equal(state.focus, 'Institute');
  assert.deepEqual([state.expanded, state.shown], [[], []]);
  state = await press('ArrowDown');
  assert.deepEqual(state.shown, ['Institute']);
  await press('Escape');
  state = await press('Tab');
  assert.equal(state.focus, 'Admissions');
});

menuTest('Shift+Tab goes back without entering a closed submenu', 1440, async ({ press }) => {
  await tabTo(press, 'Admissions');
  const state = await press('Shift+Tab');
  assert.equal(state.focus, 'Institute');
  assert.ok(state.seen);
});

menuTest('the mouse leaving keeps a submenu that has keyboard focus', 1440, async ({ page, press, menu }) => {
  await page.hover('.menuItem > a[href$="Institute/index.html"]');
  await tabTo(press, 'IITR By Numbers');
  await page.mouse.move(5, 890);
  const state = await menu();
  assert.equal(state.focus, 'IITR By Numbers');
  assert.ok(state.seen);
});

menuTest('one tap opens the phone menu after resizing across 1024 px', 390, async ({ page, menu }) => {
  for (const width of [1440, 390, 1440, 390]) await page.setViewportSize({ width, height: 900 });
  await page.tap('#hamBurger');
  assert.ok(await page.locator('.menuContainer .navbarVisible').isVisible());
  await page.tap('.menuItem > a[href$="Institute/index.html"]');
  assert.deepEqual((await menu()).expanded, ['Institute']);
  await page.tap('#hamBurger');
  assert.deepEqual((await menu()).expanded, []);
  assert.ok(await page.locator('.menuContainer .flexbox').isHidden());
});
