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

function readTabs(containerIndex) {
  const container = document.querySelectorAll('.ui.tabs-container')[containerIndex];
  const tablist = container.querySelector(':scope > .tabs');
  const tabs = [...tablist.querySelectorAll(':scope > .tab')];
  const panels = [...container.querySelectorAll(':scope > .contents > .content')];
  const active = document.activeElement;
  return {
    tablistRole: tablist.getAttribute('role'),
    focusedIndex: tabs.indexOf(active),
    tabs: tabs.map((tab, i) => ({
      text: tab.textContent.trim(),
      role: tab.getAttribute('role'),
      selected: tab.getAttribute('aria-selected'),
      tabindex: tab.getAttribute('tabindex'),
      controls: tab.getAttribute('aria-controls'),
      panelId: panels[i]?.id ?? null,
      panelRole: panels[i]?.getAttribute('role') ?? null,
      panelLabelledBy: panels[i]?.getAttribute('aria-labelledby') ?? null,
      panelShown: panels[i] ? getComputedStyle(panels[i]).display !== 'none' : false,
    })),
  };
}

function tabsTest(name, run) {
  test(name, async (t) => {
    if (unavailable) return t.skip(unavailable);
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    try {
      const errors = [];
      page.on('pageerror', (err) => errors.push(err.message));
      await page.route((url) => url.origin !== server.url, (route) => route.abort());
      await page.goto(`${server.url}/test/components/tabs.html`);
      const press = async (key, containerIndex = 1) => {
        await page.keyboard.press(key);
        return page.evaluate(readTabs, containerIndex);
      };
      await run({
        page,
        press,
        read: (containerIndex = 1) => page.evaluate(readTabs, containerIndex),
      });
      assert.deepEqual(errors, []);
    } finally {
      await page.close();
    }
  });
}

tabsTest('arrows wrap around and Home/End move selection, aria-selected, and tabindex', async ({ page, press, read }) => {
  const initial = await read(1);
  assert.equal(initial.tablistRole, 'tablist');
  assert.deepEqual(
    initial.tabs.map((t) => [t.role, t.selected, t.tabindex, t.panelShown]),
    [
      ['tab', 'true', '0', true],
      ['tab', 'false', '-1', false],
      ['tab', 'false', '-1', false],
      ['tab', 'false', '-1', false],
    ],
  );
  for (const t of initial.tabs) {
    assert.equal(t.controls, t.panelId);
    assert.equal(t.panelRole, 'tabpanel');
    assert.equal(t.panelLabelledBy, initial.tabs[initial.tabs.indexOf(t)].panelLabelledBy);
  }

  await page.locator('.ui.tabs-container').nth(1).locator(':scope > .tabs > .tab').first().focus();
  assert.equal((await read(1)).focusedIndex, 0);

  let state = await press('ArrowRight', 1);
  assert.equal(state.focusedIndex, 1);
  assert.deepEqual(state.tabs.map((t) => [t.selected, t.tabindex, t.panelShown]), [
    ['false', '-1', false],
    ['true', '0', true],
    ['false', '-1', false],
    ['false', '-1', false],
  ]);

  state = await press('End', 1);
  assert.equal(state.focusedIndex, 3);
  assert.equal(state.tabs[3].selected, 'true');
  assert.equal(state.tabs[3].tabindex, '0');

  // ArrowRight on the last tab wraps to the first tab
  state = await press('ArrowRight', 1);
  assert.equal(state.focusedIndex, 0);
  assert.equal(state.tabs[0].selected, 'true');

  // ArrowLeft on the first tab wraps to the last tab
  state = await press('ArrowLeft', 1);
  assert.equal(state.focusedIndex, 3);
  assert.equal(state.tabs[3].selected, 'true');

  state = await press('Home', 1);
  assert.equal(state.focusedIndex, 0);
  assert.equal(state.tabs[0].selected, 'true');
});

tabsTest('nested tabs operate independently from their outer tablist', async ({ page, press, read }) => {
  // Container 2 is the outer "Tabs in tabs" container; container 3 is the inner secondary tabs container
  const innerFirstTab = page.locator('.ui.tabs-container').nth(3).locator(':scope > .tabs > .tab').first();
  await innerFirstTab.focus();
  assert.equal((await read(3)).focusedIndex, 0);

  const innerState = await press('ArrowRight', 3);
  assert.equal(innerState.focusedIndex, 1);
  assert.equal(innerState.tabs[1].selected, 'true');
  assert.equal(innerState.tabs[1].panelShown, true);

  // Outer tablist remains on its first tab ("Alpha")
  const outerState = await read(2);
  assert.equal(outerState.tabs[0].selected, 'true');
  assert.equal(outerState.tabs[0].panelShown, true);
  assert.equal(outerState.tabs[1].selected, 'false');
});
