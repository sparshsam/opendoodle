import { describe, expect, it } from 'vitest';
import { floodFill } from '../../src/engine/tools/fill';
import { drawShape } from '../../src/engine/tools/shapes';
import { SmudgeSession } from '../../src/engine/tools/smudge';
import {
  clearSelection,
  copySelection,
  createLassoSelection,
  createRectSelection,
  liftSelection,
  selectAll,
  selectionContains,
  stampBuffer,
} from '../../src/engine/tools/selection';
import { snapToGuides } from '../../src/engine/tools/guides';
import { pickColor } from '../../src/engine/tools/eyedropper';
import { TileLayer } from '../../src/engine/surface/tile-layer';
import { blendPixel } from '../../src/engine/surface/pixels';
import { fillLayer, pixelStats, runStroke } from '../helpers';

describe('flood fill', () => {
  it('fills a bounded region only up to its boundary', () => {
    const layer = new TileLayer(96, 96, false);
    // Source: an outlined box from 20..60 (dark border, white inside)
    const getSource = (x: number, y: number) => {
      const border = (x >= 20 && x <= 60 && (y === 20 || y === 60)) || (y >= 20 && y <= 60 && (x === 20 || x === 60));
      if (border) return { r: 0, g: 0, b: 0, a: 1 };
      return { r: 255, g: 255, b: 255, a: 1 };
    };
    const result = floodFill({
      layer,
      getSource,
      x: 40,
      y: 40,
      color: { r: 220, g: 30, b: 30 },
      tolerance: 30,
      touch: () => {},
    });
    expect(result.changed).toBe(true);
    expect(result.painted).toBeGreaterThan(500);
    // interior painted
    expect(layer.readPixel(40, 40)).toMatchObject({ r: 220, g: 30, b: 30, a: 1 });
    // outside the border untouched
    expect(layer.readPixel(5, 5).a).toBe(0);
    expect(layer.readPixel(80, 80).a).toBe(0);
    // 1px expansion tucks under the border line
    expect(layer.readPixel(20, 40).a).toBe(1);
    expect(layer.readPixel(19, 40).a).toBe(0);
    expect(result.bounds).not.toBeNull();
  });

  it('respects tolerance and supports global fill', () => {
    const layer = new TileLayer(32, 32, false);
    const getSource = () => ({ r: 255, g: 255, b: 255, a: 1 });
    const global = floodFill({
      layer,
      getSource,
      x: 0,
      y: 0,
      color: { r: 0, g: 0, b: 255 },
      contiguous: false,
      expand: 0,
      alpha: 0.5,
      touch: () => {},
    });
    expect(global.painted).toBe(32 * 32);
    expect(layer.readPixel(10, 10).a).toBeCloseTo(0.5, 1);

    // A full-width dark line separates the canvas into top and bottom regions
    const split = new TileLayer(64, 16, false);
    const src = (_x: number, y: number) =>
      y === 8 ? { r: 0, g: 0, b: 0, a: 1 } : { r: 255, g: 255, b: 255, a: 1 };
    const r = floodFill({
      layer: split,
      getSource: src,
      x: 8,
      y: 4,
      color: { r: 0, g: 128, b: 0 },
      tolerance: 20,
      expand: 0,
      touch: () => {},
    });
    expect(split.readPixel(8, 4).g).toBe(128);
    expect(split.readPixel(56, 12).a).toBe(0);
    expect(r.painted).toBe(64 * 8);
  });

  it('returns unchanged for out-of-bounds seeds', () => {
    const layer = new TileLayer(16, 16, false);
    const r = floodFill({
      layer,
      getSource: () => ({ r: 255, g: 255, b: 255, a: 1 }),
      x: -1,
      y: 0,
      color: { r: 0, g: 0, b: 0 },
      touch: () => {},
    });
    expect(r.changed).toBe(false);
  });
});

