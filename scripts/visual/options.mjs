import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';

export const DEFAULT_WIDTHS = [390, 768, 1440];
export const DEFAULT_DARK_WIDTHS = [1440];
export const AXE_WIDTH = 1440;

export const USAGE = `Usage: npm run screenshots -- [options]

  --pages a,b           only these gallery pages (names from test/components, without .html)
  --out DIR             where screenshots, axe.json and summary.md go (default .screenshots)
  --root DIR            repository checkout to serve (default this checkout)
  --widths 390,768      viewport widths (default ${DEFAULT_WIDTHS.join(',')})
  --dark-widths 1440    dark-mode viewport widths, or "none" (default ${DEFAULT_DARK_WIDTHS.join(',')})
  --jobs N              pages captured in parallel (default twice the CPUs, at most 12)
  --compare DIR         pixel-diff against another run's --out directory
  --skip-capture        reuse the screenshots already in --out
  --capture-only        take screenshots and run axe, skip the baseline check
  --update-baseline     rewrite tests/visual/axe-baseline.json from this run
  --baseline FILE       axe baseline to check against
  --base-baseline FILE  the base branch's baseline, to flag PRs that raise it
`;

function list(value) {
  return value.split(',').map((s) => s.trim()).filter(Boolean);
}

export function variantName(width, theme = 'light') {
  return theme === 'dark' ? `${width}-dark` : String(width);
}

export function buildVariants(widths, darkWidths = []) {
  return [
    ...widths.map((width) => ({ width, theme: 'light', name: variantName(width, 'light') })),
    ...darkWidths.map((width) => ({ width, theme: 'dark', name: variantName(width, 'dark') })),
  ];
}

function parseWidthList(raw, flag) {
  const widths = list(raw).map(Number);
  if (!widths.length || widths.some((w) => !Number.isInteger(w) || w < 200 || w > 4000)) {
    throw new Error(`bad ${flag}: ${raw}`);
  }
  return [...new Set(widths)].sort((a, b) => a - b);
}

export function parseOptions(argv, { repoRoot, cwd = process.cwd(), cpus = os.availableParallelism?.() ?? 2 } = {}) {
  const { values } = parseArgs({
    args: argv,
    strict: true,
    options: {
      pages: { type: 'string' },
      out: { type: 'string', default: '.screenshots' },
      root: { type: 'string' },
      widths: { type: 'string' },
      'dark-widths': { type: 'string' },
      jobs: { type: 'string' },
      compare: { type: 'string' },
      'skip-capture': { type: 'boolean', default: false },
      'capture-only': { type: 'boolean', default: false },
      'update-baseline': { type: 'boolean', default: false },
      baseline: { type: 'string' },
      'base-baseline': { type: 'string' },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  const widths = values.widths ? parseWidthList(values.widths, '--widths') : [...DEFAULT_WIDTHS];
  const axeWidth = widths.includes(AXE_WIDTH) ? AXE_WIDTH : widths.at(-1);
  let darkWidths;
  if (values['dark-widths'] === undefined) {
    darkWidths = widths.includes(DEFAULT_DARK_WIDTHS[0]) ? [...DEFAULT_DARK_WIDTHS] : [axeWidth];
  } else if (values['dark-widths'].trim().toLowerCase() === 'none') {
    darkWidths = [];
  } else {
    darkWidths = parseWidthList(values['dark-widths'], '--dark-widths');
  }
  const jobs = values.jobs ? Number(values.jobs) : Math.max(2, Math.min(12, cpus * 2));
  if (!Number.isInteger(jobs) || jobs < 1) throw new Error(`bad --jobs: ${values.jobs}`);
  const resolve = (p) => (p ? path.resolve(cwd, p) : null);
  const opts = {
    help: values.help,
    pages: values.pages ? list(values.pages).map((p) => p.replace(/\.html$/, '')) : null,
    out: resolve(values.out),
    root: resolve(values.root) ?? repoRoot,
    widths,
    darkWidths,
    variants: buildVariants(widths, darkWidths),
    jobs,
    compare: resolve(values.compare),
    skipCapture: values['skip-capture'],
    captureOnly: values['capture-only'],
    updateBaseline: values['update-baseline'],
    baseline: resolve(values.baseline) ?? path.join(repoRoot, 'tests/visual/axe-baseline.json'),
    baseBaseline: resolve(values['base-baseline']),
    axeWidth,
    darkAxeWidth: darkWidths.length ? (darkWidths.includes(AXE_WIDTH) ? AXE_WIDTH : darkWidths.at(-1)) : null,
  };
  if (opts.captureOnly && (opts.updateBaseline || opts.compare)) throw new Error('--capture-only cannot be combined with --update-baseline or --compare');
  return opts;
}
