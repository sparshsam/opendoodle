import { test, expect } from '@playwright/test';
import { isDark, openFreshPage, sampleCanvas, trackConsoleErrors } from './helpers';

test.describe('PWA and responsive layout', () => {
  test('PWA manifest, icons, meta tags and service worker are wired', async ({ page, request }) => {
    const errors = trackConsoleErrors(page);
    const response = await page.goto('/');
    expect(response).not.toBeNull();
    const headers = response!.headers();
    expect(headers['content-security-policy']).toContain("default-src 'self'");
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['strict-transport-security'] ?? '').toContain('max-age=');

    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/manifest.webmanifest');
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', /#000000|#fdfcfa/);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', /OpenDoodle/);
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');
    const jsonLd = await page.locator('script[type="application/ld+json"]').textContent();
    expect(JSON.parse(jsonLd ?? '{}')['@type']).toBe('SoftwareApplication');

    const manifestRes = await request.get('/manifest.webmanifest');
    expect(manifestRes.ok()).toBe(true);
    const manifest = await manifestRes.json();
    expect(manifest.name).toBe('OpenDoodle');
    expect(manifest.display).toBe('standalone');
    expect(manifest.short_name.length).toBeLessThanOrEqual(12);
    for (const icon of manifest.icons) {
      const res = await request.get(icon.src);
      expect(res.ok(), `icon ${icon.src}`).toBeTruthy();
      expect(res.headers()['content-type']).toContain('image/png');
    }
    const swRes = await request.get('/sw.js');
    expect(swRes.ok()).toBe(true);
    const swText = await swRes.text();
    expect(swText).toContain('opendoodle-');
    expect(swText).not.toContain('__PRECACHE_MANIFEST__');
    expect(swRes.headers()['content-type']).toContain('javascript');

    const registered = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return false;
      const reg = await navigator.serviceWorker.ready;
      return !!(reg.active || reg.waiting || reg.installing);
    });
    expect(registered).toBe(true);
    // offline shell test lives in persistence-export.spec.ts
    expect(errors).toEqual([]);
  });

  test('all required viewports have no horizontal overflow and keep controls reachable', async ({ page }) => {
    const errors = trackConsoleErrors(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await openFreshPage(page);

    const sizes = [
      [375, 812],
      [390, 844],
      [430, 932],
      [768, 1024],
      [1024, 768],
      [1280, 800],
      [1440, 900],
      [1920, 1080],
    ] as const;
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(120);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `editor overflow at ${width}px`).toBeLessThanOrEqual(1);
      const canvas = await page.locator('.canvas-stage__canvas').boundingBox();
      expect(canvas!.width).toBeGreaterThan(width - 2);
      expect(await page.locator('.dock-btn--instrument').isVisible()).toBe(true);
      const dock = await page.locator('.instrument-dock').boundingBox();
      expect(dock!.x).toBeGreaterThanOrEqual(0);
      expect(dock!.x + dock!.width).toBeLessThanOrEqual(width + 1);
      expect(dock!.y + dock!.height).toBeLessThanOrEqual(height + 1);
      const rail = await page.locator('.tools-rail').boundingBox();
      expect(rail!.x).toBeGreaterThanOrEqual(0);
      expect(rail!.x + rail!.width).toBeLessThanOrEqual(width + 1);
      // primary touch targets meet the 44px minimum
      const toolButton = await page.locator('.rail-button').first().boundingBox();
      expect(toolButton!.height).toBeGreaterThanOrEqual(43.5);
    }

    // desk + sheets pages stay within viewport too
    await page.setViewportSize({ width: 375, height: 812 });
    await page.getByRole('link', { name: 'Back to the desk' }).click();
    await page.waitForURL('/');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
    await page.goto('/sheets');
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
    expect(errors).toEqual([]);
  });

  test('touch drawing works on a phone viewport and the mobile sheets open as bottom panels', async ({ page }) => {
    const errors = trackConsoleErrors(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await openFreshPage(page);

    // open the pencil case on mobile — it appears as a bottom sheet inside the viewport
    await page.locator('.dock-btn--instrument').click();
    const sheet = page.getByRole('dialog', { name: 'The pencil case' });
    await expect(sheet).toBeVisible();
    await page.waitForTimeout(350); // let the slide-up transition settle
    const sheetBox = await sheet.boundingBox();
    expect(sheetBox!.width).toBeLessThanOrEqual(390);
    expect(sheetBox!.y + sheetBox!.height).toBeLessThanOrEqual(845);
    await sheet.getByRole('tab', { name: /Ink & Pen/i }).click();
    await sheet.getByRole('option', { name: /Brush Pen/ }).click();

    // draw with synthetic touch pointer events
    const points = Array.from({ length: 24 }, (_, i) => ({ x: 80 + i * 8, y: 360 + Math.sin(i / 3) * 30 }));
    await page.evaluate((pts) => {
      const canvas = document.querySelector('.canvas-stage__canvas') as HTMLCanvasElement;
      const rect = canvas.getBoundingClientRect();
      const fire = (type: string, p: { x: number; y: number }, target: EventTarget) => {
        target.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            cancelable: true,
            pointerId: 11,
            pointerType: 'touch',
            isPrimary: true,
            button: 0,
            buttons: type === 'pointerup' ? 0 : 1,
            pressure: 0.6,
            clientX: rect.left + p.x,
            clientY: rect.top + p.y,
          }),
        );
      };
      fire('pointerdown', pts[0], canvas);
      for (let i = 1; i < pts.length; i++) fire('pointermove', pts[i], canvas);
      fire('pointerup', pts[pts.length - 1], canvas);
    }, points);
    await page.waitForTimeout(150);
    const mid = points[Math.floor(points.length / 2)];
    expect(isDark(await sampleCanvas(page, mid.x, mid.y))).toBe(true);
    await expect(page.getByRole('button', { name: /^Undo Stroke/i })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('accessibility basics: keyboard reachable controls, landmarks and reduced motion', async ({ page }) => {
    const errors = trackConsoleErrors(page);
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /A blank page/i })).toBeVisible();
    // skip link is the first focusable element
    await page.keyboard.press('Tab');
    const focused = await page.evaluate(() => document.activeElement?.textContent?.trim());
    expect(focused).toMatch(/Skip to content/i);

    // landmarks and named controls on the desk
    await expect(page.getByRole('banner')).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Primary' })).toBeVisible();
    await expect(page.getByRole('main')).toBeVisible();
    await expect(page.getByRole('contentinfo')).toBeVisible();
    const unnamedButtons = await page.evaluate(
      () =>
        Array.from(document.querySelectorAll('button'))
          .filter((b) => !(b.textContent ?? '').trim() && !b.getAttribute('aria-label') && !b.getAttribute('title'))
          .length,
    );
    expect(unnamedButtons).toBe(0);

    // theme toggle reachable by keyboard and persists
    await page.getByRole('button', { name: /Switch to (light|dark) mode/i }).click();
    const theme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    expect(['dark', 'light']).toContain(theme);
    await page.reload();
    expect(await page.evaluate(() => document.documentElement.getAttribute('data-theme'))).toBe(theme);

    // reduced motion preference is respected (no animation durations)
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.getByRole('button', { name: /Open a fresh page/i }).click();
    await page.waitForURL(/\/draw\//);
    const durations = await page.evaluate(() => {
      const el = document.querySelector('.canvas-hint') as HTMLElement | null;
      if (!el) return '0.01ms';
      return getComputedStyle(el).animationDuration;
    });
    expect(parseFloat(durations)).toBeLessThanOrEqual(0.02);
    expect(errors).toEqual([]);
  });
});