describe('shapes', () => {
  it('fills a rectangle shape', () => {
    const layer = new TileLayer(128, 128, false);
    drawShape({
      layer,
      width: 128,
      height: 128,
      infinite: false,
      shape: { type: 'rectangle', start: { x: 30, y: 40 }, end: { x: 90, y: 100 } },
      fill: { color: { r: 200, g: 100, b: 50 }, alpha: 1 },
      touch: () => {},
    });
    expect(layer.readPixel(60, 70)).toMatchObject({ r: 200, g: 100, b: 50, a: 1 });
    expect(layer.readPixel(10, 10).a).toBe(0);
    const stats = pixelStats(layer);
    expect(stats.covered).toBeGreaterThan(58 * 58);
    expect(stats.covered).toBeLessThan(62 * 62);
  });

  it('strokes a line with the active instrument', () => {
    const layer = new TileLayer(128, 128, false);
    drawShape({
      layer,
      width: 128,
      height: 128,
      infinite: false,
      shape: { type: 'line', start: { x: 20, y: 20 }, end: { x: 108, y: 108 } },
      stroke: {
        instrumentId: 'fineliner',
        settings: { size: 4 },
        color: { r: 20, g: 20, b: 20 },
      },
      touch: () => {},
    });
    expect(layer.readPixel(64, 64).a).toBeGreaterThan(0.5);
    expect(layer.readPixel(20, 108).a).toBe(0);
  });

  it('fills and strokes ellipses and polygons', () => {
    const layer = new TileLayer(160, 160, false);
    drawShape({
      layer,
      width: 160,
      height: 160,
      infinite: false,
      shape: { type: 'ellipse', start: { x: 40, y: 40 }, end: { x: 120, y: 120 } },
      fill: { color: { r: 10, g: 120, b: 200 }, alpha: 1 },
      touch: () => {},
    });
    expect(layer.readPixel(80, 80).a).toBe(1);
    expect(layer.readPixel(42, 42).a).toBe(0);
    const hex = new TileLayer(160, 160, false);
    drawShape({
      layer: hex,
      width: 160,
      height: 160,
      infinite: false,
      shape: { type: 'polygon', start: { x: 80, y: 30 }, end: { x: 80, y: 70 }, sides: 6 },
      fill: { color: { r: 255, g: 0, b: 0 }, alpha: 1 },
      touch: () => {},
    });
    expect(hex.readPixel(80, 60).a).toBe(1);
    expect(hex.readPixel(30, 30).a).toBe(0);
  });
});

describe('smudge tool', () => {
  it('drags colour across a boundary and mixes it', () => {
    const layer = new TileLayer(256, 256, false);
    const tile = layer.getOrCreateTile(0, 0)!;
    for (let y = 0; y < 256; y++) {
      for (let x = 0; x < 256; x++) {
        const i = (y * 256 + x) * 4;
        tile.data[i] = x < 128 ? 220 : 20;
        tile.data[i + 1] = 30;
        tile.data[i + 2] = x < 128 ? 30 : 220;
        tile.data[i + 3] = 255;
      }
    }
    tile.touch();
    const smudge = new SmudgeSession({ layer, size: 20, strength: 0.8, touch: () => {} });
    for (let x = 100; x <= 180; x += 2) smudge.addPoint(x, 128);
    // colour dragged right of the boundary
    let dragged = 0;
    for (let y = 118; y < 138; y++) {
      for (let x = 132; x < 175; x++) {
        const px = layer.readPixel(x, y);
        if (px.r > 50) dragged++;
      }
    }
    expect(dragged).toBeGreaterThan(5);
    // left side outside the stroke remains pure
    expect(layer.readPixel(20, 128).r).toBe(220);
    expect(layer.readPixel(20, 128).b).toBe(30);
  });
});

