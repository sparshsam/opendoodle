import { TileLayer } from '../src/engine/surface/tile-layer';
import { getPaper } from '../src/engine/content/papers';
import { hexToRgb, type RGB } from '../src/engine/core/color';
import {
  createStrokeSession,
  getInstrument,
  type InstrumentEnv,
  type InstrumentSettings,
  type InputPoint,
  type PointerType,
} from '../src/engine/instruments';
import type { SymmetrySetting } from '../src/engine/document/document';

export interface StrokeOptions {
  width?: number;
  height?: number;
  layer?: TileLayer;
  paperId?: string;
  color?: string | RGB;
  settings?: Partial<InstrumentSettings>;
  symmetry?: SymmetrySetting;
  /** Constant pressure or a function of stroke progress 0–1. */
  pressure?: number | ((progress: number) => number);
  pointerType?: PointerType;
  tiltX?: number;
  tiltY?: number;
  /** Explicit point path; defaults to a horizontal line across the centre. */
  path?: { x: number; y: number }[];
  x0?: number;
  x1?: number;
  y?: number;
  /** Call right before session.end() — used to inspect pre-post-processing state. */
  beforeEnd?: (layer: TileLayer) => void;
  /** Skip end() (to test cancellation). */
  cancel?: boolean;
  steps?: number;
}

export function makeEnv(
  layer: TileLayer,
  opts: {
    paperId?: string;
    color?: string | RGB;
    settings: InstrumentSettings;
  },
): InstrumentEnv {
  const color = typeof opts.color === 'string' ? hexToRgb(opts.color) : (opts.color ?? { r: 0, g: 0, b: 0 });
  return {
    layer,
    paper: getPaper(opts.paperId ?? 'warm-cream'),
    color,
    settings: opts.settings,
    docWidth: layer.width,
    docHeight: layer.height,
    infinite: layer.infinite,
    touch: () => {},
  };
}

export function runStroke(instrumentId: string, opts: StrokeOptions = {}): TileLayer {
  const def = getInstrument(instrumentId);
  const width = opts.width ?? 256;
  const height = opts.height ?? 256;
  const layer = opts.layer ?? new TileLayer(width, height, false);
  const settings = {
    ...Object.fromEntries(def.controls.map((c) => [c.key, c.default])),
    ...(opts.settings ?? {}),
  } as InstrumentSettings;
  const env = makeEnv(layer, {
    paperId: opts.paperId,
    color: opts.color ?? def.defaultColor,
    settings,
  });
  const session = createStrokeSession({
    env,
    instrumentId,
    settings,
    symmetry: opts.symmetry ?? { mode: 'off', segments: 6 },
  });

  let points = opts.path;
  if (!points) {
    const x0 = opts.x0 ?? Math.round(width * 0.2);
    const x1 = opts.x1 ?? Math.round(width * 0.8);
    const y = opts.y ?? Math.round(height / 2);
    const steps = opts.steps ?? 60;
    points = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      points.push({ x: x0 + (x1 - x0) * t, y });
    }
  }
  const pointerType = opts.pointerType ?? 'pen';
  let t = 0;
  const lastIndex = Math.max(1, points.length - 1);
  points.forEach((pt, i) => {
    const progress = i / lastIndex;
    const p =
      typeof opts.pressure === 'function'
        ? opts.pressure(progress)
        : (opts.pressure ?? 0.7);
    const input: InputPoint = {
      x: pt.x,
      y: pt.y,
      pressure: p,
      tiltX: opts.tiltX ?? 0,
      tiltY: opts.tiltY ?? 0,
      pointerType,
      t: (t += 8),
    };
    session.addPoint(input);
  });
  if (opts.cancel) {
    session.cancel();
  } else {
    opts.beforeEnd?.(layer);
    session.end();
  }
  return layer;
}

export function fillLayer(layer: TileLayer, rgba: [number, number, number, number]): void {
  const tx0 = 0;
  const ty0 = 0;
  const tx1 = Math.ceil(layer.width / 256);
  const ty1 = Math.ceil(layer.height / 256);
  for (let ty = ty0; ty < ty1; ty++) {
    for (let tx = tx0; tx < tx1; tx++) {
      const tile = layer.getOrCreateTile(tx, ty);
      if (!tile) continue;
      for (let i = 0; i < tile.data.length; i += 4) {
        tile.data[i] = rgba[0];
        tile.data[i + 1] = rgba[1];
        tile.data[i + 2] = rgba[2];
        tile.data[i + 3] = rgba[3];
      }
      tile.touch();
    }
  }
}

export interface PixelStats {
  covered: number;
  meanAlpha: number;
  maxAlpha: number;
  alphaCV: number;
  meanLuma: number;
  meanR: number;
  meanG: number;
  meanB: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export function pixelStats(layer: TileLayer, threshold = 0.02): PixelStats {
  let covered = 0;
  let sumA = 0;
  let sumA2 = 0;
  let maxA = 0;
  let sumL = 0;
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let y = 0; y < layer.height; y++) {
    for (let x = 0; x < layer.width; x++) {
      const px = layer.readPixel(x, y);
      if (px.a > threshold) {
        covered++;
        sumA += px.a;
        sumA2 += px.a * px.a;
        if (px.a > maxA) maxA = px.a;
        sumL += 0.2126 * px.r + 0.7152 * px.g + 0.0722 * px.b;
        sumR += px.r;
        sumG += px.g;
        sumB += px.b;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  const meanA = covered ? sumA / covered : 0;
  const variance = covered ? Math.max(0, sumA2 / covered - meanA * meanA) : 0;
  return {
    covered,
    meanAlpha: meanA,
    maxAlpha: maxA,
    alphaCV: meanA > 0 ? Math.sqrt(variance) / meanA : 0,
    meanLuma: covered ? sumL / covered : 0,
    meanR: covered ? sumR / covered : 0,
    meanG: covered ? sumG / covered : 0,
    meanB: covered ? sumB / covered : 0,
    minX,
    maxX,
    minY,
    maxY,
  };
}

/** Fraction of the vertical profile through the stroke centre that is in partial alpha. */
export function columnSoftness(layer: TileLayer, x: number, maxAlpha: number): number {
  let touched = 0;
  let partial = 0;
  for (let y = 0; y < layer.height; y++) {
    const a = layer.readPixel(x, y).a;
    if (a > 0.04) {
      touched++;
      if (a > 0.12 * maxAlpha && a < 0.88 * maxAlpha) partial++;
    }
  }
  return touched ? partial / touched : 0;
}

export function sameBuffers(a: TileLayer, b: TileLayer): boolean {
  if (a.tiles.size !== b.tiles.size) return false;
  for (const [key, tileA] of a.tiles) {
    const tileB = b.tiles.get(key);
    if (!tileB) return false;
    for (let i = 0; i < tileA.data.length; i++) {
      if (tileA.data[i] !== tileB.data[i]) return false;
    }
  }
  return true;
}
