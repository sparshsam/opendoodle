#!/usr/bin/env node
/**
 * OpenDoodle icon generator — generates every platform icon from one canonical mark.
 *
 *   npm run icons
 *
 * Canonical source: assets/app-icon/icon-source.png (1024×1024, transparent corners)
 * Mark: a single hand-drawn cinnabar spiral ("the first doodle") on a warm tile.
 * Outputs: canonical source, PWA any + maskable icons, favicon set, Apple touch icons,
 * Windows tile, favicon.svg and the brand wordmark SVGs.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

const ROOT = process.cwd();
const CINNABAR = [0xcc, 0x4b, 0x2a];
const CREAM = [0xff, 0xf7, 0xec];
const SIZE = 1024;

// ---------------------------------------------------------------------------
// PNG encoding (RGBA, 8-bit, no filter) + ICO wrapping
// ---------------------------------------------------------------------------

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

function encodePng(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    Buffer.from(rgba.buffer, rgba.byteOffset + y * width * 4, width * 4).copy(raw, y * (width * 4 + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

function encodeIco(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  const entries = [];
  let offset = 6 + images.length * 16;
  for (const { size, png } of images) {
    const e = Buffer.alloc(16);
    e[0] = size >= 256 ? 0 : size;
    e[1] = size >= 256 ? 0 : size;
    e[2] = 0;
    e[3] = 0;
    e.writeUInt16LE(1, 4);
    e.writeUInt16LE(32, 6);
    e.writeUInt32LE(png.length, 8);
    e.writeUInt32LE(offset, 12);
    entries.push(e);
    offset += png.length;
  }
  return Buffer.concat([header, ...entries, ...images.map((i) => i.png)]);
}

// ---------------------------------------------------------------------------
// Mark rendering — supersampled round-brush spiral
// ---------------------------------------------------------------------------

function spiralPoints(turns = 2.3) {
  const points = [];
  const steps = 1400;
  const maxTheta = Math.PI * 2 * turns;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const theta = t * maxTheta;
    const r = 26 + t * 196 + Math.sin(theta * 3.1) * 5;
    points.push({
      x: 512 + Math.cos(theta) * r,
      y: 512 + Math.sin(theta) * r,
      // brush pressure: tapered entry and exit, fuller in the body
      radius: 30 + 14 * Math.pow(Math.sin(Math.PI * t), 0.6),
    });
  }
  return points;
}

function roundedRectSignedDistance(x, y, half, radius) {
  const qx = Math.abs(x) - (half - radius);
  const qy = Math.abs(y) - (half - radius);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - radius;
}

/** Render the 1024×1024 icon into RGBA. `fullBleed` fills the square for maskable icons. */
function renderIcon({ fullBleed }) {
  const W = SIZE;
  const data = new Uint8ClampedArray(W * W * 4);
  const strokeMask = new Float32Array(W * W);

  // Background: cinnabar rounded tile (or full bleed for maskable icons)
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      let bgAlpha = 1;
      if (!fullBleed) {
        // 4×4 supersampled rounded rectangle edge
        let cov = 0;
        for (let sy = 0; sy < 4; sy++) {
          for (let sx = 0; sx < 4; sx++) {
            const px = x + (sx + 0.5) / 4;
            const py = y + (sy + 0.5) / 4;
            const d = roundedRectSignedDistance(px - 512, py - 512, 470, 210);
            if (d <= 0) cov += 1;
          }
        }
        bgAlpha = cov / 16;
      }
      data[i] = CINNABAR[0];
      data[i + 1] = CINNABAR[1];
      data[i + 2] = CINNABAR[2];
      data[i + 3] = Math.round(bgAlpha * 255);
    }
  }

  // Spiral stroke as the union of anti-aliased round-brush discs
  const points = spiralPoints();
  for (const p of points) {
    const r = p.radius;
    const x0 = Math.max(0, Math.floor(p.x - r - 1));
    const x1 = Math.min(W - 1, Math.ceil(p.x + r + 1));
    const y0 = Math.max(0, Math.floor(p.y - r - 1));
    const y1 = Math.min(W - 1, Math.ceil(p.y + r + 1));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = x + 0.5 - p.x;
        const dy = y + 0.5 - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist >= r + 0.5) continue;
        const cov = Math.min(1, r + 0.5 - dist);
        const idx = y * W + x;
        if (cov > strokeMask[idx]) strokeMask[idx] = cov;
      }
    }
  }

  // Composite the cream stroke over the tile
  for (let idx = 0; idx < W * W; idx++) {
    const m = strokeMask[idx];
    if (m <= 0) continue;
    const i = idx * 4;
    data[i] = Math.round(CINNABAR[0] + (CREAM[0] - CINNABAR[0]) * m);
    data[i + 1] = Math.round(CINNABAR[1] + (CREAM[1] - CINNABAR[1]) * m);
    data[i + 2] = Math.round(CINNABAR[2] + (CREAM[2] - CINNABAR[2]) * m);
    if (data[i + 3] < 255) data[i + 3] = 255;
  }
  return data;
}

// ---------------------------------------------------------------------------
// Resizing (area-average box filter)
// ---------------------------------------------------------------------------

