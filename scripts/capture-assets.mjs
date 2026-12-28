#!/usr/bin/env node
/**
 * Capture real product screenshots, hero images and the social preview card from the
 * built app. Requires a running `npm run preview` server on http://localhost:4173.
 *
 *   node scripts/capture-assets.mjs
 */
import { chromium } from '@playwright/test';
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const BASE = process.env.OPEDDOODLE_URL ?? 'http://localhost:4173';
const ROOT = process.cwd();

function ensureDir(path) {
  mkdirSync(join(ROOT, path), { recursive: true });
}

async function backToDesk(page) {
  await page.getByRole('link', { name: 'Back to the desk' }).click();
  await page.waitForFunction(() => window.location.pathname === '/', null, { timeout: 8000 });
  await page.waitForTimeout(300);
}

async function maybeSaved(page) {
  await page.waitForFunction(
    () => document.querySelector('.autosave-status__label')?.textContent === 'Saved locally',
    null,
    { timeout: 10_000 },
  );
  await page.waitForTimeout(200);
}

async function pickInstrument(page, family, supply) {
  await page.locator('.dock-btn--instrument').click();
  const sheet = page.getByRole('dialog', { name: 'The pencil case' });
  await sheet.getByRole('tab', { name: family }).click();
  await sheet.getByRole('option', { name: supply }).click();
  await page.waitForTimeout(150);
}

async function stroke(page, points) {
  const box = await page.locator('.canvas-stage__canvas').boundingBox();
  await page.mouse.move(box.x + points[0][0], box.y + points[0][1]);
  await page.mouse.down();
  for (let i = 1; i < points.length; i++) {
    await page.mouse.move(box.x + points[i][0], box.y + points[i][1], { steps: 3 });
  }
  await page.mouse.up();
  await page.waitForTimeout(120);
}

async function wavePath(x0, y0, x1, amp, cycles, n = 26) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push([x0 + (x1 - x0) * t, y0 + Math.sin(t * Math.PI * 2 * cycles) * amp]);
  }
  return pts;
}

function docToViewport(docW, docH, docX, docY, vpW = 1440, vpH = 900) {
  const padSide = 64;
  const padTop = 72;
  const padBottom = 116;
  const availW = vpW - padSide * 2;
  const availH = vpH - padTop - padBottom;
  const scale = Math.min(Math.min(availW / docW, availH / docH), 1.5);
  const offsetX = (vpW - docW * scale) / 2;
  const offsetY = padTop + (availH - docH * scale) / 2;
  return { x: offsetX + docX * scale, y: offsetY + docY * scale };
}

const browser = await chromium.launch();
const errors = [];
const watch = (page) => {
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
};

ensureDir('assets/screenshots/dark');
ensureDir('assets/screenshots/light');
ensureDir('assets/screenshots/mobile');
ensureDir('assets/hero');

// ---------------------------------------------------------------------------
// Desktop flow (dark first, then light)
// ---------------------------------------------------------------------------
const desk = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
const page = await desk.newPage();
watch(page);

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForTimeout(400);
await page.screenshot({ path: join(ROOT, 'assets/screenshots/dark/desk-hero.png') });

