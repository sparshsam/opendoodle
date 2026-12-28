import { uid } from '../core/ids';
import type { Rect } from '../core/geometry';
import { createLayer, DOCUMENT_FORMAT_VERSION, type DoodleDocument, type Guide, type Layer, type SymmetrySetting } from '../document/document';
import { getPaper, getPaperTexture } from '../content/papers';
import { blendPixel, LAYER_BLEND_MODES, type LayerBlendMode } from '../surface/pixels';
import { TILE_SIZE } from '../surface/tile';
import { TileLayer } from '../surface/tile-layer';
import { decodePng, encodePng, type ImageDataLike } from './png';
import { zipRead, zipWrite, ZipError } from './zip';

export const DOODLE_MIME = 'application/vnd.opendoodle.document';
export const DOODLE_FORMAT = 'opendoodle';
export const DOODLE_EXTENSION = '.doodle';
export const APP_VERSION = '0.1.0';

export interface ImageCodec {
  encode(image: ImageDataLike): Promise<Uint8Array>;
  decode(bytes: Uint8Array): Promise<ImageDataLike>;
}

export const pureImageCodec: ImageCodec = { encode: encodePng, decode: decodePng };

export class DoodleFormatError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'DoodleFormatError';
    this.code = code;
  }
}

export interface SerializedLayer {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  opacity: number;
  blendMode: LayerBlendMode;
  kind: Layer['kind'];
  image?: { x: number; y: number; width: number; height: number };
}

export interface SerializedDocument {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  formatVersion: number;
  canvas: DoodleDocument['canvas'];
  paperId: string;
  activeLayerId: string;
  symmetry: SymmetrySetting;
  guides: Guide[];
  paletteId: string;
  recentColors: string[];
  sketchbookId: string | null;
  layers: SerializedLayer[];
}

export interface DoodleManifest {
  format: typeof DOODLE_FORMAT;
  formatVersion: number;
  app: string;
  appVersion: string;
  document: SerializedDocument;
}

// ---------------------------------------------------------------------------
// Region helpers
// ---------------------------------------------------------------------------

export function readRegion(layer: TileLayer, rect: Rect): ImageDataLike {
  const width = Math.max(0, Math.floor(rect.width));
  const height = Math.max(0, Math.floor(rect.height));
  const data = new Uint8ClampedArray(width * height * 4);
  if (width === 0 || height === 0) return { width, height, data };
  layer.forEachTileInRect(rect, ({ tile, tx, ty }) => {
    const bx = tx * TILE_SIZE;
    const by = ty * TILE_SIZE;
    const startX = Math.max(0, Math.floor(rect.x) - bx);
    const startY = Math.max(0, Math.floor(rect.y) - by);
    const endX = Math.min(TILE_SIZE, Math.ceil(rect.x + width) - bx);
    const endY = Math.min(TILE_SIZE, Math.ceil(rect.y + height) - by);
    for (let ly = startY; ly < endY; ly++) {
      const docY = by + ly;
      if (docY < rect.y || docY >= rect.y + height) continue;
      const outY = docY - Math.floor(rect.y);
      for (let lx = startX; lx < endX; lx++) {
        const docX = bx + lx;
        if (docX < rect.x || docX >= rect.x + width) continue;
        const outX = docX - Math.floor(rect.x);
        const si = (ly * TILE_SIZE + lx) * 4;
        const di = (outY * width + outX) * 4;
        data[di] = tile.data[si];
        data[di + 1] = tile.data[si + 1];
        data[di + 2] = tile.data[si + 2];
        data[di + 3] = tile.data[si + 3];
      }
    }
  });
  return { width, height, data };
}

export function writeRegionToLayer(layer: TileLayer, image: ImageDataLike, originX: number, originY: number): void {
  const touched = new Set<string>();
  for (let y = 0; y < image.height; y++) {
    const docY = originY + y;
    if (!layer.infinite && (docY < 0 || docY >= layer.height)) continue;
    for (let x = 0; x < image.width; x++) {
      const docX = originX + x;
      if (!layer.infinite && (docX < 0 || docX >= layer.width)) continue;
      const si = (y * image.width + x) * 4;
      if (image.data[si + 3] === 0) continue;
      const tx = Math.floor(docX / TILE_SIZE);
      const ty = Math.floor(docY / TILE_SIZE);
      const tile = layer.getOrCreateTile(tx, ty);
      if (!tile) continue;
      const lx = docX - tx * TILE_SIZE;
      const ly = docY - ty * TILE_SIZE;
      const di = (ly * TILE_SIZE + lx) * 4;
      tile.data[di] = image.data[si];
      tile.data[di + 1] = image.data[si + 1];
      tile.data[di + 2] = image.data[si + 2];
      tile.data[di + 3] = image.data[si + 3];
      touched.add(`${tx},${ty}`);
    }
  }
  for (const key of touched) {
    const [txs, tys] = key.split(',');
    const tile = layer.getTile(Number(txs), Number(tys));
    if (tile) {
      tile.recomputeEmpty();
      tile.touch();
    }
  }
  layer.revision += 1;
}

