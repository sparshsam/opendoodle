import { createDocument, DOCUMENT_FORMAT_VERSION, type DoodleDocument } from '../../engine/document/document';
import { writeRegionToLayer } from '../../engine/format/doodle';
import type { ImageDataLike } from '../../engine/format/png';
import type { ColoringSheet } from '../../engine/content/sheet-art';
import { TileLayer } from '../../engine/surface/tile-layer';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('The image could not be loaded.'));
    img.src = src;
  });
}

/** Rasterise an SVG string into RGBA pixels at the given canvas size (transparent background). */
export async function rasterizeSvg(svg: string, width: number, height: number): Promise<ImageDataLike> {
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  try {
    const img = await loadImage(url);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas is not available.');
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    const data = ctx.getImageData(0, 0, width, height);
    return { width, height, data: data.data };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export const COLORING_PAGE_WIDTH = 1200;
export const COLORING_PAGE_HEIGHT = 1500;

/** Build a ready-to-color document: a locked line-art layer above an active color layer. */
export async function createColoringDocument(
  sheet: ColoringSheet,
  opts: { sketchbookId: string | null },
): Promise<DoodleDocument> {
  const doc = createDocument({
    title: sheet.title,
    width: COLORING_PAGE_WIDTH,
    height: COLORING_PAGE_HEIGHT,
    paperId: 'pure-white',
    paletteId: sheet.paletteId,
    sketchbookId: opts.sketchbookId,
  });
  const colorLayer = doc.layers[0];
  colorLayer.name = 'Color';
  const lineArt = {
    id: `${doc.id}_lineart`,
    name: 'Line art',
    visible: true,
    locked: true,
    opacity: 1,
    blendMode: 'normal' as const,
    kind: 'lineart' as const,
    tiles: new TileLayer(COLORING_PAGE_WIDTH, COLORING_PAGE_HEIGHT, false),
  };
  const image = await rasterizeSvg(sheet.svg, COLORING_PAGE_WIDTH, COLORING_PAGE_HEIGHT);
  writeRegionToLayer(lineArt.tiles, image, 0, 0);
  doc.layers.push(lineArt);
  doc.activeLayerId = colorLayer.id;
  return doc;
}

/** Create a new document from an imported image file (PNG, JPEG, WebP or SVG). */
export async function createDocumentFromImageFile(
  file: File,
  opts: { sketchbookId: string | null; maxSize?: number },
): Promise<DoodleDocument> {
  const maxSize = opts.maxSize ?? 2048;
  let width: number;
  let height: number;
  let image: ImageDataLike;

  if (file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg')) {
    const text = await file.text();
    // Try to read explicit width/height, else use the standard page size
    const wMatch = /<svg[^>]*\swidth="(\d+(?:\.\d+)?)/.exec(text);
    const hMatch = /<svg[^>]*\sheight="(\d+(?:\.\d+)?)/.exec(text);
    let w = wMatch ? Number(wMatch[1]) : COLORING_PAGE_WIDTH;
    let h = hMatch ? Number(hMatch[1]) : COLORING_PAGE_HEIGHT;
    if (!w || !h) {
      w = COLORING_PAGE_WIDTH;
      h = COLORING_PAGE_HEIGHT;
    }
    const scale = Math.min(1, maxSize / Math.max(w, h));
    width = Math.max(1, Math.round(w * scale));
    height = Math.max(1, Math.round(h * scale));
    image = await rasterizeSvg(text, width, height);
  } else {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
    width = Math.max(1, Math.round(bitmap.width * scale));
    height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas is not available.');
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close?.();
    const data = ctx.getImageData(0, 0, width, height);
    image = { width, height, data: data.data };
  }

  const doc = createDocument({
    title: file.name.replace(/\.[^.]+$/, '').slice(0, 80) || 'Imported image',
    width,
    height,
    paperId: 'pure-white',
    sketchbookId: opts.sketchbookId,
  });
  const layer = doc.layers[0];
  layer.name = 'Imported image';
  writeRegionToLayer(layer.tiles, image, 0, 0);
  doc.formatVersion = DOCUMENT_FORMAT_VERSION;
  return doc;
}
