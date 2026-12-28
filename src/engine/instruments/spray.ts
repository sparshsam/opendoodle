import { clamp } from '../core/color';
import { hash2 } from '../core/rng';
import { blendPixel } from '../surface/pixels';
import { forEachPixel } from './raster';
import type { Dab, InstrumentDefinition, InstrumentEnv, StrokeRenderer } from './types';

export interface SprayParams {
  flow: number;
  spacing: number;
  /** Speckle overspray amount (0–1). */
  speckle: number;
}

export function createSprayRenderer(env: InstrumentEnv, def: InstrumentDefinition): StrokeRenderer {
  const p = def.params as unknown as SprayParams;
  const settings = env.settings;
  const opacity = settings.opacity ?? 1;
  const color = env.color;
  const size = settings.size;
  const spread = clamp(settings.spread ?? 0.5, 0, 1);
  // spread widens the soft cone; tighter spread concentrates pigment
  const sigma = 0.52 - 0.3 * spread;

  return {
    spacing: (s) => Math.max(1, (s.size / 2) * p.spacing),
    onDab(dab: Dab) {
      const pressure = clamp(dab.pressure, 0, 1);
      if (pressure <= 0.001) return;
      const radius = (size / 2) * (0.55 + 0.55 * pressure) * (1 + 0.35 * spread);
      const reach = radius + 1;
      const baseAlpha = p.flow * (0.3 + 0.8 * pressure) * opacity;
      const seed = 2400 + dab.index * 5;
      const invSigma = 1 / (2 * sigma * sigma);

      forEachPixel(env, dab.x - reach, dab.y - reach, dab.x + reach, dab.y + reach, (x, y, i, data) => {
        const dx = x - dab.x;
        const dy = y - dab.y;
        const d = Math.hypot(dx, dy) / radius;
        if (d >= 1) return;
        // Gaussian atomisation
        let profile = Math.exp(-(d * d) * invSigma);
        // taper cleanly to zero at the cone edge
        const edgeCut = d > 0.82 ? (1 - d) / 0.18 : 1;
        profile *= edgeCut * edgeCut * (3 - 2 * edgeCut);
        const grain = 0.82 + 0.36 * hash2(Math.floor(x), Math.floor(y), seed);
        // Overspray specks beyond the dense cone
        if (d > 0.65 && hash2(Math.floor(x), Math.floor(y), seed + 41) < p.speckle * 0.12) {
          profile *= 1.6;
        }
        const alpha = baseAlpha * profile * grain;
        if (alpha <= 0.0006) return;
        blendPixel(data, i, color.r, color.g, color.b, Math.min(1, alpha), 'normal');
      });
    },
  };
}
