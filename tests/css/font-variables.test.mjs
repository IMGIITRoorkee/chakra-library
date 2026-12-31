import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const cssRoot = path.join(repoRoot, 'library/css');

function cssFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return cssFiles(full);
    return entry.name.endsWith('.css') ? [full] : [];
  });
}

const sheets = cssFiles(cssRoot).map((file) => ({
  file,
  name: path.relative(repoRoot, file),
  css: fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''),
}));
const defined = new Set(sheets.flatMap(({ css }) => [...css.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1])));

test('every font-family that uses a variable uses one that is defined', () => {
  const problems = [];
  for (const { name, css } of sheets) {
    for (const [, value] of css.matchAll(/font-family\s*:\s*([^;}]+)/g)) {
      // A function that isn't var(), like the old `car(--font-family-segoe)`, makes the rule invalid.
      const call = value.match(/([\w-]+)\(\s*(--[\w-]+)?/);
      if (!call) continue;
      if (call[1] !== 'var') problems.push(`${name}: font-family: ${value.trim()}`);
      else if (!defined.has(call[2])) problems.push(`${name}: ${call[2]} is not defined`);
    }
  }
  assert.deepEqual(problems, []);
});

test('every font file a stylesheet loads from the library is in the repo, with the same letter case', () => {
  const missing = [];
  for (const { file, name, css } of sheets) {
    for (const block of css.matchAll(/@font-face\s*{([^}]*)}/g)) {
      for (const [, url] of block[1].matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) {
        if (/^(https?:)?\/\/|^data:/.test(url)) continue;
        const target = path.resolve(path.dirname(file), url.split(/[?#]/)[0]);
        // readdirSync gives the real names, so this also fails on macOS and Windows.
        const exists = fs.existsSync(path.dirname(target))
          && fs.readdirSync(path.dirname(target)).includes(path.basename(target));
        if (!exists) missing.push(`${name}: ${url}`);
      }
    }
  }
  assert.deepEqual(missing, []);
});