function layerBoundsForExport(layer: Layer): Rect | null {
  const bounds = layer.tiles.contentBounds();
  if (!bounds) return null;
  if (layer.tiles.infinite) return bounds;
  const x = Math.max(0, bounds.x);
  const y = Math.max(0, bounds.y);
  const x2 = Math.min(layer.tiles.width, bounds.x + bounds.width);
  const y2 = Math.min(layer.tiles.height, bounds.y + bounds.height);
  if (x2 <= x || y2 <= y) return null;
  return { x, y, width: x2 - x, height: y2 - y };
}

// ---------------------------------------------------------------------------
// .doodle v1 serialization
// ---------------------------------------------------------------------------

export interface SerializeOptions {
  codec?: ImageCodec;
  appVersion?: string;
  preview?: Uint8Array | null;
  date?: Date;
}

export async function serializeDoodle(doc: DoodleDocument, opts: SerializeOptions = {}): Promise<Uint8Array> {
  const codec = opts.codec ?? pureImageCodec;
  const layersMeta: SerializedLayer[] = [];
  const entries: { name: string; data: Uint8Array; compress?: boolean }[] = [
    { name: 'mimetype', data: new TextEncoder().encode(DOODLE_MIME) },
  ];

  for (const layer of doc.layers) {
    const meta: SerializedLayer = {
      id: layer.id,
      name: layer.name,
      visible: layer.visible,
      locked: layer.locked,
      opacity: layer.opacity,
      blendMode: layer.blendMode,
      kind: layer.kind,
    };
    const bounds = layerBoundsForExport(layer);
    if (bounds) {
      const image = readRegion(layer.tiles, bounds);
      const png = await codec.encode(image);
      entries.push({ name: `layers/${layer.id}.png`, data: png });
      meta.image = { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height };
    }
    layersMeta.push(meta);
  }

  const document: SerializedDocument = {
    id: doc.id,
    title: doc.title,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    formatVersion: DOCUMENT_FORMAT_VERSION,
    canvas: { ...doc.canvas },
    paperId: doc.paperId,
    activeLayerId: doc.activeLayerId,
    symmetry: { ...doc.symmetry },
    guides: structuredClone(doc.guides),
    paletteId: doc.paletteId,
    recentColors: [...doc.recentColors],
    sketchbookId: doc.sketchbookId,
    layers: layersMeta,
  };
  const manifest: DoodleManifest = {
    format: DOODLE_FORMAT,
    formatVersion: DOCUMENT_FORMAT_VERSION,
    app: 'OpenDoodle',
    appVersion: opts.appVersion ?? APP_VERSION,
    document,
  };
  entries.splice(1, 0, {
    name: 'manifest.json',
    data: new TextEncoder().encode(JSON.stringify(manifest, null, 2)),
    compress: true,
  });
  if (opts.preview) entries.push({ name: 'preview.png', data: opts.preview });
  return zipWrite(entries, { date: opts.date });
}

const MIGRATIONS: Record<number, (doc: any) => any> = {
  // Future migrations keyed by the version they upgrade FROM.
};

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function sanitizeGuide(g: any): Guide | null {
  if (!g || typeof g !== 'object') return null;
  if (g.kind === 'ruler') {
    const a = g.a;
    const b = g.b;
    if (!a || !b || !isFiniteNumber(a.x) || !isFiniteNumber(a.y) || !isFiniteNumber(b.x) || !isFiniteNumber(b.y)) {
      return null;
    }
    return { id: typeof g.id === 'string' ? g.id : uid('guide'), kind: 'ruler', a: { x: a.x, y: a.y }, b: { x: b.x, y: b.y } };
  }
  if (g.kind === 'circle') {
    const c = g.center;
    if (!c || !isFiniteNumber(c.x) || !isFiniteNumber(c.y) || !isFiniteNumber(g.rx) || !isFiniteNumber(g.ry)) return null;
    const rx = Math.abs(g.rx);
    const ry = Math.abs(g.ry);
    if (rx < 1 || ry < 1) return null;
    return { id: typeof g.id === 'string' ? g.id : uid('guide'), kind: 'circle', center: { x: c.x, y: c.y }, rx, ry };
  }
  return null;
}

