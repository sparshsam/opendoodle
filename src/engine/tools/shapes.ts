import type { RGB } from '../core/color';
import { pointInPolygon, type Vec2 } from '../core/geometry';
import { getPaper, DEFAULT_PAPER_ID } from '../content/papers';
import { createStrokeSession } from '../instruments';
import type { InstrumentSettings } from '../instruments/types';
import { blendPixel } from '../surface/pixels';
import { TILE_SIZE } from '../surface/tile';
import type { TileLayer } from '../surface/tile-layer';
import type { SymmetrySetting } from '../document/document';

export type ShapeType = 'line' | 'rectangle' | 'ellipse' | 'polygon';

export interface ShapeSpec {
  type: ShapeType;
  start: Vec2;
  end: Vec2;
  /** Polygon sides (3–12). */
  sides?: number;
}

export interface ShapeDrawOptions {
  layer: TileLayer;
  width: number;
  height: number;
  infinite: boolean;
  paperId?: string;
  shape: ShapeSpec;
  fill?: { color: RGB; alpha: number };
  stroke?: {
    instrumentId: string;
    settings?: Partial<InstrumentSettings>;
    color: RGB;
    symmetry?: SymmetrySetting;
  };
  touch: (tx: number, ty: number) => void;
}

/** Build the polyline points for a shape (closed shapes repeat the first point). */
export function shapePoints(shape: ShapeSpec): Vec2[] {
  const { start, end } = shape;
  const cx = (start.x + end.x) / 2;
  const cy = (start.y + end.y) / 2;
  const rx = Math.abs(end.x - start.x) / 2;
  const ry = Math.abs(end.y - start.y) / 2;
  switch (shape.type) {
    case 'line':
      return [start, end];
    case 'rectangle': {
      const x0 = Math.min(start.x, end.x);
      const x1 = Math.max(start.x, end.x);
      const y0 = Math.min(start.y, end.y);
      const y1 = Math.max(start.y, end.y);
      return [
        { x: x0, y: y0 },
        { x: x1, y: y0 },
        { x: x1, y: y1 },
        { x: x0, y: y1 },
        { x: x0, y: y0 },
      ];
    }
    case 'ellipse': {
      const pts: Vec2[] = [];
      const n = 72;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2;
        pts.push({ x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry });
      }
      return pts;
    }
    case 'polygon': {
      const sides = Math.max(3, Math.min(12, Math.round(shape.sides ?? 5)));
      const pts: Vec2[] = [];
      // angle from start→end defines the first vertex direction & radius
      const angle = Math.atan2(end.y - start.y, end.x - start.x);
      const radius = Math.hypot(end.x - start.x, end.y - start.y);
      for (let i = 0; i < sides; i++) {
        const a = angle + (i / sides) * Math.PI * 2;
        pts.push({ x: start.x + Math.cos(a) * radius, y: start.y + Math.sin(a) * radius });
      }
      pts.push(pts[0]);
      return pts;
    }
  }
}

function fillPolygon(
  layer: TileLayer,
  polygon: Vec2[],
  color: RGB,
  alpha: number,
  touch: (tx: number, ty: number) => void,
): void {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of polygon) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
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
          if (!pointInPolygon({ x: px + 0.5, y: py + 0.5 }, polygon)) continue;
          blendPixel(tile.data, (ly * TILE_SIZE + lx) * 4, color.r, color.g, color.b, alpha, 'normal');
          wrote = true;
        }
      }
      if (wrote) {
        touch(tx, ty);
        tile.touch();
      }
    }
  }
}

export function drawShape(opts: ShapeDrawOptions): void {
  const pts = shapePoints(opts.shape);
  if (opts.fill && opts.shape.type !== 'line') {
    fillPolygon(opts.layer, pts, opts.fill.color, opts.fill.alpha, opts.touch);
  }
  if (opts.stroke) {
    const def = getPaper(opts.paperId ?? DEFAULT_PAPER_ID);
    const settings = opts.stroke.settings ?? {};
    const env = {
      layer: opts.layer,
      paper: def,
      color: opts.stroke.color,
      settings: { size: 2, opacity: 1, ...settings },
      docWidth: opts.width,
      docHeight: opts.height,
      infinite: opts.infinite,
      touch: opts.touch,
    };
    const session = createStrokeSession({
      env,
      instrumentId: opts.stroke.instrumentId,
      settings,
      symmetry: opts.stroke.symmetry ?? { mode: 'off', segments: 6 },
    });
    // interpolate along the polyline so long edges receive evenly spaced dabs
    let t = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const prev = pts[i - 1];
      const steps = prev ? Math.max(1, Math.ceil(Math.hypot(p.x - prev.x, p.y - prev.y) / 4)) : 1;
      for (let s = prev ? 1 : 0; s <= steps; s++) {
        const u = s / steps;
        const x = prev ? prev.x + (p.x - prev.x) * u : p.x;
        const y = prev ? prev.y + (p.y - prev.y) * u : p.y;
        t += 8;
        session.addPoint({ x, y, pressure: 0.7, tiltX: 0, tiltY: 0, pointerType: 'mouse', t });
      }
    }
    session.end();
  }
}
