import { uid } from '../core/ids';
import type { Vec2 } from '../core/geometry';
import type { LayerBlendMode } from '../surface/pixels';
import { TileLayer } from '../surface/tile-layer';
import { DEFAULT_PAPER_ID } from '../content/papers';

export const DOCUMENT_FORMAT_VERSION = 1;

export type LayerKind = 'paint' | 'lineart';

export interface Layer {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  /** 0–1 */
  opacity: number;
  blendMode: LayerBlendMode;
  kind: LayerKind;
  tiles: TileLayer;
}

export interface SymmetrySetting {
  mode: 'off' | 'vertical' | 'horizontal' | 'radial';
  /** Radial segment count (2–12). */
  segments: number;
}

export type Guide =
  | { id: string; kind: 'ruler'; a: Vec2; b: Vec2 }
  | { id: string; kind: 'circle'; center: Vec2; rx: number; ry: number };

export interface DoodleDocument {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  formatVersion: typeof DOCUMENT_FORMAT_VERSION;
  canvas: {
    width: number;
    height: number;
    kind: 'fixed' | 'infinite';
  };
  paperId: string;
  layers: Layer[];
  activeLayerId: string;
  symmetry: SymmetrySetting;
  guides: Guide[];
  paletteId: string;
  recentColors: string[];
  sketchbookId: string | null;
  /** Derived preview data URL — never a source of truth. */
  thumb?: string;
}

export interface CreateDocumentOptions {
  id?: string;
  title?: string;
  paperId?: string;
  width?: number;
  height?: number;
  kind?: 'fixed' | 'infinite';
  sketchbookId?: string | null;
  paletteId?: string;
  now?: number;
}

export function createLayer(opts: Partial<Pick<Layer, 'id' | 'name' | 'kind'>> & { width: number; height: number; infinite: boolean }): Layer {
  return {
    id: opts.id ?? uid('layer'),
    name: opts.name ?? 'Layer 1',
    visible: true,
    locked: false,
    opacity: 1,
    blendMode: 'normal',
    kind: opts.kind ?? 'paint',
    tiles: new TileLayer(opts.width, opts.height, opts.infinite),
  };
}

export function createDocument(opts: CreateDocumentOptions = {}): DoodleDocument {
  const now = opts.now ?? Date.now();
  const width = opts.width ?? 1600;
  const height = opts.height ?? 1200;
  const kind = opts.kind ?? 'fixed';
  const layer = createLayer({ name: 'Layer 1', width, height, infinite: kind === 'infinite' });
  return {
    id: opts.id ?? uid('doc'),
    title: opts.title ?? 'Untitled page',
    createdAt: now,
    updatedAt: now,
    formatVersion: DOCUMENT_FORMAT_VERSION,
    canvas: { width, height, kind },
    paperId: opts.paperId ?? DEFAULT_PAPER_ID,
    layers: [layer],
    activeLayerId: layer.id,
    symmetry: { mode: 'off', segments: 6 },
    guides: [],
    paletteId: opts.paletteId ?? 'graphite-ink',
    recentColors: [],
    sketchbookId: opts.sketchbookId ?? null,
  };
}

export function getActiveLayer(doc: DoodleDocument): Layer | null {
  return doc.layers.find((l) => l.id === doc.activeLayerId) ?? doc.layers[doc.layers.length - 1] ?? null;
}

export function cloneDocumentMeta(doc: DoodleDocument): Omit<DoodleDocument, 'layers'> & { layers: Omit<Layer, 'tiles'>[] } {
  return {
    ...doc,
    layers: doc.layers.map(({ tiles: _tiles, ...meta }) => meta),
  };
}
