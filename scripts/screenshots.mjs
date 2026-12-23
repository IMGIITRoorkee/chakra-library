import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseOptions, USAGE } from './visual/options.mjs';
import {
  AXE_TAGS, baselineRaises, buildBaseline, countsByPage, diffAgainstBaseline, markNewTargets, stableStringify, totalsByRule,
} from './visual/axe-baseline.mjs';
import { renderSummary } from './visual/summary.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIFF_DIR = '_diff';

function shown(file) {
  const rel = path.relative(process.cwd(), file);
  return rel.startsWith('..') ? file : rel;
}

async function readJson(file) {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw new Error(`cannot read ${file}: ${err.message}`);
  }
}

async function galleryPages(root, filter) {
  const dir = path.join(root, 'test/components');
  const all = (await fs.readdir(dir)).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5)).sort();
  if (!filter) return all;
  const unknown = filter.filter((p) => !all.includes(p));
  if (unknown.length) throw new Error(`unknown page(s): ${unknown.join(', ')}`);
  return filter;
}

async function runCapture(opts, pages) {
  const { capture } = await import('./visual/capture.mjs');
  await fs.mkdir(opts.out, { recursive: true });
  await Promise.all(pages.map((p) => fs.rm(path.join(opts.out, p), { recursive: true, force: true })));
  await fs.rm(path.join(opts.out, DIFF_DIR), { recursive: true, force: true });
  const started = Date.now();
  const variantNames = opts.variants.map((v) => v.name);
  console.log(`Capturing ${pages.length} pages × ${opts.variants.length} variants (${variantNames.join(', ')}) from ${opts.root} (${opts.jobs} in parallel)`);
  const { results, blocked } = await capture({
    root: opts.root,
    pages,
    widths: opts.widths,
    darkWidths: opts.darkWidths,
    axeWidth: opts.axeWidth,
    darkAxeWidth: opts.darkAxeWidth,
    outDir: opts.out,
    jobs: opts.jobs,
  });
  const axePages = {};
  for (const r of results) {
    if (r.theme === 'light' && r.width === opts.axeWidth) {
      axePages[r.page] = r.error ? { error: r.error } : { violations: r.violations };
    } else if (r.theme === 'dark' && r.width === opts.darkAxeWidth) {
      axePages[`${r.page}/dark`] = r.error ? { error: r.error } : { violations: r.violations };
    }
  }
  const captureErrors = results
    .filter((r) => r.error)
    .map(({ page, width, theme, variant, error }) => ({ page, width, theme, variant, error }))
    .sort((a, b) => (a.page < b.page ? -1 : a.page > b.page ? 1 : a.theme < b.theme ? -1 : a.theme > b.theme ? 1 : a.width - b.width));
  const brokenRequests = Object.fromEntries(
    results
      .filter((r) => r.broken && ((r.theme === 'light' && r.width === opts.axeWidth) || (r.theme === 'dark' && r.width === opts.darkAxeWidth)))
      .map((r) => [r.theme === 'dark' ? `${r.page}/dark` : r.page, r.broken])
      .sort(([a], [b]) => (a < b ? -1 : 1)),
  );
  const seconds = Math.round((Date.now() - started) / 100) / 10;
  await fs.writeFile(path.join(opts.out, 'axe.json'), stableStringify({ version: 1, tags: AXE_TAGS, width: opts.axeWidth, darkWidth: opts.darkAxeWidth, pages: axePages }));
  await fs.writeFile(path.join(opts.out, 'manifest.json'), stableStringify({
    pages, widths: opts.widths, darkWidths: opts.darkWidths, variants: variantNames, blocked, brokenRequests, captureErrors, seconds,
  }));
  const hosts = Object.entries(blocked);
  if (hosts.length) console.log(`Blocked ${hosts.map(([h, n]) => `${h} (${n})`).join(', ')}`);
  console.log(`Captured in ${seconds}s`);
}