// Seed sketchbook page: a watercolor wash with a brush-pen flourish
await page.getByRole('button', { name: /Open a fresh page/i }).click();
await page.waitForURL(/\/draw\//);
await page.waitForTimeout(500);
await pickInstrument(page, /Wet Paint/i, /Watercolor/);
await stroke(page, await wavePath(430, 360, 1010, 50, 1.3));
await stroke(page, await wavePath(470, 470, 980, 38, 1.1));
await pickInstrument(page, /Ink & Pen/i, /Brush Pen/);
await stroke(page, await wavePath(500, 560, 940, 46, 1.5));
await pickInstrument(page, /Dry Media/i, /Colored Pencil/);
await page.locator('.dock-btn--swatch').click();
const color = page.getByRole('dialog', { name: 'Color tray' });
await color.getByLabel('Palette').selectOption('colored-pencil');
await color.getByRole('button', { name: /Marigold #f2b632/i }).click();
await page.keyboard.press('Escape');
await stroke(page, await wavePath(520, 260, 900, 24, 2));
const title = page.locator('.editor-title');
await title.fill('Morning wash');
await title.blur();
await maybeSaved(page);

await page.screenshot({ path: join(ROOT, 'assets/screenshots/dark/editor.png') });

await page.locator('.dock-btn--instrument').click();
await page.waitForTimeout(350);
await page.screenshot({ path: join(ROOT, 'assets/screenshots/dark/pencil-case.png') });
await page.keyboard.press('Escape');

await page.locator('.dock-btn--swatch').click();
await page.waitForTimeout(350);
await page.screenshot({ path: join(ROOT, 'assets/screenshots/dark/color-tray.png') });
await page.keyboard.press('Escape');

await page.getByRole('button', { name: /Layers, 1 total/i }).click();
await page.waitForTimeout(350);
await page.screenshot({ path: join(ROOT, 'assets/screenshots/dark/layers.png') });
await page.keyboard.press('Escape');

await backToDesk(page);

// Coloring sheets
await page.goto(`${BASE}/sheets`, { waitUntil: 'networkidle' });
await page.waitForTimeout(500);
await page.screenshot({ path: join(ROOT, 'assets/screenshots/dark/sheets.png') });
await page.getByRole('button', { name: 'Color this page' }).first().click();
await page.waitForURL(/\/draw\//, { timeout: 15_000 });
await page.waitForSelector('.canvas-stage__canvas');
await page.waitForTimeout(700);

// Fill a few mandala petals with palette colors
const fillPoints = [
  [{ docX: 600, docY: 500 }, /Ultramarine #2b4c9b/i],
  [{ docX: 600, docY: 1000 }, /Cadmium Yellow #f2c230/i],
  [{ docX: 350, docY: 750 }, /Cadmium Red #c8372d/i],
  [{ docX: 850, docY: 750 }, /Sap Green #4d7c3a/i],
];
for (const [pt, swatch] of fillPoints) {
  await page.locator('.dock-btn--swatch').click();
  const tray = page.getByRole('dialog', { name: 'Color tray' });
  await tray.getByRole('button', { name: swatch }).click();
  await page.keyboard.press('Escape');
  await page.keyboard.press('g');
  const vp = docToViewport(1200, 1500, pt.docX, pt.docY);
  await page.mouse.click(vp.x, vp.y);
  await page.waitForTimeout(220);
}
await maybeSaved(page);
await page.screenshot({ path: join(ROOT, 'assets/screenshots/dark/coloring.png') });
await maybeSaved(page);
await backToDesk(page);

// Starter page (shows the engine's richer artwork)
await page.locator('.starter-card__button', { hasText: 'Watercolor Horizon' }).click();
await page.waitForURL(/\/draw\//, { timeout: 15_000 });
await page.waitForSelector('.canvas-stage__canvas');
await page.waitForTimeout(800);
await page.screenshot({ path: join(ROOT, 'assets/screenshots/dark/starter-editor.png') });
await page.screenshot({ path: join(ROOT, 'assets/hero/hero-dark.png') });
await backToDesk(page);
await page.waitForTimeout(300);
await page.screenshot({ path: join(ROOT, 'assets/screenshots/dark/desk-library.png') });

// Switch to light theme
await page.getByRole('button', { name: /Switch to light mode/i }).click();
await page.waitForTimeout(300);
await page.screenshot({ path: join(ROOT, 'assets/screenshots/light/desk-library.png') });

await page.getByRole('link', { name: 'Morning wash' }).first().click();
await page.waitForURL(/\/draw\//);
await page.waitForSelector('.canvas-stage__canvas');
await page.waitForTimeout(700);
await page.screenshot({ path: join(ROOT, 'assets/screenshots/light/editor.png') });
await page.locator('.dock-btn--instrument').click();
await page.waitForTimeout(350);
await page.screenshot({ path: join(ROOT, 'assets/screenshots/light/pencil-case.png') });
await page.keyboard.press('Escape');
await page.waitForTimeout(300);
await backToDesk(page);
await page.locator('.starter-card__button', { hasText: 'Watercolor Horizon' }).click();
await page.waitForSelector('.canvas-stage__canvas');
await page.waitForTimeout(800);
await page.screenshot({ path: join(ROOT, 'assets/screenshots/light/starter-editor.png') });
await page.screenshot({ path: join(ROOT, 'assets/hero/hero-light.png') });
await page.goto(`${BASE}/sheets`, { waitUntil: 'networkidle' });
await page.waitForTimeout(500);
await page.screenshot({ path: join(ROOT, 'assets/screenshots/light/sheets.png') });
await page.goto(`${BASE}/about`, { waitUntil: 'networkidle' });
await page.waitForTimeout(300);
await page.screenshot({ path: join(ROOT, 'assets/screenshots/light/about.png') });
await desk.close();

// ---------------------------------------------------------------------------
// Social preview card (1200×630)
// ---------------------------------------------------------------------------
const socialCtx = await browser.newContext({ viewport: { width: 1200, height: 630 }, colorScheme: 'dark' });
const social = await socialCtx.newPage();
watch(social);
await social.goto(BASE, { waitUntil: 'networkidle' });
await social.evaluate(async () => {
  await document.fonts.ready;
  // reuse the spiral favicon mark inside a cream tile
  const favicon = await fetch('/icons/favicon.svg').then((r) => r.text());
  const spiralStart = favicon.indexOf('<path');
  const spiral = favicon.slice(spiralStart, favicon.lastIndexOf('</svg>'));
  const tile = `<svg width="176" height="176" viewBox="0 0 256 256" aria-hidden="true"><rect width="256" height="256" rx="56" fill="#fff7ec"/>${spiral.replace(
    'stroke="#fff7ec"',
    'stroke="#cc4b2a"',
  ).replace('stroke-width="17"', 'stroke-width="20"')}</svg>`;
  document.head.innerHTML = '<title>OpenDoodle — social preview</title>';
  document.body.innerHTML = `
    <div style="position:fixed;inset:0;background:#cc4b2a;color:#fff7ec;display:flex;flex-direction:column;justify-content:space-between;padding:72px 84px;box-sizing:border-box;font-family:'Inter Variable',sans-serif;">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;">
        <div>
          <div style="font-family:'Fraunces Variable',serif;font-size:112px;line-height:0.95;letter-spacing:-0.03em;">
            <span style="font-weight:480;">Open</span><span style="font-weight:780;">Doodle</span>
          </div>
          <div style="margin-top:26px;font-size:30px;font-weight:500;opacity:0.94;max-width:760px;line-height:1.35;">
            A calm digital stationery studio. Twenty-two real-feeling art supplies, on your device, forever.
          </div>
        </div>
        ${tile}
      </div>
      <div style="display:flex;gap:36px;align-items:center;font-size:20px;font-weight:600;opacity:0.92;letter-spacing:0.01em;">
        <span>Free &amp; open source</span><span>·</span><span>Local-first &amp; offline</span><span>·</span><span>No accounts, no tracking</span>
        <span style="margin-left:auto;font-family:'Fraunces Variable',serif;font-size:26px;font-weight:600;">doodle.kovina.org</span>
      </div>
    </div>`;
});
await social.waitForTimeout(400);
await social.screenshot({ path: join(ROOT, 'public/social-preview.png') });
copyFileSync(join(ROOT, 'public/social-preview.png'), join(ROOT, 'assets/branding/social-preview.png'));
await socialCtx.close();

// ---------------------------------------------------------------------------
// Mobile captures (390×844, light)
// ---------------------------------------------------------------------------
const mobileCtx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  hasTouch: true,
  isMobile: true,
  colorScheme: 'light',
});
const mobile = await mobileCtx.newPage();
watch(mobile);
await mobile.goto(BASE, { waitUntil: 'networkidle' });
await mobile.waitForTimeout(400);
await mobile.screenshot({ path: join(ROOT, 'assets/screenshots/mobile/desk.png') });
await mobile.getByRole('button', { name: /Open a fresh page/i }).click();
await mobile.waitForURL(/\/draw\//);
await mobile.waitForSelector('.canvas-stage__canvas');
await mobile.waitForTimeout(600);
await mobile.locator('.dock-btn--instrument').click();
await mobile.waitForTimeout(350);
await mobile.screenshot({ path: join(ROOT, 'assets/screenshots/mobile/pencil-case.png') });
await mobile.getByRole('tab', { name: /Ink & Pen/i }).click();
await mobile.getByRole('option', { name: /Brush Pen/ }).click();
await mobile.waitForTimeout(200);
const mbox = await mobile.locator('.canvas-stage__canvas').boundingBox();
await mobile.mouse.move(mbox.x + 70, mbox.y + 360);
await mobile.mouse.down();
for (let i = 1; i <= 22; i++) {
  await mobile.mouse.move(mbox.x + 70 + i * 10, mbox.y + 360 + Math.sin(i / 3) * 44, { steps: 3 });
}
await mobile.mouse.up();
await mobile.waitForTimeout(400);
await mobile.screenshot({ path: join(ROOT, 'assets/screenshots/mobile/editor.png') });
await mobileCtx.close();

await browser.close();

if (errors.length > 0) {
  console.error('Console errors captured during asset capture:\n' + errors.join('\n'));
  process.exit(1);
}
writeFileSync(
  join(ROOT, 'assets/screenshots/README.md'),
  `# OpenDoodle screenshots\n\nCaptured ${new Date().toISOString().slice(0, 10)} from the production build by \`scripts/capture-assets.mjs\`.\n\n- \`dark/\` — 1440×900 desktop, dark mode (default)\n- \`light/\` — 1440×900 desktop, light mode\n- \`mobile/\` — 390×844 phone, light mode\n`,
);
console.log('Assets captured: screenshots (dark/light/mobile), hero images and social preview.');
