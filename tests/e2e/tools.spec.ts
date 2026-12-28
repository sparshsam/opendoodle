import { test, expect } from '@playwright/test';
import {
  docToClient,
  drawMouseStroke,
  isDark,
  maxBrightnessNear,
  openFreshPage,
  pickInstrument,
  sampleCanvas,
  trackConsoleErrors,
  waitForSaved,
} from './helpers';

test.describe('Editor tools', () => {
  test('shapes and bucket fill produce a colored region', async ({ page }) => {
    const errors = trackConsoleErrors(page);
    await openFreshPage(page);
    await pickInstrument(page, /Ink & Pen/i, /Fineliner/);

    await page.keyboard.press('u');
    const shapeBar = page.getByRole('toolbar', { name: 'Shape options' });
    await shapeBar.getByRole('button', { name: 'Rectangle' }).click();
    await drawMouseStroke(page, [
      { x: 520, y: 300 },
      { x: 780, y: 500 },
    ]);

    // pick a fill color from the Colored Pencil palette
    await page.locator('.dock-btn--swatch').click();
    const colorPanel = page.getByRole('dialog', { name: 'Color tray' });
    await colorPanel.getByLabel('Palette').selectOption('colored-pencil');
    await colorPanel.getByRole('button', { name: /Crimson #c0392b/i }).click();
    await page.keyboard.press('Escape');

    await page.keyboard.press('g');
    await page.mouse.click(640, 400);
    await page.waitForTimeout(150);
    const inside = await sampleCanvas(page, 640, 400);
    expect(inside[0]).toBeGreaterThan(150);
    expect(inside[1]).toBeLessThan(110);
    const outside = await sampleCanvas(page, 480, 260);
    expect(isDark(outside)).toBe(false);
    expect(errors).toEqual([]);
  });

  test('selection tool lifts, moves and places pixels', async ({ page }) => {
    const errors = trackConsoleErrors(page);
    await openFreshPage(page);
    await pickInstrument(page, /Ink & Pen/i, /Brush Pen/);
    await page.locator('.dock-btn--size').click();
    const sizePanel = page.getByRole('dialog', { name: 'Size' });
    await sizePanel.getByRole('button', { name: '32', exact: true }).click();
    await page.keyboard.press('Escape');
    await drawMouseStroke(page, [
      { x: 560, y: 440 },
      { x: 680, y: 440 },
    ]);
    await page.waitForTimeout(120);
    expect(isDark(await sampleCanvas(page, 620, 440))).toBe(true);

    await page.keyboard.press('v');
    await drawMouseStroke(page, [
      { x: 520, y: 390 },
      { x: 730, y: 490 },
    ]);
    const selBar = page.getByRole('toolbar', { name: 'Selection options' });
    await selBar.getByRole('button', { name: /Transform/i }).click();
    await expect(selBar.getByRole('button', { name: /Place/i })).toBeVisible();
    // drag inside the floating selection to the right
    await drawMouseStroke(page, [
      { x: 620, y: 440 },
      { x: 880, y: 440 },
    ]);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
    expect(isDark(await sampleCanvas(page, 620, 440))).toBe(false);
    expect(isDark(await sampleCanvas(page, 880, 440))).toBe(true);

    // copy / paste with keyboard
    await drawMouseStroke(page, [
      { x: 860, y: 400 },
      { x: 910, y: 480 },
    ]);
    await expect(selBar.getByRole('button', { name: /Transform/i })).toBeVisible();
    await page.keyboard.press('Control+c');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Control+v');
    await page.waitForTimeout(100);
    await expect(selBar.getByRole('button', { name: /Place/i })).toBeVisible();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');
    await waitForSaved(page);
    expect(errors).toEqual([]);
  });

  test('transform handles scale and rotate; flip and delete work', async ({ page }) => {
    const errors = trackConsoleErrors(page);
    await openFreshPage(page);
    await pickInstrument(page, /Ink & Pen/i, /Brush Pen/);
    await page.locator('.dock-btn--size').click();
    await page.getByRole('dialog', { name: 'Size' }).getByRole('button', { name: '16', exact: true }).click();
    await page.keyboard.press('Escape');
    const bar = page.getByRole('toolbar', { name: 'Selection options' });

    // --- scale with a corner handle -----------------------------------------
    await drawMouseStroke(page, [
      { x: 610, y: 440 },
      { x: 632, y: 440 },
    ]);
    await page.waitForTimeout(120);
    expect(isDark(await sampleCanvas(page, 620, 440))).toBe(true);
    await page.keyboard.press('v');
    await drawMouseStroke(page, [
      { x: 588, y: 414 },
      { x: 656, y: 466 },
    ]);
    await bar.getByRole('button', { name: /Transform/i }).click();
    // drag the bottom-right handle outward → mark scales about the centre
    await drawMouseStroke(page, [
      { x: 656, y: 466 },
      { x: 744, y: 526 },
    ]);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
    expect(isDark(await sampleCanvas(page, 645, 440))).toBe(true);

    // --- flip horizontal on a fresh mark at y=600 ----------------------------
    await page.keyboard.press('b');
    await drawMouseStroke(page, [
      { x: 600, y: 600 },
      { x: 622, y: 600 },
    ]);
    await page.keyboard.press('v');
    await drawMouseStroke(page, [
      { x: 586, y: 574 },
      { x: 684, y: 626 },
    ]);
    await bar.getByRole('button', { name: /Transform/i }).click();
    await bar.getByRole('button', { name: /Flip H/i }).click();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
    expect(isDark(await sampleCanvas(page, 610, 600))).toBe(false);
    expect(isDark(await sampleCanvas(page, 660, 600))).toBe(true);

    // --- delete the mirrored mark -------------------------------------------
    await drawMouseStroke(page, [
      { x: 640, y: 574 },
      { x: 700, y: 626 },
    ]);
    await bar.getByRole('button', { name: /Delete/i }).click();
    await page.waitForTimeout(150);
    expect(isDark(await sampleCanvas(page, 660, 600))).toBe(false);
    await page.keyboard.press('Escape');

    // --- rotate via the rotate handle at y=720 --------------------------------
    await page.keyboard.press('b');
    await drawMouseStroke(page, [
      { x: 604, y: 720 },
      { x: 644, y: 720 },
    ]);
    await page.keyboard.press('v');
    await drawMouseStroke(page, [
      { x: 584, y: 690 },
      { x: 664, y: 750 },
    ]);
    await bar.getByRole('button', { name: /Transform/i }).click();
    // selection centre ~ (624,720); rotate handle sits 30px above the top-centre (~624,660)
    await drawMouseStroke(page, [
      { x: 624, y: 660 },
      { x: 690, y: 720 },
    ]);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
    expect(isDark(await sampleCanvas(page, 624, 738))).toBe(true);
    expect(isDark(await sampleCanvas(page, 604, 720))).toBe(false);
    await waitForSaved(page);
    expect(errors).toEqual([]);
  });

  test('layer opacity and blend mode change how layers composite', async ({ page }) => {
    const errors = trackConsoleErrors(page);
    await openFreshPage(page);
    await pickInstrument(page, /Ink & Pen/i, /Brush Pen/);

    const setHex = async (hex: string) => {
      await page.locator('.dock-btn--swatch').click();
      const tray = page.getByRole('dialog', { name: 'Color tray' });
      const input = tray.getByLabel('Hex color value');
      await input.fill(hex);
      await input.press('Enter');
      await page.keyboard.press('Escape');
    };
    await setHex('#cc0000');
    await drawMouseStroke(page, [
      { x: 600, y: 440 },
      { x: 680, y: 440 },
    ]);

    // second layer with blue on top
    await page.getByRole('button', { name: /Layers, 1 total/i }).click();
    const layers = page.getByRole('dialog', { name: 'Layers' });
    await layers.getByRole('button', { name: /Add layer/i }).click();
    await page.keyboard.press('Escape');
    await setHex('#0000cc');
    await drawMouseStroke(page, [
      { x: 600, y: 440 },
      { x: 680, y: 440 },
    ]);
    await page.waitForTimeout(150);
    const blueTop = await sampleCanvas(page, 640, 440);
    expect(blueTop[2]).toBeGreaterThan(blueTop[0] + 60);

    // opacity 0 hides the top layer, revealing red
    await page.getByRole('button', { name: /Layers, 2 total/i }).click();
    await layers.locator('#layer-opacity').fill('0');
    await page.waitForTimeout(150);
    const revealed = await sampleCanvas(page, 640, 440);
    expect(revealed[0]).toBeGreaterThan(revealed[2] + 60);

    // opacity 100 + multiply blend produces a dark crossing
    await layers.locator('#layer-opacity').fill('1');
    await layers.getByLabel('Blend mode').selectOption('multiply');
    await page.waitForTimeout(150);
    const multiplied = await sampleCanvas(page, 640, 440);
    expect(multiplied[0] + multiplied[1] + multiplied[2]).toBeLessThan(250);
    expect(errors).toEqual([]);
  });

  test('ruler places a guide and strokes snap along it', async ({ page }) => {
    const errors = trackConsoleErrors(page);
    await openFreshPage(page);
    await pickInstrument(page, /Ink & Pen/i, /Brush Pen/);
    await page.keyboard.press('r');
    await expect(page.getByRole('toolbar', { name: 'Guide options' })).toBeVisible();
    await drawMouseStroke(page, [
      { x: 460, y: 560 },
      { x: 960, y: 560 },
    ]);
    // tool returns to draw with snapping status visible
    await expect(page.locator('.tool-options')).toContainText('Snapping to 1 guide');
    // draw a wiggle within 16px of the ruler line — it should snap onto y=560
    await drawMouseStroke(page, [
      { x: 520, y: 552 },
      { x: 640, y: 566 },
      { x: 760, y: 556 },
      { x: 880, y: 564 },
    ]);
    await page.waitForTimeout(120);
    expect(isDark(await sampleCanvas(page, 700, 560))).toBe(true);
    expect(isDark(await sampleCanvas(page, 700, 585))).toBe(false);

    // clear guides removes snapping chip
    await page.locator('.tool-options').getByRole('button', { name: /Clear guides/i }).click();
    await expect(page.locator('.tool-options')).toBeHidden();
    expect(errors).toEqual([]);
  });

  test('smudge drags pigment into blank paper', async ({ page }) => {
    const errors = trackConsoleErrors(page);
    await openFreshPage(page);
    await pickInstrument(page, /Ink & Pen/i, /Brush Pen/);
    await drawMouseStroke(page, [
      { x: 540, y: 430 },
      { x: 620, y: 430 },
    ]);
    await page.waitForTimeout(100);
    expect(isDark(await sampleCanvas(page, 720, 430))).toBe(false);
    await page.keyboard.press('m');
    const bar = page.getByRole('toolbar', { name: 'Smudge options' });
    await expect(bar).toBeVisible();
    await drawMouseStroke(page, [
      { x: 590, y: 430 },
      { x: 700, y: 430 },
    ]);
    await page.waitForTimeout(120);
    const smudged = await sampleCanvas(page, 680, 430);
    expect(isDark(smudged) || smudged[0] + smudged[1] + smudged[2] < 720).toBe(true);
    expect(errors).toEqual([]);
  });

  test('layers panel supports hiding, renaming and merging', async ({ page }) => {
    const errors = trackConsoleErrors(page);
    await openFreshPage(page);
    await pickInstrument(page, /Ink & Pen/i, /Brush Pen/);
    await page.getByRole('button', { name: /Layers, 1 total/i }).click();
    const panel = page.getByRole('dialog', { name: 'Layers' });
    await panel.getByRole('button', { name: /Add layer/i }).click();
    await expect(page.getByRole('button', { name: /Layers, 2 total/i })).toBeVisible();
    const nameInputs = panel.locator('.layer-name');
    await nameInputs.first().fill('Top inking');
    await nameInputs.first().blur();
    await expect(nameInputs.first()).toHaveValue('Top inking');

    // hide the top layer, switch to the lower layer and draw there
    await panel.getByRole('button', { name: 'Hide Top inking' }).click();
    await panel.getByRole('button', { name: /Make Layer 1 the active layer/i }).click();
    await page.keyboard.press('Escape');
    await drawMouseStroke(page, [
      { x: 560, y: 420 },
      { x: 700, y: 420 },
    ]);
    await page.waitForTimeout(100);
    expect(isDark(await sampleCanvas(page, 630, 420))).toBe(true);

    // merge down: show top layer first
    await page.getByRole('button', { name: /Layers, 2 total/i }).click();
    await panel.getByRole('button', { name: 'Show Top inking' }).click();
    await panel.locator('.layer-row__select').first().click();
    await panel.getByRole('button', { name: /Merge down/i }).click();
    await expect(page.getByRole('button', { name: /Layers, 1 total/i })).toBeVisible();
    // undo restores both layers
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /Undo/i }).click();
    await expect(page.getByRole('button', { name: /Layers, 2 total/i })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('paper and symmetry panels configure the page', async ({ page }) => {
    const errors = trackConsoleErrors(page);
    await openFreshPage(page);
    await page.getByRole('button', { name: 'More actions' }).click();
    await page.getByRole('button', { name: /Change paper/i }).click();
    const paperPanel = page.getByRole('dialog', { name: 'Paper' });
    await paperPanel.getByRole('button', { name: /Charcoal Black/ }).click();
    await expect(paperPanel.getByRole('button', { name: /Charcoal Black/ })).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    const darkPaper = await sampleCanvas(page, 300, 300);
    expect(darkPaper[0] + darkPaper[1] + darkPaper[2]).toBeLessThan(150);

    // chalk is bright on dark paper
    await pickInstrument(page, /Dry Media/i, /Chalk/);
    await drawMouseStroke(page, [
      { x: 600, y: 420 },
      { x: 760, y: 420 },
    ]);
    await page.waitForTimeout(120);
    const chalkBrightness = await maxBrightnessNear(page, 680, 420, 8);
    expect(chalkBrightness).toBeGreaterThan(320);

    await page.getByRole('button', { name: /Symmetry/ }).click();
    const sym = page.getByRole('dialog', { name: 'Symmetry' });
    await sym.getByRole('button', { name: /Radial/ }).click();
    await sym.getByLabel('Segments').fill('8');
    await page.keyboard.press('Escape');
    await drawMouseStroke(page, [
      { x: 620, y: 330 },
      { x: 700, y: 300 },
    ]);
    await page.waitForTimeout(120);
    await waitForSaved(page);
    expect(errors).toEqual([]);
  });

  test('help dialog and keyboard shortcuts work', async ({ page }) => {
    const errors = trackConsoleErrors(page);
    await openFreshPage(page);
    await page.keyboard.press('?');
    const help = page.getByRole('dialog', { name: 'Help & shortcuts' });
    await expect(help).toBeVisible();
    await expect(help).toContainText('Keyboard shortcuts');
    await page.keyboard.press('Escape');
    await expect(help).toBeHidden();

    await page.keyboard.press('u');
    await expect(page.getByRole('toolbar', { name: 'Shape options' })).toBeVisible();
    await page.keyboard.press('b');
    await expect(page.getByRole('toolbar', { name: 'Shape options' })).toBeHidden();
    await page.locator('.zoom-btn--value').click();
    await expect(page.locator('.zoom-btn--value')).toContainText('%');
    expect(errors).toEqual([]);
  });

  test('coloring sheet opens with locked line art and bucket-fill colors a region', async ({ page }) => {
    const errors = trackConsoleErrors(page);
    await page.goto('/sheets');
    await expect(page.getByRole('heading', { name: 'Mandala Bloom' })).toBeVisible();
    await page.getByRole('button', { name: 'Color this page' }).first().click();
    await expect(page).toHaveURL(/\/draw\//, { timeout: 15_000 });
    await expect(page.locator('.canvas-stage__canvas')).toBeVisible();
    await expect(page.locator('.editor-title')).toHaveValue('Mandala Bloom');
    await page.waitForTimeout(600);

    // locked line art rejects direct drawing
    await page.getByRole('button', { name: /Layers, 2 total/i }).click();
    const layers = page.getByRole('dialog', { name: 'Layers' });
    await layers.getByRole('button', { name: /Make Line art the active layer/i }).click();
    await page.keyboard.press('Escape');
    await drawMouseStroke(page, [
      { x: 600, y: 400 },
      { x: 660, y: 420 },
    ]);
    await expect(page.locator('.toast').last()).toContainText(/locked/i);

    // back to the Color layer, fill the center circle
    await page.getByRole('button', { name: /Layers, 2 total/i }).click();
    await layers.getByRole('button', { name: /Make Color the active layer/i }).click();
    await page.keyboard.press('Escape');

    await page.locator('.dock-btn--swatch').click();
    const colorPanel = page.getByRole('dialog', { name: 'Color tray' });
    await colorPanel.getByRole('button', { name: /Ultramarine #2b4c9b/i }).click();
    await page.keyboard.press('Escape');

    await page.keyboard.press('g');
    // an open petal interior above the dense center
    const petal = await docToClient(page, 1200, 1500, 600, 500);
    await page.mouse.click(petal.x, petal.y);
    await page.waitForTimeout(300);
    const filled = await sampleCanvas(page, petal.x, petal.y);
    expect(filled[2]).toBeGreaterThan(filled[0] + 40);
    expect(filled[2]).toBeGreaterThan(120);
    expect(errors).toEqual([]);
  });
});
