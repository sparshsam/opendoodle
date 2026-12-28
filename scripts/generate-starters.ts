import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { hexToRgb } from '../src/engine/core/color';
import { getPaper } from '../src/engine/content/papers';
import { createDocument, createLayer, type DoodleDocument } from '../src/engine/document/document';
import { DocumentController } from '../src/engine/document/controller';
import { createStrokeSession, getInstrument, type InstrumentSettings } from '../src/engine/instruments';
import { serializeDoodle, flattenDocument, downscaleImage } from '../src/engine/format/doodle';
import { encodePng } from '../src/engine/format/png';

interface StrokePoint {
  x: number;
  y: number;
  p?: number;
}

function stroke(
  ctrl: DocumentController,
  layerId: string,
  instrumentId: string,
  color: string,
  settings: Partial<InstrumentSettings>,
  path: StrokePoint[],
  opts: { pointerType?: 'pen' | 'mouse' } = {},
): void {
  const doc = ctrl.doc;
  const layer = ctrl.getLayer(layerId);
  if (!layer) throw new Error(`missing layer ${layerId}`);
  const def = getInstrument(instrumentId);
  const resolved = {
    ...Object.fromEntries(def.controls.map((c) => [c.key, c.default])),
    ...settings,
  } as InstrumentSettings;
  const tx = ctrl.beginTransaction('Stroke');
  const env = {
    layer: layer.tiles,
    paper: getPaper(doc.paperId),
    color: hexToRgb(color),
    settings: resolved,
    docWidth: doc.canvas.width,
    docHeight: doc.canvas.height,
    infinite: false,
    touch: (tX: number, tY: number) => tx.touchTile(layerId, tX, tY),
  };
  const session = createStrokeSession({
    env,
    instrumentId,
    settings: resolved,
    symmetry: doc.symmetry,
  });
  let t = 0;
  for (const pt of path) {
    t += 12;
    session.addPoint({
      x: pt.x,
      y: pt.y,
      pressure: pt.p ?? 0.7,
      tiltX: 0,
      tiltY: 0,
      pointerType: opts.pointerType ?? 'pen',
      t,
    });
  }
  session.end();
  tx.commit('tool', 'pixels');
}

function line(x0: number, y0: number, x1: number, y1: number, n = 40, pressure?: (t: number) => number): StrokePoint[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    return { x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t, p: pressure ? pressure(t) : 0.7 };
  });
}

function wave(x0: number, y0: number, x1: number, amp: number, freq: number, n = 80): StrokePoint[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    return { x: x0 + (x1 - x0) * t, y: y0 + Math.sin(t * Math.PI * 2 * freq) * amp, p: 0.7 };
  });
}

function circle(cx: number, cy: number, r: number, start = 0, sweep = Math.PI * 2, n = 100): StrokePoint[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = start + (i / n) * sweep;
    return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, p: 0.7 };
  });
}

function newDoc(title: string, width: number, height: number, paperId: string, paletteId: string): DocumentController {
  const doc: DoodleDocument = createDocument({ title, width, height, paperId, paletteId });
  doc.layers[0].name = 'Base';
  return new DocumentController(doc);
}

function addLayer(ctrl: DocumentController, name: string): string {
  const layer = createLayer({ name, width: ctrl.doc.canvas.width, height: ctrl.doc.canvas.height, infinite: false });
  ctrl.doc.layers.push(layer);
  ctrl.doc.activeLayerId = layer.id;
  return layer.id;
}

