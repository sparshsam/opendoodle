import { Emitter } from '../core/emitter';
import { uid } from '../core/ids';
import { Tile } from '../surface/tile';
import { TILE_SIZE, tileKey } from '../surface/tile-layer';
import {
  createLayer,
  type DoodleDocument,
  type Guide,
  type Layer,
  type SymmetrySetting,
} from './document';
import { HistoryManager } from './history';

export type ChangeKind = 'pixels' | 'layers' | 'document' | 'history' | 'paper' | 'guides' | 'symmetry';

export interface ChangeEvent {
  kind: ChangeKind;
  layerIds?: string[];
  label?: string;
  source?: 'stroke' | 'tool' | 'ui' | 'undo' | 'redo';
}

export interface PixelPatch {
  layerId: string;
  tx: number;
  ty: number;
  before: Uint8ClampedArray | null;
  after: Uint8ClampedArray | null;
}

function arraysEqual(a: Uint8ClampedArray, b: Uint8ClampedArray): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/** Captures pixel + structural edits for one undoable action. */
export class Transaction {
  private tileBefore = new Map<string, { layerId: string; tx: number; ty: number; before: Uint8ClampedArray | null }>();
  private structural: { undo: () => void; redo: () => void; bytes: number }[] = [];
  private finished = false;

  constructor(
    private controller: DocumentController,
    readonly label: string,
  ) {}

  /** Record a tile's contents before its first mutation in this transaction. */
  touchTile(layerId: string, tx: number, ty: number): void {
    const key = `${layerId}:${tx}:${ty}`;
    if (this.tileBefore.has(key)) return;
    const layer = this.controller.getLayer(layerId);
    const tile = layer?.tiles.getTile(tx, ty) ?? null;
    this.tileBefore.set(key, {
      layerId,
      tx,
      ty,
      before: tile ? new Uint8ClampedArray(tile.data) : null,
    });
  }

  /** Record a structural change with its own undo/redo closures. */
  structuralChange(undo: () => void, redo: () => void, bytes = 512): void {
    this.structural.push({ undo, redo, bytes });
  }

  /** Finish the transaction; registers a history entry if anything changed. */
  commit(source: ChangeEvent['source'] = 'ui', emitKind?: ChangeKind): boolean {
    if (this.finished) return false;
    this.finished = true;
    const patches: PixelPatch[] = [];
    let bytes = 0;
    for (const rec of this.tileBefore.values()) {
      const layer = this.controller.getLayer(rec.layerId);
      const tile = layer?.tiles.getTile(rec.tx, rec.ty) ?? null;
      const after = tile ? new Uint8ClampedArray(tile.data) : null;
      const before = rec.before;
      if (before === null && after === null) continue;
      if (before && after && arraysEqual(before, after)) continue;
      patches.push({ layerId: rec.layerId, tx: rec.tx, ty: rec.ty, before, after });
      bytes += (before ? before.length : 0) + (after ? after.length : 0);
    }
    if (patches.length === 0 && this.structural.length === 0) return false;

    const applyPatches = (direction: 'before' | 'after') => {
      for (const p of patches) {
        const layer = this.controller.getLayer(p.layerId);
        if (!layer) continue;
        const data = direction === 'before' ? p.before : p.after;
        const key = tileKey(p.tx, p.ty);
        if (data === null) {
          layer.tiles.deleteTile(p.tx, p.ty);
        } else {
          const existing = layer.tiles.getTile(p.tx, p.ty);
          const tile = new Tile(TILE_SIZE, new Uint8ClampedArray(data));
          tile.recomputeEmpty();
          layer.tiles.tiles.set(key, tile);
          if (existing) layer.tiles.revision += 1;
        }
      }
    };
    const structural = this.structural;
    const entry = {
      label: this.label,
      bytes: bytes + structural.reduce((sum, s) => sum + s.bytes, 0),
      undo: () => {
        applyPatches('before');
        for (let i = structural.length - 1; i >= 0; i--) structural[i].undo();
      },
      redo: () => {
        for (const s of structural) s.redo();
        applyPatches('after');
      },
    };
    // Apply structural redo once now? Structural ops are executed by callers directly;
    // the closure stored above is only used during undo/redo cycles.
    this.controller['history'].push(entry);
    const layerIds = [...new Set(patches.map((p) => p.layerId))];
    this.controller.emitChange({
      kind: emitKind ?? (patches.length ? 'pixels' : 'layers'),
      layerIds: layerIds.length ? layerIds : undefined,
      label: this.label,
      source,
    });
    return true;
  }

