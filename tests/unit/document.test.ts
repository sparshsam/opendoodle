import { describe, expect, it } from 'vitest';
import { createDocument } from '../../src/engine/document/document';
import { DocumentController } from '../../src/engine/document/controller';
import { HistoryManager } from '../../src/engine/document/history';
import { blendPixel } from '../../src/engine/surface/pixels';
import { TILE_SIZE } from '../../src/engine/surface/tile-layer';

function paintDot(
  ctrl: DocumentController,
  x: number,
  y: number,
  color: readonly [number, number, number, number] = [255, 0, 0, 1],
) {
  const layer = ctrl.activeLayer!;
  const tx = Math.floor(x / TILE_SIZE);
  const ty = Math.floor(y / TILE_SIZE);
  const tile = layer.tiles.getOrCreateTile(tx, ty)!;
  ctrl.touchTile(layer.id, tx, ty);
  const lx = x - tx * TILE_SIZE;
  const ly = y - ty * TILE_SIZE;
  blendPixel(tile.data, (ly * TILE_SIZE + lx) * 4, color[0], color[1], color[2], color[3], 'normal');
  tile.touch();
}

describe('document + controller', () => {
  it('creates a document with defaults', () => {
    const doc = createDocument({ now: 123, title: 'Doodle' });
    expect(doc.canvas).toEqual({ width: 1600, height: 1200, kind: 'fixed' });
    expect(doc.layers).toHaveLength(1);
    expect(doc.activeLayerId).toBe(doc.layers[0].id);
    expect(doc.paperId).toBe('warm-cream');
    expect(doc.title).toBe('Doodle');
    expect(doc.formatVersion).toBe(1);
  });

  it('commits pixel transactions and undoes/redoes exact pixels', () => {
    const ctrl = new DocumentController(createDocument());
    const tx = ctrl.beginTransaction('Dot');
    paintDot(ctrl, 10, 10);
    expect(tx.commit('ui')).toBe(true);
    const layerId = ctrl.activeLayer!.id;
    const layer = ctrl.getLayer(layerId)!;
    expect(layer.tiles.readPixel(10, 10).r).toBe(255);
    expect(ctrl.history.canUndo).toBe(true);

    ctrl.undo();
    expect(ctrl.getLayer(layerId)!.tiles.readPixel(10, 10).a).toBe(0);
    expect(ctrl.history.canRedo).toBe(true);

    ctrl.redo();
    expect(ctrl.getLayer(layerId)!.tiles.readPixel(10, 10).r).toBe(255);
  });

  it('ignores transactions that change nothing', () => {
    const ctrl = new DocumentController(createDocument());
    const tx = ctrl.beginTransaction('Nothing');
    ctrl.touchTile(ctrl.activeLayer!.id, 0, 0);
    expect(tx.commit()).toBe(false);
    expect(ctrl.history.canUndo).toBe(false);
  });

  it('cancels a stroke and restores the previous tile state', () => {
    const ctrl = new DocumentController(createDocument());
    const tx1 = ctrl.beginTransaction('Dot');
    paintDot(ctrl, 5, 5);
    tx1.commit();

    const tx2 = ctrl.beginTransaction('Cancelled');
    paintDot(ctrl, 5, 5, [0, 0, 255, 1]);
    paintDot(ctrl, 6, 5, [0, 0, 255, 1]);
    tx2.cancel();

    const layer = ctrl.activeLayer!;
    expect(layer.tiles.readPixel(5, 5).r).toBe(255);
    expect(layer.tiles.readPixel(6, 5).a).toBe(0);
    expect(ctrl.history.size).toBe(1);
  });

  it('undoes mixed structural and pixel sequences exactly', () => {
    const ctrl = new DocumentController(createDocument());
    const firstTx = ctrl.beginTransaction('First dot');
    paintDot(ctrl, 20, 20);
    firstTx.commit();

    const layer2 = ctrl.addLayer({ name: 'Second' })!;
    expect(ctrl.doc.layers).toHaveLength(2);
    expect(ctrl.doc.activeLayerId).toBe(layer2.id);

    const tx = ctrl.beginTransaction('Stroke on second');
    paintDot(ctrl, 400, 400);
    tx.commit();

    ctrl.undo(); // stroke
    expect(ctrl.getLayer(layer2.id)!.tiles.readPixel(400, 400).a).toBe(0);
    ctrl.undo(); // add layer
    expect(ctrl.doc.layers).toHaveLength(1);
    expect(ctrl.doc.activeLayerId).toBe(ctrl.doc.layers[0].id);
    ctrl.undo(); // first dot
    expect(ctrl.activeLayer!.tiles.readPixel(20, 20).a).toBe(0);

    ctrl.redo(); // first dot
    expect(ctrl.activeLayer!.tiles.readPixel(20, 20).r).toBe(255);
    ctrl.redo(); // add layer
    expect(ctrl.doc.layers).toHaveLength(2);
    expect(ctrl.getLayer(layer2.id)!.tiles.readPixel(400, 400).a).toBe(0);
    ctrl.redo(); // stroke on second
    expect(ctrl.getLayer(layer2.id)!.tiles.readPixel(400, 400).r).toBe(255);
  });

  it('supports layer props, reorder, duplicate, delete with undo', () => {
    const ctrl = new DocumentController(createDocument());
    const a = ctrl.activeLayer!;
    const b = ctrl.addLayer({ name: 'Second' })!;
    expect(ctrl.setLayerProps(a.id, { opacity: 0.5, blendMode: 'multiply', name: 'Base' })).toBe(true);
    expect(ctrl.getLayer(a.id)!.opacity).toBe(0.5);
    expect(ctrl.getLayer(a.id)!.blendMode).toBe('multiply');
    expect(ctrl.setLayerProps(a.id, { opacity: 0.5 })).toBe(false);

    expect(ctrl.moveLayer(b.id, 0)).toBe(true);
    expect(ctrl.doc.layers[0].id).toBe(b.id);
    const dup = ctrl.duplicateLayer(b.id)!;
    expect(ctrl.doc.layers).toHaveLength(3);
    expect(dup.name).toBe('Second copy');
    expect(ctrl.removeLayer(dup.id)).toBe(true);
    expect(ctrl.doc.layers).toHaveLength(2);

    ctrl.undo(); // restore dup
    expect(ctrl.doc.layers).toHaveLength(3);
    ctrl.undo(); // remove dup
    expect(ctrl.doc.layers).toHaveLength(2);
    ctrl.undo(); // move
    expect(ctrl.doc.layers[0].id).toBe(a.id);
    ctrl.undo(); // props
    expect(ctrl.getLayer(a.id)!.opacity).toBe(1);
    expect(ctrl.getLayer(a.id)!.blendMode).toBe('normal');
    expect(ctrl.getLayer(a.id)!.name).toBe('Layer 1');

    // can't delete the last layer
    ctrl.removeLayer(b.id);
    expect(ctrl.removeLayer(a.id)).toBe(false);
  });

  it('merges a layer down and restores on undo', () => {
    const ctrl = new DocumentController(createDocument());
    const txLower = ctrl.beginTransaction('Lower dot');
    paintDot(ctrl, 30, 30, [255, 0, 0, 1]);
    txLower.commit();

    const upper = ctrl.addLayer({ name: 'Top' })!;
    ctrl.setLayerProps(upper.id, { opacity: 0.5 });
    const txUpper = ctrl.beginTransaction('Upper dot');
    paintDot(ctrl, 30, 30, [0, 0, 255, 1]);
    txUpper.commit();

    expect(ctrl.mergeDown(upper.id)).toBe(true);
    expect(ctrl.doc.layers).toHaveLength(1);
    const merged = ctrl.activeLayer!;
    const px = merged.tiles.readPixel(30, 30);
    expect(px.r).toBeGreaterThan(100);
    expect(px.b).toBeGreaterThan(100);

    ctrl.undo();
    expect(ctrl.doc.layers).toHaveLength(2);
    expect(ctrl.doc.layers[0].tiles.readPixel(30, 30).r).toBe(255);
    expect(ctrl.doc.layers[1].tiles.readPixel(30, 30).b).toBe(255);
    expect(ctrl.doc.layers[1].opacity).toBe(0.5);
  });

  it('tracks paper, symmetry, guides and recents with undo', () => {
    const ctrl = new DocumentController(createDocument());
    ctrl.setPaper('cold-press');
    expect(ctrl.doc.paperId).toBe('cold-press');
    ctrl.setSymmetry({ mode: 'radial', segments: 8 });
    expect(ctrl.doc.symmetry).toEqual({ mode: 'radial', segments: 8 });
    ctrl.addGuide({ id: 'g1', kind: 'ruler', a: { x: 0, y: 0 }, b: { x: 100, y: 0 } });
    ctrl.updateGuide('g1', { b: { x: 200, y: 50 } } as any);
    expect((ctrl.doc.guides[0] as any).b.x).toBe(200);
    ctrl.removeGuide('g1');
    expect(ctrl.doc.guides).toHaveLength(0);

    ctrl.undo(); // remove guide → back
    expect(ctrl.doc.guides).toHaveLength(1);
    ctrl.undo(); // update guide
    expect((ctrl.doc.guides[0] as any).b.x).toBe(100);
    ctrl.undo(); // add guide
    expect(ctrl.doc.guides).toHaveLength(0);
    ctrl.undo(); // symmetry
    expect(ctrl.doc.symmetry.mode).toBe('off');
    ctrl.undo(); // paper
    expect(ctrl.doc.paperId).toBe('warm-cream');

    ctrl.addRecentColor('#fff');
    ctrl.addRecentColor('#000');
    ctrl.addRecentColor('#fff');
    expect(ctrl.doc.recentColors).toEqual(['#fff', '#000']);
  });

  it('clears a layer undoably', () => {
    const ctrl = new DocumentController(createDocument());
    const tx = ctrl.beginTransaction('Dot');
    paintDot(ctrl, 100, 100);
    tx.commit();
    expect(ctrl.clearLayer(ctrl.activeLayer!.id)).toBe(true);
    expect(ctrl.activeLayer!.tiles.readPixel(100, 100).a).toBe(0);
    ctrl.undo();
    expect(ctrl.activeLayer!.tiles.readPixel(100, 100).r).toBe(255);
  });

  it('bounds history by entries and bytes', () => {
    const h = new HistoryManager(1024, 3);
    let x = 0;
    for (let i = 0; i < 5; i++) {
      h.push({ label: `${i}`, bytes: 400, undo: () => x--, redo: () => x++ });
    }
    expect(h.size).toBeLessThanOrEqual(3);
    expect(h.canRedo).toBe(false);
    h.undo();
    expect(h.canRedo).toBe(true);
    h.push({ label: 'new', bytes: 10, undo: () => {}, redo: () => {} });
    expect(h.canRedo).toBe(false);
  });
});