// ---------------------------------------------------------------------------
// 1. Watercolor Horizon
// ---------------------------------------------------------------------------
async function watercolorHorizon(): Promise<DoodleDocument> {
  const W = 1400;
  const H = 1000;
  const ctrl = newDoc('Watercolor Horizon', W, H, 'cold-press', 'watercolor');
  const sky = ctrl.doc.layers[0].id;

  // layered sky washes
  const washes: [string, number, number, number][] = [
    ['#2b4c9b', 130, 90, 0.95],
    ['#3d8fb8', 130, 190, 0.8],
    ['#c85a7a', 120, 280, 0.65],
    ['#f2c230', 110, 370, 0.45],
  ];
  for (const [color, size, y, wet] of washes) {
    stroke(ctrl, sky, 'watercolor', color, { size, opacity: 0.85, wetness: wet }, wave(120, y, 1280, 26, 1.2, 50));
  }
  // sun glow
  stroke(ctrl, sky, 'watercolor', '#f2c230', { size: 88, opacity: 0.85, wetness: 0.7 }, circle(1010, 250, 20, 0, Math.PI * 2, 30));
  stroke(ctrl, sky, 'watercolor', '#f6e7a1', { size: 44, opacity: 0.8, wetness: 0.6 }, circle(1010, 250, 10, 0, Math.PI * 2, 20));

  // distant hills — cool teal, then nearer green
  const hills = addLayer(ctrl, 'Hills');
  stroke(
    ctrl,
    hills,
    'watercolor',
    '#2e7d6b',
    { size: 86, opacity: 0.8, wetness: 0.55 },
    Array.from({ length: 60 }, (_, i) => {
      const t = i / 59;
      return { x: 90 + t * 1220, y: 560 + Math.sin(t * Math.PI * 1.4 + 0.6) * 70 + Math.sin(t * 9) * 8, p: 0.7 };
    }),
  );
  stroke(ctrl, hills, 'watercolor', '#4d7c3a', { size: 96, opacity: 0.85, wetness: 0.45 }, wave(80, 680, 1320, 40, 0.9, 60));
  stroke(ctrl, hills, 'watercolor', '#6b7a35', { size: 80, opacity: 0.65, wetness: 0.3 }, wave(160, 760, 1260, 30, 1.5, 50));

  // lake reflection
  const lake = addLayer(ctrl, 'Lake');
  stroke(ctrl, lake, 'watercolor', '#3d8fb8', { size: 110, opacity: 0.45, wetness: 0.9 }, wave(140, 840, 1280, 16, 2.2, 60));
  stroke(ctrl, lake, 'watercolor', '#f2c230', { size: 60, opacity: 0.5, wetness: 0.8 }, wave(900, 830, 1130, 10, 2.5, 40));
  stroke(ctrl, lake, 'watercolor', '#2b4c9b', { size: 70, opacity: 0.4, wetness: 0.8 }, wave(220, 910, 1200, 12, 2, 50));

  // ink birds and a fine horizon
  const ink = addLayer(ctrl, 'Ink');
  stroke(ctrl, ink, 'brushpen', '#1c2b5a', { size: 6, opacity: 0.85, flow: 0.8 }, [
    { x: 300, y: 190, p: 0.4 },
    { x: 322, y: 176, p: 0.7 },
    { x: 344, y: 190, p: 0.4 },
  ]);
  stroke(ctrl, ink, 'brushpen', '#1c2b5a', { size: 6, opacity: 0.85, flow: 0.8 }, [
    { x: 380, y: 160, p: 0.4 },
    { x: 400, y: 148, p: 0.7 },
    { x: 420, y: 160, p: 0.4 },
  ]);
  stroke(ctrl, ink, 'brushpen', '#1c2b5a', { size: 5, opacity: 0.75, flow: 0.7 }, [
    { x: 470, y: 208, p: 0.4 },
    { x: 488, y: 198, p: 0.65 },
    { x: 506, y: 208, p: 0.4 },
  ]);
  stroke(ctrl, ink, 'fineliner', '#2d3a66', { size: 2.4, opacity: 0.5 }, line(90, 800, 1310, 800, 80));
  return ctrl.doc;
}

