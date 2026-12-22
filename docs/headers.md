# Department, centre and school headers

Every department, centre and school site on iitr.ac.in shows a header band: the top bar (Contact Us, Directory, iConnect, Webmail, text size, contrast, language, search), the IITR logo, the unit's name and "INDIAN INSTITUTE OF TECHNOLOGY ROORKEE". Each band is one HTML fragment in this repo, in English and usually in Hindi:

```
library/html/department_headers/header_<slug>.html     Hindi/library/html/department_headers/header_<slug>.html
library/html/center_headers/header_<slug>.html         Hindi/library/html/center_headers/header_<slug>.html
library/html/school_headers/header_<slug>.html         Hindi/library/html/school_headers/header_<slug>.html
```

> **These files are generated. Do not edit them by hand.**
> They are built from `headers/` by `scripts/build-headers.mjs`. A pull request that changes one of them without the matching change in `headers/` fails the **Headers** check.

The generated files stay committed, at the same paths, because the CMS fetches them from `https://cmsredesign.channeli.in/library/html/...` and that server only runs `git pull`. There is no build step on deploy.

## Why

There used to be 94 copy-pasted files. Changing a link in the top bar meant editing all of them, and two people editing headers at the same time touched the same lines. Now:

- a name or link change is **one line** in `headers/data/*.json`;
- a change to every header is **one template edit** in `headers/templates/`;
- the HTML is rewritten by a script, so it cannot drift.

## The workflow

```bash
# 1. edit headers/data/*.json or headers/templates/**
npm run headers:build     # 2. regenerate the HTML
npm run headers:check     # 3. optional: what CI runs
git add headers library/html Hindi/library/html
git commit -m "Rename the Department of X header"
```

`npm run headers:build` prints every file it rewrote. Commit all of them together with the data or template change.

You need Node 20 or newer. There is nothing to install.

## Change one header

Open the data file for its kind (`headers/data/departments.json`, `centres.json` or `schools.json`) and find the slug. The slug is the part of the file name after `header_`:

```json
  "cse": {
    "en": { "name": "DEPARTMENT OF COMPUTER SCIENCE AND ENGINEERING", "url": "https://cse.iitr.ac.in" },
    "hi": { "name": "कंप्यूटर विज्ञान इंजीनियरिंग विभाग", "url": "https://cse.iitr.ac.in/Hindi/" }
  },
```

Change the `name` or `url`, run `npm run headers:build`, and commit. Two files at most change: the English and the Hindi fragment.