  /** Abort: restore touched tiles to their pre-transaction contents. */
  cancel(): void {
    if (this.finished) return;
    this.finished = true;
    for (const rec of this.tileBefore.values()) {
      const layer = this.controller.getLayer(rec.layerId);
      if (!layer) continue;
      const key = tileKey(rec.tx, rec.ty);
      if (rec.before === null) {
        layer.tiles.tiles.delete(key);
      } else {
        layer.tiles.tiles.set(key, new Tile(TILE_SIZE, new Uint8ClampedArray(rec.before)));
      }
      layer.tiles.revision += 1;
    }
    this.controller.emitChange({ kind: 'pixels', source: 'stroke' });
  }
}

export class DocumentController {
  readonly doc: DoodleDocument;
  readonly history = new HistoryManager();
  readonly events = new Emitter<{ change: ChangeEvent }>();
  private activeTx: Transaction | null = null;

  constructor(doc: DoodleDocument) {
    this.doc = doc;
  }

  emitChange(event: ChangeEvent): void {
    this.events.emit('change', event);
  }

  onChange(fn: (event: ChangeEvent) => void): () => void {
    return this.events.on('change', fn);
  }

  getLayer(id: string): Layer | null {
    return this.doc.layers.find((l) => l.id === id) ?? null;
  }

  get activeLayer(): Layer | null {
    return this.getLayer(this.doc.activeLayerId) ?? this.doc.layers[this.doc.layers.length - 1] ?? null;
  }

  beginTransaction(label: string): Transaction {
    if (this.activeTx) throw new Error('A transaction is already active');
    const tx = new Transaction(this, label);
    this.activeTx = tx;
    const originalCommit = tx.commit.bind(tx);
    const originalCancel = tx.cancel.bind(tx);
    tx.commit = (source?: ChangeEvent['source'], emitKind?: ChangeKind) => {
      if (this.activeTx === tx) this.activeTx = null;
      return originalCommit(source, emitKind);
    };
    tx.cancel = () => {
      if (this.activeTx === tx) this.activeTx = null;
      originalCancel();
    };
    return tx;
  }

  get transaction(): Transaction | null {
    return this.activeTx;
  }

  /** Run a pixel edit atomically with an existing or new transaction. */
  runTransaction(label: string, fn: (tx: Transaction) => void, source: ChangeEvent['source'] = 'ui'): boolean {
    if (this.activeTx) {
      fn(this.activeTx);
      return false;
    }
    const tx = this.beginTransaction(label);
    try {
      fn(tx);
    } catch (error) {
      tx.cancel();
      throw error;
    }
    return tx.commit(source);
  }

  // --- Pixel touch helper for renderers ---------------------------------------

  /** Mark a tile as touched by the current transaction (or directly if none). */
  touchTile(layerId: string, tx: number, ty: number): void {
    this.activeTx?.touchTile(layerId, tx, ty);
  }

  // --- Layer operations --------------------------------------------------------

  addLayer(opts: { name?: string; kind?: Layer['kind']; index?: number; id?: string } = {}): Layer | null {
    const layer = createLayer({
      id: opts.id,
      name: opts.name ?? `Layer ${this.doc.layers.length + 1}`,
      kind: opts.kind,
      width: this.doc.canvas.width,
      height: this.doc.canvas.height,
      infinite: this.doc.canvas.kind === 'infinite',
    });
    const index = opts.index ?? this.doc.layers.length;
    const tx = this.beginTransaction('Add layer');
    tx.structuralChange(
      () => {
        const i = this.doc.layers.findIndex((l) => l.id === layer.id);
        if (i >= 0) this.doc.layers.splice(i, 1);
        if (this.doc.activeLayerId === layer.id) {
          this.doc.activeLayerId = this.doc.layers[this.doc.layers.length - 1]?.id ?? '';
        }
      },
      () => {
        this.doc.layers.splice(Math.min(index, this.doc.layers.length), 0, layer);
        this.doc.activeLayerId = layer.id;
      },
    );
    this.doc.layers.splice(index, 0, layer);
    this.doc.activeLayerId = layer.id;
    tx.commit('ui', 'layers');
    return layer;
  }

