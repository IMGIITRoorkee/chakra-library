<div align="center">

<img src="library/assets/images/IITR_Logo.svg" alt="IIT Roorkee logo" width="88">

# chakra-library

The CSS, JavaScript and header/footer fragments behind every page of [iitr.ac.in](https://iitr.ac.in) built with Chakra, IIT Roorkee's content management system.

[![Licence: Apache-2.0](https://img.shields.io/badge/licence-Apache--2.0-blue)](LICENSE)
[![Library quality](https://github.com/IMGIITRoorkee/chakra-library/actions/workflows/library-quality.yml/badge.svg?branch=staging)](https://github.com/IMGIITRoorkee/chakra-library/actions/workflows/library-quality.yml?query=branch%3Astaging)
[![MergeFest 2026: taking part](https://img.shields.io/badge/MergeFest%202026-taking%20part-orange)](CONTRIBUTING.md#taking-part-in-mergefest)

</div>

## What this is

Chakra is the CMS that builds the department, centre, school and institute pages of iitr.ac.in. Editors write pages in the editor, the API stores them, and the transpiler turns each page into static HTML.

Those pages don't carry their own styles or scripts. Every published page loads its CSS and JavaScript from this repo, and the transpiler pastes this repo's header and footer fragments into each page when it builds it. A change here reaches every Chakra page at once.

```mermaid
flowchart LR
    frontend["chakra-frontend<br/>Next.js editor"] --> backend["chakra-backend<br/>Django API"]
    backend --> core["chakra-core<br/>Scala transpiler"]
    core --> pages["Static HTML<br/>on iitr.ac.in"]
    library["chakra-library<br/>CSS, JS, header/footer"]
    library -- "header/footer<br/>at publish" --> core
    library -- "CSS/JS<br/>on page load" --> pages
    docker["chakra-docker<br/>runs the stack"] -.-> frontend
    docker -.-> backend
    docker -.-> core

    classDef here fill:#1f6feb,stroke:#1f6feb,color:#ffffff,stroke-width:2px
    class library here
```

## Components

Every component is a set of `.ui.<component>` classes in `library/css/components/`, and the interactive ones have a script in `library/javascript/components/`. The transpiler writes the HTML; the library makes it look and behave right. Each one has a demo page in the [component gallery](test/index.html).

| Group | Components |
| --- | --- |
| Layout | full width, half width, sixty-forty and eighty-twenty containers, flexbox, iframe |
| Cards | complete info, contact, description, faculty, icon, image, image description, numbered, quote, stats, text card |
| Text and links | typography, description, links, buttons and button groups, title bar, page title box, breadcrumbs |
| Lists | list, bulleted list, numbered list, nested vertical list, publication list, event item, notice item |
| Interactive | accordion, image accordion, tabs, slider, carousel, gallery, sortable and paginated table, floating button |
| People | faculty profile, profile placeholder |
| Site-wide | header, menu and footer styles, dark mode and text size controls, icon library with light and dark icons, social icons |

The header and footer are HTML fragments in `library/html/` (English) and `Hindi/library/html/` (Hindi). The transpiler fetches the one a page uses when it publishes the page:

| Fragment | English | Hindi |
| --- | ---: | ---: |
| Institute header (`header.html`) | 1 | 1 |
| Department headers (`department_headers/`) | 24 | 23 |
| Centre headers (`center_headers/`) | 32 | 15 |
| School headers (`school_headers/`) | 1 | 1 |
| Footer (`footer.html`) | 1 | 1 |

Department, centre and school headers are generated from the data and templates in [`headers/`](headers/README.md), so don't edit them by hand.

A few components from the gallery and the fragment preview, rendered locally with `npm run dev` at 1440 and 390 px wide:

| | 1440 px | 390 px |
| --- | --- | --- |
| Department header | <img src="docs/images/readme/header-1440.png" alt="Department of Civil Engineering header at 1440 px: utility links, text size, dark mode and language controls, the IIT Roorkee logo and the department name" width="520"> | <img src="docs/images/readme/header-390.png" alt="The same header at 390 px: a menu button, the logo and the department name" width="180"> |
| Image card in a slider | <img src="docs/images/readme/image-card-1440.png" alt="Image card in a slider with previous and next arrows, next to a section heading and text" width="520"> | <img src="docs/images/readme/image-card-390.png" alt="The same image card at 390 px, full width, with the arrows under it" width="180"> |
| Stats cards, normal and inverted | <img src="docs/images/readme/stats-card-1440.png" alt="Two rows of four stats cards, one on a dark background and one on light blue" width="520"> | <img src="docs/images/readme/stats-card-390.png" alt="The same stats cards at 390 px, two per row" width="180"> |

[`structure.md`](structure.md) is the component reference listing every component's CSS classes, scripts, gallery page, and allowed child components.


## Quick start

You need Git and Node.js 22 or newer (`node --version`).

```sh
git clone https://github.com/IMGIITRoorkee/chakra-library.git
cd chakra-library
npm run dev
```

Open <http://127.0.0.1:8080/test/index.html> for the component gallery, or <http://127.0.0.1:8080/preview/> to see each header and footer fragment inside a page. Edit a file in `library/`, reload, and you see the change.

The fragments and demo pages link to the library on the live server with absolute URLs. `npm run dev` serves those URLs from your checkout instead, so you test your copy and not what's live. Options and troubleshooting are in [docs/local-development.md](docs/local-development.md).

`npm run dev` and `npm test` need nothing installed. The visual checks below need `npm ci` first.

To run the whole CMS (editor, API, transpiler and this library) on your machine, follow the [chakra-docker guide](https://github.com/IMGIITRoorkee/chakra-docker#readme).

## Project structure

| Path | What it is |
| --- | --- |
| `library/css/` | Styles. `index.css` imports `components/` (one file per component), `globals/` (fonts, reset) and `variables/` (colours, type scale) |
| `library/javascript/components/` | Browser scripts for the interactive components, plain `<script>` files with no build step |
| `library/html/` | Header and footer fragments that the transpiler pastes into pages, and a static copy of the menu (`menu.html`) |
| `library/assets/` | Icons (light and dark versions) and images |
| `Hindi/library/html/` | The fragments for the Hindi site |
| `headers/` | Data and templates that the department, centre and school headers are generated from |
| `test/` | The component gallery: `test/index.html` links one demo page per component in `test/components/` |
| `tests/` | Node tests for the dev server, gallery build, header generator and visual check tooling |
| `scripts/` | Dev server, gallery build, header generator and screenshot tooling |
| `docs/` | Guides for working on the library |
| `service/` | Deploy service configuration. Maintainers only |
| `.github/` | CI workflows, issue and pull request templates |

## Development

### Tests

```sh
npm test                  # node --test "tests/**/*.test.mjs", as the Unit tests workflow runs it on Node 22
npm run test:browser      # clicks through the interactive components in Chromium; needs npm ci and npx playwright install chromium
npm run headers:check     # generated headers match headers/, as the Headers workflow runs it
npm run headers:build     # regenerate the headers after changing headers/
```

### Visual and accessibility checks

Every pull request that touches `library/`, `Hindi/`, `test/`, `scripts/`, `tests/visual/` or `package*.json` gets screenshots of each gallery page at 390, 768 and 1440 px, a pixel diff against the base branch and an [axe](https://github.com/dequelabs/axe-core) check, posted as a comment. The check fails only if the pull request adds accessibility violations that aren't in `tests/visual/axe-baseline.json`. To run it yourself:

```sh
npm ci
npx playwright install chromium     # once
npm run screenshots                 # writes to .screenshots/
npm run screenshots -- --pages tabs,slider --compare .screenshots/base
```

[docs/visual-checks.md](docs/visual-checks.md) explains the options and how to update the baseline after fixing violations.

### Quality checks

The Library quality workflow runs these on every pull request. From the repo root:

```sh
# Comment style: no commented-out code, no long comment blocks, no issue references
git ls-files -z '*.js' '*.sh' '*.py' | xargs -0 python3 .github/scripts/comment_lint.py

# JavaScript syntax
for f in $(git ls-files 'library/javascript/*.js'); do node --check "$f"; done

# No clashing globals: the components share one global scope on a page
git ls-files -z 'library/javascript/components/*.js' ':!library/javascript/components/*_test.js' \
  | xargs -0 awk 'FNR==1{print ";"}1' > /tmp/components.js && node --check /tmp/components.js

# Copy-paste detection: fails if duplication grows past the threshold
npx --yes jscpd@4 . --pattern "**/*.{js,html,css}" --ignore "**/node_modules/**" \
  --min-lines 10 --min-tokens 70 --threshold 47 --reporters console
```

It also checks that every `<div>` in a fragment is closed, that every icon in `icon-library.js` exists, that `library/` and `Hindi/` use no `http://` URLs, and that no two paths differ only by case. Changes to `.github/` are linted with actionlint and zizmor.

### How a change reaches iitr.ac.in

1. A pull request is reviewed, passes CI and is merged into `staging`.
2. Deploys are manual. A maintainer runs the **Deploy** workflow: `staging` goes to the staging library first, and production loads `master`. The production deploy is refused unless the same code was deployed to staging first.
3. There is no build step: the files in the branch are exactly what is served.
4. CSS, JavaScript and assets are loaded by every published page, so a change shows the next time a browser loads the page. No page has to be republished.
5. Header and footer fragments are copied into a page when it's published, so a fragment change shows on a page only after that page is published again.

### Guides

- [docs/local-development.md](docs/local-development.md): the dev server, fragment preview and static gallery
- [docs/visual-checks.md](docs/visual-checks.md): screenshots, visual diff and accessibility checks
- [docs/browser-tests.md](docs/browser-tests.md): tests that click through the menu, tabs, accordions, sliders and tables in Chromium
- [docs/headers.md](docs/headers.md): how department, centre and school headers are generated
- [docs/adding-a-centre-header.md](docs/adding-a-centre-header.md): wiring a new header into Chakra
- [docs/search.md](docs/search.md): the search page and its configuration

## Contributing

Contributions are welcome, and this repo is [taking part in MergeFest 2026](CONTRIBUTING.md#taking-part-in-mergefest). Read [CONTRIBUTING.md](CONTRIBUTING.md) for setup, the rules for issues and pull requests, and what to attach as proof. Pull requests go against `staging`.

To take an issue labelled `easy`, `medium` or `hard`, comment `/claim` on it and wait until you're assigned.

Report security problems privately as described in [SECURITY.md](SECURITY.md), not in an issue.

## Related repos

| Repo | What it is |
| --- | --- |
| [chakra-frontend](https://github.com/IMGIITRoorkee/chakra-frontend) | The Next.js editor where pages are written |
| [chakra-backend](https://github.com/IMGIITRoorkee/chakra-backend) | The Django API: page data, publishing, file manager and auth |
| [chakra-core](https://github.com/IMGIITRoorkee/chakra-core) | The Scala transpiler that turns page XML into static HTML |
| [chakra-library](https://github.com/IMGIITRoorkee/chakra-library) | This repo: CSS, JavaScript and header/footer fragments loaded by published pages |
| [chakra-docker](https://github.com/IMGIITRoorkee/chakra-docker) | The Docker stack and local setup guide for the whole CMS |

## Licence

Licensed under the [Apache License 2.0](LICENSE).

Copyright 2021 Information Management Group, IIT Roorkee

The IIT Roorkee name and logos, and the other images of the institute in `library/assets/images/` and `test/assets/`, belong to their owners and are not covered by the licence. See [NOTICE](NOTICE). Past contributors are listed in [AUTHORS](AUTHORS).
