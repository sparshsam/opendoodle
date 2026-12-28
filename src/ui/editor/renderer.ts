import { hexToRgb } from '../../engine/core/color';
import { getPaper, getPaperTexture } from '../../engine/content/papers';
import { shapePoints } from '../../engine/tools/shapes';
import { transformPoint, type PixelBuffer } from '../../engine/tools/selection';
import { TILE_SIZE, type Tile } from '../../engine/surface/tile';
import type { DoodleDocument } from '../../engine/document/document';
import { floatingHandles, type EditorController } from './editor-controller';
import { docToScreen, type Viewport } from './viewport';

const ACCENT = '#cc4b2a';
const DARK_HALO = 'rgba(0, 0, 0, 0.55)';

interface TileSurface {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  version: number;
}

interface VisibleRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

function visibleDocRect(vp: Viewport): VisibleRect {
  return {
    x: -vp.offsetX / vp.scale - 4,
    y: -vp.offsetY / vp.scale - 4,
    width: vp.width / vp.scale + 8,
    height: vp.height / vp.scale + 8,
  };
}

function overlaps(a: VisibleRect, b: VisibleRect): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

/**
 * Canvas 2D display adapter: composites paper + layer tiles under the viewport transform and
 * draws live UI overlays (guides, symmetry, selections, shape previews, brush cursor).
 */