// ---------------------------------------------------------------------------
// 2. Ink Botanical
// ---------------------------------------------------------------------------
async function inkBotanical(): Promise<DoodleDocument> {
  const W = 1200;
  const H = 1500;
  const ctrl = newDoc('Ink Botanical', W, H, 'warm-cream', 'graphite-ink');
  const stem = ctrl.doc.layers[0].id;
  ctrl.setLayerProps(stem, { name: 'Stems' });

  // main stem
  const mainStem = Array.from({ length: 70 }, (_, i) => {
    const t = i / 69;
    return { x: 600 + Math.sin(t * Math.PI * 1.6) * 44, y: 1300 - t * 1010, p: 0.55 + 0.3 * Math.sin(t * Math.PI) };
  });
  stroke(ctrl, stem, 'brushpen', '#1e4d3a', { size: 9, opacity: 1, flow: 0.85 }, mainStem);

  // side branches
  const branch = (x0: number, y0: number, dir: number, len: number) => {
    const pts: StrokePoint[] = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      pts.push({ x: x0 + dir * t * len, y: y0 - Math.sin(t * Math.PI * 0.5) * len * 0.35, p: 0.5 + 0.3 * (1 - t) });
    }
    stroke(ctrl, stem, 'brushpen', '#1e4d3a', { size: 6, opacity: 1, flow: 0.8 }, pts);
  };
  branch(600, 1040, -1, 210);
  branch(604, 880, 1, 230);
  branch(604, 640, -1, 190);

  // leaves — brush pen teardrops in two greens
  const leaf = (cx: number, cy: number, dir: number, len: number, color: string, width: number) => {
    const pts: StrokePoint[] = [];
    const n = 16;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      pts.push({
        x: cx + dir * t * len,
        y: cy - Math.sin(t * Math.PI) * len * 0.22 + t * len * 0.16 * dir * 0,
        p: Math.sin(Math.PI * t) * 0.95 + 0.15,
      });
    }
    stroke(ctrl, stem, 'brushpen', color, { size: width, opacity: 0.95, flow: 0.75 }, pts);
  };
  const leaves: [number, number, number, number, string][] = [
    [520, 1120, -1, 130, '#4d7c3a'],
    [690, 1160, 1, 120, '#2e7d6b'],
    [480, 980, -1, 140, '#2e7d6b'],
    [700, 980, 1, 150, '#4d7c3a'],
    [520, 800, -1, 120, '#5c8a2e'],
    [720, 820, 1, 130, '#4d7c3a'],
    [500, 640, -1, 110, '#4d7c3a'],
    [720, 600, 1, 105, '#2e7d6b'],
    [560, 460, -1, 90, '#4d7c3a'],
    [670, 450, 1, 85, '#4d7c3a'],
  ];
  for (const [x, y, dir, len, color] of leaves) leaf(x, y, dir, len, color, 26);

  // fineliner leaf veins
  for (const [x, y, dir, len] of leaves) {
    const pts: StrokePoint[] = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      pts.push({ x: x + dir * t * len * 0.86, y: y - Math.sin(t * Math.PI) * len * 0.22 + 2, p: 0.5 });
    }
    stroke(ctrl, stem, 'fineliner', '#1c1b1a', { size: 1.8, opacity: 0.6, flow: 0.9 }, pts);
  }

  // blossoms — watercolour petals + centres
  const petals = addLayer(ctrl, 'Blossoms');
  const blossom = (cx: number, cy: number, color: string, scale: number) => {
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const px = cx + Math.cos(a) * 46 * scale;
      const py = cy + Math.sin(a) * 46 * scale;
      stroke(ctrl, petals, 'watercolor', color, { size: 44 * scale, opacity: 0.8, wetness: 0.6 }, circle(px, py, 8 * scale, 0, Math.PI * 2, 16));
    }
    stroke(ctrl, petals, 'watercolor', '#f2c230', { size: 26 * scale, opacity: 0.95, wetness: 0.4 }, circle(cx, cy, 6 * scale, 0, Math.PI * 2, 16));
  };
  blossom(600, 270, '#c85a7a', 1.15);
  blossom(360, 860, '#e07a9a', 0.85);
  blossom(850, 690, '#b03060', 0.8);
  // berries
  const berries: [number, number, number][] = [
    [770, 1240, 16],
    [795, 1262, 12],
    [745, 1268, 11],
  ];
  for (const [x, y, r] of berries) {
    stroke(ctrl, petals, 'watercolor', '#9b1d33', { size: r * 2.4, opacity: 0.95, wetness: 0.25 }, circle(x, y, 3, 0, Math.PI * 2, 12));
  }
  return ctrl.doc;
}

