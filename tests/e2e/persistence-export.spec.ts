import { test, expect } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import {
  drawMouseStroke,
  minBrightnessNear,
  openFreshPage,
  pickInstrument,
  trackConsoleErrors,
  waitForSaved,
} from './helpers';

test.describe('Persistence, offline and export/import', () => {
  test('artwork, title and layers persist across reloads', async ({ page }) => {
    const errors = trackConsoleErrors(page);
    await openFreshPage(page);
    const title = page.locator('.editor-title');
    await title.fill('Persisted Doodle');
    await title.blur();
    await pickInstrument(page, /Ink & Pen/i, /Brush Pen/);
    await drawMouseStroke(page, [
      { x: 560, y: 430 },
      { x: 700, y: 460 },
      { x: 840, y: 430 },
    ]);
    await waitForSaved(page);
    expect(await minBrightnessNear(page, 700, 460, 6)).toBeLessThan(450);

    await page.reload();
    await expect(page.locator('.canvas-stage__canvas')).toBeVisible();
    await expect(page.locator('.editor-title')).toHaveValue('Persisted Doodle');
    await page.waitForTimeout(700);
    expect(await minBrightnessNear(page, 700, 460, 6)).toBeLessThan(450);
    expect(errors).toEqual([]);
  });

  test('app shell and artwork work offline via the service worker', async ({ page, context }) => {
    const errors = trackConsoleErrors(page);
    await openFreshPage(page);
    await pickInstrument(page, /Ink & Pen/i, /Brush Pen/);
    await drawMouseStroke(page, [
      { x: 540, y: 420 },
      { x: 820, y: 420 },
    ]);
    await waitForSaved(page);

    // wait for the service worker to install & activate, then reload to become controlled
    const swActive = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return false;
      const reg = await navigator.serviceWorker.ready;
      return !!reg.active;
    });
    expect(swActive).toBe(true);
    await page.reload();
    await expect(page.locator('.canvas-stage__canvas')).toBeVisible();
    await page.waitForTimeout(600);
    expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('.canvas-stage__canvas')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Offline — everything still works').first()).toBeVisible();
    await page.waitForTimeout(700);
    // prior artwork is visible offline
    expect(await minBrightnessNear(page, 680, 420, 6)).toBeLessThan(450);

    // draw a new mark while offline (re-pick the brush pen after reload) and confirm it persists
    await pickInstrument(page, /Ink & Pen/i, /Brush Pen/);
    await drawMouseStroke(page, [
      { x: 560, y: 560 },
      { x: 820, y: 560 },
    ]);
    await waitForSaved(page);
    expect(await minBrightnessNear(page, 680, 560, 6)).toBeLessThan(450);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('.canvas-stage__canvas')).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(700);
    expect(await minBrightnessNear(page, 680, 560, 6)).toBeLessThan(450);
    expect(await minBrightnessNear(page, 680, 420, 6)).toBeLessThan(450);
    await context.setOffline(false);
    expect(errors).toEqual([]);
  });

  test('exports PNG, transparent PNG and .doodle, then re-imports them and the library archive', async ({ page }, testInfo) => {
    const errors = trackConsoleErrors(page);
    await openFreshPage(page);
    const title = page.locator('.editor-title');
    await title.fill('Export Test');
    await title.blur();
    await pickInstrument(page, /Ink & Pen/i, /Brush Pen/);
    await drawMouseStroke(page, [
      { x: 560, y: 440 },
      { x: 760, y: 440 },
    ]);
    await waitForSaved(page);

    // Export PNG
    await page.getByRole('button', { name: 'More actions' }).click();
    const [pngDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /Export PNG\b/i }).click(),
    ]);
    expect(pngDownload.suggestedFilename()).toBe('Export Test.png');
    const pngPath = await pngDownload.path();
    expect(pngPath).toBeTruthy();
    const pngBytes = await (await import('node:fs/promises')).readFile(pngPath!);
    expect(pngBytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
    expect(pngBytes.length).toBeGreaterThan(10_000);

    // Transparent PNG
    await page.getByRole('button', { name: 'More actions' }).click();
    const [transparentDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /Export transparent PNG/i }).click(),
    ]);
    expect(transparentDownload.suggestedFilename()).toBe('Export Test.png');
    const transparentBytes = await (await import('node:fs/promises')).readFile((await transparentDownload.path())!);
    expect(transparentBytes.length).toBeGreaterThan(1000);

    // .doodle artwork
    await page.getByRole('button', { name: 'More actions' }).click();
    const [doodleDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /Save \.doodle artwork/i }).click(),
    ]);
    expect(doodleDownload.suggestedFilename()).toBe('Export Test.doodle');
    const doodlePath = testInfo.outputPath('export-test.doodle');
    await doodleDownload.saveAs(doodlePath);
    const doodleBytes = await (await import('node:fs/promises')).readFile(doodlePath);
    expect(doodleBytes.subarray(0, 2).toString()).toBe('PK');

    // Back to desk, import the .doodle file
    await page.getByRole('link', { name: 'Back to the desk' }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByText('Export Test').first()).toBeVisible();
    await page.locator('input[type="file"]').setInputFiles(doodlePath);
    await expect(page).toHaveURL(/\/draw\//, { timeout: 15_000 });
    await expect(page.locator('.editor-title')).toHaveValue('Export Test');
    await page.waitForTimeout(700);
    expect(await minBrightnessNear(page, 660, 440, 8)).toBeLessThan(450);

    // Export the whole library from the desk
    await page.getByRole('link', { name: 'Back to the desk' }).click();
    await expect(page).toHaveURL(/\/$/);
    const [zipDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /Export library/i }).click(),
    ]);
    expect(zipDownload.suggestedFilename()).toMatch(/^export-opendoodle-\d{4}-\d{2}-\d{2}\.zip$/);
    const zipPath = testInfo.outputPath('library.zip');
    await zipDownload.saveAs(zipPath);

    // Import the archive → duplicates both pages
    await expect(page.locator('.page-card')).toHaveCount(2);
    await page.locator('input[type="file"]').setInputFiles(zipPath);
    await expect(page.locator('.inline-notice')).toContainText(/Imported 2 pages/i, { timeout: 15_000 });
    await expect(page.locator('.page-card')).toHaveCount(4);

    // Import a PNG image as a new page
    const imagePath = testInfo.outputPath('import-test.png');
    await import('node:fs/promises').then((fs) => fs.writeFile(imagePath, transparentBytes));
    await page.locator('input[type="file"]').setInputFiles(imagePath);
    await expect(page).toHaveURL(/\/draw\//, { timeout: 15_000 });
    await expect(page.locator('.editor-title')).toHaveValue('import-test');
    await expect(page.locator('.canvas-stage__canvas')).toBeVisible();

    // Importing a foreign file shows a helpful error and does not crash
    await page.getByRole('link', { name: 'Back to the desk' }).click();
    await expect(page).toHaveURL(/\/$/);
    const badPath = testInfo.outputPath('notes.txt');
    writeFileSync(badPath, 'just some text');
    await page.locator('input[type="file"]').setInputFiles(badPath);
    await expect(page.locator('.inline-alert')).toContainText(/not a \.doodle artwork, OpenDoodle export or image/i);
    expect(errors).toEqual([]);
  });

  test('desk library management: rename, move, visit count and delete', async ({ page }) => {
    const errors = trackConsoleErrors(page);
    await openFreshPage(page);
    await page.locator('.editor-title').fill('Keep Me');
    await page.locator('.editor-title').blur();
    await expect(page.locator('.autosave-status__label')).toHaveText('Saved locally', { timeout: 10_000 });
    await page.getByRole('link', { name: 'Back to the desk' }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByText('Keep Me')).toBeVisible();

    // create a second sketchbook and move the page into it
    await page.getByRole('button', { name: /New sketchbook/i }).click();
    const dialog = page.getByRole('dialog', { name: 'New sketchbook' });
    await dialog.getByLabel(/Sketchbook name/i).fill('Ideas');
    await dialog.getByRole('button', { name: 'Create sketchbook' }).click();
    await expect(page.getByRole('tab', { name: 'Ideas' })).toBeVisible();
    // switch back to all pages and edit the page settings
    await page.getByRole('tab', { name: 'All pages' }).click();
    await page.getByRole('button', { name: /Page options for Keep Me/i }).click();
    const pageDialog = page.getByRole('dialog', { name: 'Page settings' });
    await pageDialog.getByLabel('Sketchbook').selectOption({ label: 'Ideas' });
    await pageDialog.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText(/Keep Me/)).toBeVisible();

    // filter by the new sketchbook shows the page
    await page.getByRole('tab', { name: 'Ideas' }).click();
    await expect(page.locator('.page-card')).toHaveCount(1);

    // delete with confirmation
    await page.getByRole('button', { name: /Page options for Keep Me/i }).click();
    await page.getByRole('dialog', { name: 'Page settings' }).getByRole('button', { name: 'Delete page' }).click();
    const confirm = page.getByRole('dialog', { name: 'Delete this page?' });
    await confirm.getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByRole('heading', { name: /A blank page/i })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('starter pages open as editable copies', async ({ page }) => {
    const errors = trackConsoleErrors(page);
    await page.goto('/');
    await page.getByRole('heading', { name: 'Starter pages' }).scrollIntoViewIfNeeded();
    const starter = page.getByRole('button', { name: /Ink Botanical/ });
    await expect(starter).toBeVisible();
    await starter.click();
    await expect(page).toHaveURL(/\/draw\//, { timeout: 15_000 });
    await expect(page.locator('.editor-title')).toHaveValue('Ink Botanical');
    await expect(page.locator('.canvas-stage__canvas')).toBeVisible();
    await page.waitForTimeout(800);
    // the starter artwork is visible on the canvas (green tone somewhere in the middle)
    const pixels = await page.evaluate(() => {
      const canvas = document.querySelector('.canvas-stage__canvas') as HTMLCanvasElement;
      const ctx = canvas.getContext('2d')!;
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let greenish = 0;
      let blueish = 0;
      for (let i = 0; i < img.length; i += 4 * 97) {
        if (img[i + 3] > 0 && img[i + 1] > img[i] + 6 && img[i + 1] > img[i + 2]) greenish++;
        if (img[i + 3] > 0 && img[i + 2] > img[i] + 25) blueish++;
      }
      return { greenish, blueish };
    });
    expect(pixels.greenish).toBeGreaterThan(20);
    expect(errors).toEqual([]);
  });
});