  removeLayer(id: string): boolean {
    if (this.doc.layers.length <= 1) return false;
    const index = this.doc.layers.findIndex((l) => l.id === id);
    if (index < 0) return false;
    const layer = this.doc.layers[index];
    const prevActive = this.doc.activeLayerId;
    const tx = this.beginTransaction('Delete layer');
    tx.structuralChange(
      () => {
        this.doc.layers.splice(Math.min(index, this.doc.layers.length), 0, layer);
        this.doc.activeLayerId = prevActive;
      },
      () => {
        const i = this.doc.layers.findIndex((l) => l.id === id);
        if (i >= 0) this.doc.layers.splice(i, 1);
        if (this.doc.activeLayerId === id) {
          this.doc.activeLayerId = this.doc.layers[Math.min(index, this.doc.layers.length - 1)]?.id ?? '';
        }
      },
    );
    this.doc.layers.splice(index, 1);
    if (this.doc.activeLayerId === id) {
      this.doc.activeLayerId =
        this.doc.layers[Math.min(index, this.doc.layers.length - 1)]?.id ?? '';
    }
    tx.commit('ui', 'layers');
    return true;
  }

  duplicateLayer(id: string): Layer | null {
    const src = this.getLayer(id);
    if (!src) return null;
    const index = this.doc.layers.findIndex((l) => l.id === id);
    const copy: Layer = {
      ...src,
      id: uid('layer'),
      name: `${src.name} copy`,
      locked: false,
      tiles: src.tiles.clone(),
    };
    const tx = this.beginTransaction('Duplicate layer');
    tx.structuralChange(
      () => {
        const i = this.doc.layers.findIndex((l) => l.id === copy.id);
        if (i >= 0) this.doc.layers.splice(i, 1);
        if (this.doc.activeLayerId === copy.id) this.doc.activeLayerId = id;
      },
      () => {
        this.doc.layers.splice(index + 1, 0, copy);
        this.doc.activeLayerId = copy.id;
      },
    );
    this.doc.layers.splice(index + 1, 0, copy);
    this.doc.activeLayerId = copy.id;
    tx.commit('ui', 'layers');
    return copy;
  }

  moveLayer(id: string, toIndex: number): boolean {
    const from = this.doc.layers.findIndex((l) => l.id === id);
    if (from < 0) return false;
    const clamped = Math.max(0, Math.min(this.doc.layers.length - 1, toIndex));
    if (clamped === from) return false;
    const tx = this.beginTransaction('Reorder layers');
    tx.structuralChange(
      () => {
        const layer = this.doc.layers.find((l) => l.id === id)!;
        const i = this.doc.layers.indexOf(layer);
        this.doc.layers.splice(i, 1);
        this.doc.layers.splice(from, 0, layer);
      },
      () => {
        const layer = this.doc.layers.find((l) => l.id === id)!;
        const i = this.doc.layers.indexOf(layer);
        this.doc.layers.splice(i, 1);
        this.doc.layers.splice(clamped, 0, layer);
      },
    );
    const [layer] = this.doc.layers.splice(from, 1);
    this.doc.layers.splice(clamped, 0, layer);
    tx.commit('ui', 'layers');
    return true;
  }

  setLayerProps(
    id: string,
    props: Partial<Pick<Layer, 'name' | 'visible' | 'locked' | 'opacity' | 'blendMode' | 'kind'>>,
  ): boolean {
    const layer = this.getLayer(id);
    if (!layer) return false;
    const prev: typeof props = {};
    for (const key of Object.keys(props) as (keyof typeof props)[]) {
      (prev as any)[key] = layer[key];
    }
    const changed = (Object.keys(props) as (keyof typeof props)[]).some((k) => layer[k] !== props[k]);
    if (!changed) return false;
    const tx = this.beginTransaction('Layer settings');
    const apply = (values: typeof props) => {
      for (const key of Object.keys(values) as (keyof typeof props)[]) {
        (layer as any)[key] = values[key];
      }
    };
    apply(props);
    tx.structuralChange(
      () => apply(prev),
      () => apply(props),
    );
    tx.commit('ui', 'layers');
    return true;
  }

  setActiveLayer(id: string): void {
    if (!this.getLayer(id) || this.doc.activeLayerId === id) return;
    this.doc.activeLayerId = id;
    this.emitChange({ kind: 'layers', layerIds: [id] });
  }