// ---------------------------------------------------------------------------
// 3. Pencil Study
// ---------------------------------------------------------------------------
async function pencilStudy(): Promise<DoodleDocument> {
  const W = 1400;
  const H = 1000;
  const ctrl = newDoc('Pencil Study', W, H, 'warm-cream', 'graphite-ink');
  const sketch = ctrl.doc.layers[0].id;
  ctrl.setLayerProps(sketch, { name: 'Sketch' });

  // pressure ramp strokes across the top
  for (let i = 0; i < 5; i++) {
    const y = 160 + i * 46;
    stroke(
      ctrl,
      sketch,
      'graphite',
      '#3b3b3b',
      { size: 7 + i * 2, opacity: 0.75, grain: 0.8 },
      line(160, y, 720, y, 60, (t) => 0.12 + t * 0.86),
    );
  }

  // sphere outline
  const cx = 980;
  const cy = 600;
  const R = 210;
  stroke(ctrl, sketch, 'graphite', '#2f2f2f', { size: 5, opacity: 0.9, grain: 0.6 }, circle(cx, cy, R, -0.4, Math.PI * 2 - 0.2, 140));
  stroke(ctrl, sketch, 'mechanical', '#262626', { size: 2, opacity: 0.85, grain: 0.25 }, circle(cx, cy, R, -0.55, Math.PI * 2 - 0.3, 150));

  // shaded body — layered graphite strokes following the form
  for (let i = 0; i < 14; i++) {
    const rowY = cy - 150 + i * 22;
    const half = Math.sqrt(Math.max(0, R * R - (rowY - cy) * (rowY - cy)));
    const dir = i % 2 === 0 ? 1 : -1;
    stroke(
      ctrl,
      sketch,
      'graphite',
      '#3b3b3b',
      { size: 20, opacity: 0.45 + i * 0.025, grain: 0.85 },
      line(cx - half * 0.55, rowY - 6 * dir, cx + half * 0.95, rowY + 8 * dir, 50, (t) => 0.35 + 0.4 * t),
    );
  }
  // core shadow in charcoal
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    stroke(
      ctrl,
      sketch,
      'charcoal',
      '#1c1b1a',
      { size: 16, opacity: 0.55, grain: 0.9 },
      line(cx + 40 + t * 70, cy + 90 - t * 150, cx + 120 + t * 40, cy + 140 - t * 160, 30, () => 0.55),
    );
  }
  // cast shadow on the table
  for (let i = 0; i < 4; i++) {
    stroke(
      ctrl,
      sketch,
      'charcoal',
      '#1c1b1a',
      { size: 30, opacity: 0.35, grain: 0.95 },
      wave(cx - 330, cy + R + 24 + i * 16, cx - 20, 6, 1.4, 40),
    );
  }
  // soft eraser highlight
  stroke(
    ctrl,
    sketch,
    'soft-eraser',
    '#ffffff',
    { size: 34, opacity: 0.9, softness: 0.45 },
    line(cx - 120, cy - 120, cx - 56, cy - 150, 24, () => 0.8),
  );
  // accent colored pencil rim light
  stroke(
    ctrl,
    sketch,
    'colored-pencil',
    '#f2c230',
    { size: 6, opacity: 0.55, grain: 0.5 },
    circle(cx, cy, R + 6, Math.PI * 1.08, Math.PI * 0.55, 50),
  );
  // signature flourish
  stroke(
    ctrl,
    sketch,
    'brushpen',
    '#1c2b5a',
    { size: 5, opacity: 0.85, flow: 0.75 },
    wave(170, 860, 460, 14, 2.2, 40),
  );
  return ctrl.doc;
}

async function main(): Promise<void> {
  const outDir = join(process.cwd(), 'public', 'starters');
  mkdirSync(outDir, { recursive: true });
  const entries: { id: string; title: string; description: string; file: string }[] = [];

  const starters: { id: string; title: string; description: string; file: string; build: () => Promise<DoodleDocument> }[] = [
    {
      id: 'watercolor-horizon',
      title: 'Watercolor Horizon',
      description: 'Layered washes, hills and ink birds — try painting over the washes.',
      file: 'watercolor-horizon.doodle',
      build: watercolorHorizon,
    },
    {
      id: 'ink-botanical',
      title: 'Ink Botanical',
      description: 'Brush-pen leaves and soft blossoms on warm cream paper.',
      file: 'ink-botanical.doodle',
      build: inkBotanical,
    },
    {
      id: 'pencil-study',
      title: 'Pencil Study',
      description: 'Graphite shading, charcoal shadow and a soft eraser highlight.',
      file: 'pencil-study.doodle',
      build: pencilStudy,
    },
  ];

  for (const starter of starters) {
    const doc = await starter.build();
    const flat = flattenDocument(doc, { includePaper: true });
    const preview = await encodePng(downscaleImage(flat, 360));
    const bytes = await serializeDoodle(doc, { preview, date: new Date('2026-12-28T00:00:00Z') });
    writeFileSync(join(outDir, starter.file), bytes);
    entries.push({ id: starter.id, title: starter.title, description: starter.description, file: starter.file });
    console.log(`  wrote public/starters/${starter.file} (${(bytes.byteLength / 1024).toFixed(1)} KB)`);
  }
  writeFileSync(join(outDir, 'manifest.json'), JSON.stringify(entries, null, 2));
  console.log('  wrote public/starters/manifest.json');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
