/**
 * OpenDoodle color utilities.
 * Pure functions, no DOM. Colors are RGB 0–255 with optional alpha 0–1.
 */

export interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface RGBA extends RGB {
  /** 0–1 */
  a: number;
}

export interface HSV {
  /** 0–360 */
  h: number;
  /** 0–1 */
  s: number;
  /** 0–1 */
  v: number;
}

export interface Oklab {
  L: number;
  a: number;
  b: number;
}

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

export function clampByte(value: number): number {
  return value < 0 ? 0 : value > 255 ? 255 : Math.round(value);
}

export function isValidHex(hex: string): boolean {
  return /^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(hex.trim());
}

export function normalizeHex(hex: string): string {
  const raw = hex.trim().replace(/^#/, '');
  if (raw.length === 3) {
    return `#${raw
      .split('')
      .map((c) => c + c)
      .join('')
      .toLowerCase()}`;
  }
  if (raw.length === 6) return `#${raw.toLowerCase()}`;
  throw new Error(`Invalid hex color: ${hex}`);
}

export function hexToRgb(hex: string): RGB {
  const h = normalizeHex(hex).slice(1);
  return {
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16),
  };
}

export function rgbToHex(rgb: RGB): string {
  const to = (v: number) => clampByte(v).toString(16).padStart(2, '0');
  return `#${to(rgb.r)}${to(rgb.g)}${to(rgb.b)}`;
}

export function withAlpha(rgb: RGB, a: number): RGBA {
  return { r: rgb.r, g: rgb.g, b: rgb.b, a: clamp(a, 0, 1) };
}

export function rgbaToCss(rgba: RGBA): string {
  return `rgba(${clampByte(rgba.r)}, ${clampByte(rgba.g)}, ${clampByte(rgba.b)}, ${Number(rgba.a.toFixed(3))})`;
}

export function rgbToCss(rgb: RGB): string {
  return `rgb(${clampByte(rgb.r)}, ${clampByte(rgb.g)}, ${clampByte(rgb.b)})`;
}

export function srgbToLinear(channel: number): number {
  const c = clamp(channel, 0, 255) / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export function linearToSrgb(linear: number): number {
  const c = clamp(linear, 0, 1);
  return (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055) * 255;
}

/** WCAG 2.x relative luminance. */
export function relativeLuminance(rgb: RGB): number {
  return (
    0.2126 * srgbToLinear(rgb.r) + 0.7152 * srgbToLinear(rgb.g) + 0.0722 * srgbToLinear(rgb.b)
  );
}

/** WCAG contrast ratio between two opaque colors (1–21). */
export function contrastRatio(a: RGB, b: RGB): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

export function rgbToHsv(rgb: RGB): HSV {
  const r = rgb.r / 255;
  const g = rgb.g / 255;
  const b = rgb.b / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max };
}

export function hsvToRgb(hsv: HSV): RGB {
  const h = ((hsv.h % 360) + 360) % 360;
  const s = clamp(hsv.s, 0, 1);
  const v = clamp(hsv.v, 0, 1);
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r: number;
  let g: number;
  let b: number;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 };
}

export function rgbToOklab(rgb: RGB): Oklab {
  const lr = srgbToLinear(rgb.r);
  const lg = srgbToLinear(rgb.g);
  const lb = srgbToLinear(rgb.b);
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
}

export function oklabToRgb(lab: Oklab): RGB {
  const l_ = lab.L + 0.3963377774 * lab.a + 0.2158037573 * lab.b;
  const m_ = lab.L - 0.1055613458 * lab.a - 0.0638541728 * lab.b;
  const s_ = lab.L - 0.0894841775 * lab.a - 1.291485548 * lab.b;
  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;
  const lr = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const lg = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const lb = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;
  return {
    r: clampByte(linearToSrgb(lr)),
    g: clampByte(linearToSrgb(lg)),
    b: clampByte(linearToSrgb(lb)),
  };
}

/** Perceptual light mix (OKLab). Used for light/glaze blending. */
export function mixOklab(a: RGB, b: RGB, t: number): RGB {
  const k = clamp(t, 0, 1);
  const la = rgbToOklab(a);
  const lb = rgbToOklab(b);
  return oklabToRgb({
    L: la.L + (lb.L - la.L) * k,
    a: la.a + (lb.a - la.a) * k,
    b: la.b + (lb.b - la.b) * k,
  });
}

