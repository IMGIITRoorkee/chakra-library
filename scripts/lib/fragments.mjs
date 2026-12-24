import { readdir } from 'node:fs/promises';
import path from 'node:path';

export const FRAGMENT_DIRS = ['library/html', 'Hindi/library/html'];

export const PREVIEW_PREFIX = 'preview';

// Same scripts, in the same order, that generated iitr.ac.in pages load after the body.
const PAGE_SCRIPTS = ['search', 'menu', 'color_change', 'social-icon', 'icon-library'];

const PRODUCTION = 'https://cmsredesign.channeli.in';

export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const toPosix = (p) => p.split(path.sep).join('/');

export async function listFragments(root) {
  const found = [];
  for (const dir of FRAGMENT_DIRS) {
    let entries;
    try {
      entries = await readdir(path.join(root, dir), { recursive: true, withFileTypes: true });
    } catch (err) {
      if (err.code === 'ENOENT') continue;
      throw err;
    }
    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.endsWith('.html')) continue;
      const parent = entry.parentPath ?? entry.path;
      found.push(toPosix(path.relative(root, path.join(parent, entry.name))));
    }
  }
  return found.sort((a, b) => a.localeCompare(b));
}

export function isFragmentPath(relPath) {
  return FRAGMENT_DIRS.some((dir) => relPath.startsWith(`${dir}/`)) && relPath.endsWith('.html');
}

// Production absolute URLs on purpose: the caller runs the page through the same rewrite as every other file.
export function fragmentPreviewHtml(relPath, fragment) {
  const lang = relPath.startsWith('Hindi/') ? 'hi' : 'en';
  const scripts = PAGE_SCRIPTS.filter(name => name !== 'menu' || fragment.includes('menuContainer')).map(
    (name) => `<script src="${PRODUCTION}/library/javascript/components/${name}.js"></script>`,
  ).join('\n');
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Preview: ${escapeHtml(relPath)}</title>
<script src="${PRODUCTION}/library/javascript/components/header.js"></script>
<link rel="stylesheet" href="${PRODUCTION}/library/css/index.css">
</head>
<body>
${fragment}
<p style="margin:2rem;font:14px/1.5 sans-serif;color:var(--black);overflow-wrap:anywhere">
Fragment preview of <code>${escapeHtml(relPath)}</code>, wrapped the way generated pages include it.
</p>
${scripts}
</body>
</html>
`;
}

export function fragmentIndexHtml(fragments) {
  const groups = new Map();
  for (const rel of fragments) {
    const dir = path.posix.dirname(rel);
    if (!groups.has(dir)) groups.set(dir, []);
    groups.get(dir).push(rel);
  }
  const sections = [...groups]
    .map(([dir, files]) => {
      const items = files
        .map((rel) => {
          const name = path.posix.basename(rel, '.html');
          return `<li><a href="${escapeHtml(rel)}">${escapeHtml(name)}</a> <a class="raw" href="../${escapeHtml(rel)}">raw</a></li>`;
        })
        .join('\n');
      return `<section>\n<h2>${escapeHtml(dir)} <small>(${files.length})</small></h2>\n<ul>\n${items}\n</ul>\n</section>`;
    })
    .join('\n');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Header and footer fragments</title>
<style>
body { font: 16px/1.5 system-ui, sans-serif; max-width: 70rem; margin: 2rem auto; padding: 0 1rem; color: #1d1d1d; }
ul { columns: 16rem; padding-left: 1.2rem; }
small, .raw { color: #666; font-size: 0.8em; }
</style>
</head>
<body>
<p><a href="../test/index.html">Back to the component gallery</a></p>
<h1>Header and footer fragments</h1>
<p>Each link wraps a fragment in a page with the library CSS and JavaScript, as the CMS does when it builds a page. "raw" opens the file itself.</p>
${sections}
</body>
</html>
`;
}
