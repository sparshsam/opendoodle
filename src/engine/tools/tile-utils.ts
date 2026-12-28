import type { Tile } from '../surface/tile';
import { TILE_SIZE } from '../surface/tile';
import type { TileLayer } from '../surface/tile-layer';

export function getOrCreateTileAt(layer: TileLayer, tx: number, ty: number): Tile | null {
  return layer.getOrCreateTile(tx, ty);
}

export function touchTile(touch: (tx: number, ty: number) => void, tx: number, ty: number): void {
  touch(tx, ty);
}

export function forEachTileCoord(
  layer: TileLayer,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  fn: (tx: number, ty: number) => void,
): void {
  let ax = x0;
  let ay = y0;
  let bx = x1;
  let by = y1;
  if (!layer.infinite) {
    ax = Math.max(0, ax);
    ay = Math.max(0, ay);
    bx = Math.min(layer.width, bx);
    by = Math.min(layer.height, by);
  }
  if (bx <= ax || by <= ay) return;
  for (let ty = Math.floor(ay / TILE_SIZE); ty <= Math.floor((by - 1) / TILE_SIZE); ty++) {
    for (let tx = Math.floor(ax / TILE_SIZE); tx <= Math.floor((bx - 1) / TILE_SIZE); tx++) {
      fn(tx, ty);
    }
  }
}
