import { describe, expect, it } from 'vitest';
import {
  docToScreen,
  fitViewport,
  MAX_SCALE,
  MIN_SCALE,
  pointerPressure,
  screenToDoc,
  zoomAt,
  type Viewport,
} from '../../src/ui/editor/viewport';

const vp: Viewport = { scale: 1.5, offsetX: 40, offsetY: -20, width: 1000, height: 800, dpr: 2 };

describe('editor viewport math', () => {
  it('maps document ↔ screen coordinates consistently', () => {
    const s = docToScreen(vp, 100, 200);
    expect(s).toEqual({ x: 190, y: 280 });
    expect(screenToDoc(vp, s.x, s.y)).toEqual({ x: 100, y: 200 });
  });

  it('fits a document between editor chrome paddings, centred', () => {
    const fit = fitViewport(1600, 1200, 1440, 900);
    expect(fit.scale).toBeGreaterThan(0.4);
    expect(fit.scale).toBeLessThanOrEqual(1.5);
    // horizontally centred
    expect(fit.offsetX * 2 + 1600 * fit.scale).toBeCloseTo(1440, 5);
    // leaves room for the top bar and dock
    expect(fit.offsetY).toBeGreaterThan(50);
    expect(fit.offsetY + 1200 * fit.scale).toBeLessThan(900 - 80);
    // small screens get smaller paddings but still fit within width
    const mobile = fitViewport(1600, 1200, 375, 700);
    expect(mobile.scale).toBeLessThan(fit.scale);
    expect(mobile.offsetX).toBeGreaterThanOrEqual(0);
  });

  it('zooms around a point while keeping that point fixed', () => {
    const zoomed = zoomAt(vp, 2, 500, 400);
    expect(zoomed.scale).toBe(3);
    const before = screenToDoc(vp, 500, 400);
    const after = screenToDoc({ ...vp, ...zoomed }, 500, 400);
    expect(after.x).toBeCloseTo(before.x, 5);
    expect(after.y).toBeCloseTo(before.y, 5);
  });

  it('clamps zoom to safe limits', () => {
    expect(zoomAt(vp, 1000, 0, 0).scale).toBe(MAX_SCALE);
    expect(zoomAt(vp, 0.00001, 0, 0).scale).toBe(MIN_SCALE);
  });

  it('normalises pressure for mouse, touch and pen', () => {
    expect(pointerPressure({ pointerType: 'mouse', pressure: 0 })).toBe(0.5);
    expect(pointerPressure({ pointerType: 'pen', pressure: 0.72 })).toBe(0.72);
    expect(pointerPressure({ pointerType: 'pen', pressure: 0 })).toBe(0.5);
    expect(pointerPressure({ pointerType: 'pen', pressure: 0.001 })).toBe(0.02);
    expect(pointerPressure({ pointerType: 'touch', pressure: 0 })).toBe(0.5);
    expect(pointerPressure({ pointerType: 'touch', pressure: 0.3 })).toBe(0.3);
    expect(pointerPressure({})).toBe(0.5);
  });
});
