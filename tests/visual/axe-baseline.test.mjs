import test from 'node:test';
import assert from 'node:assert/strict';
import {
  baselineRaises, buildBaseline, countsByPage, diffAgainstBaseline, markNewTargets, stableStringify,
} from '../../scripts/visual/axe-baseline.mjs';

const violation = (id, n, extra = {}) => ({
  id, impact: 'serious', help: `${id} help`, helpUrl: `https://example.test/${id}`,
  targets: Array.from({ length: n }, (_, i) => `.el-${i}`), ...extra,
});

const report = (pages) => ({ version: 1, pages });

test('counts violating elements per page and rule, skipping pages that failed', () => {
  const counts = countsByPage(report({
    a: { violations: [violation('image-alt', 3), violation('label', 1)] },
    b: { violations: [] },
    c: { error: 'timeout' },
  }));
  assert.deepEqual(counts, { a: { 'image-alt': 3, label: 1 }, b: {} });
});

test('existing violations are not new', () => {
  const baseline = { pages: { a: { 'image-alt': 3 } } };
  const diff = diffAgainstBaseline(report({ a: { violations: [violation('image-alt', 3)] } }), baseline);
  assert.deepEqual(diff.added, []);
  assert.deepEqual(diff.fixed, []);
});

test('more elements failing a known rule is new', () => {
  const baseline = { pages: { a: { 'image-alt': 2 } } };
  const diff = diffAgainstBaseline(report({ a: { violations: [violation('image-alt', 5)] } }), baseline);
  assert.equal(diff.added.length, 1);
  assert.deepEqual(
    { page: diff.added[0].page, id: diff.added[0].id, baseline: diff.added[0].baseline, current: diff.added[0].current, newPage: diff.added[0].newPage },
    { page: 'a', id: 'image-alt', baseline: 2, current: 5, newPage: false },
  );
});

test('a rule the page did not fail before is new', () => {
  const baseline = { pages: { a: { 'image-alt': 2 } } };
  const diff = diffAgainstBaseline(report({ a: { violations: [violation('image-alt', 2), violation('color-contrast', 1)] } }), baseline);
  assert.deepEqual(diff.added.map((v) => v.id), ['color-contrast']);
});

test('violations on a page missing from the baseline are new', () => {
  const diff = diffAgainstBaseline(report({ fresh: { violations: [violation('label', 1)] } }), { pages: {} });
  assert.equal(diff.added[0].newPage, true);
});

test('fewer violations are reported as fixed, including rules that disappeared', () => {
  const baseline = { pages: { a: { 'image-alt': 4, label: 2 } } };
  const diff = diffAgainstBaseline(report({ a: { violations: [violation('image-alt', 1)] } }), baseline);
  assert.deepEqual(diff.added, []);
  assert.deepEqual(diff.fixed, [
    { page: 'a', id: 'image-alt', baseline: 4, current: 1 },
    { page: 'a', id: 'label', baseline: 2, current: 0 },
  ]);
});

test('pages that failed to load are errors, not passes or failures', () => {
  const diff = diffAgainstBaseline(report({ a: { error: 'net::ERR_FAILED' } }), { pages: { a: { label: 1 } } });
  assert.deepEqual(diff, { added: [], fixed: [], errors: [{ page: 'a', error: 'net::ERR_FAILED' }] });
});

test('with no baseline every violation is new', () => {
  const diff = diffAgainstBaseline(report({ a: { violations: [violation('label', 2)] } }), null);
  assert.equal(diff.added.length, 1);
});

test('results are sorted by page then rule', () => {
  const diff = diffAgainstBaseline(report({
    zeta: { violations: [violation('b', 1), violation('a', 1)] },
    alpha: { violations: [violation('c', 1)] },
  }), { pages: {} });
  assert.deepEqual(diff.added.map((v) => `${v.page}/${v.id}`), ['alpha/c', 'zeta/a', 'zeta/b']);
});

test('baseline is stable regardless of input order', () => {
  const one = buildBaseline(report({ b: { violations: [violation('y', 1), violation('x', 2)] }, a: { violations: [] } }));
  const two = buildBaseline(report({ a: { violations: [] }, b: { violations: [violation('x', 2), violation('y', 1)] } }));
  assert.equal(stableStringify(one), stableStringify(two));
  assert.deepEqual(Object.keys(one.pages), ['a', 'b']);
  assert.ok(stableStringify(one).endsWith('}\n'));
});

test('updating part of the baseline keeps the other pages', () => {
  const previous = { version: 1, pages: { a: { label: 1 }, b: { 'image-alt': 3 } } };
  const next = buildBaseline(report({ b: { violations: [] } }), previous);
  assert.deepEqual(next.pages, { a: { label: 1 }, b: {} });
});

test('a failed page keeps its previous baseline entry', () => {
  const previous = { version: 1, pages: { a: { label: 1 } } };
  const next = buildBaseline(report({ a: { error: 'timeout' } }), previous);
  assert.deepEqual(next.pages, { a: { label: 1 } });
});

test('raising the baseline is detected', () => {
  const before = { pages: { a: { label: 1 } } };
  const after = { pages: { a: { label: 3, 'image-alt': 1 }, b: {} } };
  assert.deepEqual(baselineRaises(before, after), [
    { page: 'a', id: 'image-alt', from: 0, to: 1 },
    { page: 'a', id: 'label', from: 1, to: 3 },
  ]);
  assert.deepEqual(baselineRaises(after, before), []);
});

test('new elements are picked out using the base branch run', () => {
  const added = [{ page: 'a', id: 'image-alt', targets: ['.x', '.y', '.z'] }, { page: 'b', id: 'label', targets: ['.q'] }];
  const base = { pages: { a: { violations: [{ id: 'image-alt', targets: ['.x', '.z'] }] } } };
  const marked = markNewTargets(added, base);
  assert.deepEqual(marked[0].newTargets, ['.y']);
  assert.equal(marked[1].newTargets, undefined);
  assert.deepEqual(markNewTargets(added, null), added);
});

test('dark mode entries are tracked separately from light mode entries', () => {
  const baseline = buildBaseline(report({
    card: { violations: [violation('color-contrast', 1)] },
    'card/dark': { violations: [violation('color-contrast', 2)] },
  }));
  assert.deepEqual(baseline.pages, {
    card: { 'color-contrast': 1 },
    'card/dark': { 'color-contrast': 2 },
  });
  const diff = diffAgainstBaseline(report({
    card: { violations: [violation('color-contrast', 1)] },
    'card/dark': { violations: [violation('color-contrast', 3)] },
  }), baseline);
  assert.deepEqual(diff.added.map((v) => `${v.page}:${v.baseline}->${v.current}`), ['card/dark:2->3']);
  assert.deepEqual(diff.fixed, []);
});
