import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { parseDoodle } from '../../src/engine/format/doodle';
import { PALETTES } from '../../src/engine/content/palettes';

const ROOT = process.cwd();

function pngSize(path: string): { width: number; height: number } {
  const buf = readFileSync(join(ROOT, path));
  expect(buf.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  expect(buf.subarray(12, 16).toString('ascii')).toBe('IHDR');
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

describe('brand icons and PWA assets', () => {
  it('ships the canonical 1024 source and every generated icon at the right size', () => {
    expect(pngSize('assets/app-icon/icon-source.png')).toEqual({ width: 1024, height: 1024 });
    const sizes: [string, number][] = [
      ['public/icons/icon-192.png', 192],
      ['public/icons/icon-256.png', 256],
      ['public/icons/icon-512.png', 512],
      ['public/icons/icon-maskable-192.png', 192],
      ['public/icons/icon-maskable-512.png', 512],
      ['public/icons/apple-touch-icon.png', 180],
      ['public/icons/apple-touch-icon-152x152.png', 152],
      ['public/icons/mstile-150x150.png', 150],
      ['public/icons/favicon-16.png', 16],
      ['public/icons/favicon-32.png', 32],
    ];
    for (const [path, size] of sizes) {
      expect(pngSize(path)).toEqual({ width: size, height: size });
    }
    const ico = readFileSync(join(ROOT, 'public/icons/favicon.ico'));
    expect(ico.readUInt16LE(2)).toBe(1); // type icon
    expect(ico.readUInt16LE(4)).toBe(2); // two images
    const svg = readFileSync(join(ROOT, 'public/icons/favicon.svg'), 'utf8');
    expect(svg).toContain('<svg');
    expect(svg).toContain('#cc4b2a');
    expect(existsSync(join(ROOT, 'public/favicon.ico'))).toBe(true);
    expect(existsSync(join(ROOT, 'assets/branding/logos/opendoodle-wordmark-dark.svg'))).toBe(true);
  });

  it('declares a valid PWA manifest with existing icons and required fields', () => {
    const manifest = JSON.parse(readFileSync(join(ROOT, 'public/manifest.webmanifest'), 'utf8'));
    expect(manifest.name).toBe('OpenDoodle');
    expect(manifest.short_name.length).toBeLessThanOrEqual(12);
    expect(manifest.display).toBe('standalone');
    expect(manifest.start_url).toBe('/');
    expect(manifest.theme_color).toBe('#000000');
    expect(manifest.background_color).toBe('#000000');
    expect(manifest.orientation).toBe('any');
    expect(manifest.description.length).toBeGreaterThan(20);
    const icons = manifest.icons as { src: string; sizes: string; purpose?: string }[];
    expect(icons.some((i) => i.sizes === '192x192')).toBe(true);
    expect(icons.some((i) => i.sizes === '512x512')).toBe(true);
    expect(icons.some((i) => i.sizes === '512x512' && i.purpose === 'maskable')).toBe(true);
    for (const icon of icons) {
      expect(existsSync(join(ROOT, 'public', icon.src.replace(/^\//, '')))).toBe(true);
    }
    for (const shortcut of manifest.shortcuts ?? []) {
      expect(shortcut.url).toBeTruthy();
    }
  });

  it('has a service worker template with injection placeholders and offline strategy', () => {
    const sw = readFileSync(join(ROOT, 'src/sw/service-worker.js'), 'utf8');
    expect(sw).toContain('/*__VERSION__*/');
    expect(sw).toContain('/*__PRECACHE_MANIFEST__*/');
    expect(sw).toContain('skipWaiting');
    expect(sw).toContain('clients.claim');
    expect(sw).toContain("request.mode === 'navigate'");
    expect(sw).not.toContain('eval(');
    expect(sw).not.toContain('importScripts');
  });

  it('ships valid Vercel headers and SPA rewrites', () => {
    const vercel = JSON.parse(readFileSync(join(ROOT, 'vercel.json'), 'utf8'));
    const headers = vercel.headers.flatMap((h: { headers: { key: string }[] }) => h.headers.map((x) => x.key));
    expect(headers).toContain('Content-Security-Policy');
    expect(headers).toContain('X-Content-Type-Options');
    expect(headers).toContain('Service-Worker-Allowed');
    const csp = vercel.headers[0].headers.find((h: { key: string }) => h.key === 'Content-Security-Policy').value;
    expect(csp).toContain("default-src 'self'");
    expect(csp).not.toContain("'unsafe-eval'");
    expect(vercel.rewrites[0].destination).toBe('/index.html');
    expect(existsSync(join(ROOT, 'public/robots.txt'))).toBe(true);
    expect(readFileSync(join(ROOT, 'public/sitemap.xml'), 'utf8')).toContain('https://doodle.kovina.org/');
  });
});

describe('starter artwork and content assets', () => {
  it('ships three valid, non-empty starter .doodle files listed in the manifest', async () => {
    const manifest = JSON.parse(readFileSync(join(ROOT, 'public/starters/manifest.json'), 'utf8'));
    expect(manifest).toHaveLength(3);
    for (const entry of manifest) {
      expect(entry.title.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(10);
      const bytes = new Uint8Array(readFileSync(join(ROOT, 'public/starters', entry.file)));
      expect(statSync(join(ROOT, 'public/starters', entry.file)).size).toBeGreaterThan(5000);
      const parsed = await parseDoodle(bytes);
      expect(parsed.document.title).toBe(entry.title);
      expect(parsed.document.layers.length).toBeGreaterThan(0);
      const hasContent = parsed.document.layers.some((l) => l.tiles.contentBounds() !== null);
      expect(hasContent).toBe(true);
      expect(parsed.preview).not.toBeNull();
    }
  });

  it('references a palette that exists for every coloring sheet', async () => {
    const { COLORING_SHEETS } = await import('../../src/engine/content/sheet-art');
    const ids = new Set(PALETTES.map((p) => p.id));
    for (const sheet of COLORING_SHEETS) {
      expect(ids.has(sheet.paletteId)).toBe(true);
    }
  });
});
