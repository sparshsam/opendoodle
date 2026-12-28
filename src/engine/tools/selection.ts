import { pointInPolygon, type Rect, type Vec2 } from '../core/geometry';
import { blendPixel, sampleBilinear } from '../surface/pixels';
import { TILE_SIZE } from '../surface/tile';
import type { TileLayer } from '../surface/tile-layer';

export interface Selection {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Per-pixel coverage 0–255, row-major. */
  mask: Uint8Array;
}

export interface PixelBuffer {
  width: number;
  height: number;
  /** Straight RGBA. */
  data: Uint8ClampedArray;
  /** 0–255 coverage. */
  mask: Uint8Array;
}

export interface SelectionTransform {
  dx: number;
  dy: number;
  scaleX: number;
  scaleY: number;
  /** Radians. */
  rotation: number;
  flipX?: boolean;
  flipY?: boolean;
}

function clampRegion(x0: number, y0: number, x1: number, y1: number, docW: number, docH: number, infinite: boolean) {
  if (infinite) return { x0: Math.floor(x0), y0: Math.floor(y0), x1: Math.ceil(x1), y1: Math.ceil(y1) };
  return {
    x0: Math.max(0, Math.floor(x0)),
    y0: Math.max(0, Math.floor(y0)),
    x1: Math.min(docW, Math.ceil(x1)),
    y1: Math.min(docH, Math.ceil(y1)),
  };
}

export function createRectSelection(a: Vec2, b: Vec2, docW: number, docH: number, infinite = false): Selection | null {
  const r = clampRegion(
    Math.min(a.x, b.x),
    Math.min(a.y, b.y),
    Math.max(a.x, b.x),
    Math.max(a.y, b.y),
    docW,
    docH,
    infinite,
  );
  const width = r.x1 - r.x0;
  const height = r.y1 - r.y0;
  if (width < 1 || height < 1) return null;
  const mask = new Uint8Array(width * height).fill(255);
  return { x: r.x0, y: r.y0, width, height, mask };
}

export function createLassoSelection(points: Vec2[], docW: number, docH: number, infinite = false): Selection | null {
  if (points.length < 3) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  const r = clampRegion(minX, minY, maxX, maxY, docW, docH, infinite);
  const width = r.x1 - r.x0;
  const height = r.y1 - r.y0;
  if (width < 1 || height < 1) return null;
  const mask = new Uint8Array(width * height);
  let any = false;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (pointInPolygon({ x: r.x0 + x + 0.5, y: r.y0 + y + 0.5 }, points)) {
        mask[y * width + x] = 255;
        any = true;
      }
    }
  }
  if (!any) return null;
  return { x: r.x0, y: r.y0, width, height, mask };
}

export function selectAll(docW: number, docH: number): Selection {
  return { x: 0, y: 0, width: docW, height: docH, mask: new Uint8Array(docW * docH).fill(255) };
}

export function selectionContains(sel: Selection, x: number, y: number): boolean {
  const lx = Math.floor(x) - sel.x;
  const ly = Math.floor(y) - sel.y;
  if (lx < 0 || ly < 0 || lx >= sel.width || ly >= sel.height) return false;
  return sel.mask[ly * sel.width + lx] > 127;
}

export function selectionBounds(sel: Selection): Rect {
  return { x: sel.x, y: sel.y, width: sel.width, height: sel.height };
}

/** Copy the selected pixels from a layer into a floating buffer. */
export function copySelection(layer: TileLayer, sel: Selection): PixelBuffer {
  const data = new Uint8ClampedArray(sel.width * sel.height * 4);
  const mask = new Uint8Array(sel.width * sel.height);
  for (let y = 0; y < sel.height; y++) {
    for (let x = 0; x < sel.width; x++) {
      const m = sel.mask[y * sel.width + x];
      if (m === 0) continue;
      const px = layer.readPixel(sel.x + x, sel.y + y);
      const i = (y * sel.width + x) * 4;
      data[i] = px.r;
      data[i + 1] = px.g;
      data[i + 2] = px.b;
      data[i + 3] = Math.round(px.a * 255 * (m / 255));
      mask[y * sel.width + x] = m;
    }
  }
  return { width: sel.width, height: sel.height, data, mask };
}

/** Erase pixels covered by the selection mask. Returns number of pixels changed. */
export function clearSelection(layer: TileLayer, sel: Selection, touch: (tx: number, ty: number) => void): number {
  let count = 0;
  const touched = new Set<string>();
  for (let y = 0; y < sel.height; y++) {
    for (let x = 0; x < sel.width; x++) {
      if (sel.mask[y * sel.width + x] === 0) continue;
      const px = sel.x + x;
      const py = sel.y + y;
      if (!layer.infinite && (px < 0 || py < 0 || px >= layer.width || py >= layer.height)) continue;
      const tx = Math.floor(px / TILE_SIZE);
      const ty = Math.floor(py / TILE_SIZE);
      const tile = layer.getTile(tx, ty);
      if (!tile) continue;
      const lx = px - tx * TILE_SIZE;
      const ly = py - ty * TILE_SIZE;
      const i = (ly * TILE_SIZE + lx) * 4;
      if (tile.data[i + 3] === 0) continue;
      if (!touched.has(`${tx},${ty}`)) {
        touch(tx, ty);
        touched.add(`${tx},${ty}`);
      }
      tile.data[i] = 0;
      tile.data[i + 1] = 0;
      tile.data[i + 2] = 0;
      tile.data[i + 3] = 0;
      count++;
    }
  }
  for (const key of touched) {
    const [txs, tys] = key.split(',');
    layer.getTile(Number(txs), Number(tys))?.touch();
  }
  return count;
}

