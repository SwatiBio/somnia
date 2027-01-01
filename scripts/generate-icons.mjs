// Generate PWA icons as PNGs with a tiny dependency-free encoder (zlib + CRC32).
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'public', 'icons');
mkdirSync(outDir, { recursive: true });

const BG = [8, 8, 13, 255];
const CLOUD = [210, 204, 233, 255];
const FACE = [16, 13, 25, 255];
const TRANSPARENT = [0, 0, 0, 0];

const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

function inCircle(px, py, cx, cy, r) {
  return (px - cx) ** 2 + (py - cy) ** 2 <= r * r;
}

/** Cloud + face drawn on a 64-unit grid, scaled to `size`. */
function render(size, { maskable = false, rounded = false } = {}) {
  const buf = Buffer.alloc(size * size * 4);
  const s = size / 64;
  const corner = rounded ? 14 * s : 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const gx = x / s;
      const gy = y / s;
      let color = [...BG];
      let insideBg = true;
      if (rounded) {
        const dx = Math.max(corner - x, x - (size - 1 - corner), 0);
        const dy = Math.max(corner - y, y - (size - 1 - corner), 0);
        if (dx * dx + dy * dy > corner * corner) insideBg = false;
      }
      if (!insideBg) {
        color = [...TRANSPARENT];
      } else if (maskable) {
        // Maskable safe zone: keep artwork inside the central 80%, background full bleed.
        color = [...BG];
      }
      const cloud =
        inCircle(gx, gy, 20, 40, 11) ||
        inCircle(gx, gy, 32, 30, 13) ||
        inCircle(gx, gy, 45, 39, 11) ||
        (gx >= 20 && gx <= 56 && gy >= 36 && gy <= 51);
      if (insideBg && cloud) color = [...CLOUD];
      if (insideBg) {
        const eyeL = inCircle(gx, gy, 27, 33, 2.2);
        const eyeR = inCircle(gx, gy, 38, 33, 2.2);
        if (cloud && (eyeL || eyeR)) color = [...FACE];
      }
      const idx = (y * size + x) * 4;
      buf[idx] = color[0];
      buf[idx + 1] = color[1];
      buf[idx + 2] = color[2];
      buf[idx + 3] = color[3];
    }
  }
  return encodePng(size, size, buf);
}

// For maskable, scale the artwork down into the safe zone by rendering at 64-grid canvas 80.
function renderMaskable(size) {
  const buf = Buffer.alloc(size * size * 4);
  const inner = size * 0.8;
  const pad = (size - inner) / 2;
  const s = inner / 64;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let color = [...BG];
      const gx = (x - pad) / s;
      const gy = (y - pad) / s;
      if (gx >= 0 && gx <= 64 && gy >= 0 && gy <= 64) {
        const cloud =
          inCircle(gx, gy, 20, 40, 11) ||
          inCircle(gx, gy, 32, 30, 13) ||
          inCircle(gx, gy, 45, 39, 11) ||
          (gx >= 20 && gx <= 56 && gy >= 36 && gy <= 51);
        if (cloud) color = [...CLOUD];
        if (cloud && (inCircle(gx, gy, 27, 33, 2.2) || inCircle(gx, gy, 38, 33, 2.2))) color = [...FACE];
      }
      const idx = (y * size + x) * 4;
      buf[idx] = color[0];
      buf[idx + 1] = color[1];
      buf[idx + 2] = color[2];
      buf[idx + 3] = color[3];
    }
  }
  return encodePng(size, size, buf);
}

writeFileSync(join(outDir, 'icon-192.png'), render(192, { rounded: true }));
writeFileSync(join(outDir, 'icon-512.png'), render(512, { rounded: true }));
writeFileSync(join(outDir, 'maskable-512.png'), renderMaskable(512));
writeFileSync(join(root, 'public', 'apple-touch-icon.png'), render(180, { rounded: false }));
writeFileSync(join(root, 'public', '.nojekyll'), '');
console.log('Generated icons in public/icons and apple-touch-icon.png');
