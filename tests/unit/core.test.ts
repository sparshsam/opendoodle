import { describe, expect, it } from 'vitest';
import {
  contrastRatio,
  hexToRgb,
  hsvToRgb,
  isValidHex,
  mixPigment,
  mixOklab,
  rgbToHex,
  rgbToHsv,
  rgbToOklab,
  oklabToRgb,
} from '../../src/engine/core/color';
import { Emitter } from '../../src/engine/core/emitter';
import { hash2, mulberry32, valueNoise2D } from '../../src/engine/core/rng';
import { catmullRom, closestOnSegment, pointInPolygon } from '../../src/engine/core/geometry';

describe('colour', () => {
  it('parses and formats hex colours', () => {
    expect(hexToRgb('#CC4B2A')).toEqual({ r: 204, g: 75, b: 42 });
    expect(hexToRgb('#fff')).toEqual({ r: 255, g: 255, b: 255 });
    expect(rgbToHex({ r: 204, g: 75, b: 42 })).toBe('#cc4b2a');
    expect(isValidHex('#abc')).toBe(true);
    expect(isValidHex('nope')).toBe(false);
  });

  it('keeps the Cinnabar accent AA-contrast on white and black', () => {
    const accent = hexToRgb('#CC4B2A');
    expect(contrastRatio(accent, { r: 255, g: 255, b: 255 })).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(accent, { r: 0, g: 0, b: 0 })).toBeGreaterThanOrEqual(4.5);
  });

  it('round-trips HSV and OKLab', () => {
    const rgb = { r: 120, g: 60, b: 200 };
    const hsv = rgbToHsv(rgb);
    const back = hsvToRgb(hsv);
    expect(back.r).toBeCloseTo(rgb.r, 0);
    expect(back.g).toBeCloseTo(rgb.g, 0);
    expect(back.b).toBeCloseTo(rgb.b, 0);
    const lab = rgbToOklab(rgb);
    const labBack = oklabToRgb(lab);
    expect(labBack.r).toBeCloseTo(rgb.r, 0);
    expect(labBack.g).toBeCloseTo(rgb.g, 0);
    expect(labBack.b).toBeCloseTo(rgb.b, 0);
  });

  it('mixes pigment subtractively (blue + yellow → green)', () => {
    const blue = { r: 26, g: 64, b: 184 };
    const yellow = { r: 255, g: 222, b: 26 };
    const mixed = mixPigment(blue, yellow, 0.5);
    expect(mixed.g).toBeGreaterThan(mixed.r);
    expect(mixed.g).toBeGreaterThan(mixed.b);
    // ends are identity
    expect(rgbToHex(mixPigment(blue, yellow, 0))).toBe(rgbToHex(blue));
    expect(rgbToHex(mixPigment(blue, yellow, 1))).toBe(rgbToHex(yellow));
  });

  it('mixes light perceptually', () => {
    const mid = mixOklab({ r: 0, g: 0, b: 0 }, { r: 255, g: 255, b: 255 }, 0.5);
    expect(mid.r).toBeGreaterThan(85);
    expect(mid.r).toBeLessThan(140);
  });
});

describe('rng and noise', () => {
  it('is deterministic and bounded', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    for (let i = 0; i < 10; i++) expect(a()).toBe(b());
    expect(hash2(3, 4, 5)).toBe(hash2(3, 4, 5));
    expect(hash2(3, 4, 5)).toBeGreaterThanOrEqual(0);
    expect(hash2(3, 4, 5)).toBeLessThan(1);
    expect(valueNoise2D(1.5, 2.25, 7)).toBeCloseTo(valueNoise2D(1.5, 2.25, 7));
    expect(valueNoise2D(1.5, 2.25, 7)).toBeGreaterThanOrEqual(0);
    expect(valueNoise2D(1.5, 2.25, 7)).toBeLessThanOrEqual(1);
  });
});

describe('geometry and emitter', () => {
  it('projects points and tests polygons', () => {
    const p = closestOnSegment({ x: 5, y: 5 }, { x: 0, y: 0 }, { x: 10, y: 0 });
    expect(p).toEqual({ x: 5, y: 0 });
    expect(
      pointInPolygon({ x: 5, y: 5 }, [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
        { x: 0, y: 10 },
      ]),
    ).toBe(true);
    expect(catmullRom({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 3, y: 0 }, 0.5).x).toBeCloseTo(1.5);
  });

  it('emits and unsubscribes', () => {
    const e = new Emitter<{ tick: number }>();
    let seen = 0;
    const off = e.on('tick', (n) => (seen += n));
    e.emit('tick', 2);
    off();
    e.emit('tick', 5);
    expect(seen).toBe(2);
  });
});
