import type { RGBA } from '../core/color';

export type LayerBlendMode = 'normal' | 'multiply' | 'screen' | 'overlay' | 'darken' | 'lighten';
export type PaintBlend = LayerBlendMode | 'erase';

export const LAYER_BLEND_MODES: { id: LayerBlendMode; label: string }[] = [
  { id: 'normal', label: 'Normal' },
  { id: 'multiply', label: 'Multiply' },
  { id: 'screen', label: 'Screen' },
  { id: 'overlay', label: 'Overlay' },
  { id: 'darken', label: 'Darken' },
  { id: 'lighten', label: 'Lighten' },
];

function blendChannel(mode: LayerBlendMode, cb: number, cs: number): number {
  switch (mode) {
    case 'multiply':
      return cb * cs;
    case 'screen':
      return cb + cs - cb * cs;
    case 'overlay':
      return cb <= 0.5 ? 2 * cb * cs : 1 - 2 * (1 - cb) * (1 - cs);
    case 'darken':
      return Math.min(cb, cs);
    case 'lighten':
      return Math.max(cb, cs);
    default:
      return cs;
  }
}

/**
 * Blend a source colour (straight RGB 0–255, alpha 0–1) into a pixel buffer at byte index `i`.
 * Follows W3C compositing: source-over with optional separable blend mode.
 */
export function blendPixel(
  data: Uint8ClampedArray,
  i: number,
  sr: number,
  sg: number,
  sb: number,
  sa: number,
  mode: PaintBlend = 'normal',
): void {
  if (sa <= 0) return;
  const da = data[i + 3] / 255;
  if (mode === 'erase') {
    const na = da * (1 - sa);
    data[i + 3] = Math.round(na * 255);
    if (data[i + 3] === 0) {
      data[i] = 0;
      data[i + 1] = 0;
      data[i + 2] = 0;
    }
    return;
  }
  const csR = sr / 255;
  const csG = sg / 255;
  const csB = sb / 255;
  if (mode === 'normal' || da <= 0) {
    if (da <= 0) {
      data[i] = Math.round(sr);
      data[i + 1] = Math.round(sg);
      data[i + 2] = Math.round(sb);
      data[i + 3] = Math.round(sa * 255);
      return;
    }
    const ao = sa + da * (1 - sa);
    const inv = 1 - sa;
    data[i] = Math.round(((csR * sa + (data[i] / 255) * da * inv) / ao) * 255);
    data[i + 1] = Math.round(((csG * sa + (data[i + 1] / 255) * da * inv) / ao) * 255);
    data[i + 2] = Math.round(((csB * sa + (data[i + 2] / 255) * da * inv) / ao) * 255);
    data[i + 3] = Math.round(ao * 255);
    return;
  }
  const cbR = data[i] / 255;
  const cbG = data[i + 1] / 255;
  const cbB = data[i + 2] / 255;
  const ao = sa + da * (1 - sa);
  const br = blendChannel(mode, cbR, csR);
  const bg = blendChannel(mode, cbG, csG);
  const bb = blendChannel(mode, cbB, csB);
  const wa = da * sa;
  const wb = da * (1 - sa);
  const wc = (1 - da) * sa;
  const coR = wc * csR + wa * br + wb * cbR;
  const coG = wc * csG + wa * bg + wb * cbG;
  const coB = wc * csB + wa * bb + wb * cbB;
  data[i] = Math.round((coR / ao) * 255);
  data[i + 1] = Math.round((coG / ao) * 255);
  data[i + 2] = Math.round((coB / ao) * 255);
  data[i + 3] = Math.round(ao * 255);
}

/** Direct write with alpha-over on premultiplied-style helper used by wet media. */
export function mixPixel(
  data: Uint8ClampedArray,
  i: number,
  r: number,
  g: number,
  b: number,
  a: number,
  mix: number,
): void {
  // mix = 0 → keep destination, 1 → replace by source (colour only; alpha stays max)
  const k = mix < 0 ? 0 : mix > 1 ? 1 : mix;
  data[i] = Math.round(data[i] + (r - data[i]) * k);
  data[i + 1] = Math.round(data[i + 1] + (g - data[i + 1]) * k);
  data[i + 2] = Math.round(data[i + 2] + (b - data[i + 2]) * k);
  data[i + 3] = Math.round(Math.max(data[i + 3], a * 255));
}

export function readPixel(data: Uint8ClampedArray, x: number, y: number, width: number): RGBA {
  const i = (y * width + x) * 4;
  return { r: data[i], g: data[i + 1], b: data[i + 2], a: data[i + 3] / 255 };
}

export function lerpRgba(a: RGBA, b: RGBA, t: number): RGBA {
  return {
    r: a.r + (b.r - a.r) * t,
    g: a.g + (b.g - a.g) * t,
    b: a.b + (b.b - a.b) * t,
    a: a.a + (b.a - a.a) * t,
  };
}

/** Bilinear sample of a pixel region. Out-of-range returns transparent. */
export function sampleBilinear(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  x: number,
  y: number,
): RGBA {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  let r = 0;
  let g = 0;
  let b = 0;
  let a = 0;
  const corners = [
    [x0, y0, (1 - fx) * (1 - fy)],
    [x0 + 1, y0, fx * (1 - fy)],
    [x0, y0 + 1, (1 - fx) * fy],
    [x0 + 1, y0 + 1, fx * fy],
  ] as const;
  for (const [cx, cy, w] of corners) {
    if (w === 0) continue;
    if (cx < 0 || cy < 0 || cx >= width || cy >= height) continue;
    const i = (cy * width + cx) * 4;
    const wa = (data[i + 3] / 255) * w;
    if (wa === 0) continue;
    // weight colour by alpha for correct transparent edges
    r += data[i] * wa;
    g += data[i + 1] * wa;
    b += data[i + 2] * wa;
    a += wa;
  }
  if (a <= 0) return { r: 0, g: 0, b: 0, a: 0 };
  return { r: r / a, g: g / a, b: b / a, a };
}
