# chakra-library

[![Licence: Apache-2.0](https://img.shields.io/badge/licence-Apache--2.0-blue.svg)](LICENSE)

The CSS, JavaScript, icons and header/footer HTML behind every page of [iitr.ac.in](https://iitr.ac.in) built with Chakra, IIT Roorkee's content management system.
Built and maintained by IMG, IIT Roorkee. This repo is taking part in MergeFest 2026, IMG's contribution event: see [how to take part](CONTRIBUTING.md#taking-part-in-mergefest).

Chakra is five repos:

| Repo | What it is |
| --- | --- |
| [chakra-frontend](https://github.com/IMGIITRoorkee/chakra-frontend) | The editor (Next.js) where departments build and publish their pages |
| [chakra-backend](https://github.com/IMGIITRoorkee/chakra-backend) | The API (Django): page data, publishing, file manager, sign-in |
| [chakra-core](https://github.com/IMGIITRoorkee/chakra-core) | The transpiler (Scala) that turns a page's XML into static HTML |
| [chakra-library](https://github.com/IMGIITRoorkee/chakra-library) | This repo: the styles, scripts and fragments every page loads |
| [chakra-docker](https://github.com/IMGIITRoorkee/chakra-docker) | The Docker stack, and the [setup guide](https://github.com/IMGIITRoorkee/chakra-docker#readme) for running all of Chakra locally |

Pages made in Chakra don't bundle their own styles. Each one loads them from this repo, as it is served at `https://cmsredesign.channeli.in/library/...`, so a change here shows up on every department, centre and school page at once.

## What's in the repo

| Path | What it is |
| --- | --- |
| `library/css/` | Styles. `index.css` imports one file per component from `components/`, plus `globals/` (fonts, reset) and `variables/` (colours, type scale). |
| `library/javascript/components/` | Behaviour: menu, slider, carousel, tabs, accordion, dark mode, icons, search. |
| `library/html/` | Header, footer and menu fragments. Chakra fetches them when it builds a page and pastes them in as they are. `department_headers/`, `center_headers/` and `school_headers/` hold one header per unit. |
| `library/assets/` | Icons (light and dark versions) and images. |
| `Hindi/library/html/` | The same fragments for the Hindi site. |
| `test/` | The component gallery: one demo page per component in `test/components/`, listed in `test/index.html`. |
| `docs/` | Guides for working on the library. |
| `service/` | Deployment setup for the cmsredesign server (a webhook service and its nginx config). Maintainers only. |

`structure.md` lists the components and which ones can go inside which.

## Quick start

You need Git and Node.js 20 or newer.

```sh
git clone https://github.com/IMGIITRoorkee/chakra-library.git
cd chakra-library
npm run dev
```

`npm run dev` serves the repo locally and points the `cmsredesign.channeli.in` links in the fragments at your own copy, so the gallery shows your edits instead of what's live. See [docs/local-development.md](docs/local-development.md).

Run the checks with `npm test`.

## How a change reaches iitr.ac.in

1. A pull request is merged into `staging`.
2. The deploy job pulls `staging` on the cmsredesign server. There is no build step, so the files in `staging` are exactly what is served, usually within a minute.
3. CSS and JavaScript changes reach every page straight away, the next time a browser loads it.
4. Header, footer and menu fragments are copied into a page when Chakra builds it, so a page only shows a new fragment after it is published again.

Because `staging` is live, every pull request needs screenshots, passing checks and a maintainer's approval before it is merged. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Docs

- [CONTRIBUTING.md](CONTRIBUTING.md): how to take part in MergeFest, set up and open a pull request
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md): how we treat each other
- [docs/local-development.md](docs/local-development.md): running the gallery locally
- [docs/headers.md](docs/headers.md): how department, centre and school headers are generated
- [docs/adding-a-centre-header.md](docs/adding-a-centre-header.md): wiring a new header into Chakra
- [docs/visual-checks.md](docs/visual-checks.md): the screenshots, visual diff and accessibility checks on every pull request
- [docs/search.md](docs/search.md): the search page and its configuration
- [SECURITY.md](SECURITY.md): reporting a security problem

## Licence

The code is under the [Apache-2.0 licence](LICENSE). The IIT Roorkee logos and other images of the institute in `library/assets/images/` and `test/assets/` belong to their owners and are not covered by it.

Past contributors are listed in [AUTHORS](AUTHORS).
