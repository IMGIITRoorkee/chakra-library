import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { fragmentPreviewHtml } from '../../scripts/lib/fragments.mjs';

const read = file => readFileSync(new URL('../../' + file, import.meta.url), 'utf8');
const header = read('library/javascript/components/header.js');
const contrast = read('library/javascript/components/color_change.js');

function loadPage(localStorage, systemDark, setup) {
  const classes = new Set(['existing']);
  const root = {
    classList: {
      toggle: (name, on) => on ? classes.add(name) : classes.delete(name),
      contains: name => classes.has(name),
    },
    style: {},
  };
  const document = {
    documentElement: root,
    addEventListener(event, listener) {
      assert.equal(event, 'DOMContentLoaded');
      this.ready = listener;
    },
    querySelector: () => null,
    querySelectorAll: () => [],
    getElementsByClassName: () => [],
  };
  const window = { matchMedia: query => ({ matches: systemDark && query === '(prefers-color-scheme: dark)' }) };
  const context = vm.createContext({ document, window, localStorage });
  setup?.(context);
  vm.runInContext(header, context);
  return { classes, root, document, context };
}

test('the preview restores valid choices in the head, before styles and before a body exists', () => {
  const html = fragmentPreviewHtml('library/html/header.html', '');
  assert.match(html, /<head>[^]*header\.js[^]*index\.css[^]*<\/head>/);
  assert.equal(html.match(/header\.js/g).length, 1);
  const saved = new Map([['chakra-theme', 'light'], ['chakra-text-size', 'big']]);
  const { classes, root } = loadPage({ getItem: key => saved.get(key) }, true);
  assert.deepEqual([...classes], ['existing', 'light']);
  assert.equal(root.style.fontSize, '18px');
});

test('blocked storage and invalid values fall back to the OS and leave the default size alone', () => {
  for (const getItem of [() => 'invalid', () => { throw new Error('blocked'); }]) {
    const { classes, root } = loadPage({ getItem }, true);
    assert.deepEqual([...classes], ['existing', 'dark']);
    assert.equal(root.style.fontSize, undefined);
  }
});

test('older pages refresh existing icons after restoring the saved theme', () => {
  let iconsDark;
  const bodyClasses = new Set(['light']);
  loadPage({ getItem: key => key === 'chakra-theme' ? 'dark' : null }, false, context => {
    context.document.body = { classList: { remove: (...keys) => keys.forEach(key => bodyClasses.delete(key)) } };
    context.loadIcons = () => {
      assert.equal(bodyClasses.has('light'), false);
      iconsDark = context.document.documentElement.classList.contains('dark');
    };
  });
  assert.equal(iconsDark, true);
});

test('published contrast handlers preserve unrelated classes and survive navigation', () => {
  const storage = new Map();
  const localStorage = { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) };
  const { document, classes, context } = loadPage(localStorage, false);
  const bodyClasses = new Set(['layout', 'light']);
  document.body = { classList: { remove: (...keys) => keys.forEach(key => bodyClasses.delete(key)) } };
  vm.runInContext(contrast, context);
  document.ready();
  context.contrast_dark();
  assert.deepEqual([...bodyClasses], ['layout']);
  assert.deepEqual([...classes], ['existing', 'dark']);
  assert.ok(loadPage(localStorage, false).classes.has('dark'));
  context.contrast_light();
  assert.ok(loadPage(localStorage, true).classes.has('light'));
});

test('each header layout has five named native buttons with a selected size and theme', () => {
  for (const file of [
    'library/html/header.html', 'Hindi/library/html/header.html',
    'library/html/center_headers/header_estate_office.html', 'Hindi/library/html/center_headers/header_mgcl.html',
    'library/html/department_headers/header_civil.html', 'Hindi/library/html/department_headers/header_civil.html',
  ]) {
    const controls = read(file).match(/<button[^>]+aria-pressed="(?:true|false)"[^>]*>/g);
    assert.equal(controls.length, 5, file);
    const labels = controls.map(tag => {
      assert.match(tag, /type="button"/);
      assert.match(tag, /aria-pressed="(true|false)"/);
      return tag.match(/aria-label="([^"]+)"/)[1];
    });
    assert.equal(new Set(labels).size, 5);
    if (file.startsWith('Hindi')) assert.ok(labels.every(label => /[\u0900-\u097f]/.test(label)));
    assert.equal(controls.filter(tag => tag.includes('aria-pressed="true"')).length, 2);
  }
});
