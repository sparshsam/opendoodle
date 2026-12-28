import { describe, expect, it } from 'vitest';
import { decodePng, encodePng } from '../../src/engine/format/png';
import { zipRead, zipWrite, ZipError } from '../../src/engine/format/zip';
import {
  APP_VERSION,
  DoodleFormatError,
  exportPngBytes,
  flattenDocument,
  parseDoodle,
  renderThumbnail,
  serializeDoodle,
  downscaleImage,
} from '../../src/engine/format/doodle';
import { exportSketchbookArchive, importSketchbookArchive, ArchiveError } from '../../src/engine/format/archive';
import { createDocument, createLayer } from '../../src/engine/document/document';
import { blendPixel } from '../../src/engine/surface/pixels';
import { DocumentController } from '../../src/engine/document/controller';

function paint(layer: import('../../src/engine/document/document').Layer, x: number, y: number, rgba: [number, number, number, number]) {
  const tx = Math.floor(x / 256);
  const ty = Math.floor(y / 256);
  const tile = layer.tiles.getOrCreateTile(tx, ty)!;
  const lx = x - tx * 256;
  const ly = y - ty * 256;
  blendPixel(tile.data, (ly * 256 + lx) * 4, rgba[0], rgba[1], rgba[2], rgba[3] / 255, 'normal');
  tile.touch();
}

describe('PNG codec', () => {
  it('round-trips RGBA pixels exactly', async () => {
    const img = { width: 9, height: 7, data: new Uint8ClampedArray(9 * 7 * 4) };
    for (let i = 0; i < img.data.length; i++) img.data[i] = (i * 37) % 256;
    const png = await encodePng(img);
    expect(png[0]).toBe(137);
    const back = await decodePng(png);
    expect(back.width).toBe(9);
    expect(back.height).toBe(7);
    expect(Array.from(back.data)).toEqual(Array.from(img.data));
  });

  it('rejects non-PNG data', async () => {
    await expect(decodePng(new Uint8Array([1, 2, 3]))).rejects.toThrow();
    await expect(encodePng({ width: 0, height: 1, data: new Uint8ClampedArray() })).rejects.toThrow();
  });
});

describe('ZIP codec', () => {
  it('round-trips stored and deflated entries', async () => {
    const encoder = new TextEncoder();
    const text = encoder.encode('hello '.repeat(200));
    const bin = new Uint8Array([0, 1, 2, 255]);
    const zip = await zipWrite([
      { name: 'folder/hello.txt', data: text, compress: true },
      { name: 'bin.dat', data: bin },
    ]);
    const entries = await zipRead(zip);
    expect(new TextDecoder().decode(entries.get('folder/hello.txt'))).toBe('hello '.repeat(200));
    expect(Array.from(entries.get('bin.dat')!)).toEqual([0, 1, 2, 255]);
  });

  it('throws ZipError on non-zip data', async () => {
    await expect(zipRead(new Uint8Array(10))).rejects.toThrow(ZipError);
    await expect(zipRead(new Uint8Array(100).fill(7))).rejects.toThrow(ZipError);
  });
});

