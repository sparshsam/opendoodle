import { clamp, mixRgb, type RGB } from '../core/color';
import { hash2 } from '../core/rng';
import { grainAt } from '../content/papers';
import { blendPixel } from '../surface/pixels';
import { forEachPixel } from './raster';
import type { Dab, InstrumentDefinition, InstrumentEnv, StrokeRenderer } from './types';

export interface DryParams {
  hardness: number;
  /** Overall paper-tooth interaction (0–1). */
  grain: number;
  /** How strongly paper peaks resist coverage (higher = more patchy). */
  grainContrast: number;
  /** Alpha deposited per dab at pressure 1. */
  flow: number;
  /** Radius factor at zero pressure. */
  minRadius: number;
  /** Tilt broadening (0–1). */
  tiltStretch: number;
  /** Dust/speckle scatter beyond the tip edge (0–1). */
  scatter: number;
  /** Spacing as a fraction of the radius. */
  spacing: number;
  /** Per-pixel dusty alpha jitter (0–1). */
  texture: number;
  /** Slight color variation toward light/dark (0–1). */
  pigmentVariation: number;
}

function speedPressure(dab: Dab): number {
  return clamp(dab.pressure, 0, 1);
}

export function createDryRenderer(env: InstrumentEnv, def: InstrumentDefinition): StrokeRenderer {
  const p = def.params as unknown as DryParams;
  const settings = env.settings;
  const grainControl = settings.grain ?? 1;
  const opacity = settings.opacity ?? 1;
  const baseColor = env.color;

  const spacing = (s: typeof settings) => Math.max(0.75, (s.size / 2) * p.spacing);

  return {
    spacing,
    onDab(dab: Dab) {
      const pressure = speedPressure(dab);
      if (pressure <= 0.001) return;
      const baseR = (settings.size / 2) * (p.minRadius + (1 - p.minRadius) * pressure);
      if (baseR < 0.3) return;

      // Tilt: side of the lead widens the mark along the tilt direction
      const tiltMag = clamp(Math.hypot(dab.tiltX, dab.tiltY) / 75, 0, 1);
      const tiltAngle = Math.atan2(dab.tiltY, dab.tiltX);
      const stretch = 1 + p.tiltStretch * tiltMag * 1.8;
      const rx = baseR * (tiltMag > 0.12 ? stretch : 1);
      const ry = baseR * (tiltMag > 0.12 ? 1 - 0.3 * tiltMag * Math.min(1, p.tiltStretch * 1.5) : 1);
      const cos = Math.cos(tiltAngle);
      const sin = Math.sin(tiltAngle);

      const scatterReach = 1 + 0.35 * p.scatter;
      const reach = Math.max(rx, ry) * scatterReach + 1;
      const grainStrength = clamp(
        p.grain * grainControl * (0.55 + 0.45 * env.paper.toothStrength),
        0,
        1,
      );
      const seed = 500 + dab.index * 13;
      const dabAlpha = p.flow * (0.35 + 0.65 * pressure) * opacity;
      // Pressure pushes pigment into the paper peaks
      const load = pressure * 1.05;

      forEachPixel(env, dab.x - reach, dab.y - reach, dab.x + reach, dab.y + reach, (x, y, i, data) => {
        const dx = x - dab.x;
        const dy = y - dab.y;
        const u = tiltMag > 0.12 ? dx * cos + dy * sin : dx;
        const v = tiltMag > 0.12 ? -dx * sin + dy * cos : dy;
        const d = Math.hypot(u / rx, v / ry);
        if (d >= scatterReach) return;

        let tip: number;
        if (d <= 1) {
          if (d < p.hardness) tip = 1;
          else {
            const t = (d - p.hardness) / (1 - p.hardness);
            tip = 1 - t * t * (3 - 2 * t);
          }
        } else {
          // sparse dust around dry media
          const dust = hash2(Math.floor(x), Math.floor(y), seed + 71);
          if (dust > p.scatter * 0.18) return;
          tip = 0.35 * (1 - (d - 1) / (scatterReach - 1));
        }
        if (tip <= 0) return;

        const tooth = grainAt(env.paper, x, y) * grainStrength;
        const cov = clamp((load - tooth * p.grainContrast) / 0.35, 0, 1);
        if (cov <= 0.002) return;

        // dusty micro-texture so strokes don't look airbrushed
        const t = hash2(Math.floor(x), Math.floor(y), seed);
        const texture = 1 - p.texture * (0.5 - t);
        const alpha = dabAlpha * tip * cov * texture;
        if (alpha <= 0.001) return;

        let color: RGB = baseColor;
        if (p.pigmentVariation > 0) {
          const jitter = (hash2(Math.floor(x), Math.floor(y), seed + 211) - 0.5) * p.pigmentVariation;
          color =
            jitter > 0
              ? mixRgb(baseColor, { r: 255, g: 255, b: 255 }, jitter * 0.5)
              : mixRgb(baseColor, { r: 0, g: 0, b: 0 }, -jitter * 0.5);
        }

        // Grain deposits as a slightly lighter/darker speckle for dry media
        blendPixel(data, i, color.r, color.g, color.b, alpha, 'normal');
      });
    },
  };
}
