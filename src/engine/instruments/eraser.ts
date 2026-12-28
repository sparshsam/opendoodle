import { clamp } from '../core/color';
import { hash2 } from '../core/rng';
import { grainAt } from '../content/papers';
import { blendPixel, mixPixel } from '../surface/pixels';
import { forEachPixel, softEdge } from './raster';
import type { Dab, InstrumentDefinition, InstrumentEnv, StrokeRenderer } from './types';

export interface EraserParams {
  mode: 'hard' | 'soft' | 'kneaded';
  hardness: number;
  flow: number;
  spacing: number;
  /** Paper-tooth modulation of erasing (0 = smooth, 1 = heavy grain). */
  grain: number;
  /** Kneaded eraser pigment smearing (0–1). */
  smudge: number;
  minRadius: number;
}

export function createEraserRenderer(env: InstrumentEnv, def: InstrumentDefinition): StrokeRenderer {
  const p = def.params as unknown as EraserParams;
  const settings = env.settings;
  const opacity = settings.opacity ?? 1;
  const size = settings.size;
  const softness = settings.softness ?? 0.5;
  const hardness = p.mode === 'soft' ? clamp(0.15 + 0.7 * (1 - softness), 0.05, 0.9) : p.hardness;

  return {
    spacing: (s) => Math.max(0.8, (s.size / 2) * p.spacing),
    onDab(dab: Dab) {
      const pressure = clamp(dab.pressure, 0, 1);
      if (pressure <= 0.001) return;
      const radius = (size / 2) * (p.minRadius + (1 - p.minRadius) * pressure);
      const reach = radius + 1;
      const baseAlpha =
        p.mode === 'hard'
          ? clamp((0.72 + 0.4 * pressure) * opacity, 0, 1)
          : clamp(p.flow * (0.3 + 0.7 * pressure) * opacity, 0, 1);
      const seed = 3000 + dab.index * 5;

      forEachPixel(env, dab.x - reach, dab.y - reach, dab.x + reach, dab.y + reach, (x, y, i, data) => {
        if (data[i + 3] === 0) return;
        const dx = x - dab.x;
        const dy = y - dab.y;
        const d = Math.hypot(dx, dy) / radius;
        if (d >= 1) return;
        const falloff = p.mode === 'hard' ? hardEraseEdge(d, hardness) : softEdge(d, hardness);
        if (falloff <= 0) return;
        let alpha = baseAlpha * falloff;
        if (p.grain > 0) {
          // torn paper-like grain: eraser skips valleys at light pressure
          const g = grainAt(env.paper, x, y) * p.grain;
          alpha *= clamp(0.55 + 0.6 * (1 - g * (1 - pressure * 0.6)), 0, 1.25);
        }
        if (p.mode === 'hard') {
          // crisp complete removal at pressure
          alpha = clamp(alpha * 1.35 * (0.9 + 0.2 * hash2(Math.floor(x), Math.floor(y), seed)), 0, 1);
        }
        if (p.mode === 'kneaded' && p.smudge > 0 && falloff > 0.1) {
          // lift gently while pulling neighbouring pigment around (smudging)
          const tx = Math.floor(x / 256);
          const ty = Math.floor(y / 256);
          const tile = env.layer.getTile(tx, ty);
          if (tile) {
            const localX = Math.floor(x) - tx * 256;
            const localY = Math.floor(y) - ty * 256;
            let r = 0;
            let g = 0;
            let b = 0;
            let n = 0;
            for (let oy = -2; oy <= 2; oy += 2) {
              for (let ox = -2; ox <= 2; ox += 2) {
                const nx = localX + ox;
                const ny = localY + oy;
                if (nx < 0 || ny < 0 || nx >= 256 || ny >= 256) continue;
                const ni = (ny * 256 + nx) * 4;
                if (tile.data[ni + 3] === 0) continue;
                r += tile.data[ni];
                g += tile.data[ni + 1];
                b += tile.data[ni + 2];
                n++;
              }
            }
            if (n > 0) {
              const k = p.smudge * 0.3 * falloff;
              // preserve alpha, smear colour toward neighbours
              mixPixel(data, i, r / n, g / n, b / n, data[i + 3] / 255, k);
            }
          }
        }
        blendPixel(data, i, 0, 0, 0, Math.min(1, alpha), 'erase');
      });
    },
  };
}

function hardEraseEdge(d: number, hardness: number): number {
  if (d >= 1) return 0;
  if (d <= hardness) return 1;
  const t = (d - hardness) / (1 - hardness);
  return 1 - t * t * (3 - 2 * t);
}
