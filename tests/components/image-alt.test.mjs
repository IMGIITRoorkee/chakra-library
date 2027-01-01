import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const ICON_LIB_SRC = fs.readFileSync(path.join(ROOT, 'library/javascript/components/icon-library.js'), 'utf8');
const SOCIAL_ICON_SRC = fs.readFileSync(path.join(ROOT, 'library/javascript/components/social-icon.js'), 'utf8');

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

function makeElement(tagName, attrs = {}, classNames = []) {
  const map = new Map(Object.entries(attrs));
  const classes = new Set(classNames);
  const children = [];
  const classList = {
    add(cls) {
      classes.add(cls);
      syncClassList();
    },
    contains(cls) {
      return classes.has(cls);
    },
    item(index) {
      return Array.from(classes)[index] ?? null;
    },
  };
  function syncClassList() {
    let i = 0;
    for (const cls of classes) classList[i++] = cls;
    while (i in classList) delete classList[i++];
  }
  syncClassList();

  return {
    tagName: tagName.toUpperCase(),
    children,
    get className() {
      return Array.from(classes).join(' ');
    },
    set className(value) {
      classes.clear();
      for (const cls of String(value).split(/\s+/).filter(Boolean)) classes.add(cls);
    },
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
    appendChild(child) {
      children.push(child);
      return child;
    },
    classList,
  };
}

function runIconLibrary({ icons, lang = 'en', pathname = '/', dark = false }) {
  const context = {
    paths: {
      location: 'library/assets/icons/location.svg',
      search: 'library/assets/icons/search.svg',
      accessibility_search: 'library/assets/icons/accessibility_search.svg',
      facebook_logo: 'library/assets/icons/facebook.svg',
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

test('every <img> in library/html and Hindi/library/html has an alt attribute', () => {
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

test('social-icon.js assigns descriptive alt text to each social icon and icon-library.js preserves it', () => {
  const expected = [
    ['facebook_icon', 'Facebook'],
    ['twitter_icon', 'Twitter'],
    ['instagram_icon', 'Instagram'],
    ['youtube_icon', 'YouTube'],
    ['linkedin_icon', 'LinkedIn'],
    ['web_icon', 'Website'],
    ['telegram_icon', 'Telegram'],
  ];

  const links = expected.map(([cls]) => makeElement('a', {}, ['ui', 'social-icon', cls]));
  const context = {
    document: {
      querySelectorAll(selector) {
        return selector === '.ui.social-icon' ? links : [];
      },
      createElement(tag) {
        return makeElement(tag);
      },
    },
  };
  vm.createContext(context);
  vm.runInContext(SOCIAL_ICON_SRC, context);

  const createdIcons = links.map((link) => link.children[0]);
  for (let i = 0; i < expected.length; i++) {
    assert.equal(createdIcons[i].getAttribute('alt'), expected[i][1]);
  }

  runIconLibrary({ icons: createdIcons, lang: 'en', pathname: '/' });
  for (let i = 0; i < expected.length; i++) {
    assert.equal(createdIcons[i].getAttribute('alt'), expected[i][1]);
  }
});

test('icon-library.js sets alt="" on decorative icons and preserves explicit alt', () => {
  const locationIcon = makeElement('img', { 'data-icon': 'location' }, ['ui', 'icon']);
  const customAltIcon = makeElement('img', { 'data-icon': 'location', alt: 'Campus map' }, ['ui', 'icon']);

  runIconLibrary({ icons: [locationIcon, customAltIcon], lang: 'en', pathname: '/' });

  assert.equal(locationIcon.getAttribute('alt'), '');
  assert.equal(customAltIcon.getAttribute('alt'), 'Campus map');
});

test('icon-library.js names the search icon in English light and dark mode', () => {
  const lightSearch = makeElement('img', { 'data-icon': 'search' }, ['ui', 'icon']);
  runIconLibrary({ icons: [lightSearch], lang: 'en', pathname: '/', dark: false });
  assert.equal(lightSearch.getAttribute('data-icon'), 'search');
  assert.equal(lightSearch.getAttribute('alt'), 'Search');

  const darkSearch = makeElement('img', { 'data-icon': 'search' }, ['ui', 'icon']);
  runIconLibrary({ icons: [darkSearch], lang: 'en', pathname: '/', dark: true });
  assert.equal(darkSearch.getAttribute('data-icon'), 'accessibility_search');
  assert.equal(darkSearch.getAttribute('alt'), 'Search');
});

test('icon-library.js names the search icon in Hindi when pathname starts with /Hindi/', () => {
  const hindiPathSearch = makeElement('img', { 'data-icon': 'search' }, ['ui', 'icon']);
  runIconLibrary({ icons: [hindiPathSearch], lang: 'en', pathname: '/Hindi/', dark: false });
  assert.equal(hindiPathSearch.getAttribute('alt'), 'खोजें');
});

test('icon-library.js names the search icon in Hindi when document lang is hi', () => {
  const hindiLangSearch = makeElement('img', { 'data-icon': 'search' }, ['ui', 'icon']);
  runIconLibrary({ icons: [hindiLangSearch], lang: 'hi', pathname: '/', dark: false });
  assert.equal(hindiLangSearch.getAttribute('alt'), 'खोजें');
});

