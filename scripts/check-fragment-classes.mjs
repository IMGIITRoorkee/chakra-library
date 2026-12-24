import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const FRAGMENTS = ['library/html', 'Hindi/library/html'];
const BASELINE = 'scripts/fragment-class-baseline.json';

const HOOKS = new Map([
  ['light-button', 'library/javascript/components/header.js selects it to label the light mode button and remember the choice.'],
  ['weatherwidget-io', 'library/javascript/components/weather-widget.js finds these anchors and supplies their styles when embedding the weather iframe.'],
]);

const NAMED_REFERENCES = new Map([
  ['amp', '&'], ['AMP', '&'],
  ['lt', '<'], ['LT', '<'],
  ['gt', '>'], ['GT', '>'],
  ['quot', '"'], ['QUOT', '"'],
  ['apos', "'"],
  ['nbsp', '\u00a0'],
  ['Tab', '\t'],
  ['NewLine', '\n'],
]);

function files(root, directory, extension) {
  return fs.readdirSync(path.join(root, directory), { withFileTypes: true }).flatMap(entry => {
    const file = directory + '/' + entry.name;
    if (entry.isDirectory()) return files(root, file, extension);
    return entry.isFile() && entry.name.endsWith(extension) ? [file] : [];
  }).sort();
}

function decodeClassAttribute(value, file) {
  return value.replace(/&(?:#[a-z0-9]*;?|[a-z][a-z0-9]*;?)/gi, reference => {
    const numeric = /^&#(?:([0-9]+)|[xX]([0-9a-fA-F]+));$/.exec(reference);
    if (numeric) {
      const code = numeric[1] === undefined
        ? Number.parseInt(numeric[2], 16)
        : Number.parseInt(numeric[1], 10);
      // Reject control references that require HTML-specific error recovery or remapping.
      if (code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff)
        && (code >= 0x20 || [9, 10, 12, 13].includes(code))
        && !(code >= 0x7f && code <= 0x9f)) {
        return String.fromCodePoint(code);
      }
    } else if (reference.endsWith(';')) {
      const named = NAMED_REFERENCES.get(reference.slice(1, -1));
      if (named !== undefined) return named;
    }
    throw new Error(`${file}: unsupported or ambiguous HTML character reference ${JSON.stringify(reference)} in class attribute ${JSON.stringify(value)}. Use a literal class name or a supported semicolon-terminated reference.`);
  });
}

export function htmlClasses(html, file = '<fragment>') {
  const classes = new Set();
  const tags = /<!--[\s\S]*?(?:-->|$)|<(script|style|textarea|title|iframe|xmp|noembed|noframes)(?=[\t\n\f\r />])((?:"[^"]*"|'[^']*'|[^'">])*)>[\s\S]*?(?:<\/\1[\t\n\f\r ]*>|$)|<([a-z][\w:-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/gi;
  const attributes = /([^\t\n\f\r "'<>/=]+)(?:[\t\n\f\r ]*=[\t\n\f\r ]*(?:"([^"]*)"|'([^']*)'|([^\t\n\f\r "'=<>\x60]+)))?/g;
  for (const tag of html.matchAll(tags)) {
    if (!tag[1] && !tag[3]) continue;
    for (const attribute of (tag[2] ?? tag[4]).matchAll(attributes)) {
      if (attribute[1].toLowerCase() !== 'class') continue;
      const value = attribute[2] ?? attribute[3] ?? attribute[4] ?? '';
      for (const name of decodeClassAttribute(value, file).split(/[\t\n\f\r ]+/)) {
        if (name) classes.add(name);
      }
      // HTML keeps the first attribute when an element has duplicate names.
      break;
    }
  }
  return classes;
}

function unescapeCss(identifier) {
  return identifier.replace(/\\(?:([0-9a-f]{1,6})(?:\r\n|[\t\n\f\r ])?|([^\n\r\f]))/gi, (_, hex, character) => {
    if (!hex) return character;
    const code = Number.parseInt(hex, 16);
    return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff)
      ? String.fromCodePoint(code) : '\ufffd';
  });
}