export class CanvasRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private controller: EditorController | null = null;
  private tileSurfaces = new Map<Tile, TileSurface>();
  private paperCanvases = new Map<string, HTMLCanvasElement>();
  private paperPatterns = new Map<string, CanvasPattern | null>();
  private floatCanvas: HTMLCanvasElement | null = null;
  private floatBufferRef: PixelBuffer | null = null;
  private raf = 0;
  private disposed = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  attach(controller: EditorController): void {
    this.controller = controller;
    this.invalidate();
  }

  resize(width: number, height: number, dpr: number): void {
    const w = Math.max(1, Math.round(width * dpr));
    const h = Math.max(1, Math.round(height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
  }

  invalidate(): void {
    if (this.disposed || this.raf) return;
    this.raf = requestAnimationFrame(() => {
      this.raf = 0;
      this.draw();
    });
  }

  destroy(): void {
    this.disposed = true;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.tileSurfaces.clear();
    this.paperCanvases.clear();
    this.paperPatterns.clear();
    this.floatCanvas = null;
    this.floatBufferRef = null;
  }

  private getPaperPattern(paperId: string, ctx: CanvasRenderingContext2D): CanvasPattern | null {
    if (this.paperPatterns.has(paperId)) return this.paperPatterns.get(paperId) ?? null;
    const paper = getPaper(paperId);
    const tex = getPaperTexture(paper).image;
    let canvas = this.paperCanvases.get(paperId);
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.width = tex.width;
      canvas.height = tex.height;
      const c = canvas.getContext('2d');
      if (!c) return null;
      const img = new ImageData(new Uint8ClampedArray(tex.data), tex.width, tex.height);
      c.putImageData(img, 0, 0);
      this.paperCanvases.set(paperId, canvas);
    }
    const pattern = ctx.createPattern(canvas, 'repeat');
    this.paperPatterns.set(paperId, pattern);
    return pattern;
  }

  private syncTile(tile: Tile): TileSurface | null {
    let cached = this.tileSurfaces.get(tile);
    if (!cached) {
      const canvas = document.createElement('canvas');
      canvas.width = TILE_SIZE;
      canvas.height = TILE_SIZE;
      const c = canvas.getContext('2d');
      if (!c) return null;
      cached = { canvas, ctx: c, version: -1 };
      this.tileSurfaces.set(tile, cached);
    }
    if (cached.version !== tile.version) {
      const img = new ImageData(tile.data as unknown as Uint8ClampedArray<ArrayBuffer>, TILE_SIZE, TILE_SIZE);
      cached.ctx.putImageData(img, 0, 0);
      cached.version = tile.version;
    }
    return cached;
  }

  private getFloatCanvas(buffer: PixelBuffer): HTMLCanvasElement | null {
    if (this.floatBufferRef === buffer && this.floatCanvas) return this.floatCanvas;
    const canvas = document.createElement('canvas');
    canvas.width = buffer.width;
    canvas.height = buffer.height;
    const c = canvas.getContext('2d');
    if (!c) return null;
    const img = new ImageData(new Uint8ClampedArray(buffer.data), buffer.width, buffer.height);
    c.putImageData(img, 0, 0);
    this.floatCanvas = canvas;
    this.floatBufferRef = buffer;
    return canvas;
  }

  draw(): void {
    const ctx = this.ctx;
    const controller = this.controller;
    if (!ctx || !controller) return;
    const vp = controller.viewport;
    const doc = controller.doc;
    const dpr = vp.dpr || 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (vp.width <= 0 || vp.height <= 0) return;

    const visible = visibleDocRect(vp);
    const k = vp.scale * dpr;
    ctx.setTransform(k, 0, 0, k, vp.offsetX * dpr, vp.offsetY * dpr);

    // Paper
    const pattern = this.getPaperPattern(doc.paperId, ctx);
    if (pattern) {
      ctx.fillStyle = pattern;
      if (doc.canvas.kind === 'infinite') {
        ctx.fillRect(visible.x, visible.y, visible.width, visible.height);
      } else {
        ctx.fillRect(0, 0, doc.canvas.width, doc.canvas.height);
        ctx.save();
        ctx.strokeStyle = 'rgba(128,128,128,0.35)';
        ctx.lineWidth = 1 / vp.scale;
        ctx.strokeRect(0, 0, doc.canvas.width, doc.canvas.height);
        ctx.restore();
      }
    }

    // Layers
    ctx.save();
    if (doc.canvas.kind !== 'infinite') {
      ctx.beginPath();
      ctx.rect(0, 0, doc.canvas.width, doc.canvas.height);
      ctx.clip();
    }
    ctx.imageSmoothingEnabled = false;
    for (const layer of doc.layers) {
      if (!layer.visible || layer.opacity <= 0) continue;
      ctx.save();
      ctx.globalAlpha = layer.opacity;
      ctx.globalCompositeOperation = (
        layer.blendMode === 'normal' ? 'source-over' : layer.blendMode
      ) as GlobalCompositeOperation;
      for (const [key, tile] of layer.tiles.tiles) {
        if (tile.empty) continue;
        const [kx, ky] = key.split(',');
        const tx = Number(kx);
        const ty = Number(ky);
        const rect = { x: tx * TILE_SIZE, y: ty * TILE_SIZE, width: TILE_SIZE, height: TILE_SIZE };
        if (!overlaps(rect, visible)) continue;
        const surface = this.syncTile(tile);
        if (surface) ctx.drawImage(surface.canvas, rect.x, rect.y, TILE_SIZE, TILE_SIZE);
      }
      ctx.restore();
    }
    ctx.restore();

    this.drawOverlays(ctx, controller);
    this.prune(controller.doc);
  }

  private prune(doc: DoodleDocument): void {
    if (this.tileSurfaces.size <= 640) return;
    const live = new Set<Tile>();
    for (const layer of doc.layers) for (const tile of layer.tiles.tiles.values()) live.add(tile);
    for (const tile of [...this.tileSurfaces.keys()]) {
      if (!live.has(tile)) this.tileSurfaces.delete(tile);
    }
  }

  private drawOverlays(ctx: CanvasRenderingContext2D, controller: EditorController): void {
    const vp = controller.viewport;
    const doc = controller.doc;
    const dpr = vp.dpr || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const S = (x: number, y: number) => docToScreen(vp, x, y);

    // --- Guides ---------------------------------------------------------------
    for (const guide of doc.guides) {
      ctx.save();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = DARK_HALO;
      if (guide.kind === 'ruler') {
        const a = S(guide.a.x, guide.a.y);
        const b = S(guide.b.x, guide.b.y);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = ACCENT;
        ctx.stroke();
        for (const p of [a, b]) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff';
          ctx.fill();
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = ACCENT;
          ctx.stroke();
        }
      } else {
        const c = S(guide.center.x, guide.center.y);
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, guide.rx * vp.scale, guide.ry * vp.scale, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = ACCENT;
        ctx.setLineDash([6, 4]);
        ctx.stroke();
      }
      ctx.restore();
    }

    // --- Symmetry ---------------------------------------------------------------
    const sym = doc.symmetry;
    if (sym.mode !== 'off') {
      const cx = doc.canvas.width / 2;
      const cy = doc.canvas.height / 2;
      const c = S(cx, cy);
      const reach = (Math.max(doc.canvas.width, doc.canvas.height) / 2) * vp.scale + 40;
      ctx.save();
      ctx.strokeStyle = ACCENT;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      if (sym.mode === 'vertical') {
        ctx.moveTo(c.x, c.y - reach);
        ctx.lineTo(c.x, c.y + reach);
      } else if (sym.mode === 'horizontal') {
        ctx.moveTo(c.x - reach, c.y);
        ctx.lineTo(c.x + reach, c.y);
      } else {
        const n = Math.max(2, Math.min(12, sym.segments));
        for (let i = 0; i < n; i++) {
          const a = (i * Math.PI * 2) / n;
          ctx.moveTo(c.x, c.y);
          ctx.lineTo(c.x + Math.cos(a) * reach, c.y + Math.sin(a) * reach);
        }
      }
      ctx.stroke();
      ctx.restore();
    }

    // --- Selection outline (not floating) -----------------------------------------
    if (controller.selection && !controller.floating) {
      ctx.save();
      ctx.lineWidth = 3;
      ctx.strokeStyle = DARK_HALO;
      const drawPath = () => {
        ctx.beginPath();
        if (controller.lassoOutline && controller.lassoOutline.length >= 3) {
          const pts = controller.lassoOutline;
          const first = S(pts[0].x, pts[0].y);
          ctx.moveTo(first.x, first.y);
          for (let i = 1; i < pts.length; i++) {
            const p = S(pts[i].x, pts[i].y);
            ctx.lineTo(p.x, p.y);
          }
          ctx.closePath();
        } else {
          const sel = controller.selection!;
          const tl = S(sel.x, sel.y);
          const br = S(sel.x + sel.width, sel.y + sel.height);
          ctx.rect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);
        }
      };
      drawPath();
      ctx.stroke();
      ctx.setLineDash([7, 5]);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = ACCENT;
      ctx.stroke();
      ctx.restore();
    }

    // --- Floating selection preview + handles ---------------------------------------
    if (controller.floating) {
      const f = controller.floating;
      const t = f.transform;
      const handles = floatingHandles(f, 30 / vp.scale);
      const centerS = S(handles.center.x, handles.center.y);
      const floatCanvas = this.getFloatCanvas(f.buffer);
      if (floatCanvas) {
        ctx.save();
        ctx.translate(centerS.x, centerS.y);
        ctx.rotate(t.rotation);
        ctx.scale(
          t.scaleX * (t.flipX ? -1 : 1) * vp.scale,
          t.scaleY * (t.flipY ? -1 : 1) * vp.scale,
        );
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(floatCanvas, -f.buffer.width / 2, -f.buffer.height / 2);
        ctx.restore();
      }
      const corners = handles.corners.map((c) => S(c.x, c.y));
      const rotateS = S(handles.rotate.x, handles.rotate.y);
      const topS = S(handles.topCenter.x, handles.topCenter.y);
      ctx.save();
      ctx.beginPath();
      corners.forEach((c, i) => (i === 0 ? ctx.moveTo(c.x, c.y) : ctx.lineTo(c.x, c.y)));
      ctx.closePath();
      ctx.lineWidth = 3;
      ctx.strokeStyle = DARK_HALO;
      ctx.stroke();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = ACCENT;
      ctx.setLineDash([7, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
      // rotate handle
      ctx.beginPath();
      ctx.moveTo(topS.x, topS.y);
      ctx.lineTo(rotateS.x, rotateS.y);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = ACCENT;
      ctx.stroke();
      for (const c of [...corners, rotateS]) {
        ctx.beginPath();
        ctx.arc(c.x, c.y, 6, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = ACCENT;
        ctx.stroke();
      }
      ctx.restore();
    }

    // --- Shape preview ----------------------------------------------------------------
    if (controller.shapePreview) {
      const { start, end } = controller.shapePreview;
      const pts = shapePoints({
        type: controller.shapeType,
        start,
        end,
        sides: controller.shapeSides,
      }).map((p) => S(p.x, p.y));
      ctx.save();
      ctx.beginPath();
      pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      if (controller.shapeType !== 'line') ctx.closePath();
      if (controller.shapeFill && controller.shapeType !== 'line') {
        const rgb = hexToRgb(controller.currentColor());
        ctx.fillStyle = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.35)`;
        ctx.fill();
      }
      ctx.lineWidth = 3;
      ctx.strokeStyle = DARK_HALO;
      ctx.stroke();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = ACCENT;
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.restore();
    }

    // --- Selection drag preview -------------------------------------------------------
    if (controller.selectPreview) {
      const p = controller.selectPreview;
      ctx.save();
      ctx.strokeStyle = ACCENT;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      if (p.mode === 'rect') {
        const a = S(p.start.x, p.start.y);
        const b = S(p.end.x, p.end.y);
        ctx.rect(a.x, a.y, b.x - a.x, b.y - a.y);
      } else {
        p.points.forEach((pt, i) => {
          const s = S(pt.x, pt.y);
          if (i === 0) ctx.moveTo(s.x, s.y);
          else ctx.lineTo(s.x, s.y);
        });
        const last = S(p.end.x, p.end.y);
        ctx.lineTo(last.x, last.y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // --- New guide preview (ruler / stencil) ---------------------------------------------
    if (controller.guidePreview) {
      const gp = controller.guidePreview;
      const a = S(gp.start.x, gp.start.y);
      const b = S(gp.end.x, gp.end.y);
      ctx.save();
      ctx.strokeStyle = ACCENT;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      if (gp.kind === 'ruler') {
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      } else {
        ctx.ellipse((a.x + b.x) / 2, (a.y + b.y) / 2, Math.abs(b.x - a.x) / 2, Math.abs(b.y - a.y) / 2, 0, 0, Math.PI * 2);
      }
      ctx.stroke();
      ctx.restore();
    }

    // --- Brush cursor ring ---------------------------------------------------------------
    if (controller.hover && controller.tool === 'draw') {
      const p = S(controller.hover.x, controller.hover.y);
      const size = controller.currentSettings().size ?? 4;
      const radius = Math.max(2, (size / 2) * vp.scale);
      if (radius > 1.5 && radius < Math.max(vp.width, vp.height)) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = DARK_HALO;
        ctx.stroke();
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.stroke();
        ctx.restore();
      }
    }
    // keep transform helper import used for future overlays
    void transformPoint;
  }
}
