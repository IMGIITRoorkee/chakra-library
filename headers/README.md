# headers/

The department, centre and school header fragments are **generated** from this folder:

```
library/html/department_headers/   Hindi/library/html/department_headers/
library/html/center_headers/       Hindi/library/html/center_headers/
library/html/school_headers/       Hindi/library/html/school_headers/
```

**Do not edit those HTML files by hand.** Edit the data or templates here, run `npm run headers:build`, and commit both the change here and the regenerated HTML. CI (`.github/workflows/headers.yml`) runs `npm run headers:check` and fails when a fragment differs from what the generator writes, or when a header file appears that the generator does not know about.

The fragments cannot carry a "generated, do not edit" comment themselves: the transpiler splices their bytes verbatim into every page, so this README and `docs/headers.md` carry the warning instead. The generated files stay committed because production is a plain `git pull` of this repo with no build step.

For the step-by-step contributor guide, see [`docs/headers.md`](../docs/headers.md).

## Layout

| Path | What it holds |
|---|---|
| `data/departments.json`, `data/centres.json`, `data/schools.json` | One entry per header, keyed by slug, with an `en` and/or `hi` line. This is what most changes touch. |
| `templates/department.html` | Layout with the logo and the heading side by side. Used by departments, schools and every Hindi header. |
| `templates/centre.html` | Layout that wraps the logo and heading in one extra `<div>`. Default for English centres. |
| `templates/centre-wide.html` | The same layout as `centre.html` in an older four-space formatting, used by ten English centres through the `wide` preset in `legacy-format.json`. |
| `templates/partials/` | Pieces shared by the templates: `upper-head.html` (the top bar: links, text size, contrast, language, search), `logo.html`, `heading.html`, `heading-text.html`. |
| `config.json` | Languages (output folder, default logo link, default sub-heading), kinds (output folder, data file, default template) and the hand-maintained files. |
| `legacy-format.json` | Whitespace quirks of the files as they were hand-written. See below. |

## Data fields

Each language line in `data/*.json` accepts:

| Field | Required | Meaning |
|---|---|---|
| `name` | yes | Main heading, e.g. `DEPARTMENT OF CIVIL ENGINEERING`. Write plain text; it is HTML-escaped. |
| `url` | no | Makes the heading a link. Leave it out for no link. |
| `subheading` | no | Defaults to `INDIAN INSTITUTE OF TECHNOLOGY ROORKEE` (English) or `भारतीय प्रौद्योगिकी संस्थान रुड़की` (Hindi). |
| `homeUrl` | no | Where the IITR logo links. Defaults to `https://iitr.ac.in/` or `https://iitr.ac.in/Hindi/`. |
| `template` | no | `department` or `centre`, to use the other layout than the kind's default. |
| `extraLogo` | no | `{ "src": "...", "alt": "..." }` shows a second logo next to the IITR logo (ECE, ICARS). |
| `file` | no | Output file name when it is not `header_<slug>.html`. Only for two old centre files; new headers should not set it. |

The slug and `file` decide the URL the CMS fetches (`https://cmsredesign.channeli.in/library/html/<kind>_headers/header_<slug>.html`). Renaming either breaks every `Header` row in the CMS that points at the old URL.

## Escaping

`{{name}}`-style values are HTML-escaped: `<` → `&lt;`, `>` → `&gt;`, `"` → `&quot;`, and `&` → `&amp;` unless it is followed by a space or ends the value. A bare `& ` is valid HTML and is how the existing SRIC header spells it, so it is left alone to keep that file byte-identical. Write Hindi as plain Unicode, not as `&#x...;` entities.

## Template syntax

A small subset of Mustache, implemented in `scripts/build-headers.mjs` with no dependencies:

| Syntax | Meaning |
|---|---|
| `{{name}}` | Value, HTML-escaped. Missing values are an error. |
| `{{{name}}}` | Value as is (used only for whitespace knobs). |
| `{{#name}}…{{/name}}` | Rendered when `name` is truthy; an object or list item becomes the scope inside. |
| `{{^name}}…{{/name}}` | Rendered when `name` is falsy or missing. |
| `{{> partial}}` | Includes `templates/partials/partial.html`, indented to the column of the tag. |

A line that holds only a section tag or a partial tag disappears from the output, so tags can sit on their own lines. Blank and whitespace-only lines are never indented.

## legacy-format.json

Before this folder existed, the 94 fragments were copied and edited by hand, so their whitespace drifted: extra blank lines, a stray space on an empty line, a missing final newline. Browsers ignore all of it, but the switch to generated files was required to change no production byte. `legacy-format.json` records those quirks per output file so the generator reproduces each file exactly. It never holds content: the generator rejects a `whitespace` entry whose two sides differ in anything but whitespace.

| Knob | Default | Meaning |
|---|---|---|
| `preset` | | Applies a named set of knobs from `presets` (only `wide`). |
| `template` | | Overrides the layout (used by `wide`). |
| `blank` | `""` | Contents of the two blank lines in the top bar. |
| `gapA` | `""` | Blank lines before the top bar's closing `</div>`. |
| `gapB` | `""` | Blank lines before `<div class="ui main-head">`. |
| `spacer` | absent | A whitespace-only line inside `logo-header`; `null` or absent means no line. |
| `headingInline`, `subInline` | `false` | Heading or sub-heading on one line instead of three. |
| `linkBreak` | `false` | The heading `<a>` split over four lines. |
| `spanBreak` | `false` | `</span` and `>` on separate lines in the language switch. |
| `eol` | `"\n"` | What follows the final `</div>`. |
| `shift` | | `{ "from": "...", "by": 2 }` indents every line from the first one containing `from`. |
| `whitespace` | `[]` | `[from, to]` pairs applied to the output; each `from` must match exactly once and differ from `to` only in whitespace. |

New headers need no entry here. If a template change makes an entry stop matching, the build stops with a message naming it: delete that entry (or the single knob) and rebuild. That file then gets the clean formatting, which is a whitespace-only change to what production serves. Deleting the whole file's entries is the eventual goal.

## Hand-maintained files

`config.json` lists files the generator leaves alone, with the reason for each:

- `library/html/center_headers/header_estate_office.html`
- `Hindi/library/html/center_headers/header_mgcl.html`

Edit those two directly. Any other file in the header folders must come from the data.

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

Both languages use the same header and footer templates. Language-specific values come from their respective JSON files.

Generated output paths:
- `library/html/header.html`
- `library/html/footer.html`
- `Hindi/library/html/header.html`
- `Hindi/library/html/footer.html`

Do not edit generated HTML by hand. After changing templates or data, run `npm run headers:build`, `npm run headers:check` and `npm test`.

Preserve the Hindi-only Maps and Weather embeds and the CMS phone and email placeholders.