describe('selection and transforms', () => {
  it('creates rect and lasso selections', () => {
    const rect = createRectSelection({ x: 10, y: 10 }, { x: 30, y: 25 }, 100, 100);
    expect(rect).not.toBeNull();
    expect(rect!.width).toBe(20);
    expect(rect!.height).toBe(15);
    expect(selectionContains(rect!, 15, 15)).toBe(true);
    expect(selectionContains(rect!, 35, 15)).toBe(false);
    const lasso = createLassoSelection(
      [
        { x: 10, y: 10 },
        { x: 40, y: 10 },
        { x: 25, y: 40 },
      ],
      100,
      100,
    );
    expect(lasso).not.toBeNull();
    expect(selectionContains(lasso!, 25, 20)).toBe(true);
    expect(selectionContains(lasso!, 5, 5)).toBe(false);
    expect(createLassoSelection([{ x: 1, y: 1 }], 100, 100)).toBeNull();
    expect(selectAll(10, 10).mask.every((v) => v === 255)).toBe(true);
  });

  it('copies, lifts and clears pixels', () => {
    const layer = new TileLayer(256, 256, false);
    const tile = layer.getOrCreateTile(0, 0)!;
    blendPixel(tile.data, (10 * 256 + 10) * 4, 255, 0, 0, 1, 'normal');
    tile.touch();
    const sel = createRectSelection({ x: 5, y: 5 }, { x: 20, y: 20 }, 256, 256)!;
    const copy = copySelection(layer, sel);
    expect(copy.data[(5 * 15 + 5) * 4]).toBe(255);
    const lifted = liftSelection(layer, sel, () => {});
    expect(layer.readPixel(10, 10).a).toBe(0);
    expect(lifted.data.length).toBe(copy.data.length);
    // clear on empty region is harmless
    expect(clearSelection(layer, sel, () => {})).toBe(0);
  });

  it('stamps a lifted buffer with translate, scale, flip and rotate', () => {
    const layer = new TileLayer(256, 256, false);
    const tile = layer.getOrCreateTile(0, 0)!;
    // paint a 4×4 block at (20..23, 20..23)
    for (let y = 20; y < 24; y++) {
      for (let x = 20; x < 24; x++) {
        blendPixel(tile.data, (y * 256 + x) * 4, 200, 50, 90, 1, 'normal');
      }
    }
    tile.touch();
    const sel = createRectSelection({ x: 10, y: 10 }, { x: 40, y: 40 }, 256, 256)!;
    const buffer = liftSelection(layer, sel, () => {});
    expect(pixelStats(layer).covered).toBe(0);
    // buffer local block is (10..13, 10..13); origin (10,10)

    // move +40,+30 → block lands at (60..63, 60..63)
    const moved = stampBuffer(
      layer,
      buffer,
      sel.x,
      sel.y,
      { dx: 40, dy: 30, scaleX: 1, scaleY: 1, rotation: 0 },
      () => {},
    );
    expect(moved).not.toBeNull();
    expect(layer.readPixel(60, 50).r).toBe(200);
    expect(layer.readPixel(63, 53).r).toBe(200);
    expect(layer.readPixel(20, 20).a).toBe(0);

    // scaled 2x around buffer centre → 4×4 block grows to roughly 8×8 = 64 px
    const scaled = new TileLayer(256, 256, false);
    stampBuffer(scaled, buffer, 10, 10, { dx: 0, dy: 0, scaleX: 2, scaleY: 2, rotation: 0 }, () => {});
    const s1 = pixelStats(scaled, 0.02);
    console.log('SCALED', s1.covered, s1.minX, s1.maxX, s1.minY, s1.maxY);
    expect(s1.covered).toBeGreaterThan(45);
    expect(s1.covered).toBeLessThan(110);

    // flipped horizontally: block mirrors across buffer centre x=15 → local 16..19 → doc 26..29
    const flipped = new TileLayer(256, 256, false);
    stampBuffer(flipped, buffer, 10, 10, { dx: 0, dy: 0, scaleX: 1, scaleY: 1, rotation: 0, flipX: true }, () => {});
    expect(flipped.readPixel(27, 21).r).toBe(200);
    expect(flipped.readPixel(21, 21).r).not.toBe(200);

    // rotated 90° clockwise: block ends up right of centre, below it (doc ~x 27..30, y 20..23)
    const rotated = new TileLayer(256, 256, false);
    stampBuffer(rotated, buffer, 10, 10, { dx: 0, dy: 0, scaleX: 1, scaleY: 1, rotation: Math.PI / 2 }, () => {});
    const rs = pixelStats(rotated, 0.02);
    console.log('ROTATED', rs.covered, rs.minX, rs.maxX, rs.minY, rs.maxY);
    expect(rs.covered).toBeGreaterThan(8);
    expect(rs.minX).toBeGreaterThan(25);
    expect(rs.maxY).toBeLessThan(30);
  });
});

describe('guides and eyedropper', () => {
  it('snaps to rulers and ellipses within range', () => {
    const ruler = { id: 'r', kind: 'ruler' as const, a: { x: 0, y: 0 }, b: { x: 100, y: 0 } };
    expect(snapToGuides([ruler], { x: 50, y: 8 }, 12)).toEqual({ x: 50, y: 0 });
    expect(snapToGuides([ruler], { x: 50, y: 30 }, 12)).toEqual({ x: 50, y: 30 });
    const circle = { id: 'c', kind: 'circle' as const, center: { x: 100, y: 100 }, rx: 50, ry: 50 };
    const snapped = snapToGuides([circle], { x: 155, y: 100 }, 10);
    expect(snapped.x).toBeCloseTo(150, 0);
    expect(snapped.y).toBeCloseTo(100, 0);
  });

  it('picks colours from a layer and ignores transparency', () => {
    const layer = runStroke('gel', { color: '#336699', settings: { size: 12 } });
    const picked = pickColor(layer, 128, 128);
    expect(picked?.hex).toBe('#336699');
    expect(pickColor(layer, 2, 2)).toBeNull();
  });
});

describe('fill on a real layer', () => {
  it('fills a closed ink shape', () => {
    const layer = new TileLayer(128, 128, false);
    fillLayer(layer, [255, 255, 255, 255]);
    // draw a closed box with fineliner
    drawShape({
      layer,
      width: 128,
      height: 128,
      infinite: false,
      shape: { type: 'rectangle', start: { x: 30, y: 30 }, end: { x: 90, y: 90 } },
      stroke: { instrumentId: 'fineliner', settings: { size: 4 }, color: { r: 20, g: 20, b: 20 } },
      touch: () => {},
    });
    const r = floodFill({
      layer,
      getSource: (x, y) => layer.readPixel(x, y),
      x: 60,
      y: 60,
      color: { r: 255, g: 180, b: 0 },
      tolerance: 80,
      expand: 0,
      touch: () => {},
    });
    expect(r.changed).toBe(true);
    expect(layer.readPixel(60, 60)).toMatchObject({ r: 255, g: 180, b: 0 });
    expect(layer.readPixel(5, 5)).toMatchObject({ r: 255, g: 255, b: 255 });
  });
});
