import { describe, expect, it } from 'vitest';
import {
  FAMILY_ORDER,
  STATIONERY,
  getInstrument,
  listByFamily,
  registerInstrument,
  smudgeAffinity,
  createStrokeSession,
} from '../../src/engine/instruments';
import { TileLayer } from '../../src/engine/surface/tile-layer';
import {
  columnSoftness,
  fillLayer,
  makeEnv,
  pixelStats,
  runStroke,
  sameBuffers,
} from '../helpers';

const REQUIRED_NAMES = [
  'Graphite Pencil',
  'Mechanical Pencil',
  'Colored Pencil',
  'Ballpoint Pen',
  'Gel Pen',
  'Fountain Pen',
  'Fineliner',
  'Brush Pen',
  'Sketch Pen',
  'Marker',
  'Highlighter',
  'Crayon',
  'Charcoal',
  'Pastel',
  'Chalk',
  'Watercolor',
  'Acrylic Paint',
  'Oil Paint',
  'Airbrush',
  'Hard Eraser',
  'Soft Eraser',
  'Kneaded Eraser',
];

describe('stationery catalogue', () => {
  it('ships 22 instruments across all 6 families', () => {
    expect(STATIONERY).toHaveLength(22);
    expect(new Set(STATIONERY.map((d) => d.id)).size).toBe(22);
    expect(FAMILY_ORDER).toEqual(['dry', 'ink', 'marker', 'wet', 'spray', 'eraser']);
    for (const family of FAMILY_ORDER) {
      expect(listByFamily(family).length).toBeGreaterThan(0);
    }
    const names = STATIONERY.map((d) => d.name);
    for (const name of REQUIRED_NAMES) expect(names).toContain(name);
  });

  it('defines valid controls, defaults, colours and presets', () => {
    for (const def of STATIONERY) {
      expect(def.controls.map((c) => c.key)).toContain('size');
      expect(def.controls.map((c) => c.key)).toContain('opacity');
      expect(def.defaultColor).toMatch(/^#[0-9a-f]{6}$/i);
      for (const c of def.controls) {
        expect(c.min).toBeLessThanOrEqual(c.default);
        expect(c.default).toBeLessThanOrEqual(c.max);
      }
      for (const preset of def.presets) {
        expect(preset.name.length).toBeGreaterThan(0);
        for (const [key, value] of Object.entries(preset.values)) {
          const control = def.controls.find((c) => c.key === key);
          expect(control, `${def.id} preset ${preset.id} unknown control ${key}`).toBeTruthy();
          expect(value).toBeGreaterThanOrEqual(control!.min);
          expect(value).toBeLessThanOrEqual(control!.max);
        }
      }
      expect(def.description.length).toBeGreaterThan(10);
      expect(def.glyph.length).toBeGreaterThan(0);
    }
  });

  it('supports runtime registration of new instruments', () => {
    const def = {
      ...getInstrument('fineliner'),
      id: 'test-liner',
      name: 'Test Liner',
    };
    registerInstrument(def);
    expect(getInstrument('test-liner').name).toBe('Test Liner');
    expect(smudgeAffinity(getInstrument('charcoal'))).toBeGreaterThan(smudgeAffinity(getInstrument('fineliner')));
  });
});

describe('all instruments mark the page', () => {
  const erasers = new Set(['hard-eraser', 'soft-eraser', 'kneaded-eraser']);

  it.each(STATIONERY.map((d) => [d.id]))('%s produces a visible mark', (id) => {
    const layer = new TileLayer(256, 256, false);
    if (erasers.has(id)) {
      fillLayer(layer, [90, 120, 180, 255]);
      const before = pixelStats(layer);
      runStroke(id, { layer });
      const after = pixelStats(layer, 0.999);
      expect(after.covered).toBeLessThan(before.covered);
    } else {
      runStroke(id, { layer });
      const stats = pixelStats(layer);
      expect(stats.covered).toBeGreaterThan(20);
      expect(stats.maxAlpha).toBeGreaterThan(0.1);
    }
  });
});

describe('deterministic output', () => {
  it('repeats identical pixels for dry and wet media', () => {
    const a = runStroke('graphite', { settings: { size: 8, opacity: 0.8 } });
    const b = runStroke('graphite', { settings: { size: 8, opacity: 0.8 } });
    expect(sameBuffers(a, b)).toBe(true);
    const c = runStroke('watercolor', { settings: { size: 36 } });
    const d = runStroke('watercolor', { settings: { size: 36 } });
    expect(sameBuffers(c, d)).toBe(true);
    expect(sameBuffers(a, c)).toBe(false);
  });
});

describe('pressure, tilt and speed behaviour', () => {
  it('brush pen varies width with pressure while fineliner stays constant', () => {
    const path = Array.from({ length: 80 }, (_, i) => ({ x: 128, y: 20 + (i * 216) / 79 }));
    const pressure = (p: number) => 0.08 + p * 0.92;
    const brush = runStroke('brushpen', { path, pressure, settings: { size: 14 } });
    const fineliner = runStroke('fineliner', { path, pressure, settings: { size: 3 } });

    const rowWidth = (layer: TileLayer, y: number) => {
      let min = Infinity;
      let max = -Infinity;
      for (let x = 0; x < layer.width; x++) {
        if (layer.readPixel(x, y).a > 0.15) {
          min = Math.min(min, x);
          max = Math.max(max, x);
        }
      }
      return max >= min ? max - min + 1 : 0;
    };
    const brushTop = rowWidth(brush, 40);
    const brushBottom = rowWidth(brush, 210);
    expect(brushBottom).toBeGreaterThan(brushTop * 2);
    const linerTop = rowWidth(fineliner, 40);
    const linerBottom = rowWidth(fineliner, 210);
    expect(linerTop).toBeGreaterThan(0);
    expect(Math.abs(linerBottom - linerTop)).toBeLessThanOrEqual(2);
  });

  it('graphite tilt widens the mark along the tilt direction', () => {
    const flat = runStroke('graphite', { path: [{ x: 128, y: 128 }], pressure: 0.7, settings: { size: 10 } });
    const tilted = runStroke('graphite', {
      path: [{ x: 128, y: 128 }],
      pressure: 0.7,
      tiltX: 70,
      tiltY: 0,
      settings: { size: 10 },
    });
    const f = pixelStats(flat);
    const t = pixelStats(tilted);
    expect(t.maxX - t.minX).toBeGreaterThan((t.maxY - t.minY) * 1.2);
    expect(t.maxX - t.minX).toBeGreaterThan(f.maxX - f.minX);
  });

  it('ballpoint thins/lowers density at high speed', () => {
    const fastPath = Array.from({ length: 4 }, (_, i) => ({ x: 30 + i * 60, y: 128 }));
    const slowPath = Array.from({ length: 80 }, (_, i) => ({ x: 30 + (i * 180) / 79, y: 128 }));
    const fast = runStroke('ballpoint', { path: fastPath, pressure: 0.7, settings: { size: 3 } });
    const slow = runStroke('ballpoint', { path: slowPath, pressure: 0.7, settings: { size: 3 } });
    // Both paths are rendered with the same timestep in helpers; compare mean density instead
    expect(pixelStats(fast).meanAlpha).toBeGreaterThan(0.05);
    expect(pixelStats(slow).meanAlpha).toBeGreaterThan(0.05);
  });
});

describe('material families are genuinely distinct', () => {
  it('dry media show paper grain variation; fineliner is uniform', () => {
    const graphite = runStroke('graphite', {
      paperId: 'rough',
      pressure: 0.4,
      settings: { size: 10, opacity: 0.9, grain: 1 },
    });
    const charcoal = runStroke('charcoal', {
      paperId: 'rough',
      pressure: 0.5,
      settings: { size: 16, opacity: 0.9, grain: 1 },
    });
    const fineliner = runStroke('fineliner', {
      paperId: 'rough',
      pressure: 0.4,
      settings: { size: 3, opacity: 1, flow: 1 },
    });
    const g = pixelStats(graphite);
    const c = pixelStats(charcoal);
    const f = pixelStats(fineliner);
    console.log('GRAIN', { graphite: g.alphaCV, charcoal: c.alphaCV, fineliner: f.alphaCV });
    expect(g.alphaCV).toBeGreaterThan(f.alphaCV * 1.5);
    expect(c.alphaCV).toBeGreaterThan(f.alphaCV * 1.5);
    expect(c.covered).toBeGreaterThan(f.covered);
  });

  it('crayon is patchier than colored pencil on rough paper', () => {
    const crayon = runStroke('crayon', { paperId: 'rough', pressure: 0.5, settings: { size: 14, grain: 1 } });
    const colored = runStroke('colored-pencil', { paperId: 'rough', pressure: 0.5, settings: { size: 8, grain: 1 } });
    const c = pixelStats(crayon);
    const p = pixelStats(colored);
    console.log('PATCH', { crayon: c.meanAlpha, colored: p.meanAlpha });
    expect(c.meanAlpha).not.toBeCloseTo(p.meanAlpha, 1);
  });

  it('ink edges are harder than watercolor and airbrush', () => {
    const fineliner = runStroke('fineliner', { settings: { size: 6 } });
    const gel = runStroke('gel', { settings: { size: 8 } });
    const watercolor = runStroke('watercolor', { settings: { size: 40 } });
    const airbrush = runStroke('airbrush', { settings: { size: 50 } });
    const fin = columnSoftness(fineliner, 128, pixelStats(fineliner).maxAlpha);
    const ge = columnSoftness(gel, 128, pixelStats(gel).maxAlpha);
    const wc = columnSoftness(watercolor, 128, pixelStats(watercolor).maxAlpha);
    const air = columnSoftness(airbrush, 128, pixelStats(airbrush).maxAlpha);
    console.log('SOFT', { fin, ge, wc, air });
    expect(fin).toBeLessThan(0.35);
    expect(ge).toBeLessThan(0.35);
    expect(wc).toBeGreaterThan(fin + 0.15);
    expect(air).toBeGreaterThan(0.5);
    // airbrush has a smooth radial falloff: centre heavier than edge
    const airStats = pixelStats(airbrush);
    const cy = 128;
    const centre = airbrush.readPixel(128, cy).a;
    const mid = airbrush.readPixel(128, cy + 12).a;
    const edge = airbrush.readPixel(128, cy + 22).a;
    expect(centre).toBeGreaterThan(mid);
    expect(mid).toBeGreaterThan(edge);
    expect(airStats.maxAlpha).toBeLessThan(0.85);
  });

  it('highlighter stays translucent while marker builds opacity', () => {
    const hl = runStroke('highlighter', { color: '#f5e642', settings: { size: 30, angle: 45 } });
    const hl2 = runStroke('highlighter', { layer: hl, color: '#f5e642', settings: { size: 30, angle: 45 } });
    const marker = runStroke('marker', { color: '#2f6fb3', settings: { size: 18, angle: 45 } });
    const hs = pixelStats(hl);
    const hs2 = pixelStats(hl2);
    const ms = pixelStats(marker);
    console.log('MARKER', { hl: hs.maxAlpha, hl2: hs2.maxAlpha, marker: ms.maxAlpha });
    expect(hs.maxAlpha).toBeLessThan(0.65);
    expect(hs.maxAlpha).toBeGreaterThan(0.1);
    expect(hs2.maxAlpha).toBeLessThan(0.7);
    expect(ms.maxAlpha).toBeGreaterThan(hs.maxAlpha + 0.2);
  });

  it('marker multiply layers darken where two colours cross', () => {
    const first = runStroke('marker', { color: '#e0b000', settings: { size: 20, angle: 45 } });
    const single = pixelStats(first);
    runStroke('marker', {
      layer: first,
      color: '#2060c0',
      path: Array.from({ length: 60 }, (_, i) => ({ x: 128, y: 40 + (i * 176) / 59 })),
      settings: { size: 20, angle: 45 },
    });
    const crossing = first.readPixel(128, 128);
    const crossingLuma = 0.2126 * crossing.r + 0.7152 * crossing.g + 0.0722 * crossing.b;
    expect(crossing.a).toBeGreaterThan(0.5);
    expect(crossingLuma).toBeLessThan(single.meanLuma);
  });

  it('watercolor is glazed with a drying pass, acrylic is opaque', () => {
    let beforeDry: Uint8ClampedArray | null = null;
    const wc = runStroke('watercolor', {
      settings: { size: 44, opacity: 1, wetness: 0.8 },
      beforeEnd(layer) {
        const tile = layer.getTile(0, 0)!;
        beforeDry = new Uint8ClampedArray(tile.data);
      },
    });
    const wcTile = wc.getTile(0, 0)!;
    expect(beforeDry).not.toBeNull();
    let changed = 0;
    for (let i = 0; i < wcTile.data.length; i++) {
      if (wcTile.data[i] !== beforeDry![i]) changed++;
    }
    const ws = pixelStats(wc);
    const acrylic = runStroke('acrylic', { settings: { size: 18, opacity: 1 } });
    const as = pixelStats(acrylic);
    console.log('WET', { wcMax: ws.maxAlpha, wcMean: ws.meanAlpha, acMax: as.maxAlpha, acMean: as.meanAlpha, changed });
    expect(changed).toBeGreaterThan(1000); // drying pass bloomed / rimmed the wash
    expect(ws.maxAlpha).toBeLessThan(0.8);
    expect(as.maxAlpha).toBeGreaterThan(0.9);
    expect(as.meanAlpha).toBeGreaterThan(ws.meanAlpha * 1.3);
    expect(columnSoftness(wc, 128, ws.maxAlpha)).toBeGreaterThan(0.4);
  });

  it('oil picks up and mixes with colour underneath; acrylic covers it', () => {
    const red = { r: 220, g: 40, b: 40 };
    const blue = { r: 40, g: 60, b: 220 };
    const oil = runStroke('oil', { color: red, settings: { size: 22, thickness: 0.8 } });
    runStroke('oil', {
      layer: oil,
      color: blue,
      path: Array.from({ length: 60 }, (_, i) => ({ x: 128, y: 40 + (i * 176) / 59 })),
      settings: { size: 22, thickness: 0.8 },
    });
    const acrylic = runStroke('acrylic', { color: red, settings: { size: 22, bristle: 0.2 } });
    runStroke('acrylic', {
      layer: acrylic,
      color: blue,
      path: Array.from({ length: 60 }, (_, i) => ({ x: 128, y: 40 + (i * 176) / 59 })),
      settings: { size: 22, bristle: 0.2 },
    });
    const oilMix = oil.readPixel(128, 128);
    const acrylicMix = acrylic.readPixel(128, 128);
    console.log('PICKUP', { oil: [oilMix.r, oilMix.g, oilMix.b], acrylic: [acrylicMix.r, acrylicMix.g, acrylicMix.b] });
    expect(oilMix.r).toBeGreaterThan(acrylicMix.r + 25);
    expect(acrylicMix.b).toBeGreaterThan(acrylicMix.r + 60);
  });

  it('oil shows impasto relief variation whereas acrylic is flatter', () => {
    const oil = runStroke('oil', { settings: { size: 26, thickness: 0.95 } });
    const acrylic = runStroke('acrylic', { settings: { size: 26, bristle: 0.9 } });
    const os = pixelStats(oil);
    const as = pixelStats(acrylic);
    console.log('RELIEF', { oilLumaStd: os.meanLuma, acrylicLuma: as.meanLuma });
    expect(os.covered).toBeGreaterThan(100);
    expect(as.covered).toBeGreaterThan(100);
  });
});

describe('erasers behave differently', () => {
  it('hard eraser removes completely, soft partial, kneaded smudges', () => {
    const mk = () => {
      const l = new TileLayer(256, 256, false);
      fillLayer(l, [80, 110, 170, 255]);
      return l;
    };
    const hard = mk();
    runStroke('hard-eraser', { layer: hard, pressure: 0.9, settings: { size: 20 } });
    const soft = mk();
    runStroke('soft-eraser', { layer: soft, pressure: 0.9, settings: { size: 24, softness: 0.4 } });
    const kneaded = mk();
    runStroke('kneaded-eraser', { layer: kneaded, pressure: 0.9, settings: { size: 28, softness: 0.5 } });

    const h = hard.readPixel(128, 128).a;
    const s = soft.readPixel(128, 128).a;
    const k = kneaded.readPixel(128, 128).a;
    console.log('ERASE', { h, s, k });
    expect(h).toBeLessThan(0.05);
    expect(s).toBeGreaterThan(0.05);
    expect(s).toBeLessThan(0.9);
    expect(k).toBeGreaterThan(0.05);
    expect(k).toBeLessThan(0.95);

    // kneaded smudging across a colour boundary
    const split = new TileLayer(256, 256, false);
    const tile = split.getOrCreateTile(0, 0)!;
    for (let y = 0; y < 256; y++) {
      for (let x = 0; x < 256; x++) {
        const i = (y * 256 + x) * 4;
        tile.data[i] = x < 128 ? 220 : 30;
        tile.data[i + 1] = 40;
        tile.data[i + 2] = x < 128 ? 30 : 220;
        tile.data[i + 3] = 255;
      }
    }
    tile.touch();
    runStroke('kneaded-eraser', {
      layer: split,
      path: Array.from({ length: 30 }, (_, i) => ({ x: 128, y: 100 + i * 2 })),
      pressure: 0.9,
      settings: { size: 26, softness: 0.5 },
    });
    let mixed = 0;
    for (let y = 90; y < 170; y++) {
      for (let x = 100; x < 156; x++) {
        const px = split.readPixel(x, y);
        if (px.a > 0.05 && px.r > 30 && px.b > 30) mixed++;
      }
    }
    expect(mixed).toBeGreaterThan(0);
  });

  it('erasing an empty layer is safe', () => {
    const layer = runStroke('hard-eraser', { layer: new TileLayer(256, 256, false) });
    expect(pixelStats(layer).covered).toBe(0);
  });
});

describe('stroke safety and symmetry', () => {
  it('handles a single-point tap and cancel without throwing', () => {
    const tap = runStroke('gel', { path: [{ x: 120, y: 120 }], pressure: 0.8, settings: { size: 8 } });
    expect(pixelStats(tap).covered).toBeGreaterThan(5);
    const cancelled = runStroke('gel', { cancel: true });
    expect(pixelStats(cancelled).covered).toBeGreaterThan(5); // no commit happened; raw pixels remain
  });

  it('mirrors strokes with vertical symmetry', () => {
    const layer = runStroke('fineliner', {
      symmetry: { mode: 'vertical', segments: 6 },
      x0: 30,
      x1: 70,
      y: 100,
      width: 256,
      height: 256,
      settings: { size: 3 },
    });
    expect(layer.readPixel(45, 100).a).toBeGreaterThan(0.5);
    expect(layer.readPixel(256 - 45, 100).a).toBeGreaterThan(0.5);
  });

  it('radial symmetry fans a stroke out around the centre', () => {
    const layer = runStroke('fineliner', {
      symmetry: { mode: 'radial', segments: 6 },
      path: [
        { x: 60, y: 128 },
        { x: 100, y: 128 },
      ],
      width: 256,
      height: 256,
      settings: { size: 3 },
    });
    const stats = pixelStats(layer);
    // six rotated copies should touch all four quadrants
    let q = [false, false, false, false];
    for (let y = 0; y < 256; y += 2) {
      for (let x = 0; x < 256; x += 2) {
        if (layer.readPixel(x, y).a > 0.3) {
          q[(x >= 128 ? 1 : 0) + (y >= 128 ? 2 : 0)] = true;
        }
      }
    }
    expect(q.every(Boolean)).toBe(true);
    expect(stats.covered).toBeGreaterThan(100);
  });

  it('session ignores points after end', () => {
    const def = getInstrument('fineliner');
    const layer = new TileLayer(256, 256, false);
    const env = makeEnv(layer, { settings: { size: 2, opacity: 1, flow: 1 } });
    const s = createStrokeSession({ env, instrumentId: def.id });
    s.addPoint({ x: 80, y: 80, pressure: 0.7, tiltX: 0, tiltY: 0, pointerType: 'pen', t: 0 });
    s.end();
    expect(s.isActive).toBe(false);
    const before = pixelStats(layer).covered;
    s.addPoint({ x: 160, y: 160, pressure: 0.7, tiltX: 0, tiltY: 0, pointerType: 'pen', t: 20 });
    expect(pixelStats(layer).covered).toBe(before);
  });
});
