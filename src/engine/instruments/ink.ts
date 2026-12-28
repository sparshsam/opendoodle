import { clamp } from '../core/color';
import { hash2 } from '../core/rng';
import { blendPixel, type PaintBlend } from '../surface/pixels';
import { forEachPixel, hardEdge } from './raster';
import type { Dab, InstrumentDefinition, InstrumentEnv, StrokeRenderer } from './types';

export interface InkParams {
  hardness: number;
  flow: number;
  /** Width factor (fraction of size diameter) at zero pressure. */
  minWidth: number;
  /** Width factor at full pressure. */
  maxWidth: number;
  pressureGamma: number;
  spacing: number;
  /** How much faster strokes thin/lower density (0–1). */
  speedFlow: number;
  taper: boolean;
  blobStart: boolean;
  /** End-of-stroke pooling blob strength (0–1). */
  pool: number;
  blend: PaintBlend;
  pressureAlpha: number;
}

function drawInkDab(
  env: InstrumentEnv,
  params: InkParams,
  color: { r: number; g: number; b: number },
  x: number,
  y: number,
  radius: number,
  alpha: number,
  seed: number,
  ellipse?: { rx: number; ry: number; angle: number },
): void {
  if (radius <= 0.05 || alpha <= 0.001) return;
  const rx = ellipse ? ellipse.rx : radius;
  const ry = ellipse ? ellipse.ry : radius;
  const cos = ellipse ? Math.cos(ellipse.angle) : 1;
  const sin = ellipse ? Math.sin(ellipse.angle) : 0;
  const reach = Math.max(rx, ry) + 1;
  forEachPixel(env, x - reach, y - reach, x + reach, y + reach, (px, py, i, data) => {
    const dx = px - x;
    const dy = py - y;
    const u = ellipse ? dx * cos + dy * sin : dx;
    const v = ellipse ? -dx * sin + dy * cos : dy;
    const d = Math.hypot(u / rx, v / ry);
    if (d >= 1) return;
    const falloff = hardEdge(d, params.hardness);
    if (falloff <= 0) return;
    // very subtle pigment density variation so lines feel inked, not vector-perfect
    const tex = 0.94 + 0.12 * hash2(Math.floor(px), Math.floor(py), seed);
    blendPixel(data, i, color.r, color.g, color.b, Math.min(1, alpha * falloff * tex), params.blend);
  });
}

export function createInkRenderer(env: InstrumentEnv, def: InstrumentDefinition): StrokeRenderer {
  const p = def.params as unknown as InkParams;
  const settings = env.settings;
  const opacity = settings.opacity ?? 1;
  const color = env.color;
  const size = settings.size;

  const widthAt = (pressure: number) => {
    const f = p.minWidth + (p.maxWidth - p.minWidth) * Math.pow(clamp(pressure, 0, 1), p.pressureGamma);
    return (size / 2) * Math.max(0.08, f);
  };

  let started = false;
  const renderer: StrokeRenderer = {
    spacing(s) {
      const radius = (s.size / 2) * ((p.minWidth + p.maxWidth) / 2);
      return Math.max(0.6, radius * p.spacing);
    },
    onDab(dab: Dab) {
      const pressure = clamp(dab.pressure, 0, 1);
      let radius = widthAt(pressure);
      if (p.taper) {
        // natural entry: ramp width over roughly the first tip radius
        const ramp = clamp(dab.dist / Math.max(3, radius * 2.5), 0.28, 1);
        radius *= ramp;
      }
      const speedNorm = clamp(dab.speed / 1.6, 0, 1);
      let alpha =
        p.flow *
        (1 - p.pressureAlpha + p.pressureAlpha * pressure) *
        (1 - p.speedFlow * speedNorm) *
        opacity;
      if (!started) {
        started = true;
        if (p.blobStart) {
          // small ink bead where the nib first meets paper
          drawInkDab(env, p, color, dab.x, dab.y, radius * 1.55, Math.min(1, alpha * 1.5), 91);
        } else if (p.taper) {
          alpha *= 1.12;
        }
      }
      drawInkDab(env, p, color, dab.x, dab.y, radius, Math.min(1, alpha), 17);
    },
    onEnd(last: Dab) {
      const pressure = clamp(last.pressure, 0, 1);
      const radius = widthAt(pressure);
      if (p.pool > 0) {
        // ink pools at the end of a wet stroke
        drawInkDab(env, p, color, last.x, last.y, radius * (1.2 + 0.2 * p.pool), Math.min(1, p.flow * 0.9 * p.pool * opacity), 53);
      }
      if (p.taper) {
        // tail flick
        const steps = 5;
        const tailLen = Math.max(4, radius * 1.6);
        for (let s = 1; s <= steps; s++) {
          const t = s / steps;
          const x = last.x + last.dirX * tailLen * t;
          const y = last.y + last.dirY * tailLen * t;
          const r = radius * (1 - t * 0.82);
          const a = p.flow * (1 - t * 0.55) * opacity;
          drawInkDab(env, p, color, x, y, Math.max(0.25, r), Math.min(1, a), 67 + s);
        }
      }
    },
  };
  return renderer;
}
