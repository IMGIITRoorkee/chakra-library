# Browser tests

The unit tests in `npm test` check the tooling. They never open a page, so they can't tell you that a menu stopped opening. The browser tests do: they load the component gallery (`test/components/*.html`) in Chromium, click and tap like a visitor, and check what the page shows.

| Spec | What it checks |
| --- | --- |
| `tabs.spec.mjs` | The first panel shows on load. Clicking a tab shows its panel and hides the old one. |
| `accordion.spec.mjs` | The arrow opens and closes an item. On the image accordion the heading and the arrow both do. |
| `slider.spec.mjs` | The arrows change the card and go round at the ends. It moves on by itself after 5 seconds, and the pause button stops and restarts it. |
| `carousel.spec.mjs` | The arrows and dots change the slide. It moves on by itself every 4 seconds, and the pause button stops and restarts it. |
| `table.spec.mjs` | A column sorts both ways. Next and Prev change the page. The number of entries changes the rows. At 390 and 768 px a wide table scrolls in its own box, by keyboard too, and the page does not. |
| `menu.spec.mjs` | At 390 px the hamburger opens and closes the menu and a tap opens submenus. At 1440 px a submenu opens on hover. |
| `dark-mode.spec.mjs` | `contrast_dark()` switches the theme and icons, and `contrast_light()` switches them back. |
| `page-errors.spec.mjs` | A test fails on any uncaught error in the page. |

Every test also fails if the page throws an error it didn't expect.

## Running them

```sh
npm ci
npx playwright install chromium   # once; downloads the browser
npm run test:browser              # all specs, about 10 seconds
```

`npm test` doesn't run them, so it still needs no browser.

To run one spec, or one test in it:

```sh
node --test tests/browser/tabs.spec.mjs
node --test --test-name-pattern="Next and Prev" tests/browser/table.spec.mjs
```

A failure prints the values the test expected and the ones it got. To see the page yourself, run `npm run dev` and open the same gallery page, then follow the steps in the test.

## How they work

- `tests/browser/support.mjs` starts the dev server on a free port and Chromium once per spec file. `withPage(name, options, test)` opens `test/components/<name>.html`, runs your test, and fails it on any page error.
- Pages load from your checkout. Requests to `cmsredesign.channeli.in` are answered from the repository and every other host is blocked, so runs don't need the internet.
- Pages with timers use `clock: true`. The page clock then stands still until the test moves it with `page.clock.runFor(4000)`, so nothing waits for real seconds and the run doesn't depend on how fast the machine is.
- Menus are checked on a phone (`size: PHONE, phone: true`, which taps) and on a laptop (hover).
- Some gallery pages throw an error today. List the exact message in `allow` so the rest of the page is still checked, and remove it when the page is fixed.

## Adding a test

1. Add a `<name>.spec.mjs` file in `tests/browser/`. It must end in `.spec.mjs`, because `npm test` runs every `*.test.mjs` file.
2. Open the page with `withPage` and check what a visitor sees: whether something is visible, which card or row is showing. Don't check class names or timings the visitor can't notice.
3. Break the component on purpose and make sure the test fails. A test that can't fail proves nothing.
4. If a component has a known bug, write the test for the behaviour that should work and mark it `{ todo: 'what is wrong' }`. It is reported as a todo and doesn't fail the run. Remove `todo` when the bug is fixed.

## In CI

`.github/workflows/browser-tests.yml` runs `npm run test:browser` on pull requests that touch `library/`, `Hindi/`, `test/` or `tests/browser/`. It uses a read-only token and no secrets, and it takes about a minute.
