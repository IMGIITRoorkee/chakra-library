import fs from 'node:fs/promises';
import path from 'node:path';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';

async function readFile(file) {
  try {
    return await fs.readFile(file);
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}

// Images of different heights are padded with magenta so the extra area counts as changed.
function padTo(png, width, height) {
  if (png.width === width && png.height === height) return png.data;
  const out = Buffer.alloc(width * height * 4);
  for (let i = 0; i < out.length; i += 4) out.set([255, 0, 255, 255], i);
  for (let y = 0; y < png.height; y++) {
    png.data.copy(out, y * width * 4, y * png.width * 4, (y + 1) * png.width * 4);
  }
  return out;
}

export async function diffImages(baseFile, headFile, diffFile) {
  const [baseBytes, headBytes] = await Promise.all([readFile(baseFile), readFile(headFile)]);
  if (!baseBytes && !headBytes) return { status: 'missing' };
  if (!baseBytes) return { status: 'added' };
  if (!headBytes) return { status: 'removed' };
  if (baseBytes.equals(headBytes)) return { status: 'same', changedPixels: 0, percent: 0 };
  const base = PNG.sync.read(baseBytes);
  const head = PNG.sync.read(headBytes);
  const width = Math.max(base.width, head.width);
  const height = Math.max(base.height, head.height);
  const diff = new PNG({ width, height });
  const changed = pixelmatch(padTo(base, width, height), padTo(head, width, height), diff.data, width, height, { threshold: 0.1 });
  const result = {
    status: changed ? 'changed' : 'same',
    changedPixels: changed,
    percent: (changed / (width * height)) * 100,
    sizeChanged: base.width !== head.width || base.height !== head.height,
    baseSize: [base.width, base.height],
    headSize: [head.width, head.height],
  };
  if (changed) {
    await fs.mkdir(path.dirname(diffFile), { recursive: true });
    await fs.writeFile(diffFile, PNG.sync.write(diff));
  }
  return result;
}
