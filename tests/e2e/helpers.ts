import { expect, type Page } from '@playwright/test';

export function trackConsoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  return errors;
}

export async function waitForSaved(page: Page): Promise<void> {
  await expect(page.locator('.autosave-status__label')).toHaveText('Saved locally', { timeout: 10_000 });
}

/** Create a fresh page from the Desk and wait until the editor is ready. */
export async function openFreshPage(page: Page): Promise<void> {
  await page.goto('/');
  const fresh = page.getByRole('button', { name: /Open a fresh page|^New page$/i }).first();
  await fresh.waitFor({ timeout: 15_000 });
  await fresh.click();
  await page.waitForURL(/\/draw\//, { timeout: 15_000 });
  await expect(page.locator('.canvas-stage__canvas')).toBeVisible();
  await page.waitForTimeout(350);
}

export interface Point {
  x: number;
  y: number;
}

/** Draw with the mouse using page (viewport) coordinates. */
export async function drawMouseStroke(page: Page, points: Point[], steps = 4): Promise<void> {
  if (points.length === 0) return;
  await page.mouse.move(points[0].x, points[0].y);
  await page.mouse.down();
  for (let i = 1; i < points.length; i++) {
    await page.mouse.move(points[i].x, points[i].y, { steps });
  }
  await page.mouse.up();
  await page.waitForTimeout(80);
}

/** Synthetic pen input with pressure through real PointerEvents on the canvas. */
export async function penStroke(page: Page, points: (Point & { pressure?: number })[]): Promise<void> {
  await page.evaluate(
    ({ pts }) => {
      const canvas = document.querySelector('.canvas-stage__canvas') as HTMLCanvasElement;
      const rect = canvas.getBoundingClientRect();
      const fire = (type: string, p: { x: number; y: number; pressure?: number }, target: EventTarget) => {
        const ev = new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          pointerId: 7,
          pointerType: 'pen',
          isPrimary: true,
          button: 0,
          buttons: type === 'pointerup' ? 0 : 1,
          pressure: p.pressure ?? 0.6,
          clientX: rect.left + p.x,
          clientY: rect.top + p.y,
        });
        target.dispatchEvent(ev);
      };
      fire('pointerdown', pts[0], canvas);
      for (let i = 1; i < pts.length; i++) fire('pointermove', pts[i], canvas);
      fire('pointerup', pts[pts.length - 1], canvas);
    },
    { pts: points },
  );
  await page.waitForTimeout(80);
}

/** Read a rendered canvas pixel (CSS viewport coordinates relative to the canvas). */
export async function sampleCanvas(page: Page, x: number, y: number): Promise<[number, number, number, number]> {
  return page.evaluate(
    ({ px, py }) => {
      const canvas = document.querySelector('.canvas-stage__canvas') as HTMLCanvasElement;
      const rect = canvas.getBoundingClientRect();
      const ratio = canvas.width / rect.width;
      const ctx = canvas.getContext('2d')!;
      const d = ctx.getImageData(Math.round((px - rect.left) * ratio), Math.round((py - rect.top) * ratio), 1, 1).data;
      return [d[0], d[1], d[2], d[3]] as [number, number, number, number];
    },
    { px: x, py: y },
  );
}

/** Rendered page-to-screen position for a document point, replicating the fit-view formula. */
export async function docToClient(
  page: Page,
  docW: number,
  docH: number,
  docX: number,
  docY: number,
): Promise<Point> {
  const vp = page.viewportSize()!;
  const stageW = vp.width;
  const stageH = vp.height;
  const mobile = stageW < 640;
  const padSide = stageW < 640 ? 12 : 64;
  const padTop = stageW < 640 ? 56 : 72;
  const padBottom = stageW < 640 ? 124 : 116;
  const availW = Math.max(40, stageW - padSide * 2);
  const availH = Math.max(40, stageH - padTop - padBottom);
  const scale = Math.min(Math.min(availW / docW, availH / docH), 1.5);
  const offsetX = (stageW - docW * scale) / 2;
  const offsetY = padTop + (availH - docH * scale) / 2;
  void mobile;
  return { x: offsetX + docX * scale, y: offsetY + docY * scale };
}

export function isDark(pixel: [number, number, number, number]): boolean {
  // paper pixels are near white/cream; ink pixels are noticeably darker
  return pixel[0] + pixel[1] + pixel[2] < 600;
}

/** Brightest pixel brightness (r+g+b) inside a small CSS-pixel radius. */
export async function maxBrightnessNear(page: Page, x: number, y: number, radius = 7): Promise<number> {
  return page.evaluate(
    ({ px, py, r }) => {
      const canvas = document.querySelector('.canvas-stage__canvas') as HTMLCanvasElement;
      const rect = canvas.getBoundingClientRect();
      const ratio = canvas.width / rect.width;
      const ctx = canvas.getContext('2d')!;
      const cx = Math.round((px - rect.left) * ratio);
      const cy = Math.round((py - rect.top) * ratio);
      const rr = Math.ceil(r * ratio);
      const x0 = Math.max(0, cx - rr);
      const y0 = Math.max(0, cy - rr);
      const w = Math.min(canvas.width - x0, rr * 2 + 1);
      const h = Math.min(canvas.height - y0, rr * 2 + 1);
      const d = ctx.getImageData(x0, y0, w, h).data;
      let max = 0;
      for (let i = 0; i < d.length; i += 4) {
        const sum = d[i] + d[i + 1] + d[i + 2];
        if (sum > max) max = sum;
      }
      return max;
    },
    { px: x, py: y, r: radius },
  );
}

/** Darkest pixel brightness (r+g+b) inside a small CSS-pixel radius — robust for thin strokes. */
export async function minBrightnessNear(page: Page, x: number, y: number, radius = 7): Promise<number> {
  return page.evaluate(
    ({ px, py, r }) => {
      const canvas = document.querySelector('.canvas-stage__canvas') as HTMLCanvasElement;
      const rect = canvas.getBoundingClientRect();
      const ratio = canvas.width / rect.width;
      const ctx = canvas.getContext('2d')!;
      const cx = Math.round((px - rect.left) * ratio);
      const cy = Math.round((py - rect.top) * ratio);
      const rr = Math.ceil(r * ratio);
      const x0 = Math.max(0, cx - rr);
      const y0 = Math.max(0, cy - rr);
      const w = Math.min(canvas.width - x0, rr * 2 + 1);
      const h = Math.min(canvas.height - y0, rr * 2 + 1);
      const d = ctx.getImageData(x0, y0, w, h).data;
      let min = 765;
      for (let i = 0; i < d.length; i += 4) {
        const sum = d[i] + d[i + 1] + d[i + 2];
        if (sum < min) min = sum;
      }
      return min;
    },
    { px: x, py: y, r: radius },
  );
}

export async function pickInstrument(page: Page, family: RegExp, supply: RegExp): Promise<void> {
  await page.locator('.dock-btn--instrument').click();
  const sheet = page.getByRole('dialog', { name: 'The pencil case' });
  await expect(sheet).toBeVisible();
  await sheet.getByRole('tab', { name: family }).click();
  await sheet.getByRole('option', { name: supply }).click();
  await expect(sheet).toBeHidden();
}