All fields (`subheading`, `homeUrl`, `template`, `extraLogo`, `file`) are described in [`headers/README.md`](../headers/README.md#data-fields).

## Add a department, centre or school

1. Pick a slug: short, lowercase, usually the acronym (`csdt`, `cra`, `ece`). It becomes the file name and the URL, so it cannot be changed later without updating the CMS.
2. Add an entry to the right data file (this one is made up). Keep the entries in alphabetical order, which also keeps two contributors from adding at the same spot.

   ```json
     "cxs": {
       "en": { "name": "CENTRE FOR EXAMPLE STUDIES", "url": "https://cxs.iitr.ac.in/" },
       "hi": { "name": "उदाहरण अध्ययन केंद्र", "url": "https://cxs.iitr.ac.in/Hindi/" }
     },
   ```

   - `name` in English is uppercase, like the others.
   - Leave `url` out if the unit has no site of its own yet. The heading then is not a link.
   - Leave the `hi` line out if there is no Hindi site; add it later.
   - The layout follows the kind: English centres get the logo and heading grouped (`templates/centre.html`), everything else gets them side by side (`templates/department.html`). Set `"template"` only to use the other one.
3. Run `npm run headers:build`. It writes `library/html/center_headers/header_cxs.html` and, with a `hi` line, `Hindi/library/html/center_headers/header_cxs.html`.
4. Open a PR against `staging`. Do not add anything to `headers/legacy-format.json`: it exists only for files that were hand-written before.
5. After the merge, wire the header up in the CMS: Steps 2 to 5 of [Adding a new centre header](adding-a-centre-header.md).

## Change every header

The shared markup lives in `headers/templates/`:

| To change | Edit |
|---|---|
| The top bar (links, text size, contrast, language switch, search) | `templates/partials/upper-head.html` |
| The IITR logo block | `templates/partials/logo.html`, and the logo lines in `templates/centre-wide.html` |
| The heading and sub-heading block | `templates/partials/heading.html`, `templates/partials/heading-text.html`, and the heading lines in `templates/centre-wide.html` |
| The outer structure | `templates/department.html`, `templates/centre.html`, `templates/centre-wide.html` |

Then run `npm run headers:build`; up to 94 files change in one commit.

Some old files keep whitespace quirks so the move to generated files changed no byte in production. They are recorded in `headers/legacy-format.json`. If your template change touches a line one of them targets, the build stops with a message like:

```
build-headers: library/html/center_headers/header_cfse.html: legacy-format "whitespace" entry "..." no longer matches; delete it from headers/legacy-format.json
```

Delete that entry and build again. That file then gets the clean formatting, which is harmless: browsers ignore the whitespace.

The two hand-maintained files (`library/html/center_headers/header_estate_office.html` and `Hindi/library/html/center_headers/header_mgcl.html`) are not generated. Apply a change to every header to them by hand, or move them to the data in the same PR.

## When CI fails

The **Headers** check reports one of:

- `<file>: differs from what headers/ generates`: the HTML was edited by hand, or the data changed and the build was not re-run. Put the change in `headers/`, run `npm run headers:build`, commit.
- `<file>: missing`: a data entry has no committed fragment yet. Run `npm run headers:build` and commit the new file.
- `<file>: not generated from headers/ and not listed as hand-maintained`: a header HTML file was added directly. Add an entry to `headers/data/` instead; the build writes the same file.

## How a header reaches a page

```
chakra-library (this repo)          chakra-backend                    chakra-core
headers/data + templates            Header DB row                     transpiler
  → generated fragment       →        folder → fragment URL     →     fetches the URL and
  served by cmsredesign                                               inlines it into pages
```

Generating the fragment is only the first step. The CMS shows a header on a folder's pages only when a `Header` row in chakra-backend maps that folder to the fragment's URL:

```
https://cmsredesign.channeli.in/library/html/<department|center|school>_headers/header_<slug>.html
https://cmsredesign.channeli.in/Hindi/library/html/<department|center|school>_headers/header_<slug>.html
```

So:

- **Changing a name or link** needs no CMS change. The URL stays the same; republish the unit's pages so the transpiler fetches the new HTML.
- **Adding a header** needs a new `Header` row and a republish: see [Adding a new centre header](adding-a-centre-header.md).
- **Renaming a slug or `file`** changes the URL and breaks the existing row. Avoid it; if it must happen, update the `Header` rows in the same deploy.

Headers are baked into pages at publish time, so any change shows on the live site only after the affected pages are regenerated.

## Moving an older pull request onto this scheme

A pull request that edits header HTML directly will conflict with, or fail, the **Headers** check. To rebase it:

1. Take the intended change from its diff: a new name or link becomes a data edit; a structural change shared by many files becomes a template edit.
2. Drop its edits to the generated HTML, apply the change in `headers/`, run `npm run headers:build`, and commit the result.

For example, a PR that once "synced the Hindi headers with the English design" by editing 38 Hindi files is no longer needed as such: every Hindi and English header now renders from the same `upper-head.html` and `logo.html`, so they cannot drift apart again.
## Institute header and footer

The institute-wide header and footer are generated from shared templates for both English and Hindi.

| Output | Source |
|---|---|
| `library/html/header.html` | `templates/institute-header.html` |
| `Hindi/library/html/header.html` | `templates/institute-header.html` |
| `library/html/footer.html` | `templates/institute-footer.html` |
| `Hindi/library/html/footer.html` | `templates/institute-footer.html` |

Language-specific strings live in:

- `headers/data/institute.en.json`
- `headers/data/institute.hi.json`

Edit these JSON files to change translated labels. Do not edit the generated HTML directly.

The Hindi footer retains its existing Google Maps iframe and weather widget through the conditional partials in `templates/partials/`. Keep these third-party embeds intact when changing the footer.

The CMS phone and email placeholders in the footer must also be preserved.

After changing a template or strings file, run:

```bash
npm run headers:build
npm run headers:check
npm test

**2. Ab `headers/README.md` kholo:**

```powershell
code headers/README.md
## Institute header and footer

The institute-wide header and footer are generated from shared templates:

| Path | What it holds |
|---|---|
| `templates/institute-header.html` | Shared institute header |
| `templates/institute-footer.html` | Shared institute footer |
| `data/institute.en.json` | English institute strings |
| `data/institute.hi.json` | Hindi institute strings |
| `templates/partials/hindi-footer-map.html` | Existing Hindi Google Maps embed |
| `templates/partials/hindi-footer-weather.html` | Existing Hindi weather widget and script |

Both languages use the same header and footer templates. Language-specific values are supplied by their respective JSON files.

The generated output paths are:

- `library/html/header.html`
- `library/html/footer.html`
- `Hindi/library/html/header.html`
- `Hindi/library/html/footer.html`

Do not edit these generated files by hand. Run `npm run headers:build` after editing templates or data, then verify with `npm run headers:check`.

The Hindi-only Maps and Weather embeds must remain intact. CMS phone and email placeholders must also be preserved.