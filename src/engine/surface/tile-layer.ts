import { TILE_SIZE, Tile, hasAnyAlpha } from './tile';
export { TILE_SIZE } from './tile';
import type { Rect } from '../core/geometry';

export const INFINITE_TILE_LIMIT = 128; // ±128 tiles ≈ ±32768px — effectively boundless

export interface TileRegion {
  tile: Tile;
  tx: number;
  ty: number;
  /** Tile-space bounds of the intersection (inclusive start, exclusive end). */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export function tileKey(tx: number, ty: number): string {
  return `${tx},${ty}`;
}

/** Sparse tile grid backing one raster layer. */
export class TileLayer {
  readonly width: number;
  readonly height: number;
  readonly infinite: boolean;
  readonly tiles = new Map<string, Tile>();
  /** Last mutation revision — used for change detection. */
  revision = 0;

  constructor(width: number, height: number, infinite = false) {
    this.width = Math.max(1, Math.floor(width));
    this.height = Math.max(1, Math.floor(height));
    this.infinite = infinite;
  }

  get tileCount(): number {
    return this.tiles.size;
  }

  tileAtPixel(x: number, y: number): Tile | null {
    const tx = Math.floor(x / TILE_SIZE);
    const ty = Math.floor(y / TILE_SIZE);
    return this.tiles.get(tileKey(tx, ty)) ?? null;
  }

  getTile(tx: number, ty: number): Tile | null {
    return this.tiles.get(tileKey(tx, ty)) ?? null;
  }

  getOrCreateTile(tx: number, ty: number): Tile | null {
    if (!this.infinite) {
      if (tx < 0 || ty < 0 || tx * TILE_SIZE >= this.width || ty * TILE_SIZE >= this.height) {
        return null;
      }
    } else if (Math.abs(tx) > INFINITE_TILE_LIMIT || Math.abs(ty) > INFINITE_TILE_LIMIT) {
      return null;
    }
    const key = tileKey(tx, ty);
    let tile = this.tiles.get(key);
    if (!tile) {
      tile = new Tile(TILE_SIZE);
      this.tiles.set(key, tile);
    }
    return tile;
  }

  deleteTile(tx: number, ty: number): void {
    this.tiles.delete(tileKey(tx, ty));
    this.revision += 1;
  }

