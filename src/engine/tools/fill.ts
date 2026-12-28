import { colorDistance, type RGB, type RGBA } from '../core/color';
import type { Rect } from '../core/geometry';
import { blendPixel } from '../surface/pixels';
import { tileKey } from '../surface/tile-layer';
import type { TileLayer } from '../surface/tile-layer';
import { TILE_SIZE } from '../surface/tile';
import { hasAnyAlpha } from '../surface/tile';

export interface FillOptions {
  layer: TileLayer;
  /** Sample the composite (line art + colour) or just this layer. */
  getSource: (x: number, y: number) => RGBA;
  x: number;
  y: number;
  color: RGB;
  /** 0–1 opacity of the fill. */
  alpha?: number;
  /** Colour tolerance 0–255 (Euclidean RGB + alpha). */
  tolerance?: number;
  /** Fill only the connected region (default true). */
  contiguous?: boolean;
  /** Grow the filled area by this many pixels so paint tucks under anti-aliased line art. */
  expand?: number;
  /** Area to search (defaults to canvas bounds for fixed layers). */
  bounds?: Rect;
  /** Notify the transaction that a tile will be modified. */
  touch: (tx: number, ty: number) => void;
}

export interface FillResult {
  changed: boolean;
  painted: number;
  bounds: Rect | null;
}

function matches(seed: RGBA, px: RGBA, tolerance: number): boolean {
  const da = Math.abs(seed.a - px.a) * 255;
  if (da > tolerance) return false;
  return colorDistance(seed, px) <= tolerance;
}

/**
 * Flood (or global) fill on the active layer, sampling the provided source for region boundaries.
 * Writes pixels straight into layer tiles using source-over blending.
 */
export function floodFill(opts: FillOptions): FillResult {
  const { layer, getSource, color } = opts;
  const tolerance = opts.tolerance ?? 36;
  const contiguous = opts.contiguous ?? true;
  const expand = opts.expand ?? 1;
  const alpha = opts.alpha ?? 1;

  const bounds: Rect = opts.bounds ?? {
    x: layer.infinite ? Math.floor(opts.x) - 1024 : 0,
    y: layer.infinite ? Math.floor(opts.y) - 1024 : 0,
    width: layer.infinite ? 2048 : layer.width,
    height: layer.infinite ? 2048 : layer.height,
  };
  const bx0 = Math.floor(bounds.x);
  const by0 = Math.floor(bounds.y);
  const bw = Math.max(1, Math.floor(bounds.width));
  const bh = Math.max(1, Math.floor(bounds.height));
  const sx = Math.floor(opts.x);
  const sy = Math.floor(opts.y);
  if (sx < bx0 || sy < by0 || sx >= bx0 + bw || sy >= by0 + bh) {
    return { changed: false, painted: 0, bounds: null };
  }
  if (!layer.infinite && (sx < 0 || sy < 0 || sx >= layer.width || sy >= layer.height)) {
    return { changed: false, painted: 0, bounds: null };
  }

  const seed = getSource(sx, sy);
  const mask = new Uint8Array(bw * bh);
  let painted = 0;

  const idx = (x: number, y: number) => (y - by0) * bw + (x - bx0);
  const inBounds = (x: number, y: number) => x >= bx0 && y >= by0 && x < bx0 + bw && y < by0 + bh;

  if (!contiguous) {
    for (let y = by0; y < by0 + bh; y++) {
      for (let x = bx0; x < bx0 + bw; x++) {
        if (matches(seed, getSource(x, y), tolerance)) mask[idx(x, y)] = 1;
      }
    }
  } else {
    // Iterative scanline fill
    const stack: [number, number][] = [[sx, sy]];
    while (stack.length) {
      const [px, py] = stack.pop()!;
      if (!inBounds(px, py) || mask[idx(px, py)]) continue;
      // find left edge
      let lx = px;
      while (lx - 1 >= bx0 && !mask[idx(lx - 1, py)] && matches(seed, getSource(lx - 1, py), tolerance)) {
        lx--;
      }
      let rx = px;
      while (rx + 1 < bx0 + bw && !mask[idx(rx + 1, py)] && matches(seed, getSource(rx + 1, py), tolerance)) {
        rx++;
      }
      let spanAbove = false;
      let spanBelow = false;
      for (let x = lx; x <= rx; x++) {
        mask[idx(x, py)] = 1;
        if (py - 1 >= by0) {
          const ok = !mask[idx(x, py - 1)] && matches(seed, getSource(x, py - 1), tolerance);
          if (ok && !spanAbove) {
            stack.push([x, py - 1]);
            spanAbove = true;
          } else if (!ok) spanAbove = false;
        }
        if (py + 1 < by0 + bh) {
          const ok = !mask[idx(x, py + 1)] && matches(seed, getSource(x, py + 1), tolerance);
          if (ok && !spanBelow) {
            stack.push([x, py + 1]);
            spanBelow = true;
          } else if (!ok) spanBelow = false;
        }
      }
    }
  }

  // Expand into neighbouring pixels so fill tucks under anti-aliased strokes
  for (let e = 0; e < expand; e++) {
    const copy = mask.slice();
    let grew = false;
    for (let y = by0; y < by0 + bh; y++) {
      for (let x = bx0; x < bx0 + bw; x++) {
        if (copy[idx(x, y)]) continue;
        const near =
          (x > bx0 && copy[idx(x - 1, y)]) ||
          (x + 1 < bx0 + bw && copy[idx(x + 1, y)]) ||
          (y > by0 && copy[idx(x, y - 1)]) ||
          (y + 1 < by0 + bh && copy[idx(x, y + 1)]);
        if (near) {
          mask[idx(x, y)] = 1;
          grew = true;
        }
      }
    }
    if (!grew) break;
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let y = by0; y < by0 + bh; y++) {
    for (let x = bx0; x < bx0 + bw; x++) {
      if (!mask[idx(x, y)]) continue;
      const tx = Math.floor(x / TILE_SIZE);
      const ty = Math.floor(y / TILE_SIZE);
      const tile = layer.getOrCreateTile(tx, ty);
      if (!tile) continue;
      opts.touch(tx, ty);
      const lx = x - tx * TILE_SIZE;
      const ly = y - ty * TILE_SIZE;
      blendPixel(tile.data, (ly * TILE_SIZE + lx) * 4, color.r, color.g, color.b, alpha, 'normal');
      painted++;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  // touch tiles that were modified
  if (painted > 0) {
    const keys = new Set<string>();
    for (let y = by0; y < by0 + bh; y++) {
      for (let x = bx0; x < bx0 + bw; x++) {
        if (mask[idx(x, y)]) keys.add(tileKey(Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE)));
      }
    }
    for (const key of keys) {
      const [txs, tys] = key.split(',');
      const tile = layer.getTile(Number(txs), Number(tys));
      if (tile) {
        tile.touch();
        if (!hasAnyAlpha(tile.data)) tile.empty = true;
      }
    }
  }
  return {
    changed: painted > 0,
    painted,
    bounds: painted > 0 ? { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 } : null,
  };
}
