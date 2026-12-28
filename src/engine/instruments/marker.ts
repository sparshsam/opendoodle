import { clamp } from '../core/color';
import { hash2 } from '../core/rng';
import { blendPixel, type PaintBlend } from '../surface/pixels';
import { forEachPixel, hardEdge } from './raster';
import type { Dab, InstrumentDefinition, InstrumentEnv, StrokeRenderer } from './types';

export interface MarkerParams {
  hardness: number;
  /** Per-dab alpha. */
  alpha: number;
  /** Nib thickness ratio (short axis / long axis). */
  chiselRatio: number;
  /** Default nib angle in degrees. */
  angle: number;
  spacing: number;
  streak: number;
  pressureAlpha: number;
  blend: PaintBlend;
  /** Global alpha cap approximation (limits build-up). */
  maxBuild: number;
}

export function createMarkerRenderer(env: InstrumentEnv, def: InstrumentDefinition): StrokeRenderer {
  const p = def.params as unknown as MarkerParams;
  const settings = env.settings;
  const opacity = settings.opacity ?? 1;
  const color = env.color;
  const size = settings.size;
  const angleDeg = settings.angle ?? p.angle;
  const angle = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const rx = size / 2;
  const ry = Math.max(0.5, rx * p.chiselRatio);

  const spacing = (s: typeof settings) => Math.max(0.8, (s.size / 2) * p.spacing);

  return {
    spacing,
    onDab(dab: Dab) {
      const pressure = clamp(dab.pressure, 0, 1);
      const pressureFactor = 1 - p.pressureAlpha + p.pressureAlpha * pressure;
      const alphaBase = Math.min(1, p.alpha * pressureFactor * opacity);
      const reach = rx + 1;
      const seed = 700 + dab.index * 7;
      // Direction frame for streak texture across the felt
      const dlen = Math.hypot(dab.dirX, dab.dirY) || 1;
      const dirX = dab.dirX / dlen;
      const dirY = dab.dirY / dlen;

      forEachPixel(env, dab.x - reach, dab.y - reach, dab.x + reach, dab.y + reach, (x, y, i, data) => {
        const dx = x - dab.x;
        const dy = y - dab.y;
        const u = dx * cos + dy * sin;
        const v = -dx * sin + dy * cos;
        const d = Math.hypot(u / rx, v / ry);
        if (d >= 1) return;
        const edge = hardEdge(d, p.hardness);
        if (edge <= 0) return;
        let alpha = alphaBase * edge;
        if (p.streak > 0) {
          const perp = -dx * dirY + dy * dirX;
          const band = hash2(Math.floor(perp / 1.4), 3, seed);
          alpha *= 1 - p.streak * 0.45 + p.streak * 0.9 * band;
        }
        alpha *= 0.94 + 0.1 * hash2(Math.floor(x), Math.floor(y), seed + 5);
        // limit total build-up: destination alpha already high → deposit less
        const da = data[i + 3] / 255;
        if (da > 0.02) {
          const room = clamp(1 - da / p.maxBuild, 0, 1);
          alpha *= room;
          if (alpha <= 0.002) return;
        }
        blendPixel(data, i, color.r, color.g, color.b, Math.min(1, alpha), p.blend);
      });
    },
  };
}
