# Adding a New Centre Header

How to add a header for a new IITR Centre (or Department / School) and wire it up so it actually renders on that centre's pages.

The process touches **three repositories** — do them in order.

## Mental model

```
chakra-library                 chakra-backend                   chakra-core
(static HTML fragment)    →    (Header DB row: folder→URL)  →   (transpiler
                                                                  splices the URL
                                                                  into XML pages)
```

The fragment in `chakra-library` is dumb HTML. The **database row in `chakra-backend` is what connects a folder of pages to that fragment**. The transpiler `chakra-core` fetches the URL at build time and inlines the HTML.

Deploying only the fragment is not enough. Creating only the DB row is not enough. You need both.

## Step 1 — Add the header to the data (`chakra-library`)

Header fragments are generated from `headers/`; do not create or edit the HTML by hand (CI rejects it). Full guide: [docs/headers.md](headers.md).

1. Pick a short slug — typically the centre's acronym in lowercase. Examples: `csst`, `cra`, `csdt`. It becomes the file name and therefore the URL in Step 3, so choose it once.
2. Add an entry to `headers/data/centres.json` (alphabetical order):
   ```json
     "<slug>": {
       "en": { "name": "CENTRE FOR …", "url": "https://<centre-subdomain>.iitr.ac.in/" },
       "hi": { "name": "… केंद्र", "url": "https://<centre-subdomain>.iitr.ac.in/Hindi/" }
     },
   ```
   - `name`: the centre's full name, **in uppercase** for English.
   - `url` (optional): makes the heading a link. Use the centre's subdomain if it has one, otherwise its `iitr.ac.in/Centres/…` page. If you don't know, leave `url` out — the heading is then plain text, like `header_cra.html`.
   - `hi` (optional): leave it out if there is no Hindi site yet.
3. Run `npm run headers:build`. It writes `library/html/center_headers/header_<slug>.html` (and the Hindi one). Commit the data change and the generated files together.
4. Open a PR against `staging`; see CONTRIBUTING.md. Keep the commit focused, and don't bundle unrelated asset changes.

**Sibling kinds** follow the same pattern: `headers/data/departments.json` → `department_headers/`, `headers/data/schools.json` → `school_headers/`. The wiring steps below are identical.

## Step 2 — Wait for deployment

Merging to `staging` does not publish anything.
Run the **Deploy** workflow with target `staging` and check the header there.
Then promote `staging` to `master` and run **Deploy** from `master` with target `production`, which starts the Jenkins job `chakra-library-prod`.
Fragments are then served from:

```
https://cmsredesign.channeli.in/library/html/center_headers/header_<slug>.html
```

Verify the file is actually reachable before moving on:

```bash
curl -I https://cmsredesign.channeli.in/library/html/center_headers/header_<slug>.html
```

`200 OK` = deployed. `404` = Jenkins didn't pick it up yet — check the job's last build log before continuing.

## Step 3 — Create the `Header` DB row (`chakra-backend`)

This is the step most often forgotten. Without it, pages still render with no header (or with a stale parent-folder header).

1. Open the CMS admin: `/admin/generator/header/add/`.
2. Fill in:
   - **Folder** — the centre's folder in the filemanager tree (e.g. `Centre for Semiconductor Design and Technology`). **Not** an `INDEX` or sub-page — attach at the centre level so everything below inherits.
   - **Header url** — the full URL from Step 2, e.g. `https://cmsredesign.channeli.in/library/html/center_headers/header_<slug>.html`.
3. Save.

### Why folder-level, not page-level

`Header.get_header()` walks the folder tree **upward** from any XML page until it finds the first matching `Header` row (`chakra-backend/generator/models/header.py`). One row at the centre level therefore covers every current and future sub-page without further config. Attaching at `INDEX` means every new sibling page needs its own row — avoid.

## Step 4 — Regenerate the pages

Headers are resolved and **baked into the final HTML at transpile time**, not at page-load time. Pages generated *before* the Header row existed still have stale HTML.

Trigger a re-generate from the filemanager UI (Publish / Regenerate) for the centre folder, or run whatever management command your team uses.

## Step 5 — Verify on the live page

1. Shift-reload the centre's INDEX page.
2. Confirm the full department header band renders (navigation links, accessibility toggles, IITR logo, centre name).
3. If only the breadcrumb shows:
   - View page source. If `<div class="ui header department">` is **absent**, re-generate — the transpile didn't pick up the new DB row.
   - If the div is **present** but invisible, it's a CSS / caching issue, not a config issue.

## Troubleshooting

### Jenkins build is `UNSTABLE` with `bash: syntax error: unexpected end of file`

The SSH exec command in the Jenkins job has a trailing `&&` with no right-hand command. Someone probably removed a PR-specific verification step (e.g. a `grep` for a prior fix) without also removing the `&&` that linked to it. Fix is to either delete the dangling `&&` or restore the missing command. Steady-state exec should look like:

```bash
cd /home/ubuntu/cms3.0/chakra-library &&
sudo git pull origin staging --rebase
```

If you want a post-deploy sanity log line, keep:

```bash
cd /home/ubuntu/cms3.0/chakra-library &&
sudo git pull origin staging --rebase &&
echo "PWD=$(pwd)" &&
sudo git log -1 --oneline
```

### PR-specific assertions in Jenkins

If you add a one-off check for a specific PR (e.g. `grep "NEW TEXT" library/html/center_headers/header_<slug>.html`), mark it with a comment so the next person knows to remove it cleanly:

```bash
# TEMP: remove after PR #XXX deploy verified
sudo grep -n "CENTRE FOR …" library/html/center_headers/header_<slug>.html
```

### Page XML has an explicit `<Header header-url="…">`

Hand-authored XMLs sometimes hardcode a header URL. This **overrides** the folder inheritance. Either update the attribute to the new URL or remove the attribute so the DB lookup takes over.

### Centre has no subdomain or `iitr.ac.in/Centres/…` URL yet

Leave `url` out of the centre's entry in `headers/data/centres.json` for now — the heading renders without a link, like `header_cra.html`. Add the `url` in a follow-up PR once the centre's URL is confirmed.

## Files that define this pipeline

- Fragment data and templates: `headers/` (this repo), generated by `scripts/build-headers.mjs`
- Fragment location: `library/html/center_headers/` (this repo, generated)
- Header model + lookup: `chakra-backend/generator/models/header.py`
- Transpile entry: `chakra-backend/generator/utils/transpiler.py`
- Header XML spec: `chakra-core/src/main/scala/transpiler/format/specs/HeaderSpec.scala`
- Deploy workflow: `.github/workflows/deploy.yml` (this repo), which starts the Jenkins jobs `chakra-library-staging` and `chakra-library-prod`