export interface ParseOptions {
  codec?: ImageCodec;
}

export interface ParsedDoodle {
  document: DoodleDocument;
  preview: Uint8Array | null;
  appVersion: string;
}

export function validateManifest(manifest: any): DoodleManifest {
  if (!manifest || typeof manifest !== 'object') {
    throw new DoodleFormatError('invalid-manifest', 'This file is missing its OpenDoodle manifest.');
  }
  if (manifest.format !== DOODLE_FORMAT) {
    throw new DoodleFormatError('not-opendoodle', 'This file is not an OpenDoodle artwork.');
  }
  const version = manifest.formatVersion;
  if (!Number.isInteger(version) || version < 1) {
    throw new DoodleFormatError('invalid-manifest', 'This artwork has an invalid format version.');
  }
  if (version > DOCUMENT_FORMAT_VERSION && !MIGRATIONS[version]) {
    throw new DoodleFormatError(
      'unsupported-version',
      `This artwork was made with a newer version of OpenDoodle (format v${version}). Update OpenDoodle to open it.`,
    );
  }
  let doc = manifest.document;
  if (!doc || typeof doc !== 'object') {
    throw new DoodleFormatError('invalid-document', 'This artwork is missing its document data.');
  }
  let v = version;
  while (v < DOCUMENT_FORMAT_VERSION && MIGRATIONS[v]) {
    doc = MIGRATIONS[v](doc);
    v++;
  }
  if (!doc || typeof doc !== 'object') {
    throw new DoodleFormatError('invalid-document', 'This artwork could not be read.');
  }
  return { ...manifest, formatVersion: DOCUMENT_FORMAT_VERSION, document: doc };
}

