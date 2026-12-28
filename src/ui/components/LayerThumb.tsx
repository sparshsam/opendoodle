import { useEffect, useRef } from 'react';
import { TILE_SIZE } from '../../engine/surface/tile';
import type { EditorController } from '../editor/editor-controller';

/** Small preview of one layer's pixels. */
export function LayerThumb({
  controller,
  layerId,
  revision,
}: {
  controller: EditorController;
  layerId: string;
  revision: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const layer = controller.getLayer(layerId);
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    if (!layer) return;
    const doc = controller.doc;
    let originX = 0;
    let originY = 0;
    let docW = doc.canvas.width;
    let docH = doc.canvas.height;
    if (doc.canvas.kind === 'infinite') {
      const b = layer.tiles.contentBounds();
      if (!b) return;
      originX = b.x;
      originY = b.y;
      docW = b.width;
      docH = b.height;
    }
    const scale = Math.min(W / docW, H / docH);
    const offX = (W - docW * scale) / 2;
    const offY = (H - docH * scale) / 2;
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillRect(0, 0, W, H);
    const tileCanvas = document.createElement('canvas');
    tileCanvas.width = TILE_SIZE;
    tileCanvas.height = TILE_SIZE;
    const tctx = tileCanvas.getContext('2d');
    if (!tctx) return;
    ctx.imageSmoothingEnabled = true;
    for (const [key, tile] of layer.tiles.tiles) {
      if (tile.empty) continue;
      const [kx, ky] = key.split(',');
      const tx = Number(kx);
      const ty = Number(ky);
      tctx.clearRect(0, 0, TILE_SIZE, TILE_SIZE);
      tctx.putImageData(new ImageData(tile.data as unknown as Uint8ClampedArray<ArrayBuffer>, TILE_SIZE, TILE_SIZE), 0, 0);
      const dx = offX + (tx * TILE_SIZE - originX) * scale;
      const dy = offY + (ty * TILE_SIZE - originY) * scale;
      ctx.drawImage(tileCanvas, dx, dy, TILE_SIZE * scale, TILE_SIZE * scale);
    }
  }, [controller, layerId, revision]);

  return <canvas ref={ref} className="layer-thumb" width={56} height={42} aria-hidden="true" />;
}