  clearLayer(id: string): boolean {
    const layer = this.getLayer(id);
    if (!layer) return false;
    const tx = this.beginTransaction('Clear layer');
    for (const region of this.layerTileCoords(layer)) {
      tx.touchTile(id, region.tx, region.ty);
      layer.tiles.getTile(region.tx, region.ty)?.clear();
    }
    for (const tile of layer.tiles.tiles.values()) tile.clear();
    return tx.commit('ui', 'pixels');
  }

  mergeDown(id: string): boolean {
    const upperIndex = this.doc.layers.findIndex((l) => l.id === id);
    if (upperIndex <= 0) return false;
    const upper = this.doc.layers[upperIndex];
    const lower = this.doc.layers[upperIndex - 1];
    if (upper.locked || lower.locked) return false;

    const tx = this.beginTransaction('Merge down');
    const lowerBefore = lower.tiles.clone();
    const upperLayer = upper;
    const prevActive = this.doc.activeLayerId;

    // Touch every lower tile that will change
    const allKeys = new Set<string>([...lower.tiles.tiles.keys(), ...upper.tiles.tiles.keys()]);
    for (const key of allKeys) {
      const [txs, tys] = key.split(',');
      tx.touchTile(lower.id, Number(txs), Number(tys));
    }

    mergeTileLayers(lower, upper);

    tx.structuralChange(
      () => {
        // restore lower tiles
        lower.tiles = lowerBefore;
        const i = this.doc.layers.findIndex((l) => l.id === upperLayer.id);
        if (i < 0) this.doc.layers.splice(upperIndex, 0, upperLayer);
        this.doc.activeLayerId = prevActive;
      },
      () => {
        const i = this.doc.layers.findIndex((l) => l.id === upperLayer.id);
        if (i >= 0) this.doc.layers.splice(i, 1);
        this.doc.activeLayerId = lower.id;
      },
    );
    const i = this.doc.layers.findIndex((l) => l.id === upper.id);
    if (i >= 0) this.doc.layers.splice(i, 1);
    this.doc.activeLayerId = lower.id;
    tx.commit('ui', 'layers');
    return true;
  }

  private layerTileCoords(layer: Layer): { tx: number; ty: number }[] {
    return [...layer.tiles.tiles.keys()].map((key) => {
      const [txs, tys] = key.split(',');
      return { tx: Number(txs), ty: Number(tys) };
    });
  }

  // --- Document properties -----------------------------------------------------

  setPaper(paperId: string): void {
    if (this.doc.paperId === paperId) return;
    const prev = this.doc.paperId;
    const tx = this.beginTransaction('Change paper');
    this.doc.paperId = paperId;
    tx.structuralChange(
      () => {
        this.doc.paperId = prev;
      },
      () => {
        this.doc.paperId = paperId;
      },
    );
    tx.commit('ui', 'paper');
  }

  setTitle(title: string): void {
    const trimmed = title.trim() || 'Untitled page';
    if (this.doc.title === trimmed) return;
    this.doc.title = trimmed;
    this.doc.updatedAt = Date.now();
    this.emitChange({ kind: 'document' });
  }

  setSymmetry(symmetry: SymmetrySetting): void {
    const prev = { ...this.doc.symmetry };
    const next = { ...symmetry };
    if (prev.mode === next.mode && prev.segments === next.segments) return;
    const tx = this.beginTransaction('Change symmetry');
    this.doc.symmetry = next;
    tx.structuralChange(
      () => {
        this.doc.symmetry = prev;
      },
      () => {
        this.doc.symmetry = next;
      },
    );
    tx.commit('ui', 'symmetry');
  }

  addGuide(guide: Guide): void {
    const tx = this.beginTransaction('Add guide');
    this.doc.guides.push(guide);
    tx.structuralChange(
      () => {
        this.doc.guides = this.doc.guides.filter((g) => g.id !== guide.id);
      },
      () => {
        if (!this.doc.guides.some((g) => g.id === guide.id)) this.doc.guides.push(guide);
      },
    );
    tx.commit('ui', 'guides');
  }

  updateGuide(id: string, patch: Partial<Guide>): void {
    const idx = this.doc.guides.findIndex((g) => g.id === id);
    if (idx < 0) return;
    const prev = structuredClone(this.doc.guides[idx]);
    const next = { ...structuredClone(this.doc.guides[idx]), ...patch } as Guide;
    const tx = this.beginTransaction('Move guide');
    this.doc.guides[idx] = next;
    tx.structuralChange(
      () => {
        this.doc.guides[idx] = prev;
      },
      () => {
        this.doc.guides[idx] = next;
      },
    );
    tx.commit('ui', 'guides');
  }