// ---------------------------------------------------------------------------
// Pigment (RYB) mixing — a pragmatic subtractive approximation for the
// "Mix well" and wet-media color mixing. Real subtractive mixing needs
// spectral data; RYB interpolation gives intuitive artist results
// (blue + yellow → green, red + yellow → orange).
// ---------------------------------------------------------------------------

type Triple = [number, number, number];

const RYB_CUBE: RGB[] = [
  { r: 255, g: 255, b: 255 }, // 000 white
  { r: 26, g: 64, b: 184 }, // 001 blue
  { r: 255, g: 222, b: 26 }, // 010 yellow
  { r: 31, g: 158, b: 71 }, // 011 green
  { r: 217, g: 31, b: 26 }, // 100 red
  { r: 123, g: 46, b: 140 }, // 101 purple
  { r: 250, g: 140, b: 31 }, // 110 orange
  { r: 41, g: 26, b: 18 }, // 111 brown-black
];

/** Convert RYB (0–1 each) to RGB via trilinear cube interpolation. */
export function rybToRgb(r: number, y: number, b: number): RGB {
  const cr = clamp(r, 0, 1);
  const cy = clamp(y, 0, 1);
  const cb = clamp(b, 0, 1);
  let out: Triple = [0, 0, 0];
  for (let i = 0; i < 8; i++) {
    const ir = (i >> 2) & 1;
    const iy = (i >> 1) & 1;
    const ib = i & 1;
    const w =
      (ir ? cr : 1 - cr) * (iy ? cy : 1 - cy) * (ib ? cb : 1 - cb);
    if (w === 0) continue;
    const c = RYB_CUBE[i];
    out = [out[0] + c.r * w, out[1] + c.g * w, out[2] + c.b * w];
  }
  return { r: clampByte(out[0]), g: clampByte(out[1]), b: clampByte(out[2]) };
}

/** Approximate inverse of rybToRgb via deterministic coarse search + refinement. */
export function rgbToRyb(rgb: RGB): Triple {
  const dist = (t: Triple) => {
    const c = rybToRgb(t[0], t[1], t[2]);
    const dr = c.r - rgb.r;
    const dg = c.g - rgb.g;
    const db = c.b - rgb.b;
    return dr * dr + dg * dg + db * db;
  };
  let best: Triple = [0.5, 0.5, 0.5];
  let bestD = Infinity;
  const steps = 8;
  for (let r = 0; r <= steps; r++) {
    for (let y = 0; y <= steps; y++) {
      for (let b = 0; b <= steps; b++) {
        const t: Triple = [r / steps, y / steps, b / steps];
        const d = dist(t);
        if (d < bestD) {
          bestD = d;
          best = t;
        }
      }
    }
  }
  let step = 1 / steps;
  for (let iter = 0; iter < 14; iter++) {
    let improved = false;
    for (let axis = 0; axis < 3; axis++) {
      for (const dir of [-1, 1]) {
        const cand: Triple = [...best];
        cand[axis] = clamp(cand[axis] + dir * step, 0, 1);
        const d = dist(cand);
        if (d < bestD) {
          bestD = d;
          best = cand;
          improved = true;
        }
      }
    }
    if (!improved) step *= 0.5;
  }
  return best;
}

/** Subtractive pigment mix of two RGB colors. t=0 → a, t=1 → b. */
export function mixPigment(a: RGB, b: RGB, t: number): RGB {
  const k = clamp(t, 0, 1);
  const pa = rgbToRyb(a);
  const pb = rgbToRyb(b);
  return rybToRgb(
    pa[0] + (pb[0] - pa[0]) * k,
    pa[1] + (pb[1] - pa[1]) * k,
    pa[2] + (pb[2] - pa[2]) * k,
  );
}

/** Weighted average of RGB colors (simple linear blend used in wet media). */
export function mixRgb(a: RGB, b: RGB, t: number): RGB {
  const k = clamp(t, 0, 1);
  return {
    r: a.r + (b.r - a.r) * k,
    g: a.g + (b.g - a.g) * k,
    b: a.b + (b.b - a.b) * k,
  };
}

export function colorDistance(a: RGB, b: RGB): number {
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/** Perceived brightness 0–255 (Rec. 709 luma). */
export function luma(rgb: RGB): number {
  return 0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b;
}