/** Cut the selected pixels from the layer and return them as a floating buffer. */
export function liftSelection(layer: TileLayer, sel: Selection, touch: (tx: number, ty: number) => void): PixelBuffer {
  const buffer = copySelection(layer, sel);
  clearSelection(layer, sel, touch);
  return buffer;
}

/** Forward-map a source-local point to destination document coordinates. */
export function transformPoint(
  buffer: PixelBuffer,
  originX: number,
  originY: number,
  t: SelectionTransform,
  sx: number,
  sy: number,
): Vec2 {
  const cx = buffer.width / 2;
  const cy = buffer.height / 2;
  const sxTotal = t.scaleX * (t.flipX ? -1 : 1);
  const syTotal = t.scaleY * (t.flipY ? -1 : 1);
  const lx = (sx - cx) * sxTotal;
  const ly = (sy - cy) * syTotal;
  const cos = Math.cos(t.rotation);
  const sin = Math.sin(t.rotation);
  return {
    x: originX + cx + t.dx + lx * cos - ly * sin,
    y: originY + cy + t.dy + lx * sin + ly * cos,
  };
}

/** Destination bounding box of a transformed buffer. */
export function transformedBounds(
  buffer: PixelBuffer,
  originX: number,
  originY: number,
  t: SelectionTransform,
): Rect {
  const corners = [
    transformPoint(buffer, originX, originY, t, 0, 0),
    transformPoint(buffer, originX, originY, t, buffer.width, 0),
    transformPoint(buffer, originX, originY, t, buffer.width, buffer.height),
    transformPoint(buffer, originX, originY, t, 0, buffer.height),
  ];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const c of corners) {
    minX = Math.min(minX, c.x);
    minY = Math.min(minY, c.y);
    maxX = Math.max(maxX, c.x);
    maxY = Math.max(maxY, c.y);
  }
  return {
    x: Math.floor(minX) - 1,
    y: Math.floor(minY) - 1,
    width: Math.ceil(maxX - minX) + 3,
    height: Math.ceil(maxY - minY) + 3,
  };
}

/**
 * Stamp a floating buffer back onto a layer with translation, scale, rotation and flips.
 * Uses bilinear sampling so rotated/scaled selections stay smooth.
 */
export function stampBuffer(
  layer: TileLayer,
  buffer: PixelBuffer,
  originX: number,
  originY: number,
  t: SelectionTransform,
  touch: (tx: number, ty: number) => void,
): Rect | null {
  const sxTotal = t.scaleX * (t.flipX ? -1 : 1);
  const syTotal = t.scaleY * (t.flipY ? -1 : 1);
  if (Math.abs(sxTotal) < 1e-4 || Math.abs(syTotal) < 1e-4) return null;
  const bounds = transformedBounds(buffer, originX, originY, t);
  const cx = buffer.width / 2;
  const cy = buffer.height / 2;
  const cos = Math.cos(-t.rotation);
  const sin = Math.sin(-t.rotation);
  const destCx = originX + cx + t.dx;
  const destCy = originY + cy + t.dy;

  let x0 = bounds.x;
  let y0 = bounds.y;
  let x1 = bounds.x + bounds.width;
  let y1 = bounds.y + bounds.height;
  if (!layer.infinite) {
    x0 = Math.max(0, x0);
    y0 = Math.max(0, y0);
    x1 = Math.min(layer.width, x1);
    y1 = Math.min(layer.height, y1);
  }
  if (x1 <= x0 || y1 <= y0) return null;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (let ty = Math.floor(y0 / TILE_SIZE); ty <= Math.floor((y1 - 1) / TILE_SIZE); ty++) {
    for (let tx = Math.floor(x0 / TILE_SIZE); tx <= Math.floor((x1 - 1) / TILE_SIZE); tx++) {
      const tile = layer.getOrCreateTile(tx, ty);
      if (!tile) continue;
      let wrote = false;
      const bx = tx * TILE_SIZE;
      const by = ty * TILE_SIZE;
      const ly0 = Math.max(y0, by) - by;
      const ly1 = Math.min(y1, by + TILE_SIZE) - by;
      const lx0 = Math.max(x0, bx) - bx;
      const lx1 = Math.min(x1, bx + TILE_SIZE) - bx;
      for (let ly = ly0; ly < ly1; ly++) {
        const py = by + ly;
        for (let lx = lx0; lx < lx1; lx++) {
          const px = bx + lx;
          const ddx = px + 0.5 - destCx;
          const ddy = py + 0.5 - destCy;
          const rx = ddx * cos - ddy * sin;
          const ry = ddx * sin + ddy * cos;
          const srcX = rx / sxTotal + cx - 0.5;
          const srcY = ry / syTotal + cy - 0.5;
          if (srcX < -1 || srcY < -1 || srcX > buffer.width || srcY > buffer.height) continue;
          const sample = sampleBilinear(buffer.data, buffer.width, buffer.height, srcX, srcY);
          if (sample.a <= 0.002) continue;
          // bilinear mask sample
          const mx = Math.round(srcX);
          const my = Math.round(srcY);
          let maskVal = 0;
          if (mx >= 0 && my >= 0 && mx < buffer.width && my < buffer.height) {
            maskVal = buffer.mask[my * buffer.width + mx] / 255;
          }
          if (maskVal <= 0.02) continue;
          const alpha = sample.a * maskVal;
          if (alpha <= 0.002) continue;
          blendPixel(tile.data, (ly * TILE_SIZE + lx) * 4, sample.r, sample.g, sample.b, alpha, 'normal');
          wrote = true;
          if (px < minX) minX = px;
          if (py < minY) minY = py;
          if (px > maxX) maxX = px;
          if (py > maxY) maxY = py;
        }
      }
      if (wrote) {
        touch(tx, ty);
        tile.touch();
      }
    }
  }
  if (maxX < minX) return null;
  return { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
}
