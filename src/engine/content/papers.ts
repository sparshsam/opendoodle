import { clamp, hexToRgb } from '../core/color';
import { hash2 } from '../core/rng';

export type PaperTexture =
  | 'smooth'
  | 'tooth'
  | 'hot-press'
  | 'cold-press'
  | 'rough'
  | 'canvas'
  | 'kraft'
  | 'chalkboard'
  | 'dot'
  | 'lined'
  | 'graph';

export interface PaperDef {
  id: string;
  name: string;
  description: string;
  baseColor: string;
  dark: boolean;
  texture: PaperTexture;
  /** 0–1 strength of dry-media tooth grain. */
  toothStrength: number;
  /** Higher = finer grain. */
  toothScale: number;
  seed: number;
}

export const PAPERS: PaperDef[] = [
  {
    id: 'pure-white',
    name: 'Pure White',
    description: 'Clean, bright drawing paper',
    baseColor: '#ffffff',
    dark: false,
    texture: 'smooth',
    toothStrength: 0.4,
    toothScale: 1.3,
    seed: 11,
  },
  {
    id: 'warm-cream',
    name: 'Warm Cream',
    description: 'Soft sketchbook stock',
    baseColor: '#f7f0e1',
    dark: false,
    texture: 'tooth',
    toothStrength: 0.62,
    toothScale: 1.5,
    seed: 23,
  },
  {
    id: 'hot-press',
    name: 'Hot Press',
    description: 'Smooth watercolour paper',
    baseColor: '#fdfbf5',
    dark: false,
    texture: 'hot-press',
    toothStrength: 0.3,
    toothScale: 1.1,
    seed: 31,
  },
  {
    id: 'cold-press',
    name: 'Cold Press',
    description: 'Textured watercolour sheet',
    baseColor: '#fbf8f0',
    dark: false,
    texture: 'cold-press',
    toothStrength: 0.78,
    toothScale: 2.4,
    seed: 43,
  },
  {
    id: 'rough',
    name: 'Rough Watercolor',
    description: 'Deep tooth for dry brush',
    baseColor: '#f8f2e4',
    dark: false,
    texture: 'rough',
    toothStrength: 0.96,
    toothScale: 3.4,
    seed: 59,
  },
  {
    id: 'canvas',
    name: 'Canvas',
    description: 'Woven cotton texture',
    baseColor: '#f0e9d8',
    dark: false,
    texture: 'canvas',
    toothStrength: 0.66,
    toothScale: 1.8,
    seed: 67,
  },
  {
    id: 'kraft',
    name: 'Kraft',
    description: 'Warm recycled board',
    baseColor: '#c9a876',
    dark: false,
    texture: 'kraft',
    toothStrength: 0.7,
    toothScale: 1.9,
    seed: 71,
  },
  {
    id: 'charcoal-black',
    name: 'Charcoal Black',
    description: 'Deep black stock for chalk and gel',
    baseColor: '#161514',
    dark: true,
    texture: 'chalkboard',
    toothStrength: 0.58,
    toothScale: 1.7,
    seed: 83,
  },
  {
    id: 'slate',
    name: 'Slate',
    description: 'Cool dark sketch paper',
    baseColor: '#2b3036',
    dark: true,
    texture: 'tooth',
    toothStrength: 0.55,
    toothScale: 1.6,
    seed: 97,
  },
  {
    id: 'dot-grid',
    name: 'Dot Grid',
    description: 'Quiet dots for ideas',
    baseColor: '#fdfcfa',
    dark: false,
    texture: 'dot',
    toothStrength: 0.38,
    toothScale: 1.3,
    seed: 101,
  },
  {
    id: 'lined',
    name: 'Lined',
    description: 'Ruled journal paper',
    baseColor: '#fdfcfa',
    dark: false,
    texture: 'lined',
    toothStrength: 0.38,
    toothScale: 1.3,
    seed: 103,
  },
  {
    id: 'graph',
    name: 'Graph',
    description: 'Soft engineer grid',
    baseColor: '#fbfaf6',
    dark: false,
    texture: 'graph',
    toothStrength: 0.42,
    toothScale: 1.35,
    seed: 107,
  },
];

