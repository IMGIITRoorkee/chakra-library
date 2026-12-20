<!-- Title: say what this PR does, e.g. "Shrink the event date box on phones". Leave out issue numbers and prefixes like "feat:". -->
<!-- Base branch: `staging`. -->

Closes #

## Summary

<!-- What changed and why, in a few lines. Name the components and files you touched, how you did it, and anything you tried that didn't work. -->

## Type

<!-- Delete the ones that don't apply. -->

- Bug fix
- Responsive layout
- Accessibility
- Dark mode
- Performance
- Header or footer
- New component or gallery page
- Docs

## Screenshots

<!-- Required for any visual change: the gallery page for your component, before and after, at each width. Add dark mode or the Hindi page if your change affects them. -->

| Width | Before | After |
| --- | --- | --- |
| 390 px | | |
| 768 px | | |
| 1440 px | | |

<!-- Menus, sliders, accordions or anything that moves: add a short screen recording. -->

## Accessibility

<!-- Keyboard: which keys you pressed and what happened. Screen reader: which one, which browser, and what it announced. Write "Not affected" if your change can't affect either. -->

Tested on:

- Browser and OS (or phone):

## Merge Danger

**Door:** <!-- "two-way" if reverting the PR undoes it cleanly. "one-way" if it's hard to undo, e.g. pages have to be published again to pick up a fragment change. -->

**Blast Radius:** <!-- Which pages could break if this is wrong, e.g. "event lists", "every Hindi page", "every page with a menu". -->

## Checklist

- [ ] This PR closes exactly one issue, I'm assigned to it, and its base branch is `staging`
- [ ] `npm test` passes
- [ ] The comment check passes: `git ls-files -z '*.js' '*.mjs' '*.sh' '*.py' | xargs -0 python3 .github/scripts/comment_lint.py`
- [ ] If I changed header templates or data, I ran `npm run headers:build` and committed the regenerated files
- [ ] I didn't edit any generated header by hand
- [ ] I checked the bot's screenshots and accessibility report, and explained any change I didn't intend
- [ ] I've read [CONTRIBUTING.md](https://github.com/IMGIITRoorkee/chakra-library/blob/staging/CONTRIBUTING.md) and filled in every section above

## AI tools used

<!-- Which tools, and for what. "None" is fine. -->
