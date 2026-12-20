# Local development

You can work on the library with nothing but Node.js 20 or newer. There is nothing to install: the dev server and the gallery build use only Node's standard library.

```bash
git clone https://github.com/IMGIITRoorkee/chakra-library.git
cd chakra-library
npm run dev
```

Then open the URL it prints, usually <http://127.0.0.1:8080/test/index.html>. That page is the component gallery: it links to every demo page in `test/components/`. Edit a file under `library/`, reload the page, and you see your change.

Options:

```bash
npm run dev -- --port 3000          # another port
PORT=3000 npm run dev               # same thing
npm run dev -- --host 0.0.0.0       # reachable from your phone on the same Wi-Fi
```

## Why a dev server and not "open the file"

Most pages and fragments in this repo load the library from the live server with absolute URLs, for example:

```html
<script src="https://cmsredesign.channeli.in/library/javascript/components/menu.js"></script>
```

If you open such a page straight from disk, or with a generic static server, your browser fetches the **live** CSS and JavaScript, not the files you just edited. Your change seems to do nothing.

`npm run dev` fixes this while it serves files. Every HTML, CSS, JS, SVG, JSON and XML response has these prefixes replaced with the dev server's own address:

| In the file | Served as |
| --- | --- |
| `https://cmsredesign.channeli.in/...` | `http://127.0.0.1:8080/...` |
| `http://cmsredesign.channeli.in/...` | same |
| `//cmsredesign.channeli.in/...` | same |
| `http://localhost:5500/...` and `http://127.0.0.1:5500/...` (old Live Server links in some test pages) | same |

So `https://cmsredesign.channeli.in/library/css/index.css` is served from `library/css/index.css` in your checkout. Look-alike hosts such as `cmsredesign.channeli.in.example.com` are left alone. The rewrite lives in `scripts/lib/rewrite.mjs`.

The files on disk are never changed. Images, fonts and other binary files are sent unchanged. Every response has `Cache-Control: no-store`, so a normal reload always shows your latest edit.

### Why the repo keeps the absolute URLs

Production needs them. The CMS fetches header and footer fragments (`library/html/...`) when it builds a page, and pastes them as they are into pages on `iitr.ac.in` and department sites. A relative link such as `../assets/images/IITR_Logo.svg` inside a fragment would then point at the department site, not at the library, and break. The deploy is a plain `git pull` with no build step, so the files must stay exactly as production uses them. Do not "fix" the absolute URLs in a pull request. The dev server and the gallery build rewrite them for you.

## Viewing a header or footer fragment

Files in `library/html/` and `Hindi/library/html/` are fragments: a `<div class="ui header">` with no `<head>`, CSS or scripts. Opening one directly shows unstyled HTML.

Use the fragment preview instead:

- List of all fragments: <http://127.0.0.1:8080/preview/>
- One fragment: `http://127.0.0.1:8080/preview/<path to the fragment>`, for example <http://127.0.0.1:8080/preview/library/html/department_headers/header_ece.html>

The preview puts the fragment into a page with `library/css/index.css` and the same scripts a generated page loads (`search`, `menu`, `header`, `color_change`, `social-icon`, `icon-library`). That is close to what the CMS produces, so the menu, dark mode and text-size buttons work. Edit the fragment and reload.

The pages in `test/components/` such as `header.html`, `department-header.html` and `center-header.html` are older hand-made copies of headers. They can drift from the real fragments, so check your change in the preview too.

## The static gallery (GitHub Pages)

`scripts/build-gallery.mjs` makes a static copy of the gallery that needs no server:

```bash
node scripts/build-gallery.mjs --out _site --base /chakra-library/
```

`_site/` is build output; do not commit it.

It copies `library/`, `Hindi/` and `test/` into the output folder and applies the same rewrite, but to the path prefix given by `--base`. With `--base /chakra-library/`, `https://cmsredesign.channeli.in/library/css/index.css` becomes `/chakra-library/library/css/index.css`. Root-relative links into the repo (`/library/...`, `/Hindi/...`, `/test/...`) get the prefix too. Links to real site pages such as `/institute/pages/about.html` are left alone; they only work on the live site.

It also writes:

- `index.html`, which redirects to `test/index.html`
- `preview/`, a fragment preview page for every file in `library/html/` and `Hindi/library/html/`
- `.nojekyll`

At the end it lists any text file that still contains `cmsredesign.channeli.in`. There should be none.

`--base` must match the path the site is served from. For a project site at `https://<owner>.github.io/<repo>/` that is `/<repo>/`. Use `/` for a custom domain or a `<owner>.github.io` repository.

The workflow `.github/workflows/gallery.yml` runs this build on every push to the `mergefest` branch (or by hand from the Actions tab) and deploys it to GitHub Pages. A maintainer must set **Settings → Pages → Source** to **GitHub Actions** once.

To check a build under a sub-path locally, serve the folder that contains it:

```bash
mkdir -p /tmp/gallery && node scripts/build-gallery.mjs --out /tmp/gallery/chakra-library --base /chakra-library/
node -e "import('./scripts/dev-server.mjs').then(m => m.startServer({ root: '/tmp/gallery', port: 8081 })).then(s => console.log(s.url + '/chakra-library/'))"
```

The build refuses to write into a folder that is not empty unless it made that folder itself, so it cannot wipe out your files by mistake.

## Using the dev server from code

Tools such as screenshot scripts can start the server themselves:

```js
import { startServer } from './scripts/dev-server.mjs';

const { url, close } = await startServer({ port: 0 }); // port 0 picks a free port
// url is like "http://127.0.0.1:43127"
await close();
```

`startServer({ port = 8080, root = <repo root>, host = '127.0.0.1' })` resolves to `{ url, close }`.

## Tests

```bash
node --test tests/localdev/*.test.mjs
```

These cover the rewrite, the server (content types, redirects, path traversal), the gallery build, and that `test/index.html` links every page in `test/components/`. **If you add a demo page, add a link to it in `test/index.html`**, or the test fails.

## Troubleshooting

**My CSS or JS change does not show up.**
Check the address bar: it must start with `http://127.0.0.1:8080` (or your port), not `file://`. In DevTools → Network, the file should come from `127.0.0.1`, not `cmsredesign.channeli.in`. If something still loads from `cmsredesign.channeli.in`, its URL is built in a way the rewrite does not catch (for example split across two strings). Please open an issue with the page name.

**`Port 8080 is already in use`.**
Another program uses the port. Run `npm run dev -- --port 8081`.

**A header looks unstyled.**
You opened the fragment file itself (`/library/html/...`). Use `/preview/library/html/...` instead.

**Some images on the full sample pages are missing.**
The snapshot pages (`homepage.html`, `iitr.html`, `institiue-page.html`) refer to uploaded images that are not in this repo. That is expected.

**The search box shows no results.**
Search sends queries to an external search service, which may block requests from `127.0.0.1`. The search page layout still works.

**Fonts look different from the live site.**
Some fonts load from Google Fonts. Offline, the browser uses a fallback font.

**`403 Forbidden` or `400 Bad request`.**
The server refuses paths with `..`, encoded `..`, or NUL bytes, so it can only serve files inside the repo. Files and folders whose names start with a dot (such as `.git`) are not served either.
