import { clamp, type RGB } from '../core/color';
import { hash2 } from '../core/rng';
import { grainAt } from '../content/papers';
import { blendPixel } from '../surface/pixels';
import { TILE_SIZE } from '../surface/tile-layer';
import { forEachPixel, hardEdge, softEdge } from './raster';
import type { Dab, InstrumentDefinition, InstrumentEnv, StrokeRenderer } from './types';

export interface WetParams {
  mode: 'watercolor' | 'acrylic' | 'oil';
  hardness: number;
  flow: number;
  spacing: number;
  /** Strength of the watercolor drying pass (bleed). */
  bleed: number;
  /** Watercolor edge darkening. */
  rim: number;
  /** Bristle streak strength (acrylic/oil). */
  bristle: number;
  /** Impasto relief strength (oil). */
  relief: number;
  /** Colour pickup from existing paint (oil). */
  pickup: number;
  /** Watercolour rim profile radius. */
  rimRadius: number;
}

interface DabMaskTile {
  tx: number;
  ty: number;
  mask: Uint8Array;
}

const TILE_PIXELS = TILE_SIZE * TILE_SIZE;

function localIndex(x: number, y: number): { tx: number; ty: number; li: number } {
  const px = Math.floor(x);
  const py = Math.floor(y);
  const tx = Math.floor(px / TILE_SIZE);
  const ty = Math.floor(py / TILE_SIZE);
  const lx = px - tx * TILE_SIZE;
  const ly = py - ty * TILE_SIZE;
  return { tx, ty, li: ly * TILE_SIZE + lx };
}

function bristleBand(dx: number, dy: number, dirX: number, dirY: number, width: number): number {
  const dlen = Math.hypot(dirX, dirY) || 1;
  const ux = dirX / dlen;
  const uy = dirY / dlen;
  const perp = -dx * uy + dy * ux;
  return hash2(Math.floor(perp / width), 11, 97);
}

export function createWetRenderer(env: InstrumentEnv, def: InstrumentDefinition): StrokeRenderer {
  const p = def.params as unknown as WetParams;
  const settings = env.settings;
  const opacity = settings.opacity ?? 1;
  const color = env.color;
  const size = settings.size;

  if (p.mode === 'watercolor') {
    return createWatercolorRenderer(env, p, size, opacity, color);
  }
  return createOpaquePaintRenderer(env, p, size, opacity, color, settings);
}

// ---------------------------------------------------------------------------
// Watercolor — translucent glaze, granulation, soft edges, drying bleed + rim
// ---------------------------------------------------------------------------