export const DEFAULT_PAPER_ID = 'warm-cream';

export function getPaper(id: string): PaperDef {
  return PAPERS.find((p) => p.id === id) ?? PAPERS[1];
}

// ---------------------------------------------------------------------------
// Procedural, tileable paper texture (512×512) + tooth lookup
// ---------------------------------------------------------------------------

export const PAPER_TEXTURE_SIZE = 512;
const MASK = PAPER_TEXTURE_SIZE - 1;

interface PaperTextureData {
  /** RGBA tileable background image. */
  image: { width: number; height: number; data: Uint8ClampedArray };
  /** Per-pixel tooth 0–255 sampled by dry media. */
  tooth: Uint8Array;
}

const textureCache = new Map<string, PaperTextureData>();

/** Tileable value noise on a lattice of `period` cells. */
function periodicNoise(x: number, y: number, period: number, seed: number): number {
  const fx = (x / PAPER_TEXTURE_SIZE) * period;
  const fy = (y / PAPER_TEXTURE_SIZE) * period;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = fx - x0;
  const ty = fy - y0;
  const u = tx * tx * (3 - 2 * tx);
  const v = ty * ty * (3 - 2 * ty);
  const wrap = (n: number) => ((n % period) + period) % period;
  const a = hash2(wrap(x0), wrap(y0), seed);
  const b = hash2(wrap(x0 + 1), wrap(y0), seed);
  const c = hash2(wrap(x0), wrap(y0 + 1), seed);
  const d = hash2(wrap(x0 + 1), wrap(y0 + 1), seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function periodicFbm(x: number, y: number, period: number, seed: number, octaves = 3): number {
  let amp = 0.55;
  let freq = 1;
  let sum = 0;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += periodicNoise(x, y, Math.max(1, Math.round(period * freq)), seed + o * 131) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

function buildPaperTexture(paper: PaperDef): PaperTextureData {
  const size = PAPER_TEXTURE_SIZE;
  const data = new Uint8ClampedArray(size * size * 4);
  const tooth = new Uint8Array(size * size);
  const base = hexToRgb(paper.baseColor);
  const dark = paper.dark;

  // Light/dark ink direction for pattern overlays
  const overlayRGB = dark ? { r: 255, g: 255, b: 255 } : { r: 20, g: 18, b: 16 };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Base tooth: fine grain + mid mottling (tileable)
      const fine = periodicNoise(x, y, 128, paper.seed + 1);
      const mid = periodicNoise(x, y, 32, paper.seed + 2);
      const coarse = periodicFbm(x, y, 8, paper.seed + 3, 3);
      const fiber = periodicNoise(x, y, 64, paper.seed + 5);

      let toothV = 0.45 * fine + 0.35 * mid + 0.2 * coarse;
      // shape tooth contrast
      toothV = clamp((toothV - 0.5) * 1.6 + 0.5, 0, 1);

      let shade = 0; // brightness delta -1..1
      let r = base.r;
      let g = base.g;
      let b = base.b;
      let patternAlpha = 0;

      switch (paper.texture) {
        case 'smooth':
          shade = (fine - 0.5) * 0.02;
          toothV = clamp(0.5 + (fine - 0.5) * 0.9, 0, 1);
          break;
        case 'tooth':
          shade = (fine - 0.5) * 0.045 + (coarse - 0.5) * 0.03;
          break;
        case 'hot-press':
          shade = (mid - 0.5) * 0.03 + (fine - 0.5) * 0.015;
          toothV = clamp(0.5 + (mid - 0.5) * 1.1, 0, 1);
          break;
        case 'cold-press': {
          const bump = periodicNoise(x, y, 24, paper.seed + 7);
          const bump2 = periodicNoise(x, y, 48, paper.seed + 8);
          shade = (bump - 0.5) * 0.085 + (fine - 0.5) * 0.03;
          toothV = clamp(0.55 * (bump * 0.7 + bump2 * 0.3) + 0.45 * fine - 0.02, 0, 1);
          break;
        }
        case 'rough': {
          const bump = periodicNoise(x, y, 16, paper.seed + 7);
          const bump2 = periodicNoise(x, y, 32, paper.seed + 8);
          const bump3 = periodicNoise(x, y, 64, paper.seed + 9);
          shade = (bump - 0.5) * 0.12 + (bump2 - 0.5) * 0.05;
          toothV = clamp(0.5 * bump + 0.3 * bump2 + 0.2 * bump3, 0, 1);
          break;
        }
        case 'canvas': {
          // woven threads on a 16px period
          const wx = Math.sin((x / size) * Math.PI * 2 * 32);
          const wy = Math.sin((y / size) * Math.PI * 2 * 32);
          const weave = (wx * wy + 1) / 2;
          shade = (weave - 0.5) * 0.075 + (fine - 0.5) * 0.035;
          toothV = clamp(0.55 * fine + 0.45 * weave, 0, 1);
          break;
        }
        case 'kraft': {
          const fleck = periodicNoise(x, y, 96, paper.seed + 11);
          shade = (coarse - 0.5) * 0.07 + (fiber - 0.5) * 0.06;
          if (fleck > 0.82) shade -= (fleck - 0.82) * 0.5;
          break;
        }
        case 'chalkboard':
          shade = (coarse - 0.5) * 0.06 + (fine - 0.5) * 0.03;
          break;
        case 'dot': {
          const spacing = 24;
          const cx = (x % spacing) - spacing / 2 + 0.5;
          const cy = (y % spacing) - spacing / 2 + 0.5;
          const d2 = cx * cx + cy * cy;
          if (d2 < 3.2) patternAlpha = 0.26 * clamp(3.2 - d2, 0, 1);
          shade = (fine - 0.5) * 0.02;
          break;
        }
        case 'lined': {
          const spacing = 32;
          const row = y % spacing;
          if (row >= 1 && row < 2) patternAlpha = 0.14;
          shade = (fine - 0.5) * 0.02;
          break;
        }
        case 'graph': {
          const spacing = 32;
          if (x % spacing === 0 || y % spacing === 0) patternAlpha = 0.1;
          else {
            const mx = x % 128;
            const my = y % 128;
            if (mx === 0 || my === 0) patternAlpha = 0.06;
          }
          shade = (fine - 0.5) * 0.02;
          break;
        }
      }

      const mult = 1 + shade;
      r = base.r * mult;
      g = base.g * mult;
      b = base.b * mult;

      if (patternAlpha > 0) {
        r = r + (overlayRGB.r - r) * patternAlpha;
        g = g + (overlayRGB.g - g) * patternAlpha;
        b = b + (overlayRGB.b - b) * patternAlpha;
      }

      const idx = (y * size + x) * 4;
      data[idx] = Math.round(clamp(r, 0, 255));
      data[idx + 1] = Math.round(clamp(g, 0, 255));
      data[idx + 2] = Math.round(clamp(b, 0, 255));
      data[idx + 3] = 255;
      tooth[y * size + x] = Math.round(clamp(toothV, 0, 1) * 255);
    }
  }

  return { image: { width: size, height: size, data }, tooth };
}

export function getPaperTexture(paper: PaperDef): PaperTextureData {
  const cached = textureCache.get(paper.id);
  if (cached) return cached;
  const tex = buildPaperTexture(paper);
  textureCache.set(paper.id, tex);
  return tex;
}

/** Paper tooth at document coordinates, 0–1 (0.5 is the neutral average). */
export function toothAt(paper: PaperDef, x: number, y: number): number {
  const tex = getPaperTexture(paper);
  const ix = ((Math.floor(x) & MASK) + PAPER_TEXTURE_SIZE) & MASK;
  const iy = ((Math.floor(y) & MASK) + PAPER_TEXTURE_SIZE) & MASK;
  return tex.tooth[iy * PAPER_TEXTURE_SIZE + ix] / 255;
}

/** Paper tooth mapped so that higher = more "peaks" (less paint caught). Used by dry media. */
export function grainAt(paper: PaperDef, x: number, y: number): number {
  return toothAt(paper, x, y) * paper.toothStrength;
}
