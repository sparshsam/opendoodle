import { test, expect } from '@playwright/test';
import {
  drawMouseStroke,
  isDark,
  minBrightnessNear,
  openFreshPage,
  penStroke,
  pickInstrument,
  sampleCanvas,
  trackConsoleErrors,
  waitForSaved,
} from './helpers';

test.describe('Drawing and editing', () => {
  test('first visit → fresh page → draw → undo/redo', async ({ page }) => {
    const errors = trackConsoleErrors(page);
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /A blank page/i })).toBeVisible();
    await page.getByRole('button', { name: /Open a fresh page/i }).click();
    await page.waitForURL(/\/draw\//);
    await expect(page.locator('.canvas-stage__canvas')).toBeVisible();
    await expect(page.locator('.canvas-hint')).toBeVisible();

    const box = (await page.locator('.canvas-stage__canvas').boundingBox())!;
    const y = box.y + box.height * 0.45;
    await drawMouseStroke(page, [
      { x: box.x + 480, y },
      { x: box.x + 620, y: y - 40 },
      { x: box.x + 760, y: y + 20 },
      { x: box.x + 900, y },
    ]);
    // hint disappears after the first mark
    await expect(page.locator('.canvas-hint')).toBeHidden();
    // stroke ink is darker than the paper at a point on the path and off the path
    const onStroke = await minBrightnessNear(page, box.x + 700, y - 6, 10);
    const paper = await minBrightnessNear(page, box.x + 700, y + 160, 10);
    expect(paper - onStroke).toBeGreaterThan(40);
    await expect(page.getByRole('button', { name: /^Undo Stroke/i })).toBeEnabled();

    await expect(page.locator('.autosave-status__label')).toHaveText('Saved locally', { timeout: 10_000 });

    // undo via keyboard restores paper
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(150);
    expect(paper - (await minBrightnessNear(page, box.x + 700, y - 6, 10))).toBeLessThan(15);
    // redo via toolbar
    await page.getByRole('button', { name: /Redo/i }).click();
    await page.waitForTimeout(150);
    expect(paper - (await minBrightnessNear(page, box.x + 700, y - 6, 10))).toBeGreaterThan(40);
    expect(errors).toEqual([]);
  });

  test('supplies are distinct and the pencil case switches them', async ({ page }) => {
    const errors = trackConsoleErrors(page);
    await openFreshPage(page);
    const box = (await page.locator('.canvas-stage__canvas').boundingBox())!;

    const sum = (p: [number, number, number, number]) => p[0] + p[1] + p[2];
    const baseline = sum(await sampleCanvas(page, box.x + 590, box.y + 380));

    // Watercolor wash — visibly tinted but translucent
    await pickInstrument(page, /Wet Paint/i, /Watercolor/);
    await expect(page.locator('.dock-btn--instrument')).toContainText('Watercolor');
    await drawMouseStroke(page, [
      { x: box.x + 420, y: box.y + 380 },
      { x: box.x + 760, y: box.y + 380 },
    ]);
    await page.waitForTimeout(150);
    const water = sum(await sampleCanvas(page, box.x + 590, box.y + 380));
    expect(baseline - water).toBeGreaterThan(15);
    // watercolor is translucent — a graphite stroke over it makes it darker still
    await pickInstrument(page, /Dry Media/i, /Graphite Pencil/);
    await drawMouseStroke(page, [
      { x: box.x + 420, y: box.y + 380 },
      { x: box.x + 760, y: box.y + 380 },
    ]);
    await page.waitForTimeout(150);
    const over = sum(await sampleCanvas(page, box.x + 590, box.y + 380));
    expect(over).toBeLessThan(water);

    // Hard eraser lifts paint back toward paper
    await pickInstrument(page, /Erasers/i, /Hard Eraser/);
    await expect(page.locator('.dock-btn--instrument')).toContainText('Hard Eraser');
    await drawMouseStroke(page, [
      { x: box.x + 480, y: box.y + 380 },
      { x: box.x + 700, y: box.y + 380 },
    ]);
    await page.waitForTimeout(150);
    const erased = sum(await sampleCanvas(page, box.x + 590, box.y + 380));
    expect(erased).toBeGreaterThan(over);

    // Finish with a bold brush pen stroke for a visible flourish
    await pickInstrument(page, /Ink & Pen/i, /Brush Pen/);
    await drawMouseStroke(page, [
      { x: box.x + 500, y: box.y + 300 },
      { x: box.x + 600, y: box.y + 340 },
      { x: box.x + 700, y: box.y + 300 },
    ]);
    expect(errors).toEqual([]);
  });

  test('pen input with pressure and tilt draws through the pointer pipeline', async ({ page }) => {
    const errors = trackConsoleErrors(page);
    await openFreshPage(page);
    const box = (await page.locator('.canvas-stage__canvas').boundingBox())!;
    await pickInstrument(page, /Ink & Pen/i, /Brush Pen/);
    await penStroke(
      page,
      Array.from({ length: 34 }, (_, i) => ({
        x: box.x + 420 + i * 14,
        y: box.y + 420 + Math.sin(i / 4) * 40,
        pressure: 0.08 + (i / 33) * 0.92,
      })),
    );
    // thick end of the pressure ramp leaves dark ink
    const darkEnd = await sampleCanvas(page, box.x + 420 + 32 * 14, box.y + 420 + Math.sin(32 / 4) * 40);
    expect(isDark(darkEnd)).toBe(true);
    expect(errors).toEqual([]);
  });

  test('color tray, palette, instrument settings and size panel drive the active supply', async ({ page }) => {
    const errors = trackConsoleErrors(page);
    await openFreshPage(page);

    await page.locator('.dock-btn--swatch').click();
    const colorPanel = page.getByRole('dialog', { name: 'Color tray' });
    await expect(colorPanel).toBeVisible();
    await colorPanel.getByRole('button', { name: /Ballpoint Blue #1d3a8a/i }).click();
    await expect(colorPanel.getByRole('button', { name: /Recent color #1d3a8a/i })).toBeVisible();
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: /Instrument settings and presets/i }).click();
    const settings = page.getByRole('dialog', { name: 'Graphite Pencil' });
    await settings.getByRole('button', { name: 'Save preset' }).isDisabled();
    await settings.getByLabel('Size').fill('24');
    await settings.getByLabel('Preset name').fill('Chunky');
    await settings.getByRole('button', { name: 'Save preset' }).click();
    await expect(settings.getByRole('button', { name: 'Chunky', exact: true })).toBeVisible();
    await page.keyboard.press('Escape');

    await page.locator('.dock-btn--size').click();
    const sizePanel = page.getByRole('dialog', { name: 'Size' });
    await sizePanel.getByRole('button', { name: '32', exact: true }).click();
    await expect(page.locator('.dock-btn--size')).toContainText('32 px');
    await page.keyboard.press('Escape');

    const box = (await page.locator('.canvas-stage__canvas').boundingBox())!;
    await drawMouseStroke(page, [
      { x: box.x + 520, y: box.y + 430 },
      { x: box.x + 820, y: box.y + 430 },
    ]);
    await waitForSaved(page);
    expect(errors).toEqual([]);
  });

  test('presets persist across reload', async ({ page }) => {
    await openFreshPage(page);
    await page.getByRole('button', { name: /Instrument settings and presets/i }).click();
    const settings = page.getByRole('dialog', { name: 'Graphite Pencil' });
    await settings.getByLabel('Preset name').fill('Soft & slow');
    await settings.getByRole('button', { name: 'Save preset' }).click();
    await expect(settings.getByRole('button', { name: 'Soft & slow', exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await waitForSaved(page);
    await page.reload();
    await expect(page.locator('.canvas-stage__canvas')).toBeVisible();
    await page.getByRole('button', { name: /Instrument settings and presets/i }).click();
    await expect(
      page.getByRole('dialog', { name: 'Graphite Pencil' }).getByRole('button', { name: 'Soft & slow', exact: true }),
    ).toBeVisible();
  });
});
