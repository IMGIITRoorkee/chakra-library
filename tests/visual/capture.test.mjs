import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

let capture;
let root;
let unavailable = false;

// The browser loads part.css from components/, but axe looks for the nested @import next to the page.
const FILES = {
  'library/css/index.css': '@import url(./components/index.css);',
  'library/css/components/index.css': '@import url(./part.css);',
  'library/css/components/part.css': 'p { color: #777; }',
  'test/components/sample.html': `<!DOCTYPE html>
<html lang="en">
<head>
  <title>Sample</title>
  <link rel="stylesheet" href="../../library/css/index.css">
  <script src="../../library/missing.js"></script>
</head>
<body class="light"><p>Text</p><img src="./missing.png" alt="Missing"></body>
</html>`,
};

before(async () => {
  try {
    const { chromium } = await import('playwright');
    await (await chromium.launch()).close();
    ({ capture } = await import('../../scripts/visual/capture.mjs'));
  } catch (err) {
    unavailable = `needs Playwright's Chromium: ${err.message.split('\n')[0]}`;
    return;
  }
  root = await fs.mkdtemp(path.join(os.tmpdir(), 'chakra-capture-'));
  for (const [name, content] of Object.entries(FILES)) {
    await fs.mkdir(path.dirname(path.join(root, name)), { recursive: true });
    await fs.writeFile(path.join(root, name), content);
  }
});

after(async () => {
  if (root) await fs.rm(root, { recursive: true, force: true });
});

test('broken requests are the ones the page makes, not the ones axe makes', async (t) => {
  if (unavailable) return t.skip(unavailable);
  const { results } = await capture({
    root, pages: ['sample'], widths: [1440], darkWidths: [1440], axeWidth: 1440, darkAxeWidth: 1440,
    outDir: path.join(root, 'out'), jobs: 2, log: () => {},
  });

  assert.equal(results.length, 2);
  for (const { theme, error, broken, violations } of results) {
    assert.equal(error, undefined, theme);
    assert.deepEqual(broken, ['404 /library/missing.js', '404 /test/components/missing.png'], theme);
    assert.ok(violations.some((v) => v.id === 'color-contrast'), `axe still sees the imported colour (${theme})`);
  }
});
