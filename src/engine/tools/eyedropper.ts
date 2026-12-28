import { rgbToHex, type RGB } from '../core/color';
import type { TileLayer } from '../surface/tile-layer';

export interface EyedropperResult {
  rgb: RGB;
  hex: string;
  alpha: number;
}

/** Sample a pixel from a layer or from a composite sampler function. */
export function pickColor(
  source: TileLayer | ((x: number, y: number) => { r: number; g: number; b: number; a: number }),
  x: number,
  y: number,
): EyedropperResult | null {
  const px = typeof source === 'function' ? source(x, y) : source.readPixel(x, y);
  if (px.a <= 0.01) return null;
  const rgb: RGB = { r: Math.round(px.r), g: Math.round(px.g), b: Math.round(px.b) };
  return { rgb, hex: rgbToHex(rgb), alpha: px.a };
}
