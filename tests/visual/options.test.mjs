import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { parseOptions } from '../../scripts/visual/options.mjs';

const ctx = { repoRoot: '/repo', cwd: '/work', cpus: 4 };

test('defaults', () => {
  const o = parseOptions([], ctx);
  assert.deepEqual(o.widths, [390, 768, 1440]);
  assert.equal(o.axeWidth, 1440);
  assert.equal(o.out, path.resolve('/work', '.screenshots'));
  assert.equal(o.root, '/repo');
  assert.equal(o.baseline, path.join('/repo', 'tests/visual/axe-baseline.json'));
  assert.equal(o.jobs, 8);
  assert.equal(o.pages, null);
});

test('page filter, widths and compare', () => {
  const o = parseOptions(['--pages', 'card, menu.html', '--widths', '768,390', '--compare', 'base', '--jobs', '2'], ctx);
  assert.deepEqual(o.pages, ['card', 'menu']);
  assert.deepEqual(o.widths, [390, 768]);
  assert.equal(o.axeWidth, 768);
  assert.equal(o.compare, path.resolve(ctx.cwd, 'base'));
  assert.equal(o.jobs, 2);
});

test('rejects bad values and unknown flags', () => {
  assert.throws(() => parseOptions(['--widths', 'wide'], ctx), /bad --widths/);
  assert.throws(() => parseOptions(['--jobs', '0'], ctx), /bad --jobs/);
  assert.throws(() => parseOptions(['--nope'], ctx));
  assert.throws(() => parseOptions(['--capture-only', '--update-baseline'], ctx), /cannot be combined/);
});

test('dark mode defaults and --dark-widths overrides', () => {
  const def = parseOptions([], ctx);
  assert.deepEqual(def.darkWidths, [1440]);
  assert.equal(def.darkAxeWidth, 1440);
  assert.deepEqual(def.variants.map((v) => v.name), ['390', '768', '1440', '1440-dark']);

  const customWidths = parseOptions(['--widths', '390,768'], ctx);
  assert.deepEqual(customWidths.darkWidths, [768]);
  assert.equal(customWidths.darkAxeWidth, 768);
  assert.deepEqual(customWidths.variants.map((v) => v.name), ['390', '768', '768-dark']);

  const customDark = parseOptions(['--dark-widths', '1440,390'], ctx);
  assert.deepEqual(customDark.darkWidths, [390, 1440]);
  assert.equal(customDark.darkAxeWidth, 1440);
  assert.deepEqual(customDark.variants.map((v) => v.name), ['390', '768', '1440', '390-dark', '1440-dark']);

  const noDark = parseOptions(['--dark-widths', 'none'], ctx);
  assert.deepEqual(noDark.darkWidths, []);
  assert.equal(noDark.darkAxeWidth, null);
  assert.deepEqual(noDark.variants.map((v) => v.name), ['390', '768', '1440']);

  assert.throws(() => parseOptions(['--dark-widths', 'wide'], ctx), /bad --dark-widths/);
});