/** Parse a `.doodle` archive into a live document. Throws DoodleFormatError with a clear message. */
export async function parseDoodle(bytes: Uint8Array, opts: ParseOptions = {}): Promise<ParsedDoodle> {
  const codec = opts.codec ?? pureImageCodec;
  let entries: Map<string, Uint8Array>;
  try {
    entries = await zipRead(bytes);
  } catch (error) {
    if (error instanceof ZipError) {
      throw new DoodleFormatError('invalid-zip', `This artwork file is damaged or incomplete (${error.message}).`);
    }
    throw new DoodleFormatError('invalid-zip', 'This artwork file is not a valid OpenDoodle archive.');
  }
  const manifestBytes = entries.get('manifest.json');
  if (!manifestBytes) {
    throw new DoodleFormatError('invalid-manifest', 'This artwork file is missing its manifest.');
  }
  let manifest: any;
  try {
    manifest = JSON.parse(new TextDecoder().decode(manifestBytes));
  } catch {
    throw new DoodleFormatError('invalid-manifest', 'This artwork file has a damaged manifest.');
  }
  const valid = validateManifest(manifest);
  const d = valid.document as SerializedDocument;

  const width = d.canvas?.width;
  const height = d.canvas?.height;
  const kind = d.canvas?.kind === 'infinite' ? 'infinite' : 'fixed';
  if (!isFiniteNumber(width) || !isFiniteNumber(height) || width < 1 || height < 1 || width > 16384 || height > 16384) {
    throw new DoodleFormatError('invalid-document', 'This artwork has an invalid canvas size.');
  }
  if (!Array.isArray(d.layers) || d.layers.length === 0 || d.layers.length > 128) {
    throw new DoodleFormatError('invalid-document', 'This artwork has no readable layers.');
  }

  const validBlends = new Set(LAYER_BLEND_MODES.map((m) => m.id));
  const layers: Layer[] = [];
  const seenIds = new Set<string>();
  for (const raw of d.layers) {
    if (!raw || typeof raw !== 'object') {
      throw new DoodleFormatError('invalid-document', 'This artwork contains an invalid layer.');
    }
    const id = typeof raw.id === 'string' && raw.id && !seenIds.has(raw.id) ? raw.id : uid('layer');
    seenIds.add(id);
    const layer = createLayer({
      id,
      name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.slice(0, 120) : 'Layer',
      kind: raw.kind === 'lineart' ? 'lineart' : 'paint',
      width,
      height,
      infinite: kind === 'infinite',
    });
    layer.visible = raw.visible !== false;
    layer.locked = raw.locked === true;
    layer.opacity = isFiniteNumber(raw.opacity) ? Math.max(0, Math.min(1, raw.opacity)) : 1;
    layer.blendMode = validBlends.has(raw.blendMode) ? raw.blendMode : 'normal';

    const entryName = `layers/${raw.id}.png`;
    const imageMeta = raw.image;
    const pngBytes = typeof raw.id === 'string' ? entries.get(entryName) : undefined;
    if (pngBytes && imageMeta && isFiniteNumber(imageMeta.x) && isFiniteNumber(imageMeta.y)) {
      let image: ImageDataLike;
      try {
        image = await codec.decode(pngBytes);
      } catch (error) {
        throw new DoodleFormatError(
          'corrupt-layer',
          `The pixels for layer “${layer.name}” could not be read (${error instanceof Error ? error.message : 'unknown error'}).`,
        );
      }
      writeRegionToLayer(layer.tiles, image, Math.floor(imageMeta.x), Math.floor(imageMeta.y));
    }
    layers.push(layer);
  }

  const activeOk = layers.some((l) => l.id === d.activeLayerId);
  const paper = getPaper(typeof d.paperId === 'string' ? d.paperId : 'warm-cream');
  const symmetryMode = d.symmetry?.mode;
  const symmetry: SymmetrySetting = {
    mode: symmetryMode === 'vertical' || symmetryMode === 'horizontal' || symmetryMode === 'radial' ? symmetryMode : 'off',
    segments: isFiniteNumber(d.symmetry?.segments) ? Math.max(2, Math.min(12, Math.round(d.symmetry.segments))) : 6,
  };
  const guides: Guide[] = Array.isArray(d.guides)
    ? d.guides.map(sanitizeGuide).filter((g: Guide | null): g is Guide => g !== null)
    : [];

  const document: DoodleDocument = {
    id: typeof d.id === 'string' && d.id ? d.id : uid('doc'),
    title: typeof d.title === 'string' && d.title.trim() ? d.title.slice(0, 200) : 'Untitled page',
    createdAt: isFiniteNumber(d.createdAt) ? d.createdAt : Date.now(),
    updatedAt: isFiniteNumber(d.updatedAt) ? d.updatedAt : Date.now(),
    formatVersion: DOCUMENT_FORMAT_VERSION,
    canvas: { width: Math.floor(width), height: Math.floor(height), kind },
    paperId: paper.id,
    layers,
    activeLayerId: activeOk ? d.activeLayerId : layers[layers.length - 1].id,
    symmetry,
    guides,
    paletteId: typeof d.paletteId === 'string' ? d.paletteId : 'graphite-ink',
    recentColors: Array.isArray(d.recentColors)
      ? d.recentColors.filter((c: unknown): c is string => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)).slice(0, 12)
      : [],
    sketchbookId: typeof d.sketchbookId === 'string' ? d.sketchbookId : null,
  };
  return {
    document,
    preview: entries.get('preview.png') ?? null,
    appVersion: typeof valid.appVersion === 'string' ? valid.appVersion : 'unknown',
  };
}

// ---------------------------------------------------------------------------
// Flatten / export
// ---------------------------------------------------------------------------

export interface FlattenOptions {
  includePaper?: boolean;
  /** Optional background colour drawn instead of paper. */
  background?: { r: number; g: number; b: number } | null;
}

