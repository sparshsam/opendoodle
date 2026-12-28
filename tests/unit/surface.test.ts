import { describe, expect, it } from 'vitest';
import { blendPixel, mixPixel, sampleBilinear } from '../../src/engine/surface/pixels';
import { TileLayer, tileKey, TILE_SIZE } from '../../src/engine/surface/tile-layer';
import { Tile } from '../../src/engine/surface/tile';
import { PAPERS, getPaper, getPaperTexture, grainAt, toothAt } from '../../src/engine/content/papers';

function pixel(data: Uint8ClampedArray, i = 0) {
  return [data[i], data[i + 1], data[i + 2], data[i + 3]];
}

describe('pixel blending', () => {
  it('normal source-over composites correctly', () => {
    const data = new Uint8ClampedArray(4);
    blendPixel(data, 0, 255, 0, 0, 1, 'normal');
    expect(pixel(data)).toEqual([255, 0, 0, 255]);
    blendPixel(data, 0, 0, 0, 255, 0.5, 'normal');
    // 50% blue over opaque red
    expect(pixel(data)).toEqual([128, 0, 128, 255]);
  });

  it('multiply darkens when overlapping', () => {
    const data = new Uint8ClampedArray(4);
    blendPixel(data, 0, 255, 255, 0, 1, 'multiply');
    expect(pixel(data)).toEqual([255, 255, 0, 255]);
    blendPixel(data, 0, 255, 255, 0, 0.5, 'multiply'); // yellow over yellow
    const [r, g, b, a] = pixel(data);
    expect(r).toBe(255);
    expect(g).toBe(255);
    expect(b).toBe(0);
    expect(a).toBe(255);
    // two translucent multiply layers darken
    const d2 = new Uint8ClampedArray(4);
    blendPixel(d2, 0, 200, 100, 50, 0.5, 'multiply');
    const once = [...d2];
    blendPixel(d2, 0, 200, 100, 50, 0.5, 'multiply');
    expect(d2[1]).toBeLessThan(once[1]);
  });

  it('supports screen, overlay, darken, lighten', () => {
    const mk = () => {
      const d = new Uint8ClampedArray(4);
      blendPixel(d, 0, 100, 100, 100, 1, 'normal');
      return d;
    };
    const screen = mk();
    blendPixel(screen, 0, 100, 100, 100, 1, 'screen');
    expect(screen[0]).toBeGreaterThan(100);
    const overlay = mk();
    blendPixel(overlay, 0, 200, 50, 128, 1, 'overlay');
    expect(overlay[0]).toBeGreaterThan(overlay[2]);
    const darken = mk();
    blendPixel(darken, 0, 50, 200, 100, 1, 'darken');
    expect(pixel(darken)).toEqual([50, 100, 100, 255]);
    const lighten = mk();
    blendPixel(lighten, 0, 50, 200, 100, 1, 'lighten');
    expect(pixel(lighten)).toEqual([100, 200, 100, 255]);
  });

  it('erases alpha gradually', () => {
    const data = new Uint8ClampedArray(4);
    blendPixel(data, 0, 10, 20, 30, 1, 'normal');
    blendPixel(data, 0, 0, 0, 0, 0.5, 'erase');
    expect(data[3]).toBe(128);
    blendPixel(data, 0, 0, 0, 0, 1, 'erase');
    expect(data[3]).toBe(0);
    expect(data[0]).toBe(0);
  });

  it('mixPixel pulls colour toward the source', () => {
    const data = new Uint8ClampedArray([0, 0, 0, 255]);
    mixPixel(data, 0, 200, 100, 50, 1, 0.5);
    expect(pixel(data)).toEqual([100, 50, 25, 255]);
  });

  it('bilinear samples edges as transparent', () => {
    const data = new Uint8ClampedArray(4 * 4);
    data[0] = 255;
    data[3] = 255;
    const s = sampleBilinear(data, 2, 2, 0, 0);
    expect(s).toEqual({ r: 255, g: 0, b: 0, a: 1 });
    expect(sampleBilinear(data, 2, 2, -1, -1).a).toBe(0);
  });
});

