import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { LAPTOP, PHONE, launch } from './support.mjs';

let browser;
before(async () => { browser = await launch(); });
after(() => browser.close());

const ITEMS = '.menuContainer div.flexbox > .menuItem > a';
const SUBMENUS = '.menuContainer div.flexbox > .menuItem > ul';

// On a phone the menu slides in from the left and out again, so "open" means on screen.
const onScreen = async (nav) => {
  const box = await nav.boundingBox();
  return box !== null && box.x >= 0 && box.x < 390;
};

// Menus fade or slide, so wait for the state instead of reading it halfway.
const shows = (locator) => locator.waitFor({ state: 'visible' });
const hides = (locator) => locator.waitFor({ state: 'hidden' });

test('on a phone the hamburger opens and closes the menu', () => browser.withPage('menu', { size: PHONE, phone: true }, async (page) => {
  const nav = page.locator('.menuContainer div.flexbox').first();
  assert.equal(await nav.isVisible(), false);
  await page.locator('#hamBurger').tap();
  await page.waitForFunction(() => document.querySelector('.menuContainer div.flexbox').getBoundingClientRect().left >= 0);
  assert.equal(await onScreen(nav), true);
  await page.locator('#hamBurger').tap();
  await page.waitForFunction(() => document.querySelector('.menuContainer div.flexbox').getBoundingClientRect().right <= 0);
  assert.equal(await onScreen(nav), false);
}));

test('on a phone tapping an item opens its submenu, and tapping a submenu item opens the next level', () => browser.withPage('menu', { size: PHONE, phone: true }, async (page) => {
  await page.locator('#hamBurger').tap();
  const submenu = page.locator(SUBMENUS).first();
  assert.equal(await submenu.isVisible(), false);
  await page.locator(ITEMS).first().tap();
  await shows(submenu);
  const parent = submenu.locator('.menuParentNode').first();
  const nested = parent.locator(':scope > ul');
  assert.equal(await nested.isVisible(), false);
  await parent.tap();
  await shows(nested);
}));

test('on a laptop the submenu opens on hover and closes when the pointer leaves', () => browser.withPage('menu', { size: LAPTOP }, async (page) => {
  const items = page.locator(ITEMS);
  const submenus = page.locator(SUBMENUS);
  assert.equal(await page.locator('.menuContainer div.flexbox').first().isVisible(), true);
  assert.equal(await submenus.first().isVisible(), false);
  await items.first().hover();
  await shows(submenus.first());
  await items.nth(1).hover();
  await shows(submenus.nth(1));
  await hides(submenus.first());
  await page.mouse.move(LAPTOP.width / 2, LAPTOP.height - 20);
  await hides(submenus.nth(1));
}));
