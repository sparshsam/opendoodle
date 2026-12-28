import type { ImageCodec } from '../../engine/format/doodle';

function makeCanvas(width: number, height: number): OffscreenCanvas | HTMLCanvasElement {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(width, height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/** Fast canvas-backed PNG codec for the browser. Falls back to the pure codec in tests. */
export const browserImageCodec: ImageCodec = {
  async encode(image) {
    if (typeof document === 'undefined' && typeof OffscreenCanvas === 'undefined') {
      throw new Error('No canvas available');
    }
    const canvas = makeCanvas(image.width, image.height);
    const ctx = canvas.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
    if (!ctx) throw new Error('Could not create drawing context');
    const data = new ImageData(new Uint8ClampedArray(image.data), image.width, image.height);
    ctx.putImageData(data, 0, 0);
    const blob =
      'convertToBlob' in canvas
        ? await canvas.convertToBlob({ type: 'image/png' })
        : await new Promise<Blob>((resolve, reject) => {
            canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG encode failed'))), 'image/png');
          });
    return new Uint8Array(await blob.arrayBuffer());
  },

  async decode(bytes) {
    const blob = new Blob([new Uint8Array(bytes)], { type: 'image/png' });
    const bitmap = await createImageBitmap(blob);
    const width = bitmap.width;
    const height = bitmap.height;
    const canvas = makeCanvas(width, height);
    const ctx = canvas.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
    if (!ctx) {
      bitmap.close?.();
      throw new Error('Could not create drawing context');
    }
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close?.();
    const imageData = ctx.getImageData(0, 0, width, height);
    return { width, height, data: imageData.data };
  },
};
