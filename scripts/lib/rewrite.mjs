import path from 'node:path';

export const PRODUCTION_HOST = 'cmsredesign.channeli.in';

// localhost:5500 is the VS Code Live Server default that older test pages hard-code.
export const DEFAULT_HOSTS = [PRODUCTION_HOST, 'localhost:5500', '127.0.0.1:5500'];

export const TEXT_EXTENSIONS = new Set([
  '.html',
  '.htm',
  '.css',
  '.js',
  '.mjs',
  '.svg',
  '.json',
  '.xml',
]);

export const REPO_DIRS = ['library', 'Hindi', 'test'];

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const patternCache = new Map();

function originPattern(hosts) {
  const key = hosts.join('\n');
  if (!patternCache.has(key)) {
    const alternatives = hosts.map(escapeRegExp).join('|');
    patternCache.set(
      key,
      new RegExp(
        `(?<![\\w:.+-])(?:https?:)?//(?:${alternatives})(?![\\w-]|\\.[\\w-]|:\\d)(/?)`,
        'gi',
      ),
    );
  }
  const re = patternCache.get(key);
  re.lastIndex = 0;
  return re;
}

export function normaliseBase(base) {
  if (typeof base !== 'string' || base === '') {
    throw new TypeError('base must be a non-empty string such as "/" or "http://127.0.0.1:8080"');
  }
  return base.replace(/\/+$/, '');
}

export function isRewritable(filePath) {
  return TEXT_EXTENSIONS.has(path.extname(filePath).toLowerCase());
}

export function rewriteOrigins(text, base, { hosts = DEFAULT_HOSTS } = {}) {
  const prefix = normaliseBase(base);
  return text.replace(originPattern(hosts), () => `${prefix}/`);
}

// For a gallery served under a sub-path, "/library/x.css" must become "/<sub>/library/x.css".
export function rewriteRootRelative(text, base, { dirs = REPO_DIRS } = {}) {
  const prefix = normaliseBase(base);
  if (prefix === '') return text;
  const dirAlternatives = dirs.map(escapeRegExp).join('|');
  const attr = new RegExp(
    `(\\b(?:src|href|action|poster|data|srcset)\\s*=\\s*["']?)/(?=(?:${dirAlternatives})/)`,
    'gi',
  );
  const cssUrl = new RegExp(`(\\burl\\(\\s*["']?)/(?=(?:${dirAlternatives})/)`, 'gi');
  return text.replace(attr, `$1${prefix}/`).replace(cssUrl, `$1${prefix}/`);
}

// Root-relative first: otherwise a base like "/library/" would be prefixed twice.
export function rewriteForBase(text, base, options = {}) {
  return rewriteOrigins(rewriteRootRelative(text, base, options), base, options);
}
