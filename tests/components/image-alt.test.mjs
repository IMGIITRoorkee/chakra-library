import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const ICON_LIB_SRC = fs.readFileSync(path.join(ROOT, 'library/javascript/components/icon-library.js'), 'utf8');

function collectHtmlFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectHtmlFiles(full));
    } else if (entry.name.endsWith('.html')) {
      results.push(full);
    }
  }
  return results;
}

function makeIconElement(attrs = {}) {
  const map = new Map(Object.entries(attrs));
  const classes = new Set(['ui', 'icon']);
  return {
    getAttribute(name) {
      return map.has(name) ? map.get(name) : null;
    },
    setAttribute(name, value) {
      map.set(name, String(value));
    },
    removeAttribute(name) {
      map.delete(name);
    },
    hasAttribute(name) {
      return map.has(name);
    },
    classList: {
      add(cls) {
        classes.add(cls);
      },
      contains(cls) {
        return classes.has(cls);
      },
    },
  };
}

function runIconLibrary({ icons, lang = 'en', pathname = '/', dark = false }) {
  const context = {
    paths: {
      location: 'library/assets/icons/location.svg',
      search: 'library/assets/icons/search.svg',
      accessibility_search: 'library/assets/icons/accessibility_search.svg',
    },
    document: {
      documentElement: { lang },
      body: {
        closest(selector) {
          return dark && selector === '.dark' ? {} : null;
        },
      },
      getElementsByClassName(cls) {
        return cls === 'icon' ? icons : [];
      },
    },
    window: {
      location: { pathname, href: 'https://iitr.ac.in' + pathname },
      open() {},
    },
    URL,
    console: { warn() {} },
  };
  vm.createContext(context);
  vm.runInContext(ICON_LIB_SRC, context);
  return icons;
}

test('every non-icon <img> in library/html and Hindi/library/html has an alt attribute', () => {
  const files = [
    ...collectHtmlFiles(path.join(ROOT, 'library/html')),
    ...collectHtmlFiles(path.join(ROOT, 'Hindi/library/html')),
  ];
  assert.ok(files.length > 0);

  for (const file of files) {
    const html = fs.readFileSync(file, 'utf8');
    const rel = path.relative(ROOT, file);
    const imgTags = html.match(/<img\b[^>]*>/gi) || [];
    for (const tag of imgTags) {
      if (/\bclass\s*=\s*["'][^"']*\bicon\b[^"']*["']/i.test(tag)) continue;
      assert.match(tag, /\balt\s*=\s*["'][^"']*["']/i, `Missing alt attribute in ${rel}: ${tag}`);
    }
  }
});

test('header and footer logos have descriptive alt text and decorative icons use alt=""', () => {
  const enHeader = fs.readFileSync(path.join(ROOT, 'library/html/header.html'), 'utf8');
  const hiHeader = fs.readFileSync(path.join(ROOT, 'Hindi/library/html/header.html'), 'utf8');
  const enFooter = fs.readFileSync(path.join(ROOT, 'library/html/footer.html'), 'utf8');
  const hiFooter = fs.readFileSync(path.join(ROOT, 'Hindi/library/html/footer.html'), 'utf8');

  assert.match(enHeader, /iitrLogo\.png"[^>]*\balt="IIT Roorkee home"/);
  assert.match(hiHeader, /iitrLogo\.png"[^>]*\balt="आईआईटी रुड़की होम"/);
  assert.match(enFooter, /IITR175\.png"[^>]*\balt="IIT Roorkee 175 Years — Home"/);
  assert.match(hiFooter, /IITR175\.png"[^>]*\balt="आईआईटी रुड़की 175 वर्ष — होम"/);

  for (const footer of [enFooter, hiFooter]) {
    for (const icon of ['location', 'phone', 'email']) {
      assert.match(footer, new RegExp(`data-icon="${icon}"[^>]*\\balt=""`));
    }
  }
});

test('icon-library.js sets alt="" on decorative icons, names search icons, and preserves explicit alt', () => {
  const locationIcon = makeIconElement({ 'data-icon': 'location' });
  const searchIcon = makeIconElement({ 'data-icon': 'search' });
  const customAltIcon = makeIconElement({ 'data-icon': 'location', alt: 'Campus map' });

  runIconLibrary({ icons: [locationIcon, searchIcon, customAltIcon], lang: 'en', pathname: '/' });

  assert.equal(locationIcon.getAttribute('alt'), '');
  assert.equal(searchIcon.getAttribute('alt'), 'Search');
  assert.equal(customAltIcon.getAttribute('alt'), 'Campus map');

  const hindiSearchIcon = makeIconElement({ 'data-icon': 'search' });
  runIconLibrary({ icons: [hindiSearchIcon], lang: 'hi', pathname: '/Hindi/' });
  assert.equal(hindiSearchIcon.getAttribute('alt'), 'खोजें');
});
