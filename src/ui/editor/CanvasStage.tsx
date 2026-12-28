import { useEffect, useRef } from 'react';
import { CanvasRenderer } from './renderer';
import type { EditorController } from './editor-controller';

const CURSORS: Record<string, string> = {
  draw: 'crosshair',
  select: 'default',
  fill: 'crosshair',
  shape: 'crosshair',
  smudge: 'crosshair',
  ruler: 'crosshair',
  stencil: 'crosshair',
  eyedropper: 'crosshair',
};

export function CanvasStage({ controller, tool }: { controller: EditorController; tool: string }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<CanvasRenderer | null>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const renderer = new CanvasRenderer(canvas);
    rendererRef.current = renderer;
    renderer.attach(controller);

    const applySize = () => {
      const rect = wrap.getBoundingClientRect();
      const width = Math.max(1, rect.width);
      const height = Math.max(1, rect.height);
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      renderer.resize(width, height, dpr);
      controller.setStageSize(width, height, dpr);
    };
    applySize();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(applySize);
      ro.observe(wrap);
    } else {
      window.addEventListener('resize', applySize);
    }

    const unsubCanvas = controller.onCanvasInvalidate(() => renderer.invalidate());
    const getRect = () => canvas.getBoundingClientRect();

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1) return;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // pointer capture can fail for synthetic events
      }
      controller.pointerDown(e, getRect());
    };
    const onPointerMove = (e: PointerEvent) => controller.pointerMove(e, getRect());
    const onPointerUp = (e: PointerEvent) => {
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      controller.pointerUp(e, getRect());
    };
    const onPointerCancel = (e: PointerEvent) => controller.pointerCancel(e, getRect());
    const onPointerLeave = () => controller.pointerLeave();
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      controller.wheel(e, getRect());
    };
    const onContextMenu = (e: Event) => e.preventDefault();
    const onGesture = (e: Event) => e.preventDefault();

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerCancel);
    canvas.addEventListener('pointerleave', onPointerLeave);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('contextmenu', onContextMenu);
    canvas.addEventListener('gesturestart', onGesture);
    canvas.addEventListener('gesturechange', onGesture);

    return () => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerCancel);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('contextmenu', onContextMenu);
      canvas.removeEventListener('gesturestart', onGesture);
      canvas.removeEventListener('gesturechange', onGesture);
      unsubCanvas();
      ro?.disconnect();
      window.removeEventListener('resize', applySize);
      renderer.destroy();
      rendererRef.current = null;
    };
  }, [controller]);

  return (
    <div className="canvas-stage" ref={wrapRef}>
      <canvas
        ref={canvasRef}
        className="canvas-stage__canvas"
        style={{ cursor: CURSORS[tool] ?? 'crosshair', touchAction: 'none' }}
        aria-label="Drawing canvas. Use a mouse, touch or stylus to draw. Press question mark for shortcuts."
        role="img"
      />
    </div>
  );
}
