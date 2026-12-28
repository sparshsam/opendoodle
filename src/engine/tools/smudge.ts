import { clamp } from '../core/color';
import { TILE_SIZE } from '../surface/tile';
import { getOrCreateTileAt, touchTile } from './tile-utils';

export interface SmudgeOptions {
  layer: import('../surface/tile-layer').TileLayer;
  size: number;
  strength: number; // 0–1
  touch: (tx: number, ty: number) => void;
}

/**
 * Finger blender: drags pigment along the stroke by carrying colour under the brush
 * and mixing it into neighbouring pixels.
 */
export class SmudgeSession {
  private carry: { r: number; g: number; b: number; a: number } | null = null;
  private lastX = 0;
  private lastY = 0;
  private started = false;
  private readonly opts: SmudgeOptions;

  constructor(opts: SmudgeOptions) {
    this.opts = opts;
  }

  addPoint(x: number, y: number): void {
    if (!this.started) {
      this.started = true;
      this.lastX = x;
      this.lastY = y;
      this.carry = this.sample(x, y);
      return;
    }
    const dx = x - this.lastX;
    const dy = y - this.lastY;
    const len = Math.hypot(dx, dy);
    const step = Math.max(1, this.opts.size * 0.15);
    if (len < step) return;
    const n = Math.ceil(len / step);
    for (let i = 1; i <= n; i++) {
      const u = i / n;
      this.dab(this.lastX + dx * u, this.lastY + dy * u, dx / (len || 1), dy / (len || 1));
    }
    this.lastX = x;
    this.lastY = y;
  }

  private sample(x: number, y: number) {
    const layer = this.opts.layer;
    const r = Math.max(1, this.opts.size * 0.2);
    let sr = 0;
    let sg = 0;
    let sb = 0;
    let sa = 0;
    let n = 0;
    for (let oy = -r; oy <= r; oy += Math.max(1, r)) {
      for (let ox = -r; ox <= r; ox += Math.max(1, r)) {
        const px = layer.readPixel(x + ox, y + oy);
        if (px.a <= 0.01) continue;
        sr += px.r * px.a;
        sg += px.g * px.a;
        sb += px.b * px.a;
        sa += px.a;
        n++;
      }
    }
    if (sa <= 0) return null;
    return { r: sr / sa, g: sg / sa, b: sb / sa, a: clamp(sa / Math.max(1, n), 0, 1) };
  }

  private dab(x: number, y: number, dirX: number, dirY: number): void {
    const { layer, size, strength, touch } = this.opts;
    const radius = size / 2;
    const carry = this.carry;
    if (!carry) {
      this.carry = this.sample(x, y);
      return;
    }
    const x0 = Math.floor(x - radius);
    const y0 = Math.floor(y - radius);
    const x1 = Math.ceil(x + radius);
    const y1 = Math.ceil(y + radius);
    if (!layer.infinite) {
      if (x1 <= 0 || y1 <= 0 || x0 >= layer.width || y0 >= layer.height) return;
    }
    for (let ty = Math.floor(Math.max(y0, 0) / TILE_SIZE); ty <= Math.floor((y1 - 1) / TILE_SIZE); ty++) {
      for (let tx = Math.floor(Math.max(x0, 0) / TILE_SIZE); tx <= Math.floor((x1 - 1) / TILE_SIZE); tx++) {
        const tile = getOrCreateTileAt(layer, tx, ty);
        if (!tile) continue;
        const bx = tx * TILE_SIZE;
        const by = ty * TILE_SIZE;
        const lx0 = Math.max(x0, bx) - bx;
        const lx1 = Math.min(x1, bx + TILE_SIZE) - bx;
        const ly0 = Math.max(y0, by) - by;
        const ly1 = Math.min(y1, by + TILE_SIZE) - by;
        let wrote = false;
        for (let ly = ly0; ly < ly1; ly++) {
          const py = by + ly;
          if (!layer.infinite && (py < 0 || py >= layer.height)) continue;
          for (let lx = lx0; lx < lx1; lx++) {
            const px = bx + lx;
            if (!layer.infinite && (px < 0 || px >= layer.width)) continue;
            const ddx = px + 0.5 - x;
            const ddy = py + 0.5 - y;
            const d = Math.hypot(ddx, ddy) / radius;
            if (d >= 1) continue;
            const falloff = (1 - d * d) * (1 - d * d);
            const i = (ly * TILE_SIZE + lx) * 4;
            const data = tile.data;
            const da = data[i + 3] / 255;
            // drag carried colour into the pixel, weighted by pressure/strength
            const k = clamp(strength * falloff * 0.65, 0, 0.85);
            if (carry.a <= 0.01 || k <= 0.001) continue;
            const outA = clamp(da + carry.a * falloff * strength * 0.5, 0, 1);
            const mixAmt = da > 0.01 ? k : clamp(carry.a * strength * falloff, 0, 0.9);
            data[i] = Math.round(data[i] + (carry.r - data[i]) * mixAmt);
            data[i + 1] = Math.round(data[i + 1] + (carry.g - data[i + 1]) * mixAmt);
            data[i + 2] = Math.round(data[i + 2] + (carry.b - data[i + 2]) * mixAmt);
            data[i + 3] = Math.round(outA * 255);
            wrote = true;
            // pick up some of the original pixel into the carried paint
            if (da > 0.05) {
              const load = 0.22;
              carry.r += (data[i] - carry.r) * load;
              carry.g += (data[i + 1] - carry.g) * load;
              carry.b += (data[i + 2] - carry.b) * load;
              carry.a += (da - carry.a) * load;
            }
          }
        }
        if (wrote) {
          touch(tx, ty);
          tile.touch();
        }
      }
    }
    // continuous pickup at the brush centre
    const center = this.sample(x + dirX * radius * 0.4, y + dirY * radius * 0.4);
    if (center) {
      const k = 0.18;
      carry.r += (center.r - carry.r) * k;
      carry.g += (center.g - carry.g) * k;
      carry.b += (center.b - carry.b) * k;
      carry.a = clamp(carry.a + (center.a - carry.a) * k, 0, 1);
    }
  }
}

export { touchTile };
