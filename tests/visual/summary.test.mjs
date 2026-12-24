import test from 'node:test';
import assert from 'node:assert/strict';
import { cell, COMMENT_MARKER, formatPercent, renderSummary } from '../../scripts/visual/summary.mjs';

const emptyDiff = { added: [], fixed: [], errors: [] };
const same = { status: 'same', percent: 0 };

test('formats pixel changes', () => {
  assert.equal(formatPercent(same), '–');
  assert.equal(formatPercent({ status: 'changed', percent: 0.004 }), '<0.01%');
  assert.equal(formatPercent({ status: 'changed', percent: 12.345 }), '12.35%');
  assert.equal(formatPercent({ status: 'changed', percent: 1, sizeChanged: true, baseSize: [390, 100], headSize: [390, 120] }), '1.00% (height 100→120)');
  assert.equal(formatPercent({ status: 'added' }), 'new');
  assert.equal(formatPercent({ status: 'removed' }), 'removed');
});

test('escapes table cells', () => {
  assert.equal(cell('a|b\n<img>'), 'a\\|b &lt;img&gt;');
});

test('passing summary with no visual changes', () => {
  const md = renderSummary({
    visual: { widths: [390, 1440], rows: [{ page: 'card', cells: { 390: same, 1440: same } }] },
    axe: { diff: emptyDiff, headTotal: 10, baseTotal: 10 },
  });
  assert.ok(md.startsWith(COMMENT_MARKER));
  assert.match(md, /Result: passing/);
  assert.match(md, /No visual differences/);
  assert.match(md, /Violating elements on this branch: 10 \(base branch: 10\)/);
  assert.doesNotMatch(md, /<details><summary>All pages/);
});

test('lists changed pages first and keeps the full table folded', () => {
  const md = renderSummary({
    visual: {
      widths: [390, 1440],
      rows: [
        { page: 'card', cells: { 390: same, 1440: same } },
        { page: 'menu', cells: { 390: { status: 'changed', percent: 2.5 }, 1440: same } },
      ],
    },
    axe: { diff: emptyDiff },
  });
  assert.match(md, /\*\*1\*\* page looks different/);
  const changedTable = md.split('<details><summary>All pages')[0];
  assert.match(changedTable, /\| menu \| 2\.50% \| – \|/);
  assert.doesNotMatch(changedTable, /\| card \|/);
  assert.match(md, /<details><summary>All pages<\/summary>[\s\S]*\| card \| – \| – \|/);
});

test('new violations fail and show example elements', () => {
  const md = renderSummary({
    axe: {
      diff: {
        ...emptyDiff,
        added: [{
          page: 'card', id: 'image-alt', impact: 'critical', help: 'Images need alt text',
          helpUrl: 'https://dequeuniversity.com/rules/axe/4.14/image-alt', baseline: 1, current: 2, newPage: false,
          targets: ['.a', '.b `x`', '.c', '.d'],
        }],
      },
    },
  });
  assert.match(md, /Result: failing\*\*: 1 new accessibility violation\./);
  assert.match(md, /\| card \| \[image-alt\]\(https:\/\/dequeuniversity\.com\/rules\/axe\/4\.14\/image-alt\) \| critical \| 1 \| 2 \|/);
  assert.match(md, /`\.b 'x'`/);
  assert.doesNotMatch(md, /\.d/);
});

test('fixed violations suggest updating the baseline', () => {
  const md = renderSummary({ axe: { diff: { ...emptyDiff, fixed: [{ page: 'a', id: 'label', baseline: 3, current: 1 }] } } });
  assert.match(md, /2 fewer violating elements than the baseline/);
  assert.match(md, /--update-baseline/);
});

test('flags a PR that raises the baseline', () => {
  const md = renderSummary({ axe: { diff: emptyDiff, raises: [{ page: 'a', id: 'label', from: 0, to: 2 }] } });
  assert.match(md, /raises the accessibility baseline/);
  assert.match(md, /\| a \| label \| 0 \| 2 \|/);
});

test('long lists are capped', () => {
  const rows = Array.from({ length: 70 }, (_, i) => ({ page: `p${String(i).padStart(2, '0')}`, cells: { 390: { status: 'changed', percent: 1 } } }));
  const md = renderSummary({ visual: { widths: [390], rows }, axe: { diff: emptyDiff } });
  assert.match(md, /and 20 more pages/);
});

test('mentions blocked hosts and failed screenshots', () => {
  const md = renderSummary({
    axe: { diff: emptyDiff },
    blocked: { 'www.youtube.com': 2, 'iitr.ac.in': 5 },
    captureErrors: [{ page: 'x', width: 390, error: 'Timeout' }],
  });
  assert.match(md, /7 requests to 2 third-party hosts were blocked/);
  assert.match(md, /- x @ 390: Timeout/);
});

test('prefers elements that are new on this branch as examples', () => {
  const md = renderSummary({
    axe: {
      diff: {
        ...emptyDiff,
        added: [{ page: 'p', id: 'label', impact: 'serious', helpUrl: 'https://x.test/label', baseline: 2, current: 3, targets: ['.old1', '.old2', '.fresh'], newTargets: ['.fresh'] }],
      },
    },
  });
  assert.match(md, /`\.fresh`/);
  assert.doesNotMatch(md, /\.old1/);
});

test('shows dark mode variants, dark-only diffs and dark capture errors', () => {
  const md = renderSummary({
    visual: {
      widths: [390, 768, 1440],
      darkWidths: [1440],
      variants: ['390', '768', '1440', '1440-dark'],
      rows: [
        { page: 'card', cells: { 390: same, 768: same, 1440: same, '1440-dark': same } },
        { page: 'slider', cells: { 390: same, 768: same, 1440: same, '1440-dark': { status: 'changed', percent: 4.25 } } },
      ],
    },
    axe: {
      diff: {
        ...emptyDiff,
        added: [{
          page: 'slider/dark', id: 'color-contrast', impact: 'serious', help: 'Contrast',
          helpUrl: 'https://example.test/color-contrast', baseline: 0, current: 1, newPage: false, targets: ['.arrow'],
        }],
      },
    },
    captureErrors: [{ page: 'menu', width: 1440, theme: 'dark', variant: '1440-dark', error: 'Timeout' }],
  });
  assert.match(md, /2 pages × 4 variants \(390, 768, 1440 px light; 1440 px dark\)/);
  assert.match(md, /\| Page \| 390 \| 768 \| 1440 \| 1440-dark \|/);
  assert.match(md, /\| slider \| – \| – \| – \| 4\.25% \|/);
  assert.match(md, /\| slider\/dark \| \[color-contrast\]/);
  assert.match(md, /- menu @ 1440-dark: Timeout/);
});
