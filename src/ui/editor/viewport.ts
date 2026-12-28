export interface Viewport {
  scale: number;
  offsetX: number;
  offsetY: number;
  /** Stage size in CSS pixels. */
  width: number;
  height: number;
  dpr: number;
}

export const MIN_SCALE = 0.04;
export const MAX_SCALE = 16;

export function docToScreen(vp: Viewport, x: number, y: number): { x: number; y: number } {
  return { x: x * vp.scale + vp.offsetX, y: y * vp.scale + vp.offsetY };
}

export function screenToDoc(vp: Viewport, x: number, y: number): { x: number; y: number } {
  return { x: (x - vp.offsetX) / vp.scale, y: (y - vp.offsetY) / vp.scale };
}

export function clampScale(scale: number): number {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
}

export interface FitOptions {
  padTop?: number;
  padBottom?: number;
  padSide?: number;
  maxScale?: number;
}

/** Fit a document into the stage between chrome paddings, centred. */
export function fitViewport(
  docWidth: number,
  docHeight: number,
  stageWidth: number,
  stageHeight: number,
  opts: FitOptions = {},
): { scale: number; offsetX: number; offsetY: number } {
  const padSide = opts.padSide ?? (stageWidth < 640 ? 12 : 64);
  const padTop = opts.padTop ?? (stageWidth < 640 ? 56 : 72);
  const padBottom = opts.padBottom ?? (stageWidth < 640 ? 124 : 116);
  const availW = Math.max(40, stageWidth - padSide * 2);
  const availH = Math.max(40, stageHeight - padTop - padBottom);
  let scale = Math.min(availW / docWidth, availH / docHeight);
  scale = clampScale(Math.min(scale, opts.maxScale ?? 2));
  const w = docWidth * scale;
  const h = docHeight * scale;
  const offsetX = (stageWidth - w) / 2;
  const offsetY = padTop + (availH - h) / 2;
  return { scale, offsetX, offsetY };
}

/** Zoom around a screen point, keeping the document point beneath it fixed. */
export function zoomAt(
  vp: Viewport,
  factor: number,
  screenX: number,
  screenY: number,
): { scale: number; offsetX: number; offsetY: number } {
  const nextScale = clampScale(vp.scale * factor);
  const docPt = screenToDoc(vp, screenX, screenY);
  return {
    scale: nextScale,
    offsetX: screenX - docPt.x * nextScale,
    offsetY: screenY - docPt.y * nextScale,
  };
}

/** Pressure normalization for mouse / touch / pen pointer events. */
export function pointerPressure(e: { pointerType?: string; pressure?: number }): number {
  const p = typeof e.pressure === 'number' ? e.pressure : 0;
  if (e.pointerType === 'pen') return Math.min(1, Math.max(0.02, p > 0 ? p : 0.5));
  if (e.pointerType === 'touch') return Math.min(1, Math.max(0.05, p > 0 ? p : 0.5));
  // mouse (pressure is always 0.5 while pressed in most browsers)
  return 0.5;
}

export function distance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}
