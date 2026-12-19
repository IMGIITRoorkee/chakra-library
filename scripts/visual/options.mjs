import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';

export const DEFAULT_WIDTHS = [390, 768, 1440];
export const AXE_WIDTH = 1440;

export const USAGE = `Usage: npm run screenshots -- [options]

  --pages a,b           only these gallery pages (names from test/components, without .html)
  --out DIR             where screenshots, axe.json and summary.md go (default .screenshots)
  --root DIR            repository checkout to serve (default this checkout)
  --widths 390,768      viewport widths (default ${DEFAULT_WIDTHS.join(',')})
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

export function parseOptions(argv, { repoRoot, cwd = process.cwd(), cpus = os.availableParallelism?.() ?? 2 } = {}) {
  const { values } = parseArgs({
    args: argv,
    strict: true,
    options: {
      pages: { type: 'string' },
      out: { type: 'string', default: '.screenshots' },
      root: { type: 'string' },
      widths: { type: 'string' },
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
  const widths = values.widths ? list(values.widths).map(Number) : DEFAULT_WIDTHS;
  if (widths.some((w) => !Number.isInteger(w) || w < 200 || w > 4000)) throw new Error(`bad --widths: ${values.widths}`);
  const jobs = values.jobs ? Number(values.jobs) : Math.max(2, Math.min(12, cpus * 2));
  if (!Number.isInteger(jobs) || jobs < 1) throw new Error(`bad --jobs: ${values.jobs}`);
  const resolve = (p) => (p ? path.resolve(cwd, p) : null);
  const opts = {
    help: values.help,
    pages: values.pages ? list(values.pages).map((p) => p.replace(/\.html$/, '')) : null,
    out: resolve(values.out),
    root: resolve(values.root) ?? repoRoot,
    widths: [...new Set(widths)].sort((a, b) => a - b),
    jobs,
    compare: resolve(values.compare),
    skipCapture: values['skip-capture'],
    captureOnly: values['capture-only'],
    updateBaseline: values['update-baseline'],
    baseline: resolve(values.baseline) ?? path.join(repoRoot, 'tests/visual/axe-baseline.json'),
    baseBaseline: resolve(values['base-baseline']),
  };
  opts.axeWidth = opts.widths.includes(AXE_WIDTH) ? AXE_WIDTH : opts.widths.at(-1);
  if (opts.captureOnly && (opts.updateBaseline || opts.compare)) throw new Error('--capture-only cannot be combined with --update-baseline or --compare');
  return opts;
}