describe('.doodle format', () => {
  it('round-trips document metadata, layers and pixels', async () => {
    const doc = createDocument({ id: 'doc-roundtrip', title: 'Roundtrip', paperId: 'cold-press', now: 1000 });
    doc.paperId = 'cold-press';
    doc.symmetry = { mode: 'radial', segments: 8 };
    doc.guides = [
      { id: 'g1', kind: 'ruler', a: { x: 0, y: 0 }, b: { x: 100, y: 50 } },
      { id: 'g2', kind: 'circle', center: { x: 200, y: 200 }, rx: 80, ry: 60 },
    ];
    doc.recentColors = ['#ffffff', '#000000'];
    const layer1 = doc.layers[0];
    paint(layer1, 30, 40, [255, 0, 0, 255]);
    paint(layer1, 1600 > 300 ? 300 : 300, 200, [0, 255, 0, 128]);
    const layer2 = createLayer({ id: 'overlay', name: 'Overlay', width: 1600, height: 1200, infinite: false });
    layer2.opacity = 0.6;
    layer2.blendMode = 'multiply';
    layer2.kind = 'lineart';
    layer2.locked = true;
    paint(layer2, 30, 40, [0, 0, 255, 255]);
    doc.layers.push(layer2);
    doc.activeLayerId = 'overlay';

    const preview = await encodePng({ width: 2, height: 2, data: new Uint8ClampedArray(16).fill(255) });
    const bytes = await serializeDoodle(doc, { preview, date: new Date('2026-12-28T00:00:00Z') });
    const parsed = await parseDoodle(bytes);
    const out = parsed.document;
    expect(out.id).toBe('doc-roundtrip');
    expect(out.title).toBe('Roundtrip');
    expect(out.paperId).toBe('cold-press');
    expect(out.symmetry).toEqual({ mode: 'radial', segments: 8 });
    expect(out.guides).toHaveLength(2);
    expect(out.recentColors).toEqual(['#ffffff', '#000000']);
    expect(out.layers).toHaveLength(2);
    expect(out.layers[1]).toMatchObject({
      id: 'overlay',
      name: 'Overlay',
      opacity: 0.6,
      blendMode: 'multiply',
      kind: 'lineart',
      locked: true,
    });
    expect(out.layers[0].tiles.readPixel(30, 40)).toMatchObject({ r: 255, g: 0, b: 0, a: 1 });
    expect(out.layers[0].tiles.readPixel(300, 200)).toMatchObject({ r: 0, g: 255, b: 0 });
    expect(out.layers[0].tiles.readPixel(300, 200).a).toBeCloseTo(128 / 255, 1);
    expect(out.layers[1].tiles.readPixel(30, 40)).toMatchObject({ r: 0, g: 0, b: 255, a: 1 });
    expect(parsed.preview?.length).toBeGreaterThan(0);
    expect(parsed.appVersion).toBe(APP_VERSION);
    expect(out.formatVersion).toBe(1);
  });

  it('fails gracefully on damaged, foreign and future files', async () => {
    await expect(parseDoodle(new Uint8Array([1, 2, 3]))).rejects.toMatchObject({ code: 'invalid-zip' });
    const notOurs = await zipWrite([{ name: 'manifest.json', data: new TextEncoder().encode(JSON.stringify({ format: 'other', formatVersion: 1, document: {} })) }]);
    await expect(parseDoodle(notOurs)).rejects.toMatchObject({ code: 'not-opendoodle' });
    const future = await zipWrite([
      {
        name: 'manifest.json',
        data: new TextEncoder().encode(
          JSON.stringify({ format: 'opendoodle', formatVersion: 99, app: 'OpenDoodle', appVersion: '9', document: {} }),
        ),
      },
    ]);
    await expect(parseDoodle(future)).rejects.toMatchObject({ code: 'unsupported-version' });
    await expect(parseDoodle(future)).rejects.toThrow(/newer version/i);

    const noManifest = await zipWrite([{ name: 'foo.txt', data: new Uint8Array([1]) }]);
    await expect(parseDoodle(noManifest)).rejects.toMatchObject({ code: 'invalid-manifest' });

    const doc = createDocument({ id: 'bad-layer', width: 64, height: 64 });
    paint(doc.layers[0], 5, 5, [255, 255, 255, 255]);
    const bytes = await serializeDoodle(doc);
    const entries = await zipRead(bytes);
    // corrupt the layer PNG
    entries.set(`layers/${doc.layers[0].id}.png`, new Uint8Array([1, 2, 3, 4]));
    const rebuilt = await zipWrite([...entries.entries()].map(([name, data]) => ({ name, data })));
    await expect(parseDoodle(rebuilt)).rejects.toMatchObject({ code: 'corrupt-layer' });

    const truncated = bytes.slice(0, Math.floor(bytes.length / 2));
    await expect(parseDoodle(truncated)).rejects.toBeInstanceOf(DoodleFormatError);
  });

  it('serializes an empty layer without an image and restores it empty', async () => {
    const doc = createDocument({ id: 'empty', width: 64, height: 64 });
    const bytes = await serializeDoodle(doc);
    const parsed = await parseDoodle(bytes);
    expect(parsed.document.layers[0].tiles.readPixel(1, 1).a).toBe(0);
  });
});

