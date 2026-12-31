#!/usr/bin/env node
// Renders library/html/*_headers/ and Hindi/library/html/*_headers/ from headers/.
// Usage: node scripts/build-headers.mjs [--check] [--root <repo dir>]

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const FORMAT_DEFAULTS = {
  blank: '',
  gapA: '',
  gapB: '',
  spacer: null,
  headingInline: false,
  subInline: false,
  linkBreak: false,
  spanBreak: false,
  eol: '\n',
  shift: null,
  whitespace: [],
};

export function escapeHtml(value) {
  // A bare "& " is valid HTML and is how the existing fragments spell it.
  return String(value)
    .replace(/&(?![\s]|$)/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const STANDALONE_SECTION = /^[ \t]*(\{\{[#^/][^}]*\}\})[ \t]*$/;
const STANDALONE_PARTIAL = /^( *)\{\{>\s*([\w-]+)\s*\}\}[ \t]*$/;

// Standalone section and partial tags take their whole line with them, so
// templates can put each tag on its own line without leaving blank lines.
function stripStandalone(text) {
  const lines = text.split('\n');
  let out = '';
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const last = i === lines.length - 1;
    const section = line.match(STANDALONE_SECTION);
    const partial = line.match(STANDALONE_PARTIAL);
    if (section) out += section[1];
    else if (partial) out += `{{>${partial[2]}|${partial[1].length}}}`;
    else out += line + (last ? '' : '\n');
  }
  return out;
}

function tokenize(text) {
  const tokens = [];
  const re = /\{\{\{\s*([\w.]+)\s*\}\}\}|\{\{([#^/>]?)\s*([^}]*?)\s*\}\}/g;
  let pos = 0;
  let m;
  while ((m = re.exec(text))) {
    if (m.index > pos) tokens.push({ type: 'text', value: text.slice(pos, m.index) });
    if (m[1] !== undefined) tokens.push({ type: 'raw', name: m[1] });
    else if (m[2] === '>') {
      const [name, indent = '0'] = m[3].split('|');
      tokens.push({ type: 'partial', name, indent: ' '.repeat(Number(indent)) });
    } else if (m[2] === '#' || m[2] === '^') tokens.push({ type: m[2], name: m[3] });
    else if (m[2] === '/') tokens.push({ type: '/', name: m[3] });
    else tokens.push({ type: 'var', name: m[3] });
    pos = re.lastIndex;
  }
  if (pos < text.length) tokens.push({ type: 'text', value: text.slice(pos) });
  return nest(tokens);
}

function nest(tokens) {
  const root = [];
  const stack = [{ children: root }];
  for (const t of tokens) {
    if (t.type === '#' || t.type === '^') {
      const node = { ...t, children: [] };
      stack.at(-1).children.push(node);
      stack.push(node);
    } else if (t.type === '/') {
      const open = stack.pop();
      if (!open.name || open.name !== t.name) {
        throw new Error(`template: {{/${t.name}}} does not close ${open.name ? `{{${open.type}${open.name}}}` : 'anything'}`);
      }
    } else stack.at(-1).children.push(t);
  }
  if (stack.length > 1) throw new Error(`template: {{${stack.at(-1).type}${stack.at(-1).name}}} is never closed`);
  return root;
}

function lookup(stack, name) {
  for (let i = stack.length - 1; i >= 0; i--) {
    const scope = stack[i];
    const [head, ...rest] = name.split('.');
    if (scope && typeof scope === 'object' && head in scope) {
      return rest.reduce((v, k) => (v == null ? undefined : v[k]), scope[head]);
    }
  }
  return undefined;
}

function truthy(v) {
  return Array.isArray(v) ? v.length > 0 : Boolean(v);
}

function indentLines(text, indent) {
  if (!indent) return text;
  return text.replace(/^(?=.*\S)/gm, indent);
}

function renderNodes(nodes, stack, partials) {
  let out = '';
  for (const node of nodes) {
    if (node.type === 'text') out += node.value;
    else if (node.type === 'var' || node.type === 'raw') {
      const v = lookup(stack, node.name);
      if (v === undefined || v === null) {
        if (node.type === 'var') throw new Error(`template: no value for {{${node.name}}}`);
        continue;
      }
      out += node.type === 'var' ? escapeHtml(v) : String(v);
    } else if (node.type === 'partial') {
      if (!(node.name in partials)) throw new Error(`template: unknown partial {{> ${node.name}}}`);
      out += indentLines(renderNodes(partials[node.name], stack, partials), node.indent);
    } else if (node.type === '#') {
      const v = lookup(stack, node.name);
      if (!truthy(v)) continue;
      const items = Array.isArray(v) ? v : [v];
      for (const item of items) {
        const scope = item && typeof item === 'object' ? [...stack, item] : stack;
        out += renderNodes(node.children, scope, partials);
      }
    } else if (node.type === '^') {
      if (!truthy(lookup(stack, node.name))) out += renderNodes(node.children, stack, partials);
    }
  }
  return out;
}

export function compile(text) {
  return tokenize(stripStandalone(text));
}

export function render(template, context, partials = {}) {
  return renderNodes(typeof template === 'string' ? compile(template) : template, [context], partials);
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    throw new Error(`${path.relative(process.cwd(), file)}: ${err.message}`);
  }
}

export function loadTemplates(root) {
  const dir = path.join(root, 'headers', 'templates');
  const templates = {};
  const partials = {};
  // A Windows checkout with autocrlf must still render LF fragments.
  const read = (file) => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  for (const f of fs.readdirSync(dir)) {
    if (f.endsWith('.html')) {
      templates[f.slice(0, -5)] = compile(read(path.join(dir, f)));
    }
  }
  const pdir = path.join(dir, 'partials');
  for (const f of fs.readdirSync(pdir)) {
    if (f.endsWith('.html')) partials[f.slice(0, -5)] = compile(read(path.join(pdir, f)));
  }
  return { templates, partials };
}

export function loadConfig(root) {
  const dir = path.join(root, 'headers');
  const config = readJson(path.join(dir, 'config.json'));
  const format = readJson(path.join(dir, 'legacy-format.json'));
  const data = {};
  for (const kind of Object.keys(config.kinds)) {
    data[kind] = readJson(path.join(dir, 'data', config.kinds[kind].data));
  }

  data.institute = {};
  for (const [lang, file] of Object.entries(config.institute.data)) {
    data.institute[lang] = readJson(path.join(dir, 'data', file));
  }

  return { config, format, data };
}
// Indents every non-blank line from the first one containing shift.from onwards.
function applyShift(text, shift, out) {
  if (!shift) return text;
  const lines = text.split('\n');
  const start = lines.findIndex((l) => l.includes(shift.from));
  if (start === -1) throw new Error(`${out}: legacy-format "shift.from" ${JSON.stringify(shift.from)} no longer matches`);
  const pad = ' '.repeat(shift.by);
  return lines.map((l, i) => (i >= start && l.trim() ? pad + l : l)).join('\n');
}

function applyWhitespace(text, pairs, out) {
  for (const [from, to] of pairs) {
    if (from.replace(/\s/g, '') !== to.replace(/\s/g, '')) {
      throw new Error(`${out}: legacy-format "whitespace" entry may only change whitespace: ${JSON.stringify(from)}`);
    }
    const at = text.indexOf(from);
    if (at === -1 || text.indexOf(from, at + 1) !== -1) {
      throw new Error(
        `${out}: legacy-format "whitespace" entry ${JSON.stringify(from)} ` +
          `${at === -1 ? 'no longer matches' : 'matches more than once'}; delete it from headers/legacy-format.json`,
      );
    }
    text = text.slice(0, at) + to + text.slice(at + from.length);
  }
  return text;
}

// Returns [{ out, content }] for every generated fragment, paths relative to root.
export function renderAll(root = DEFAULT_ROOT) {
  const { config, format, data } = loadConfig(root);
  const { templates, partials } = loadTemplates(root);
  const results = [];
  const seen = new Map();
  const presets = format.presets || {};

  for (const [kind, kindConf] of Object.entries(config.kinds)) {
    for (const [slug, entry] of Object.entries(data[kind])) {
      for (const [lang, fields] of Object.entries(entry)) {
        const langConf = config.languages[lang];

        if (!langConf) {
          throw new Error(`headers/data/${kindConf.data}: ${slug}: unknown language "${lang}"`);
        }

        if (!fields.name) {
          throw new Error(`headers/data/${kindConf.data}: ${slug}.${lang}: "name" is required`);
        }

        const out = path.posix.join(langConf.dir, kindConf.dir, fields.file || `header_${slug}.html`);

        if (seen.has(out)) {
          throw new Error(`${out} is produced by both ${seen.get(out)} and ${kind}/${slug}.${lang}`);
        }

        seen.set(out, `${kind}/${slug}.${lang}`);

        const legacy = format.files?.[out] || {};
        const preset = legacy.preset ? presets[legacy.preset] : {};

        if (legacy.preset && !preset) {
          throw new Error(`${out}: unknown legacy-format preset "${legacy.preset}"`);
        }

        const ctx = {
          ...FORMAT_DEFAULTS,
          toolbar: langConf.toolbar,
          homeUrl: langConf.homeUrl,
          subheading: langConf.subheading,
          template: kindConf.template[lang] || kindConf.template.default,
          ...fields,
          ...preset,
          ...legacy,
        };

        ctx.spacerLine = ctx.spacer === null || ctx.spacer === undefined ? '' : `${ctx.spacer}\n`;

        const template = templates[ctx.template];

        if (!template) {
          throw new Error(`${out}: unknown template "${ctx.template}"`);
        }

        let content = renderNodes(template, [ctx], partials).replace(/\n$/, '') + ctx.eol;
        content = applyWhitespace(applyShift(content, ctx.shift, out), ctx.whitespace, out);

        results.push({ out, content });
      }
    }
  }

  // Generate institute header and footer for each language.
  for (const [lang, fields] of Object.entries(data.institute)) {
    const langConf = config.languages[lang];

    if (!langConf) {
      throw new Error(`Unknown institute language "${lang}"`);
    }

    for (const [kind, filename] of Object.entries(config.institute.files)) {
      const out = path.posix.join(langConf.dir, filename);
      const templateName = `institute-${kind}`;
      const template = templates[templateName];

      if (!template) {
        throw new Error(`${out}: unknown template "${templateName}"`);
      }

      if (seen.has(out)) {
        throw new Error(`${out} is generated more than once`);
      }

      seen.set(out, `institute/${lang}`);

      const ctx = {
        ...FORMAT_DEFAULTS,
        homeUrl: langConf.homeUrl,
        subheading: langConf.subheading,
        ...fields,
      };

      const content = renderNodes(template, [ctx], partials).replace(/\n$/, '') + ctx.eol;
      results.push({ out, content });
    }
  }

  for (const f of config.handMaintained) {
    if (seen.has(f.path)) {
      throw new Error(`${f.path} is listed as hand-maintained but is also generated from ${seen.get(f.path)}`);
    }
  }

  return results;
}
export function headerFiles(root = DEFAULT_ROOT) {
  const { config } = loadConfig(root);
  const files = [];
  for (const lang of Object.values(config.languages)) {
    for (const kind of Object.values(config.kinds)) {
      const dir = path.join(root, lang.dir, kind.dir);
      if (!fs.existsSync(dir)) continue;
      for (const f of fs.readdirSync(dir)) files.push(path.posix.join(lang.dir, kind.dir, f));
    }
  }
  return files.sort();
}

// Git can check out LF text files with CRLF on Windows.
function readGenerated(file) {
  return fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
}

// Lists generated files whose content differs from the render, and files in the
// header folders that are neither generated nor listed as hand-maintained.
export function check(root = DEFAULT_ROOT) {
  const { config } = loadConfig(root);
  const results = renderAll(root);
  const stale = [];
  for (const { out, content } of results) {
    const file = path.join(root, out);
    if (!fs.existsSync(file)) stale.push({ out, reason: 'missing' });
    else if (readGenerated(file) !== content) stale.push({ out, reason: 'differs' });
  }
  const known = new Set([...results.map((r) => r.out), ...config.handMaintained.map((f) => f.path)]);
  const unknown = headerFiles(root).filter((f) => !known.has(f));
  return { generated: results.length, handMaintained: config.handMaintained.length, stale, unknown };
}

export function build(root = DEFAULT_ROOT) {
  const written = [];
  const results = renderAll(root);
  for (const { out, content } of results) {
    const file = path.join(root, out);
    if (fs.existsSync(file) && readGenerated(file) === content) continue;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
    written.push(out);
  }
  return { generated: results.length, written };
}

function main(argv) {
  const rootAt = argv.indexOf('--root');
  const root = rootAt === -1 ? DEFAULT_ROOT : path.resolve(argv[rootAt + 1]);
  const ci = process.env.GITHUB_ACTIONS === 'true';
  const hint = 'Edit headers/ (data, templates or legacy-format.json) and run `npm run headers:build`, then commit the result.';

  if (argv.includes('--check')) {
    const { generated, handMaintained, stale, unknown } = check(root);
    for (const { out, reason } of stale) {
      console.error(`${out}: ${reason === 'missing' ? 'missing' : 'differs from what headers/ generates'}`);
      if (ci) console.log(`::error file=${out}::Generated header ${reason === 'missing' ? 'is missing' : 'was edited by hand or is out of date'}. ${hint}`);
    }
    for (const out of unknown) {
      console.error(`${out}: not generated from headers/ and not listed as hand-maintained`);
      if (ci) console.log(`::error file=${out}::Header fragments are generated. Add this header to headers/data/ instead of committing the HTML by hand. ${hint}`);
    }
    if (stale.length || unknown.length) {
      console.error(`\n${stale.length + unknown.length} header file(s) out of date. ${hint}`);
      return 1;
    }
    console.log(`headers: ${generated} generated files up to date, ${handMaintained} hand-maintained`);
    return 0;
  }

  const { generated, written } = build(root);
  for (const out of written) console.log(`wrote ${out}`);
  console.log(`headers: ${generated} generated, ${written.length} changed`);
  const { unknown } = check(root);
  for (const out of unknown) console.warn(`warning: ${out} is not generated from headers/ and not listed as hand-maintained`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (err) {
    console.error(`build-headers: ${err.message}`);
    process.exitCode = 2;
  }
}
