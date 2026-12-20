# Contributing

This library styles every page of iitr.ac.in built with Chakra: department, centre and school pages, faculty profiles, notices. Thousands of people open them on phones, on old laptops and with screen readers, so think about them when you change something.
It is part of MergeFest 2026 by IMG, IIT Roorkee.

## The one rule that matters most

**Open every pull request against the `mergefest` branch, never `staging`.**

`staging` is live: anything merged there is on iitr.ac.in within about a minute, with no build step in between. Maintainers check the pull requests merged into `mergefest` and move them to `staging` in batches once a week. If you open one against `staging` by mistake, click **Edit** next to its title and change the base to `mergefest`.

## Setup

You need Git and Node.js 20 or newer. Check with `node --version`. There's nothing to install: the library has no dependencies.

Fork the repo on GitHub, then clone your fork:

```sh
git clone https://github.com/<your-username>/chakra-library.git
cd chakra-library
git remote add upstream https://github.com/IMGIITRoorkee/chakra-library.git
git fetch upstream
```

Start the local server:

```sh
npm run dev
```

It serves the component gallery (`test/index.html`) and points the `cmsredesign.channeli.in` links in the fragments at your own copy, so you see your edits instead of what's live. [docs/local-development.md](docs/local-development.md) has the details, including how to open it on your phone.

Before you push, run:

```sh
npm test
```

CI runs it too, along with the checks in [Code style](#code-style).

## Picking an issue

Issues are labelled `easy`, `medium` and `hard`. If this is your first time here, start with an easy one.

Comment on an open issue to ask for it, and wait to be assigned before starting. If the issue asks for a proposal, post your plan as a comment first and wait for a maintainer to agree.

Each issue ends with "Done when", what has to work before it's merged, and "Attach", what to put in the pull request to show it.

Follow the MergeFest rules at <https://mergefest.channeli.in>.

Start each issue on a new branch from an up-to-date `mergefest`:

```sh
git fetch upstream
git checkout -b event-item-mobile upstream/mergefest
```

## Proof

Reviewers can't open every page of iitr.ac.in to check your change, so your pull request has to show it.

- **Anything visual** (CSS, fragments, icons, JavaScript that changes layout): screenshots at **390, 768 and 1440 px** wide, before and after, of the gallery page for the component you changed. If it can look different in dark mode or on the Hindi site, show that too.
- **Anything that moves** (menus, sliders, accordions, carousels): a short screen recording as well.
- **Accessibility work**: say how you tested it. For keyboard changes, list the keys you pressed and what happened. For screen reader changes, name the screen reader and browser (NVDA with Firefox, VoiceOver with Safari, TalkBack with Chrome) and write down what it announced.

A bot also takes screenshots at the same three widths, compares them with the base branch and runs an accessibility check, then comments on your pull request. If it reports a change you didn't intend, fix it or explain it. See [docs/visual-checks.md](docs/visual-checks.md). The bot's screenshots don't replace yours: yours show that you looked.

If your change needs a new gallery page or a new example on an existing one, add it in `test/components/` and link it from `test/index.html`.

## Headers

Department, centre and school headers in `library/html/department_headers/`, `center_headers/` and `school_headers/` (and the Hindi ones) are generated from the templates and data in `headers/`. Never edit a generated header by hand: change the template or the data, run

```sh
npm run headers:build
```

and commit both the source change and the regenerated files. CI runs `npm run headers:check` and fails if a generated file doesn't match its source. See [docs/headers.md](docs/headers.md).

## JavaScript

Every script in `library/javascript/` runs on every institute page that loads it, so a mistake there can break the menu or search for the whole site. Pull requests that change `library/javascript/` need approval from two maintainers instead of one.

- The scripts are plain browser scripts loaded with `<script>` tags. No `import`, no npm packages, no build step: what you commit is what browsers get.
- Functions that fragments call from `onclick` (such as `contrast_dark()`) are global. Don't rename or remove them without changing every fragment that calls them.
- Test in at least Chrome and Firefox, and on a phone or the browser's phone view.

## Code style

- Match the style of the file you're editing, and don't reformat code you aren't changing. A pull request that changes every line of a file can't be reviewed.
- CSS classes follow the existing pattern: `.ui.<component>` with child classes. Use the colour variables in `library/css/variables/colors.css` instead of new hard-coded colours, so dark mode keeps working.
- Fragments in `library/html/` and `Hindi/library/html/` keep their absolute `https://cmsredesign.channeli.in/...` links. They're pasted into pages on other domains, where relative links would break.
- Use `https://` for every URL in `library/` and `Hindi/`.
- Don't add files whose names differ only by case from an existing file (`Logo.png` and `logo.png`).
- Don't copy a whole component to change it slightly. CI measures copy-pasted code and fails if it grows.

### Comments

CI checks the comments in `.js`, `.mjs`, `.py` and `.sh` files with `.github/scripts/comment_lint.py`. It rejects:

- **commented-out code**: delete it, git keeps the history
- **comment blocks longer than two lines**: say what the code can't say in one or two lines, and put the longer story in the pull request
- **issue or pull request references** like `(#123)`: they belong in the pull request description
- **notes saying which tool wrote the code**

Only add a comment when it explains *why* the code is the way it is. To run the check yourself:

```sh
git ls-files -z '*.js' '*.mjs' '*.sh' '*.py' | xargs -0 python3 .github/scripts/comment_lint.py
```

## Commits and pull requests

- One issue per pull request, from a branch in your fork, against `mergefest`.
- The pull request must close that issue (`Closes #12`), and you must be assigned to it.
- Commit messages are one line in the imperative, saying what the commit does: "Shrink the event date box on phones", not "fixed css" or "feat(event): updates".
- The pull request title follows the same rule. Maintainers squash-merge, so it becomes the commit message: leave out issue numbers and prefixes like `feat:`.
- If it isn't finished yet, open it as a draft.
- Fill in every section of the pull request template.

## Review

Every pull request needs, before it can be merged:

- **CI passing**: unit tests, comment style, JavaScript syntax, fragment checks, copy-paste detection, and the visual and accessibility checks.
- **Approval from a maintainer** listed in [`.github/CODEOWNERS`](.github/CODEOWNERS), or two for changes to `library/javascript/`.

Reviewers may ask for changes. Push new commits to the same branch instead of opening a new pull request, reply to every comment, and resolve a conversation only once you've dealt with it. A new push dismisses earlier approvals, so ask for a re-review when you're done.

## Don'ts

- Don't open a public issue or pull request for a security problem. Follow [SECURITY.md](SECURITY.md).
- Don't change anything in `service/`. It runs the deploy server and only maintainers work on it.
- Don't edit generated headers by hand (see [Headers](#headers)).
- Don't add frameworks, CDNs or a build step to the library, and ask on the issue before adding any npm package.
- Don't add photos of people, or anything not already published on iitr.ac.in, to the gallery. Use placeholder images from `test/assets/`.