async function compareRuns(opts, baseDir, pages) {
  const { diffImages } = await import('./visual/diff.mjs');
  const baseManifest = (await readJson(path.join(baseDir, 'manifest.json'))) ?? { pages: [] };
  const allPages = [...new Set([...pages, ...(opts.pagesFilter ? [] : baseManifest.pages)])].sort();
  const variants = opts.variants.map((v) => v.name);
  const rows = [];
  for (const page of allPages) {
    const cells = {};
    await Promise.all(variants.map(async (variant) => {
      cells[variant] = await diffImages(
        path.join(baseDir, page, `${variant}.png`),
        path.join(opts.out, page, `${variant}.png`),
        path.join(opts.out, DIFF_DIR, page, `${variant}.png`),
      );
    }));
    rows.push({ page, cells });
  }
  return { widths: opts.widths, darkWidths: opts.darkWidths, variants, rows };
}

function total(axeReport) {
  if (!axeReport) return undefined;
  return Object.values(countsByPage(axeReport)).reduce((sum, rules) => sum + Object.values(rules).reduce((a, b) => a + b, 0), 0);
}

async function main() {
  const opts = parseOptions(process.argv.slice(2), { repoRoot });
  if (opts.help) {
    console.log(USAGE);
    return 0;
  }
  const pages = await galleryPages(opts.root, opts.pages);
  opts.pagesFilter = Boolean(opts.pages);
  if (!opts.skipCapture) await runCapture(opts, pages);
  if (opts.captureOnly) return 0;

  const axeReport = await readJson(path.join(opts.out, 'axe.json'));
  if (!axeReport) throw new Error(`no axe.json in ${opts.out}; run without --skip-capture first`);
  const manifest = (await readJson(path.join(opts.out, 'manifest.json'))) ?? {};
  if (opts.pagesFilter) {
    axeReport.pages = Object.fromEntries(Object.entries(axeReport.pages).filter(([p]) => pages.includes(p.replace(/\/dark$/, ''))));
  }

  if (opts.updateBaseline) {
    const previous = opts.pagesFilter ? await readJson(opts.baseline) : null;
    const baseline = buildBaseline(axeReport, previous);
    await fs.mkdir(path.dirname(opts.baseline), { recursive: true });
    await fs.writeFile(opts.baseline, stableStringify(baseline));
    console.log(`Wrote ${shown(opts.baseline)}`);
    for (const [id, t] of Object.entries(totalsByRule(axeReport))) console.log(`  ${id}: ${t.nodes} element${t.nodes === 1 ? '' : 's'} on ${t.pages} page${t.pages === 1 ? '' : 's'}`);
    return 0;
  }

  const baseline = await readJson(opts.baseline);
  if (!baseline) console.warn(`No baseline at ${opts.baseline}: every violation counts as new.`);
  const diff = diffAgainstBaseline(axeReport, baseline);
  const raises = opts.baseBaseline && baseline ? baselineRaises(await readJson(opts.baseBaseline), baseline) : [];
  const visual = opts.compare ? await compareRuns(opts, opts.compare, pages) : null;
  const baseAxe = opts.compare ? await readJson(path.join(opts.compare, 'axe.json')) : null;
  diff.added = markNewTargets(diff.added, baseAxe);
  const summary = renderSummary({
    visual,
    axe: { diff, raises, headTotal: total(axeReport), baseTotal: total(baseAxe) },
    blocked: manifest.blocked ?? {},
    captureErrors: manifest.captureErrors ?? [],
  });
  const summaryFile = path.join(opts.out, 'summary.md');
  await fs.writeFile(summaryFile, summary);

  if (visual) {
    const changed = visual.rows.filter((r) => Object.values(r.cells).some((c) => c.status !== 'same'));
    console.log(`${changed.length} of ${visual.rows.length} pages look different; diff images in ${path.join(opts.out, DIFF_DIR)}`);
  }
  for (const v of diff.added) console.log(`NEW ${v.page}: ${v.id} (${v.baseline} → ${v.current}) ${v.help}`);
  if (diff.fixed.length) console.log(`${diff.fixed.length} rule(s) improved on the baseline; run with --update-baseline to lock that in.`);
  console.log(`Summary: ${shown(summaryFile)}`);
  return diff.added.length ? 1 : 0;
}

main().then((code) => { process.exitCode = code; }, (err) => {
  console.error(`screenshots: ${err.message}`);
  if (err.code === 'ERR_PARSE_ARGS_UNKNOWN_OPTION') console.error(USAGE);
  process.exitCode = 2;
});