  /** Iterate tiles intersecting a document-space rect (clamped to canvas bounds for fixed docs). */
  forEachTileInRect(
    rect: Rect,
    fn: (region: TileRegion) => void | false,
  ): void {
    let minX = Math.floor(rect.x);
    let minY = Math.floor(rect.y);
    let maxX = Math.ceil(rect.x + rect.width);
    let maxY = Math.ceil(rect.y + rect.height);
    if (!this.infinite) {
      minX = Math.max(0, minX);
      minY = Math.max(0, minY);
      maxX = Math.min(this.width, maxX);
      maxY = Math.min(this.height, maxY);
    }
    if (maxX <= minX || maxY <= minY) return;
    const minTx = Math.floor(minX / TILE_SIZE);
    const maxTx = Math.floor((maxX - 1) / TILE_SIZE);
    const minTy = Math.floor(minY / TILE_SIZE);
    const maxTy = Math.floor((maxY - 1) / TILE_SIZE);
    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        const tile = this.tiles.get(tileKey(tx, ty));
        if (!tile) continue;
        const x0 = Math.max(0, minX - tx * TILE_SIZE);
        const y0 = Math.max(0, minY - ty * TILE_SIZE);
        const x1 = Math.min(TILE_SIZE, maxX - tx * TILE_SIZE);
        const y1 = Math.min(TILE_SIZE, maxY - ty * TILE_SIZE);
        if (x1 <= x0 || y1 <= y0) continue;
        const stop = fn({ tile, tx, ty, x0, y0, x1, y1 });
        if (stop === false) return;
      }
    }
  }

  /**
   * Iterate every tile in the layer with its document-space bounds.
   * Fixed layers clamp the trailing partial tile.
   */
  forEachTile(fn: (region: TileRegion & { docX: number; docY: number }) => void): void {
    for (const [key, tile] of this.tiles) {
      const [txs, tys] = key.split(',');
      const tx = Number(txs);
      const ty = Number(tys);
      let w = TILE_SIZE;
      let h = TILE_SIZE;
      if (!this.infinite) {
        w = Math.min(TILE_SIZE, this.width - tx * TILE_SIZE);
        h = Math.min(TILE_SIZE, this.height - ty * TILE_SIZE);
      }
      if (w <= 0 || h <= 0) continue;
      fn({ tile, tx, ty, x0: 0, y0: 0, x1: w, y1: h, docX: tx * TILE_SIZE, docY: ty * TILE_SIZE });
    }
  }

  /** Read a pixel (straight RGBA). Returns transparent for empty areas. */
  readPixel(x: number, y: number): { r: number; g: number; b: number; a: number } {
    x = Math.floor(x);
    y = Math.floor(y);
    if (!this.infinite && (x < 0 || y < 0 || x >= this.width || y >= this.height)) {
      return { r: 0, g: 0, b: 0, a: 0 };
    }
    const tx = Math.floor(x / TILE_SIZE);
    const ty = Math.floor(y / TILE_SIZE);
    const tile = this.tiles.get(tileKey(tx, ty));
    if (!tile) return { r: 0, g: 0, b: 0, a: 0 };
    const lx = x - tx * TILE_SIZE;
    const ly = y - ty * TILE_SIZE;
    const i = (ly * TILE_SIZE + lx) * 4;
    return { r: tile.data[i], g: tile.data[i + 1], b: tile.data[i + 2], a: tile.data[i + 3] / 255 };
  }

  /** Union bounding box of all non-transparent pixels in document coordinates. */
  contentBounds(): Rect | null {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const [key, tile] of this.tiles) {
      if (tile.empty) continue;
      const [txs, tys] = key.split(',');
      const tx = Number(txs);
      const ty = Number(tys);
      const w = this.infinite ? TILE_SIZE : Math.min(TILE_SIZE, this.width - tx * TILE_SIZE);
      const h = this.infinite ? TILE_SIZE : Math.min(TILE_SIZE, this.height - ty * TILE_SIZE);
      const data = tile.data;
      let tileMinX = Infinity;
      let tileMinY = Infinity;
      let tileMaxX = -1;
      let tileMaxY = -1;
      for (let y = 0; y < h; y++) {
        const row = y * TILE_SIZE * 4;
        for (let x = 0; x < w; x++) {
          if (data[row + x * 4 + 3] !== 0) {
            if (x < tileMinX) tileMinX = x;
            if (x > tileMaxX) tileMaxX = x;
            if (y < tileMinY) tileMinY = y;
            if (y > tileMaxY) tileMaxY = y;
          }
        }
      }
      if (tileMaxX >= 0) {
        const bx = tx * TILE_SIZE;
        const by = ty * TILE_SIZE;
        minX = Math.min(minX, bx + tileMinX);
        minY = Math.min(minY, by + tileMinY);
        maxX = Math.max(maxX, bx + tileMaxX + 1);
        maxY = Math.max(maxY, by + tileMaxY + 1);
      }
    }
    if (maxX <= minX || maxY <= minY) return null;
    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
  }

  clone(): TileLayer {
    const copy = new TileLayer(this.width, this.height, this.infinite);
    for (const [key, tile] of this.tiles) {
      copy.tiles.set(key, tile.clone());
    }
    copy.revision = this.revision;
    return copy;
  }

  clear(): void {
    this.tiles.clear();
    this.revision += 1;
  }

  recomputeEmptyFlags(): void {
    for (const tile of this.tiles.values()) {
      tile.empty = !hasAnyAlpha(tile.data);
      tile.version += 1;
    }
  }
}