function createWatercolorRenderer(
  env: InstrumentEnv,
  p: WetParams,
  size: number,
  opacity: number,
  color: RGB,
): StrokeRenderer {
  const wetness = env.settings.wetness ?? 0.7;
  const masks = new Map<string, DabMaskTile>();
  let hasMarks = false;

  const radiusFor = (pressure: number) =>
    (size / 2) * (0.68 + 0.52 * pressure) * (1 + 0.22 * wetness);

  const drawDab = (dab: Dab) => {
    const pressure = clamp(dab.pressure, 0, 1);
    if (pressure <= 0.001) return;
    const radius = radiusFor(pressure);
    const reach = radius + 1;
    const baseAlpha =
      p.flow * (0.32 + 0.68 * pressure) * (0.5 + 0.5 * wetness) * opacity;
    const seed = 1200 + dab.index * 11;

    forEachPixel(env, dab.x - reach, dab.y - reach, dab.x + reach, dab.y + reach, (x, y, i, data) => {
      const dx = x - dab.x;
      const dy = y - dab.y;
      const d = Math.hypot(dx, dy) / radius;
      if (d >= 1) return;
      const soft = softEdge(d, p.hardness);
      if (soft <= 0) return;
      // Pigment granulates into the paper valleys
      const gran = 1.1 - 0.5 * grainAt(env.paper, x, y) * (0.6 + 0.4 * env.paper.toothStrength);
      const tex = 0.9 + 0.2 * hash2(Math.floor(x), Math.floor(y), seed);
      let alpha = baseAlpha * soft * gran * tex;
      if (alpha <= 0.0008) return;
      // Wet edges slightly stronger (water carries pigment outward)
      const rim = p.rim * Math.exp(-Math.pow((d - p.rimRadius) / 0.13, 2));
      alpha *= 1 + rim * 0.55;
      blendPixel(data, i, color.r, color.g, color.b, Math.min(1, alpha), 'normal');

      // record the deposited wash mask for the drying pass
      const { tx, ty, li } = localIndex(x, y);
      const key = `${tx},${ty}`;
      let m = masks.get(key);
      if (!m) {
        m = { tx, ty, mask: new Uint8Array(TILE_PIXELS) };
        masks.set(key, m);
      }
      const v = Math.min(255, Math.round(soft * 255));
      if (v > m.mask[li]) m.mask[li] = v;
      hasMarks = true;
    });
  };

  const dryPass = () => {
    if (!hasMarks) return;
    const bleed = clamp(p.bleed * (0.45 + 0.65 * wetness), 0, 0.9);
    const rimStrength = p.rim * (0.75 + 0.5 * wetness);
    for (const m of masks.values()) {
      const tile = env.layer.getTile(m.tx, m.ty);
      if (!tile) continue;
      env.touch(m.tx, m.ty);
      const src = new Uint8ClampedArray(tile.data);
      const out = new Uint8ClampedArray(src);
      const mask = m.mask;
      for (let y = 0; y < TILE_SIZE; y++) {
        for (let x = 0; x < TILE_SIZE; x++) {
          const li = y * TILE_SIZE + x;
          const mv = mask[li];
          if (mv === 0) continue;
          const i = li * 4;
          const da = src[i + 3];
          if (da === 0) {
            // bleed softly into empty neighbour pixels
            if (bleed > 0.05) {
              let r = 0;
              let g = 0;
              let b = 0;
              let a = 0;
              for (let oy = -1; oy <= 1; oy++) {
                const ny = y + oy;
                if (ny < 0 || ny >= TILE_SIZE) continue;
                for (let ox = -1; ox <= 1; ox++) {
                  const nx = x + ox;
                  if (nx < 0 || nx >= TILE_SIZE) continue;
                  if (ox === 0 && oy === 0) continue;
                  const ni = (ny * TILE_SIZE + nx) * 4;
                  if (mask[ny * TILE_SIZE + nx] === 0) continue;
                  const na = src[ni + 3] / 255;
                  if (na <= 0) continue;
                  r += src[ni] * na;
                  g += src[ni + 1] * na;
                  b += src[ni + 2] * na;
                  a += na;
                }
              }
              if (a > 0) {
                const alpha = Math.min(0.35, (a / 8) * bleed * 1.1) * (mv / 255);
                if (alpha > 0.004) {
                  blendPixel(out, i, r / a, g / a, b / a, alpha, 'normal');
                }
              }
            }
            continue;
          }
          // interior bleed: pull colour from painted neighbours
          let r = src[i];
          let g = src[i + 1];
          let b = src[i + 2];
          let aSum = 0;
          let rr = 0;
          let gg = 0;
          let bb = 0;
          let boundary = false;
          for (let oy = -1; oy <= 1; oy++) {
            const ny = y + oy;
            if (ny < 0 || ny >= TILE_SIZE) {
              boundary = true;
              continue;
            }
            for (let ox = -1; ox <= 1; ox++) {
              const nx = x + ox;
              if (nx < 0 || nx >= TILE_SIZE) {
                boundary = true;
                continue;
              }
              if (ox === 0 && oy === 0) continue;
              const nli = ny * TILE_SIZE + nx;
              if (mask[nli] === 0) {
                if (ox === 0 || oy === 0) boundary = true;
                continue;
              }
              const ni = nli * 4;
              if (src[ni + 3] === 0) continue;
              rr += src[ni];
              gg += src[ni + 1];
              bb += src[ni + 2];
              aSum += 1;
            }
          }
          if (aSum > 0 && bleed > 0.01) {
            const mix = bleed * 0.16 * (mv / 255);
            r = r + (rr / aSum - r) * mix;
            g = g + (gg / aSum - g) * mix;
            b = b + (bb / aSum - b) * mix;
          }
          let alpha = da / 255;
          if (boundary) {
            // pigment migrates to the edge as water evaporates → darker rim
            const dark = 1 - rimStrength * 0.14;
            r *= dark;
            g *= dark;
            b *= dark;
            alpha = clamp(alpha * (1.04 + rimStrength * 0.08), 0, 1);
          }
          out[i] = Math.round(clamp(r, 0, 255));
          out[i + 1] = Math.round(clamp(g, 0, 255));
          out[i + 2] = Math.round(clamp(b, 0, 255));
          out[i + 3] = Math.round(alpha * 255);
        }
      }
      tile.data.set(out);
      tile.touch();
    }
    masks.clear();
    hasMarks = false;
  };

  return {
    spacing: (s) => Math.max(1, (s.size / 2) * p.spacing),
    onDab: drawDab,
    onEnd: dryPass,
  };
}

// ---------------------------------------------------------------------------
// Acrylic & Oil — opaque paint
// ---------------------------------------------------------------------------