describe('flatten and export', () => {
  it('composites layers with opacity and blend mode on paper', () => {
    const ctrl = new DocumentController(createDocument({ width: 64, height: 64, paperId: 'pure-white' }));
    const lower = ctrl.activeLayer!;
    const tx = ctrl.beginTransaction('lower');
    paint(lower, 10, 10, [255, 0, 0, 255]);
    tx.commit();
    const upper = ctrl.addLayer({ name: 'Upper' })!;
    ctrl.setLayerProps(upper.id, { opacity: 0.5, blendMode: 'multiply' });
    const tx2 = ctrl.beginTransaction('upper');
    paint(upper, 10, 10, [0, 0, 255, 255]);
    tx2.commit();
    const flat = flattenDocument(ctrl.doc, { includePaper: true });
    expect(flat.width).toBe(64);
    expect(flat.height).toBe(64);
    const px = (y: number, x: number) => {
      const i = (y * 64 + x) * 4;
      return [flat.data[i], flat.data[i + 1], flat.data[i + 2], flat.data[i + 3]];
    };
    // background is paper (opaque)
    expect(px(2, 2)[3]).toBe(255);
    // multiply of red & blue at 50% opacity over paper → dark red-ish
    const [r, g, b] = px(10, 10);
    expect(r).toBeGreaterThan(b);
    expect(g).toBeLessThan(50);

    const transparent = flattenDocument(ctrl.doc, { includePaper: false });
    const ti = (10 * 64 + 10) * 4;
    expect(transparent.data[ti + 3]).toBeGreaterThan(200);
    expect(transparent.data[(2 * 64 + 2) * 4 + 3]).toBe(0);
  });

  it('exports PNG bytes and thumbnails', async () => {
    const doc = createDocument({ width: 640, height: 480 });
    paint(doc.layers[0], 100, 100, [10, 20, 30, 255]);
    const png = await exportPngBytes(doc);
    const decoded = await decodePng(png);
    expect(decoded.width).toBe(640);
    expect(decoded.height).toBe(480);
    const thumb = await renderThumbnail(doc, 160);
    const timg = await decodePng(thumb);
    expect(timg.width).toBeLessThanOrEqual(160);
    expect(timg.height).toBeLessThanOrEqual(160);
    const ds = downscaleImage({ width: 4, height: 2, data: new Uint8ClampedArray(32).fill(255) }, 2);
    expect(ds.width).toBe(2);
    expect(ds.height).toBe(1);
  });

  it('flattens infinite canvases around content bounds', () => {
    const doc = createDocument({ width: 100, height: 100, kind: 'infinite' });
    paint(doc.layers[0], 1500, 1200, [255, 200, 0, 255]);
    const flat = flattenDocument(doc, { includePaper: false });
    expect(flat.width).toBeGreaterThanOrEqual(48);
    expect(flat.width).toBeLessThan(200);
  });
});

describe('sketchbook archive', () => {
  it('exports and imports the library round-trip', async () => {
    const doc = createDocument({ id: 'a1', title: 'Page A', width: 64, height: 64 });
    paint(doc.layers[0], 3, 3, [255, 0, 0, 255]);
    const doodle = await serializeDoodle(doc);
    const archive = await exportSketchbookArchive({
      sketchbooks: [{ id: 'book1', title: 'My Sketchbook', createdAt: 1, updatedAt: 2 }],
      documents: [
        { id: 'a1', title: 'Page A', createdAt: 1, updatedAt: 2, sketchbookId: 'book1', doodle },
      ],
      date: new Date('2026-12-28T00:00:00Z'),
    });
    const entries = await zipRead(archive);
    expect([...entries.keys()].some((k) => k.includes('export-opendoodle-2026-12-28/data.json'))).toBe(true);
    expect([...entries.keys()].some((k) => k.endsWith('EXPORT.md'))).toBe(true);
    const parsed = await importSketchbookArchive(archive);
    expect(parsed.data.sketchbooks[0].title).toBe('My Sketchbook');
    expect(parsed.documents).toHaveLength(1);
    expect(Array.from(parsed.documents[0].doodle)).toEqual(Array.from(doodle));
    const restored = await parseDoodle(parsed.documents[0].doodle);
    expect(restored.document.title).toBe('Page A');
  });

  it('rejects foreign or unsupported archives', async () => {
    await expect(importSketchbookArchive(new Uint8Array([1, 2]))).rejects.toThrow(ArchiveError);
    const foreign = await zipWrite([{ name: 'README.md', data: new TextEncoder().encode('hi') }]);
    await expect(importSketchbookArchive(foreign)).rejects.toThrow(/not an OpenDoodle export/);
    const badVersion = await zipWrite([
      { name: 'x/data.json', data: new TextEncoder().encode(JSON.stringify({ schemaVersion: 42, documents: [] })) },
    ]);
    await expect(importSketchbookArchive(badVersion)).rejects.toThrow(/unsupported/);
  });
});