  removeGuide(id: string): void {
    const idx = this.doc.guides.findIndex((g) => g.id === id);
    if (idx < 0) return;
    const [removed] = this.doc.guides.splice(idx, 1);
    const tx = this.beginTransaction('Remove guide');
    tx.structuralChange(
      () => {
        this.doc.guides.splice(Math.min(idx, this.doc.guides.length), 0, removed);
      },
      () => {
        this.doc.guides = this.doc.guides.filter((g) => g.id !== removed.id);
      },
    );
    tx.commit('ui', 'guides');
  }

  setPalette(paletteId: string): void {
    if (this.doc.paletteId === paletteId) return;
    this.doc.paletteId = paletteId;
    this.emitChange({ kind: 'document' });
  }

  addRecentColor(hex: string): void {
    const next = [hex, ...this.doc.recentColors.filter((c) => c.toLowerCase() !== hex.toLowerCase())].slice(0, 12);
    if (next.length === this.doc.recentColors.length && next.every((c, i) => c === this.doc.recentColors[i])) {
      return;
    }
    this.doc.recentColors = next;
    this.emitChange({ kind: 'document' });
  }

  // --- History -----------------------------------------------------------------

  undo(): boolean {
    if (this.activeTx) return false;
    const entry = this.history.undo();
    if (!entry) return false;
    this.doc.updatedAt = Date.now();
    this.emitChange({ kind: 'history', label: entry.label, source: 'undo' });
    return true;
  }

  redo(): boolean {
    if (this.activeTx) return false;
    const entry = this.history.redo();
    if (!entry) return false;
    this.doc.updatedAt = Date.now();
    this.emitChange({ kind: 'history', label: entry.label, source: 'redo' });
    return true;
  }
}

/** Composite the upper layer onto the lower one (pixel + blend math), honoring layer opacity. */
export function mergeTileLayers(lower: Layer, upper: Layer): void {
  const keys = new Set<string>([...lower.tiles.tiles.keys(), ...upper.tiles.tiles.keys()]);
  for (const key of keys) {
    const [txs, tys] = key.split(',');
    const tx = Number(txs);
    const ty = Number(tys);
    const upTile = upper.tiles.getTile(tx, ty);
    if (!upTile || upTile.empty || !upper.visible) continue;
    const lowerTile = lower.tiles.getOrCreateTile(tx, ty);
    if (!lowerTile) continue;
    const dst = lowerTile.data;
    const src = upTile.data;
    const opacity = upper.opacity;
    const blend = upper.blendMode;
    for (let i = 0; i < src.length; i += 4) {
      const a = (src[i + 3] / 255) * opacity;
      if (a <= 0) continue;
      // inline blend for performance
      if (blend === 'normal' || dst[i + 3] === 0) {
        const da = dst[i + 3] / 255;
        const ao = a + da * (1 - a);
        if (ao <= 0) continue;
        dst[i] = Math.round((src[i] * a + dst[i] * da * (1 - a)) / ao);
        dst[i + 1] = Math.round((src[i + 1] * a + dst[i + 1] * da * (1 - a)) / ao);
        dst[i + 2] = Math.round((src[i + 2] * a + dst[i + 2] * da * (1 - a)) / ao);
        dst[i + 3] = Math.round(ao * 255);
      } else {
        const sa = a;
        const da = dst[i + 3] / 255;
        const ao = sa + da * (1 - sa);
        for (let c = 0; c < 3; c++) {
          const cb = dst[i + c] / 255;
          const cs = src[i + c] / 255;
          let b: number;
          if (blend === 'multiply') b = cb * cs;
          else if (blend === 'screen') b = cb + cs - cb * cs;
          else if (blend === 'overlay') b = cb <= 0.5 ? 2 * cb * cs : 1 - 2 * (1 - cb) * (1 - cs);
          else if (blend === 'darken') b = Math.min(cb, cs);
          else b = Math.max(cb, cs);
          const co = (1 - da) * sa * cs + da * sa * b + da * (1 - sa) * cb;
          dst[i + c] = Math.round((co / ao) * 255);
        }
        dst[i + 3] = Math.round(ao * 255);
      }
    }
    lowerTile.touch();
  }
  lower.tiles.revision += 1;
}