export function cssClasses(css) {
  const classes = new Set();
  // Consume quoted strings, comments, escapes and attribute selectors before looking for rule boundaries.
  const tokens = /\/\*[\s\S]*?\*\/|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\\(?:[0-9a-f]{1,6}(?:\r\n|[\t\n\f\r ])?|[^\n\r\f])|[{};()[\]]/gi;
  let start = 0;
  let prelude = '';
  let parentheses = 0;
  let brackets = 0;
  for (const match of css.matchAll(tokens)) {
    if (!brackets) prelude += css.slice(start, match.index);
    start = match.index + match[0].length;
    const token = match[0];
    if (token === '[') {
      brackets++;
      prelude += ' ';
    } else if (token === ']') brackets--;
    else if (brackets) continue;
    else if (token === '(') {
      parentheses++;
      prelude += token;
    } else if (token === ')') {
      parentheses--;
      prelude += token;
    } else if (!parentheses && /[{};]/.test(token) && token.length === 1) {
      if (token === '{' && !prelude.trimStart().startsWith('@')) {
        const selectors = /\\(?:[0-9a-f]{1,6}(?:\r\n|[\t\n\f\r ])?|[^\n\r\f])|\.(?![0-9])((?:[\w-]|[^\x00-\x7f]|\\(?:[0-9a-f]{1,6}(?:\r\n|[\t\n\f\r ])?|[^\n\r\f]))+)/gi;
        for (const selector of prelude.matchAll(selectors)) {
          if (selector[1]) classes.add(unescapeCss(selector[1]));
        }
      }
      prelude = '';
    } else if (token.startsWith('\\')) {
      prelude += token;
    } else {
      prelude += ' ';
    }
  }
  return classes;
}

export function check(root, { prune = false } = {}) {
  const styled = new Set();
  for (const file of files(root, 'library/css', '.css')) {
    for (const name of cssClasses(fs.readFileSync(path.join(root, file), 'utf8'))) styled.add(name);
  }
  const missing = [];
  for (const file of FRAGMENTS.flatMap(dir => files(root, dir, '.html')).sort()) {
    for (const name of [...htmlClasses(fs.readFileSync(path.join(root, file), 'utf8'), file)].sort()) {
      if (!styled.has(name) && !HOOKS.has(name)) missing.push([file, name]);
    }
  }

  const baselineFile = path.join(root, BASELINE);
  const baseline = JSON.parse(fs.readFileSync(baselineFile, 'utf8'));
  const keys = entries => new Set(entries.map(entry => JSON.stringify(entry)));
  const known = keys(baseline);
  const current = keys(missing);
  const added = missing.filter(entry => !known.has(JSON.stringify(entry)));
  const stale = baseline.filter(entry => !current.has(JSON.stringify(entry)));
  if (prune && stale.length) {
    const remaining = baseline.filter(entry => current.has(JSON.stringify(entry)));
    const rows = remaining.map(([file, name]) => `  [${JSON.stringify(file)}, ${JSON.stringify(name)}]`);
    fs.writeFileSync(baselineFile, rows.length ? `[\n${rows.join(',\n')}\n]\n` : '[]\n');
  }
  return { added, stale, existing: missing.length - added.length };
}

function main() {
  const args = process.argv.slice(2);
  const prune = args.includes('--prune');
  const rootIndex = args.indexOf('--root');
  const root = rootIndex === -1 ? ROOT : path.resolve(args[rootIndex + 1]);
  let result;
  try {
    result = check(root, { prune });
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
    return;
  }
  for (const [file, name] of result.added) {
    console.error(`${file}: unstyled class "${name}" (add or correct its CSS selector, or document a genuine hook).`);
  }
  for (const [file, name] of result.stale) {
    const action = prune ? 'removed from baseline' : 'fixed baseline entry; run node scripts/check-fragment-classes.mjs --prune';
    console.log(`${file}: "${name}" — ${action}`);
  }
  if (result.added.length || (!prune && result.stale.length)) {
    process.exitCode = 1;
  } else {
    console.log(`Fragment classes: no new unstyled classes (${result.existing} baseline entries).`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
