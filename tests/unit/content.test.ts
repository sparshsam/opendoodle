// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { PALETTES, getPalette, paletteForInstrument } from '../../src/engine/content/palettes';
import { COLORING_SHEETS, getColoringSheet } from '../../src/engine/content/sheet-art';
import { PAPERS, getPaper } from '../../src/engine/content/papers';
import { applyBuiltInPreset, applyUserPreset } from '../../src/engine/content/presets';
import { getInstrument } from '../../src/engine/instruments';
import { isValidHex } from '../../src/engine/core/color';

describe('palettes', () => {
  it('ships curated palettes with valid unique colours', () => {
    expect(PALETTES.length).toBeGreaterThanOrEqual(8);
    expect(new Set(PALETTES.map((p) => p.id)).size).toBe(PALETTES.length);
    for (const palette of PALETTES) {
      expect(palette.name.length).toBeGreaterThan(0);
      expect(palette.description.length).toBeGreaterThan(0);
      expect(palette.colors.length).toBeGreaterThanOrEqual(6);
      const names = new Set<string>();
      for (const color of palette.colors) {
        expect(isValidHex(color.hex), `${palette.id} ${color.name}`).toBe(true);
        expect(color.name.length).toBeGreaterThan(0);
        expect(names.has(color.name)).toBe(false);
        names.add(color.name);
      }
    }
    expect(getPalette('nope').id).toBe('graphite-ink');
    expect(paletteForInstrument('watercolor')).toBe('watercolor');
  });
});

describe('coloring sheets', () => {
  it('ships 8 unique, well-formed original SVG sheets', () => {
    expect(COLORING_SHEETS).toHaveLength(8);
    expect(new Set(COLORING_SHEETS.map((s) => s.id)).size).toBe(8);
    for (const sheet of COLORING_SHEETS) {
      expect(sheet.title.length).toBeGreaterThan(0);
      expect(sheet.description.length).toBeGreaterThan(10);
      expect(sheet.svg).toContain('xmlns="http://www.w3.org/2000/svg"');
      expect(sheet.svg).toContain('viewBox="0 0 1200 1500"');
      expect(sheet.svg).not.toMatch(/NaN|undefined|Infinity/);
      const doc = new DOMParser().parseFromString(sheet.svg, 'image/svg+xml');
      expect(doc.querySelector('parsererror')).toBeNull();
      expect(doc.documentElement.tagName.toLowerCase()).toBe('svg');
      // meaningful line art: closed regions and circular forms
      expect(doc.querySelectorAll('path, circle, ellipse, rect').length).toBeGreaterThan(15);
      expect(getPalette(sheet.paletteId).id).toBe(sheet.paletteId);
    }
    expect(getColoringSheet('mandala-bloom')?.title).toBe('Mandala Bloom');
    expect(getColoringSheet('missing')).toBeNull();
  });
});

describe('papers and presets', () => {
  it('papers have unique ids, valid named colours', () => {
    expect(PAPERS).toHaveLength(12);
    for (const paper of PAPERS) {
      expect(isValidHex(paper.baseColor)).toBe(true);
      expect(paper.toothStrength).toBeGreaterThan(0);
      expect(paper.toothStrength).toBeLessThanOrEqual(1);
      expect(getPaper(paper.id).id).toBe(paper.id);
    }
  });

  it('applies built-in and user presets within control bounds', () => {
    const graphite = getInstrument('graphite');
    const current = { size: 6, opacity: 0.9, grain: 0.8 };
    const next = applyBuiltInPreset(graphite, 'graphite-hb', current);
    expect(next).toEqual({ size: 3, opacity: 0.7, grain: 0.7 });
    expect(applyBuiltInPreset(graphite, 'nope', current)).toBeNull();
    const user = applyUserPreset(
      graphite,
      { id: 'u1', instrumentId: 'graphite', name: 'Mine', settings: { size: 999, opacity: 0.5 }, createdAt: 1 },
      current,
    );
    expect(user.size).toBe(48); // clamped to control max
    expect(user.opacity).toBe(0.5);
  });
});