function createOpaquePaintRenderer(
  env: InstrumentEnv,
  p: WetParams,
  size: number,
  opacity: number,
  color: RGB,
  settings: Record<string, number>,
): StrokeRenderer {
  const isOil = p.mode === 'oil';
  const bristleAmt = isOil
    ? clamp((settings.thickness ?? 0.7) * 0.9, 0, 1)
    : clamp(settings.bristle ?? 0.6, 0, 1);
  const thickness = clamp(settings.thickness ?? 0.7, 0, 1);
  const pickup = isOil ? p.pickup * (0.4 + 0.8 * thickness) : 0;
  const relief = isOil ? p.relief * (0.35 + 0.75 * thickness) : 0;
  const bandWidth = 1.6 + size * 0.045;
  // Oil loads the brush with paint already on the canvas ("dirty brush" wet mixing).
  let brushR = color.r;
  let brushG = color.g;
  let brushB = color.b;
  // Pixels already painted by this stroke must not reload the brush — only older paint does.
  const touched = new Map<string, Uint8Array>();
  const touchKey = (x: number, y: number) => {
    const tx = Math.floor(x / TILE_SIZE);
    const ty = Math.floor(y / TILE_SIZE);
    const key = `${tx},${ty}`;
    let mask = touched.get(key);
    if (!mask) {
      mask = new Uint8Array(TILE_PIXELS);
      touched.set(key, mask);
    }
    const li = (Math.floor(y) - ty * TILE_SIZE) * TILE_SIZE + (Math.floor(x) - tx * TILE_SIZE);
    return { mask, li };
  };

  return {
    spacing: (s) => Math.max(0.9, (s.size / 2) * p.spacing),
    onDab(dab: Dab) {
      const pressure = clamp(dab.pressure, 0, 1);
      if (pressure <= 0.001) return;
      const radius = (size / 2) * (0.58 + 0.5 * pressure);
      const reach = radius + 1;
      const seed = 1800 + dab.index * 9;
      const baseAlpha = clamp((p.flow * (0.55 + 0.45 * pressure) + (isOil ? 0.25 * pressure : 0)) * opacity, 0, 1);

      if (pickup > 0) {
        // Sample the paint just ahead of the dab — untouched by this stroke — so the
        // brush loads up with underlying colour like a real dirty brush.
        const len = Math.hypot(dab.dirX, dab.dirY) || 1;
        const sx = dab.x + (dab.dirX / len) * (radius + 1.5);
        const sy = dab.y + (dab.dirY / len) * (radius + 1.5);
        const probe = touchKey(sx, sy);
        if (probe.mask[probe.li] === 0) {
          const under = env.layer.readPixel(sx, sy);
          if (under.a > 0.15) {
            const k = clamp(pickup * 0.1, 0, 0.5);
            brushR += (under.r - brushR) * k;
            brushG += (under.g - brushG) * k;
            brushB += (under.b - brushB) * k;
          }
        }
      }
      const dabColor: RGB = isOil ? { r: brushR, g: brushG, b: brushB } : color;

      forEachPixel(env, dab.x - reach, dab.y - reach, dab.x + reach, dab.y + reach, (x, y, i, data) => {
        const dx = x - dab.x;
        const dy = y - dab.y;
        const d = Math.hypot(dx, dy) / radius;
        if (d >= 1) return;
        const edge = hardEdge(d, p.hardness);
        if (edge <= 0) return;

        const band = bristleBand(dx, dy, dab.dirX, dab.dirY, bandWidth);
        const streak = 1 - bristleAmt * 0.5 + bristleAmt * band;
        const grain = 0.95 + 0.1 * hash2(Math.floor(x), Math.floor(y), seed);
        let alpha = baseAlpha * edge * clamp(streak, 0.25, 1.4) * grain;
        if (alpha <= 0.002) return;

        let cr = dabColor.r;
        let cg = dabColor.g;
        let cb = dabColor.b;
        // subtle bristle colour variation
        const bv = (band - 0.5) * 0.14 * bristleAmt;
        cr *= 1 + bv;
        cg *= 1 + bv;
        cb *= 1 + bv;


        if (relief > 0) {
          // embossed impasto: paint appears raised toward the top-left light
          const light = -(dx + dy) / radius;
          const shade = 1 + relief * 0.14 * light;
          cr *= shade;
          cg *= shade;
          cb *= shade;
          alpha = clamp(alpha * (1 + relief * 0.12 * (0.5 - d)), 0, 1);
        }

        blendPixel(
          data,
          i,
          clamp(cr, 0, 255),
          clamp(cg, 0, 255),
          clamp(cb, 0, 255),
          Math.min(1, alpha),
          'normal',
        );
        if (pickup > 0) {
          const t = touchKey(x, y);
          t.mask[t.li] = 1;
        }
      });
    },
  };
}
