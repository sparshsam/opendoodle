import { useEffect, useMemo, useState } from 'react';
import {
  PALETTES,
  getPalette,
} from '../../engine/content/palettes';
import { hexToRgb, mixPigment, rgbToHex, isValidHex } from '../../engine/core/color';
import { Sheet } from './Sheet';
import type { EditorController, UiSnapshot } from '../editor/editor-controller';

export function ColorPanel({ controller, snap }: { controller: EditorController; snap: UiSnapshot }) {
  const palette = getPalette(snap.paletteId);
  const [hexDraft, setHexDraft] = useState(snap.color);
  const [mixA, setMixA] = useState(palette.colors[0]?.hex ?? '#2b4c9b');
  const [mixB, setMixB] = useState(palette.colors[1]?.hex ?? '#f2c230');
  const [mixT, setMixT] = useState(50);

  useEffect(() => {
    setHexDraft(snap.color);
  }, [snap.color]);

  useEffect(() => {
    if (snap.panel !== 'color') return;
    const pal = getPalette(snap.paletteId);
    setMixA(pal.colors[0]?.hex ?? '#2b4c9b');
    setMixB(pal.colors[1]?.hex ?? '#f2c230');
    setMixT(50);
  }, [snap.panel, snap.paletteId]);

  const mixed = useMemo(() => {
    if (!isValidHex(mixA) || !isValidHex(mixB)) return null;
    return rgbToHex(mixPigment(hexToRgb(mixA), hexToRgb(mixB), mixT / 100));
  }, [mixA, mixB, mixT]);

  const applyHex = (value: string) => {
    if (isValidHex(value)) controller.setColor(value.startsWith('#') ? value : `#${value}`);
  };

  return (
    <Sheet open={snap.panel === 'color'} title="Color tray" onClose={() => controller.closePanel()} variant="side" id="color-panel">
      <div className="panel-section">
        <label className="field">
          <span className="field__label">Palette</span>
          <select className="input" value={palette.id} onChange={(e) => controller.setPalette(e.target.value)}>
            {PALETTES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <p className="panel-note">{palette.description}</p>
      </div>

      <div className="swatch-grid" role="group" aria-label={`${palette.name} swatches`}>
        {palette.colors.map((color) => {
          const selected = color.hex.toLowerCase() === snap.color.toLowerCase();
          return (
            <button
              key={color.name}
              type="button"
              className={`swatch swatch--large${selected ? ' is-active' : ''}`}
              style={{ background: color.hex }}
              onClick={() => controller.setColor(color.hex)}
              aria-label={`${color.name} ${color.hex}`}
              aria-pressed={selected}
              title={`${color.name} · ${color.hex}`}
            />
          );
        })}
      </div>

      {snap.recentColors.length > 0 ? (
        <div className="panel-section">
          <h3 className="panel-heading">Recent</h3>
          <div className="swatch-row" role="group" aria-label="Recent colors">
            {snap.recentColors.map((hex) => (
              <button
                key={hex}
                type="button"
                className={`swatch${hex.toLowerCase() === snap.color.toLowerCase() ? ' is-active' : ''}`}
                style={{ background: hex }}
                onClick={() => controller.setColor(hex)}
                aria-label={`Recent color ${hex}`}
                title={hex}
              />
            ))}
          </div>
        </div>
      ) : null}

      <div className="panel-section">
        <h3 className="panel-heading">Custom color</h3>
        <div className="custom-color">
          <input
            type="color"
            className="color-input"
            value={snap.color}
            aria-label="Pick a custom color"
            onChange={(e) => controller.setColor(e.target.value)}
          />
          <label className="visually-hidden" htmlFor="hex-input">
            Hex color value
          </label>
          <input
            id="hex-input"
            className="input mono"
            value={hexDraft}
            maxLength={7}
            spellCheck={false}
            placeholder="#cc4b2a"
            onChange={(e) => setHexDraft(e.target.value)}
            onBlur={() => applyHex(hexDraft)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') applyHex(hexDraft);
            }}
          />
        </div>
      </div>

      <div className="panel-section">
        <h3 className="panel-heading">Mix well</h3>
        <p className="panel-note">Blend two pigments like paint on a palette — blue and yellow make green.</p>
        <div className="mix-well">
          <label className="field">
            <span className="field__label">Pigment A</span>
            <select className="input" value={mixA} onChange={(e) => setMixA(e.target.value)}>
              {palette.colors.map((c) => (
                <option key={c.name} value={c.hex}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="field__label">Pigment B</span>
            <select className="input" value={mixB} onChange={(e) => setMixB(e.target.value)}>
              {palette.colors.map((c) => (
                <option key={c.name} value={c.hex}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <div className="mix-well__row">
            <span className="dock-swatch" style={{ background: mixA }} aria-hidden="true" />
            <input
              className="slider"
              type="range"
              min={0}
              max={100}
              step={1}
              value={mixT}
              aria-label="Mix ratio between pigment A and B"
              onChange={(e) => setMixT(Number(e.target.value))}
            />
            <span className="dock-swatch" style={{ background: mixB }} aria-hidden="true" />
          </div>
          {mixed ? (
            <button
              type="button"
              className="mix-result"
              onClick={() => controller.setColor(mixed)}
              aria-label={`Use mixed color ${mixed}`}
            >
              <span className="mix-result__chip" style={{ background: mixed }} aria-hidden="true" />
              <span>
                <strong>Use this mix</strong>
                <small className="mono">{mixed.toUpperCase()}</small>
              </span>
            </button>
          ) : null}
        </div>
      </div>
    </Sheet>
  );
}
