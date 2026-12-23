# Visual and accessibility checks

Every pull request that touches `library/`, `Hindi/`, `test/`, `scripts/`, `tests/visual/` or `package*.json` gets two automatic checks on the component gallery (`test/components/*.html`):

1. **Screenshots.** Each gallery page is captured in light mode at 390, 768 and 1440 px wide, plus dark mode at 1440 px (`1440-dark.png`), once from the base branch and once from the PR, and the two are compared pixel by pixel. This is **for information only**. It never fails the PR, but it shows reviewers which components a CSS or JS change actually moved.
2. **Accessibility.** [axe-core](https://github.com/dequelabs/axe-core) checks each page at 1440 px in both light mode (`<page>`) and dark mode (`<page>/dark`) against WCAG 2 A and AA. The check **fails only if the PR adds violations** that are not already listed in `tests/visual/axe-baseline.json`. Problems that already exist on `staging` are recorded there and do not block anyone.

## What runs on a PR

`.github/workflows/visual-checks.yml` checks out the PR and its base branch side by side, installs Chromium and runs the PR's copy of `scripts/screenshots.mjs` on both. It then:

- writes the summary to the run page (the **Summary** tab of the workflow run);
- uploads an artifact called `visual-checks` with every screenshot (`base/<page>/<variant>.png`, `head/<page>/<variant>.png`, including `1440-dark.png`), diff images (`head/_diff/<page>/<variant>.png`, changed pixels in red), both `axe.json` files and `summary.md`.

That workflow has a read-only token and no secrets, so it is safe on PRs from forks. A second workflow, `.github/workflows/visual-comment.yml`, runs after it finishes and posts the summary as a single PR comment, which is updated in place on every push. It never runs code from the PR. It only reads the PR number and the summary text from a small artifact, and it checks that the PR is still at the commit that was tested.

A full run (66 pages × 4 variants — 3 light widths plus 1440 px dark — twice) takes a few minutes on a GitHub runner.

## Running it locally

```sh
npm ci
npx playwright install chromium   # once; downloads the browser
npm run screenshots               # all pages, writes to .screenshots/
```

Useful options (put them after `--`):

| Option | What it does |
| --- | --- |
| `--pages card,menu` | Only these gallery pages (file names without `.html`) |
| `--out DIR` | Where to write the run (default `.screenshots/`, which git ignores) |
| `--compare DIR` | Pixel-diff this run against an earlier run's `--out` directory |
| `--capture-only` | Take screenshots and run axe, but skip the baseline check |
| `--skip-capture` | Reuse the screenshots already in `--out` (for example to compare again) |
| `--update-baseline` | Rewrite `tests/visual/axe-baseline.json` from this run |
| `--dark-widths 1440` | Dark-mode viewport widths, or `none` to skip dark captures (default `1440`) |
| `--jobs N` | How many pages to capture at once |
| `--root DIR` | Serve a different checkout, such as a copy of `staging` |

To see what your branch changes visually:

```sh
git worktree add ../chakra-staging staging
npm run screenshots -- --root ../chakra-staging --out .screenshots/base --capture-only
npm run screenshots -- --out .screenshots/head --compare .screenshots/base
```

Then open `.screenshots/head/summary.md` and the images under `.screenshots/head/_diff/`.

The command exits with code 1 when there are new accessibility violations, 2 when something went wrong (for example an unknown page name), and 0 otherwise.

## How runs stay repeatable

The pages are served from your checkout by `scripts/dev-server.mjs`. Links to `https://cmsredesign.channeli.in` are answered from local files, so a PR's CSS and JS are what gets tested. To make two runs of the same code produce the same pixels:

- requests to any other host are blocked and listed in the summary. Blocked images, and local images that are missing, are replaced by a grey placeholder so layouts keep their image boxes. Google Fonts is the one exception: it is downloaded once and cached in `node_modules/.cache/chakra-visual-fonts`;
- the page clock is frozen (carousels and sliders do not advance), `Math.random` is seeded, and animations and transitions are switched off;
- resize and media-query events are held while the full-page screenshot is taken, because Chromium briefly resizes the page during the capture;
- dark-mode captures run in a fresh browser context, wait for the page to settle, then switch to dark mode the same way a visitor does (`contrast_dark()` from `color_change.js`, or adding the `dark` body class and calling `loadIcons()` when that script is not loaded) and settle again before taking `<page>/<width>-dark.png` and running axe.

Two runs of the same commit give 0% difference on every page and an identical `axe.json`. If a page shows a difference your PR cannot have caused, mention it in the PR so it can be looked at.

## Reading the comment

- **Result** says whether the check passes. It fails only for new accessibility violations.
- **Screenshots** lists the pages that look different and the share of pixels that changed at each width. "height 1202→1234" means the page got taller. `new` and `removed` mean the page exists on only one side. The full table is folded under *All pages*. Download the `visual-checks` artifact to see the images.
- **Accessibility** lists each page and rule where the PR has more failing elements than the baseline. It shows the rule (linked to its explanation), how many elements failed before and after, and up to three of the elements that are new compared with the base branch.
- If the PR **raises the baseline** (adds to `axe-baseline.json`), the comment says so. Reviewers should only accept that for a good reason, for example a new gallery page whose remaining issues are tracked separately.

## Updating the baseline after fixing accessibility issues

When your PR fixes violations, the comment says how many fewer there are. Lock the improvement in so it cannot come back:

```sh
npm run screenshots -- --update-baseline
git add tests/visual/axe-baseline.json
```

Run it on the whole gallery when you can. With `--pages` it only rewrites the entries for those pages and keeps the rest. The file stores, for each page, how many elements fail each axe rule. The keys are sorted, so the diff shows exactly what you fixed.

Do not raise the numbers to make a failing check pass. Fix the new problem instead. If you cannot, explain why in the PR.

## Current debt

When the baseline was first recorded, these WCAG A/AA rules failed on the gallery (elements, pages). Each one is a good starter issue:

| Rule | Elements | Pages |
| --- | ---: | ---: |
| `image-alt`: images without alternative text | 970 | 51 |
| `link-name`: links with no readable name | 132 | 12 |
| `list`: `<ul>`/`<ol>` with children that are not `<li>` | 125 | 10 |
| `target-size`: touch targets smaller than 24 px | 112 | 1 |
| `color-contrast`: text with too little contrast | 111 | 15 |
| `html-has-lang`: `<html>` without `lang` | 25 | 25 |
| `frame-title`: iframes without a title | 13 | 5 |
| `select-name`: `<select>` without a label | 12 | 7 |
| `document-title`: pages without `<title>` | 11 | 11 |
| `scrollable-region-focusable`: scrolling areas not reachable by keyboard | 11 | 5 |

Many of these come from the demo pages rather than the library. Fixes in `library/` (for example alt text that the JavaScript components add) count the most, because they reach every institute page.