export function flattenDocument(doc: DoodleDocument, opts: FlattenOptions = {}): ImageDataLike {
  const visibleLayers = doc.layers.filter((l) => l.visible);
  let rect: Rect;
  if (doc.canvas.kind === 'infinite') {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const l of visibleLayers) {
      const b = l.tiles.contentBounds();
      if (!b) continue;
      minX = Math.min(minX, b.x);
      minY = Math.min(minY, b.y);
      maxX = Math.max(maxX, b.x + b.width);
      maxY = Math.max(maxY, b.y + b.height);
    }
    if (!isFinite(minX)) {
      rect = { x: 0, y: 0, width: doc.canvas.width, height: doc.canvas.height };
    } else {
      const pad = 24;
      rect = { x: Math.floor(minX) - pad, y: Math.floor(minY) - pad, width: Math.ceil(maxX - minX) + pad * 2, height: Math.ceil(maxY - minY) + pad * 2 };
    }
  } else {
    rect = { x: 0, y: 0, width: doc.canvas.width, height: doc.canvas.height };
  }
  const width = Math.min(16384, Math.max(1, rect.width));
  const height = Math.min(16384, Math.max(1, rect.height));
  const data = new Uint8ClampedArray(width * height * 4);
  const includePaper = opts.includePaper !== false;

  if (opts.background) {
    const bg = opts.background;
    for (let i = 0; i < data.length; i += 4) {
      data[i] = bg.r;
      data[i + 1] = bg.g;
      data[i + 2] = bg.b;
      data[i + 3] = 255;
    }
  } else if (includePaper) {
    const paper = getPaper(doc.paperId);
    const tex = getPaperTexture(paper).image;
    const ts = tex.width;
    for (let y = 0; y < height; y++) {
      const ty = (((rect.y + y) % ts) + ts) % ts;
      for (let x = 0; x < width; x++) {
        const tx = (((rect.x + x) % ts) + ts) % ts;
        const si = (ty * ts + tx) * 4;
        const di = (y * width + x) * 4;
        data[di] = tex.data[si];
        data[di + 1] = tex.data[si + 1];
        data[di + 2] = tex.data[si + 2];
        data[di + 3] = 255;
      }
    }
  }

  for (const layer of visibleLayers) {
    if (layer.opacity <= 0) continue;
    layer.tiles.forEachTile(({ tile, tx, ty, x1, y1 }) => {
      const bx = tx * TILE_SIZE;
      const by = ty * TILE_SIZE;
      for (let ly = 0; ly < y1; ly++) {
        const docY = by + ly;
        const oy = docY - rect.y;
        if (oy < 0 || oy >= height) continue;
        for (let lx = 0; lx < x1; lx++) {
          const docX = bx + lx;
          const ox = docX - rect.x;
          if (ox < 0 || ox >= width) continue;
          const si = (ly * TILE_SIZE + lx) * 4;
          const a = tile.data[si + 3];
          if (a === 0) continue;
          blendPixel(
            data,
            (oy * width + ox) * 4,
            tile.data[si],
            tile.data[si + 1],
            tile.data[si + 2],
            (a / 255) * layer.opacity,
            layer.blendMode,
          );
        }
      }
    });
  }
  return { width, height, data };
}

export async function exportPngBytes(doc: DoodleDocument, opts: FlattenOptions & { codec?: ImageCodec } = {}): Promise<Uint8Array> {
  const codec = opts.codec ?? pureImageCodec;
  const flat = flattenDocument(doc, opts);
  return codec.encode(flat);
}

/** Downscale a flattened image to fit within maxSize (box-averaged) and encode as PNG. */
export function downscaleImage(image: ImageDataLike, maxSize: number): ImageDataLike {
  const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
  const outW = Math.max(1, Math.round(image.width * scale));
  const outH = Math.max(1, Math.round(image.height * scale));
  if (scale === 1) return image;
  const out = new Uint8ClampedArray(outW * outH * 4);
  const sx = image.width / outW;
  const sy = image.height / outH;
  for (let y = 0; y < outH; y++) {
    const y0 = Math.floor(y * sy);
    const y1 = Math.min(image.height, Math.max(y0 + 1, Math.floor((y + 1) * sy)));
    for (let x = 0; x < outW; x++) {
      const x0 = Math.floor(x * sx);
      const x1 = Math.min(image.width, Math.max(x0 + 1, Math.floor((x + 1) * sx)));
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      let n = 0;
      for (let yy = y0; yy < y1; yy++) {
        for (let xx = x0; xx < x1; xx++) {
          const i = (yy * image.width + xx) * 4;
          const pa = image.data[i + 3] / 255;
          r += image.data[i] * pa;
          g += image.data[i + 1] * pa;
          b += image.data[i + 2] * pa;
          a += pa;
          n++;
        }
      }
      const di = (y * outW + x) * 4;
      if (a > 0) {
        out[di] = Math.round(r / a);
        out[di + 1] = Math.round(g / a);
        out[di + 2] = Math.round(b / a);
        out[di + 3] = Math.round((a / n) * 255);
      }
    }
  }
  return { width: outW, height: outH, data: out };
}

export async function renderThumbnail(doc: DoodleDocument, maxSize = 320, codec: ImageCodec = pureImageCodec): Promise<Uint8Array> {
  const flat = flattenDocument(doc, { includePaper: true });
  const thumb = downscaleImage(flat, maxSize);
  return codec.encode(thumb);
}
