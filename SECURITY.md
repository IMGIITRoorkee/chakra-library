# Security

## Reporting a problem

Report security problems privately through GitHub: open the repo's **Security** tab and click **Report a vulnerability**, or go straight to [the private form](https://github.com/IMGIITRoorkee/chakra-library/security/advisories/new). Only the maintainers can see the report, and you can discuss the fix with them there.

Please don't open a public issue, pull request or discussion about it, and don't post it in a MergeFest group. This library runs on every iitr.ac.in page built with Chakra, so a public report puts real visitors at risk until it's fixed.

Include:

- what the problem is and where (file and line, or the page URL)
- the steps to reproduce it
- what an attacker could do with it

## Scope

- everything in `library/` and `Hindi/library/`: CSS, JavaScript, header and footer fragments, assets
- `service/`, the deploy webhook and its server configuration
- the GitHub Actions workflows in `.github/`

Problems in Chakra itself (the editor, the page builder) or in other institute sites also go to the maintainers through this form; they'll pass them on to the right team.

## Testing

Test only against your own local copy (`npm run dev`). Don't run scanners against iitr.ac.in or cmsredesign.channeli.in, and don't try to read or change data that isn't yours.
