#!/usr/bin/env node
import { copyFile, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { PRODUCTION_HOST, REPO_DIRS, isRewritable, rewriteForBase } from './lib/rewrite.mjs';
import {
  PREVIEW_PREFIX,
  fragmentIndexHtml,
  fragmentPreviewHtml,
  listFragments,
} from './lib/fragments.mjs';

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const MARKER = '.chakra-gallery';

export function normaliseBasePrefix(base) {
  if (/^https?:\/\//i.test(base)) return base.endsWith('/') ? base : `${base}/`;
  if (!base.startsWith('/')) throw new Error(`--base must start with "/" (got "${base}")`);
  return `/${base.split('/').filter(Boolean).join('/')}/`.replace(/^\/\/$/, '/');
}

const isInside = (child, parent) => child === parent || child.startsWith(parent + path.sep);

async function prepareOutDir(out, root) {
  if (isInside(root, out)) throw new Error(`Refusing to write the gallery over the repository (${out})`);
  for (const dir of REPO_DIRS) {
    if (isInside(out, path.join(root, dir))) throw new Error(`--out cannot be inside ${dir}/`);
  }
  let entries = [];
  try {
    entries = await readdir(out);
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  if (entries.length > 0 && !entries.includes(MARKER)) {
    throw new Error(`${out} is not empty and was not made by this script; pick another --out`);
  }
  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });
  await writeFile(path.join(out, MARKER), '');
}

async function writeText(file, text) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, text);
}

async function copyTree(root, rel, out, base, stats) {
  const entries = await readdir(path.join(root, rel), { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const childRel = path.join(rel, entry.name);
    if (entry.isDirectory()) {
      await copyTree(root, childRel, out, base, stats);
      continue;
    }
    if (!entry.isFile()) continue;
    const src = path.join(root, childRel);
    const dest = path.join(out, childRel);
    await mkdir(path.dirname(dest), { recursive: true });
    if (isRewritable(src)) {
      const original = await readFile(src, 'utf8');
      const rewritten = rewriteForBase(original, base);
      await writeFile(dest, rewritten);
      if (rewritten !== original) stats.rewritten++;
    } else {
      await copyFile(src, dest);
    }
    stats.files++;
  }
}

function redirectPage(target) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Chakra component gallery</title>
<meta http-equiv="refresh" content="0; url=${target}">
<link rel="canonical" href="${target}">
</head>
<body>
<p><a href="${target}">Open the component gallery</a></p>
</body>
</html>
`;
}

export async function findLeftovers(out) {
  const leftovers = [];
  const entries = await readdir(out, { recursive: true, withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const file = path.join(entry.parentPath ?? entry.path, entry.name);
    if (!isRewritable(file)) continue;
    const text = await readFile(file, 'utf8');
    if (text.includes(PRODUCTION_HOST)) leftovers.push(path.relative(out, file));
  }
  return leftovers.sort();
}

export async function buildGallery({ out, base = '/', root = REPO_ROOT } = {}) {
  if (!out) throw new Error('--out is required');
  const resolvedRoot = path.resolve(root);
  const resolvedOut = path.resolve(out);
  const prefix = normaliseBasePrefix(base);
  await prepareOutDir(resolvedOut, resolvedRoot);

  const stats = { files: 0, rewritten: 0, fragments: 0 };
  for (const dir of REPO_DIRS) {
    const info = await stat(path.join(resolvedRoot, dir)).catch(() => null);
    if (info?.isDirectory()) await copyTree(resolvedRoot, dir, resolvedOut, prefix, stats);
  }

  const fragments = await listFragments(resolvedRoot);
  const previewDir = path.join(resolvedOut, PREVIEW_PREFIX);
  await writeText(path.join(previewDir, 'index.html'), rewriteForBase(fragmentIndexHtml(fragments), prefix));
  for (const rel of fragments) {
    const fragment = await readFile(path.join(resolvedRoot, ...rel.split('/')), 'utf8');
    await writeText(path.join(previewDir, ...rel.split('/')), rewriteForBase(fragmentPreviewHtml(rel, fragment), prefix));
    stats.fragments++;
  }

  await writeText(path.join(resolvedOut, 'index.html'), redirectPage('test/index.html'));
  await writeText(path.join(resolvedOut, '.nojekyll'), '');

  const leftovers = await findLeftovers(resolvedOut);
  return { out: resolvedOut, base: prefix, ...stats, leftovers };
}

function parseArgs(argv) {
  const options = { base: '/' };
  for (let i = 0; i < argv.length; i++) {
    const [flag, inline] = argv[i].split('=', 2);
    const value = () => {
      const v = inline ?? argv[++i];
      if (v === undefined) throw new Error(`${flag} needs a value`);
      return v;
    };
    if (flag === '--out') options.out = value();
    else if (flag === '--base') options.base = value();
    else if (flag === '--help' || flag === '-h') options.help = true;
    else throw new Error(`Unknown option: ${argv[i]}`);
  }
  return options;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help || !options.out) {
    console.log('Usage: node scripts/build-gallery.mjs --out <dir> [--base /chakra-library/]');
    process.exit(options.help ? 0 : 2);
  }
  const result = await buildGallery(options);
  console.log(
    `Built ${result.files} files (${result.rewritten} rewritten) and ${result.fragments} fragment previews into ${result.out} for base ${result.base}`,
  );
  if (result.leftovers.length > 0) {
    console.warn(`Still mention ${PRODUCTION_HOST}:\n  ${result.leftovers.join('\n  ')}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