function resize(src, sw, sh, dw, dh) {
  const out = new Uint8ClampedArray(dw * dh * 4);
  const scaleX = sw / dw;
  const scaleY = sh / dh;
  for (let y = 0; y < dh; y++) {
    const y0 = Math.floor(y * scaleY);
    const y1 = Math.min(sh, Math.max(y0 + 1, Math.ceil((y + 1) * scaleY)));
    for (let x = 0; x < dw; x++) {
      const x0 = Math.floor(x * scaleX);
      const x1 = Math.min(sw, Math.max(x0 + 1, Math.ceil((x + 1) * scaleX)));
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      let n = 0;
      for (let yy = y0; yy < y1; yy++) {
        for (let xx = x0; xx < x1; xx++) {
          const i = (yy * sw + xx) * 4;
          const pa = src[i + 3] / 255;
          r += src[i] * pa;
          g += src[i + 1] * pa;
          b += src[i + 2] * pa;
          a += pa;
          n++;
        }
      }
      const di = (y * dw + x) * 4;
      if (a > 0) {
        out[di] = Math.round(r / a);
        out[di + 1] = Math.round(g / a);
        out[di + 2] = Math.round(b / a);
        out[di + 3] = Math.round((a / n) * 255);
      }
    }
  }
  return out;
}

function flattenOnCinnabar(data) {
  // Apple touch icons must be opaque
  const out = new Uint8ClampedArray(data);
  for (let i = 0; i < out.length; i += 4) {
    out[i + 3] = 255;
  }
  return out;
}

function faviconSvg() {
  const pts = spiralPoints().map((p) => ({ ...p }));
  // sample every ~12th point for a compact path
  const sampled = pts.filter((_, i) => i % 12 === 0 || i === pts.length - 1);
  const d = sampled
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${(p.x / 4).toFixed(1)} ${(p.y / 4).toFixed(1)}`)
    .join(' ');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" role="img" aria-label="OpenDoodle">
  <rect x="0" y="0" width="256" height="256" rx="52" fill="#cc4b2a"/>
  <path d="${d}" fill="none" stroke="#fff7ec" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
`;
}

function wordmarkSvg(color, accent) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 160" role="img" aria-label="OpenDoodle">
  <text x="8" y="118" font-family="'Fraunces Variable', Fraunces, Georgia, 'Times New Roman', serif" font-size="124" letter-spacing="-3">
    <tspan font-weight="480" fill="${color}">Open</tspan><tspan font-weight="760" fill="${accent}">Doodle</tspan>
  </text>
</svg>
`;
}

// ---------------------------------------------------------------------------
// Generate everything
// ---------------------------------------------------------------------------

function write(relPath, data) {
  const full = join(ROOT, relPath);
  mkdirSync(join(full, '..'), { recursive: true });
  writeFileSync(full, data);
  console.log('  wrote', relPath);
}

const rounded = renderIcon({ fullBleed: false });
const fullBleed = renderIcon({ fullBleed: true });

// Canonical source (transparent corners, 1024×1024)
write('assets/app-icon/icon-source.png', encodePng(SIZE, SIZE, rounded));

// PWA "any" icons
for (const size of [192, 256, 512]) {
  const png = encodePng(size, size, resize(rounded, SIZE, SIZE, size, size));
  write(`public/icons/icon-${size}.png`, png);
}
// PWA maskable icons (full bleed, subject within the safe zone)
for (const size of [192, 512]) {
  write(`public/icons/icon-maskable-${size}.png`, encodePng(size, size, resize(fullBleed, SIZE, SIZE, size, size)));
}
// Apple touch icons (opaque)
for (const [size, name] of [
  [180, 'apple-touch-icon.png'],
  [152, 'apple-touch-icon-152x152.png'],
]) {
  write(`public/icons/${name}`, encodePng(size, size, resize(flattenOnCinnabar(rounded), SIZE, SIZE, size, size)));
}
// Microsoft tile
write('public/icons/mstile-150x150.png', encodePng(150, 150, resize(flattenOnCinnabar(rounded), SIZE, SIZE, 150, 150)));

// Favicons
for (const size of [16, 32]) {
  write(`public/icons/favicon-${size}.png`, encodePng(size, size, resize(rounded, SIZE, SIZE, size, size)));
}
const ico16 = encodePng(16, 16, resize(rounded, SIZE, SIZE, 16, 16));
const ico32 = encodePng(32, 32, resize(rounded, SIZE, SIZE, 32, 32));
write('public/icons/favicon.ico', encodeIco([{ size: 16, png: ico16 }, { size: 32, png: ico32 }]));
write('public/icons/favicon.svg', faviconSvg());
write('public/favicon.ico', encodeIco([{ size: 16, png: ico16 }, { size: 32, png: ico32 }]));

// Brand wordmark SVGs
write('assets/branding/logos/opendoodle-wordmark-dark.svg', wordmarkSvg('#141210', '#cc4b2a'));
write('assets/branding/logos/opendoodle-wordmark-light.svg', wordmarkSvg('#ffffff', '#cc4b2a'));
write('assets/branding/logos/opendoodle-mark.svg', faviconSvg());

console.log('OpenDoodle icons generated.');
