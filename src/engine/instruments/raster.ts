import { TILE_SIZE } from '../surface/tile-layer';
import type { InstrumentEnv } from './types';

/**
 * Iterate every pixel of `layer` within a document-space rect, creating tiles as needed and
 * notifying `env.touch` before mutation. Callback receives normalized document coordinates
 * rounded to the pixel centre (px + 0.5, py + 0.5).
 */
export function forEachPixel(
  env: InstrumentEnv,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
  fn: (x: number, y: number, dataIndex: number, tileData: Uint8ClampedArray) => void,
): void {
  const layer = env.layer;
  let x0 = Math.floor(minX);
  let y0 = Math.floor(minY);
  let x1 = Math.ceil(maxX);
  let y1 = Math.ceil(maxY);
  if (!layer.infinite) {
    x0 = Math.max(0, x0);
    y0 = Math.max(0, y0);
    x1 = Math.min(layer.width, x1);
    y1 = Math.min(layer.height, y1);
  }
  if (x1 <= x0 || y1 <= y0) return;
  const tx0 = Math.floor(x0 / TILE_SIZE);
  const ty0 = Math.floor(y0 / TILE_SIZE);
  const tx1 = Math.floor((x1 - 1) / TILE_SIZE);
  const ty1 = Math.floor((y1 - 1) / TILE_SIZE);
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      const tile = layer.getOrCreateTile(tx, ty);
      if (!tile) continue;
      env.touch(tx, ty);
      const bx = tx * TILE_SIZE;
      const by = ty * TILE_SIZE;
      const lx0 = Math.max(x0, bx) - bx;
      const lx1 = Math.min(x1, bx + TILE_SIZE) - bx;
      const ly0 = Math.max(y0, by) - by;
      const ly1 = Math.min(y1, by + TILE_SIZE) - by;
      const data = tile.data;
      for (let ly = ly0; ly < ly1; ly++) {
        const row = ly * TILE_SIZE * 4;
        const py = by + ly;
        for (let lx = lx0; lx < lx1; lx++) {
          fn(bx + lx + 0.5, py + 0.5, row + lx * 4, data);
        }
      }
      tile.touch();
    }
  }
}

/** Mark every tile in a rect touched (used before post-processing passes). */
export function touchRect(env: InstrumentEnv, minX: number, minY: number, maxX: number, maxY: number): void {
  const layer = env.layer;
  let x0 = Math.floor(minX);
  let y0 = Math.floor(minY);
  let x1 = Math.ceil(maxX);
  let y1 = Math.ceil(maxY);
  if (!layer.infinite) {
    x0 = Math.max(0, x0);
    y0 = Math.max(0, y0);
    x1 = Math.min(layer.width, x1);
    y1 = Math.min(layer.height, y1);
  }
  if (x1 <= x0 || y1 <= y0) return;
  const tx0 = Math.floor(x0 / TILE_SIZE);
  const ty0 = Math.floor(y0 / TILE_SIZE);
  const tx1 = Math.floor((x1 - 1) / TILE_SIZE);
  const ty1 = Math.floor((y1 - 1) / TILE_SIZE);
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      if (layer.getTile(tx, ty)) env.touch(tx, ty);
    }
  }
}

/** Crisp anti-aliased hard-edge factor for normalized distance d (0 at d>=1). */
export function hardEdge(d: number, hardness = 0.9): number {
  if (d >= 1) return 0;
  if (d <= hardness) return 1;
  const t = (d - hardness) / (1 - hardness);
  return 1 - t * t * (3 - 2 * t);
}

/** Soft falloff base: 1 at centre → 0 at edge, controlled by hardness (0 = very soft). */
export function softEdge(d: number, hardness: number): number {
  if (d >= 1) return 0;
  if (d <= 0) return 1;
  if (hardness >= 0.98) return hardEdge(d, hardness);
  const inner = Math.min(hardness, 0.95);
  if (d <= inner) return 1;
  const t = (d - inner) / (1 - inner);
  const s = 1 - t;
  // smoother-than-smoothstep falloff for wet media
  return s * s * s * (s * (s * 6 - 15) + 10);
}

export function makeTransform(dirX: number, dirY: number, nibAngle?: number): { cos: number; sin: number } {
  if (nibAngle !== undefined) {
    return { cos: Math.cos(nibAngle), sin: Math.sin(nibAngle) };
  }
  // direction vector; fallback to (1, 0)
  const len = Math.hypot(dirX, dirY);
  if (len < 1e-6) return { cos: 1, sin: 0 };
  return { cos: dirX / len, sin: dirY / len };
}

export { TILE_SIZE };