describe('tile layer', () => {
  it('allocates tiles lazily and clamps fixed bounds', () => {
    const fixed = new TileLayer(300, 100);
    expect(fixed.getTile(0, 0)).toBeNull();
    expect(fixed.getOrCreateTile(0, 0)).not.toBeNull();
    expect(fixed.getOrCreateTile(1, 0)).not.toBeNull(); // partial tile inside width
    expect(fixed.getOrCreateTile(2, 0)).toBeNull(); // beyond width
    expect(fixed.getOrCreateTile(0, 1)).toBeNull(); // beyond height
    fixed.getOrCreateTile(1, 0)!.data[0] = 9;
    fixed.getOrCreateTile(1, 0)!.touch();

    const infinite = new TileLayer(100, 100, true);
    expect(infinite.getOrCreateTile(-3, 4)).not.toBeNull();
    expect(infinite.getOrCreateTile(0, 0)).not.toBeNull();
    expect(infinite.getOrCreateTile(1000, 0)).toBeNull();
  });

  it('iterates tiles intersecting a rect with clipped regions', () => {
    const layer = new TileLayer(600, 600);
    const t = layer.getOrCreateTile(0, 0)!;
    t.data[0] = 255;
    t.touch();
    const seen: number[] = [];
    layer.forEachTileInRect({ x: 200, y: 200, width: 200, height: 200 }, (r) => {
      seen.push(r.tx, r.ty);
      expect(r.x0).toBe(200);
      expect(r.x1).toBe(TILE_SIZE);
    });
    expect(seen).toEqual([0, 0]);
  });

  it('reads pixels, computes content bounds and clones independently', () => {
    const layer = new TileLayer(512, 512);
    const tile = layer.getOrCreateTile(1, 1)!;
    const lx = 10;
    const ly = 20;
    tile.data[(ly * TILE_SIZE + lx) * 4 + 3] = 255;
    tile.touch();
    expect(layer.readPixel(256 + lx, 256 + ly).a).toBe(1);
    expect(layer.contentBounds()).toEqual({ x: 266, y: 276, width: 1, height: 1 });
    const copy = layer.clone();
    copy.getTile(1, 1)!.data.fill(0);
    expect(layer.readPixel(266, 276).a).toBe(1);
    expect(copy.readPixel(266, 276).a).toBe(0);
    layer.deleteTile(1, 1);
    expect(layer.tiles.has(tileKey(1, 1))).toBe(false);
  });

  it('tracks empty flags', () => {
    const tile = new Tile();
    expect(tile.empty).toBe(true);
    tile.data[3] = 255;
    tile.touch();
    expect(tile.empty).toBe(false);
  });
});

describe('papers', () => {
  it('exposes 12 unique papers with valid colours', () => {
    expect(PAPERS).toHaveLength(12);
    expect(new Set(PAPERS.map((p) => p.id)).size).toBe(12);
    expect(getPaper('nope').id).toBe('warm-cream');
  });

  it('builds deterministic tileable textures with valid tooth', () => {
    const a = getPaperTexture(getPaper('cold-press'));
    const b = getPaperTexture(getPaper('cold-press'));
    expect(a).toBe(b); // cached
    expect(a.image.width).toBe(512);
    expect(a.image.data.length).toBe(512 * 512 * 4);
    // base colour appears on a non-pattern paper
    const warm = getPaperTexture(getPaper('warm-cream'));
    const i = (100 * 512 + 100) * 4;
    expect(warm.image.data[i + 3]).toBe(255);
    expect(Math.abs(warm.image.data[i] - 247)).toBeLessThan(30);

    let min = 255;
    let max = 0;
    for (const v of a.tooth) {
      if (v < min) min = v;
      if (v > max) max = v;
    }
    expect(max - min).toBeGreaterThan(100);
    expect(toothAt(getPaper('cold-press'), 5, 7)).toBeCloseTo(toothAt(getPaper('cold-press'), 5, 7));
    expect(grainAt(getPaper('rough'), 10, 20)).toBeGreaterThanOrEqual(0);
    expect(grainAt(getPaper('rough'), 10, 20)).toBeLessThanOrEqual(1);
  });

  it('pattern papers differ from clean white at pattern coordinates', () => {
    const dot = getPaperTexture(getPaper('dot-grid'));
    // dot at centre of 24px cell (12,12)
    const di = (12 * 512 + 12) * 4;
    const fi = (2 * 512 + 2) * 4;
    expect(dot.image.data[di]).toBeLessThan(dot.image.data[fi]);
    const graph = getPaperTexture(getPaper('graph'));
    const gi = (5 * 512 + 32) * 4;
    const gj = (5 * 512 + 5) * 4;
    expect(graph.image.data[gi]).toBeLessThan(graph.image.data[gj]);
  });
});
