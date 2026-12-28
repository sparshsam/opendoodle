import { useEffect, useState } from 'react';
import { getInstrument } from '../../engine/instruments';
import { Glyph } from '../icons/Glyphs';
import { Sheet } from './Sheet';
import { Slider } from './Slider';
import type { EditorController, UiSnapshot } from '../editor/editor-controller';

export function InstrumentPanel({ controller, snap }: { controller: EditorController; snap: UiSnapshot }) {
  const def = getInstrument(snap.instrumentId);
  const [presetName, setPresetName] = useState('');
  const userPresets = snap.userPresets.filter((p) => p.instrumentId === snap.instrumentId);
  useEffect(() => {
    if (snap.panel !== 'instrument') setPresetName('');
  }, [snap.panel]);

  return (
    <Sheet
      open={snap.panel === 'instrument'}
      title={def.name}
      onClose={() => controller.closePanel()}
      variant="side"
      id="instrument-panel"
      footer={
        <button type="button" className="btn btn--secondary" onClick={() => controller.resetInstrument()}>
          Reset to defaults
        </button>
      }
    >
      <p className="sheet-lede">{def.description}</p>

      <div className="panel-section">
        <h3 className="panel-heading">Adjust</h3>
        {def.controls.map((control) => (
          <Slider
            key={control.key}
            id={`control-${control.key}`}
            label={control.label}
            value={snap.instrumentSettings[control.key] ?? control.default}
            min={control.min}
            max={control.max}
            step={control.step}
            unit={control.unit}
            onChange={(v) => controller.updateSetting(control.key, v)}
          />
        ))}
      </div>

      <div className="panel-section">
        <h3 className="panel-heading">Ready-made presets</h3>
        <div className="chip-row">
          {def.presets.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="chip"
              onClick={() => controller.applyBuiltInPresetById(preset.id)}
              title={`Apply ${preset.name}`}
            >
              {preset.name}
            </button>
          ))}
        </div>
      </div>

      <div className="panel-section">
        <h3 className="panel-heading">Your presets</h3>
        {userPresets.length > 0 ? (
          <ul className="preset-list">
            {userPresets.map((preset) => (
              <li key={preset.id} className="preset-row">
                <button
                  type="button"
                  className="preset-row__apply"
                  onClick={() => controller.applyUserPresetById(preset.id)}
                >
                  {preset.color ? <span className="dock-swatch" style={{ background: preset.color }} aria-hidden="true" /> : null}
                  {preset.name}
                </button>
                <button
                  type="button"
                  className="icon-button icon-button--small"
                  aria-label={`Delete preset ${preset.name}`}
                  onClick={() => void controller.deleteUserPreset(preset.id)}
                >
                  <Glyph name="trash" size={15} />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="panel-note">Save a setting you love and it will appear here next time.</p>
        )}
        <form
          className="preset-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!presetName.trim()) return;
            void controller.saveUserPreset(presetName);
            setPresetName('');
          }}
        >
          <label className="visually-hidden" htmlFor="preset-name">
            Preset name
          </label>
          <input
            id="preset-name"
            className="input"
            placeholder="Name this preset…"
            maxLength={40}
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
          />
          <button type="submit" className="btn btn--secondary btn--small" disabled={!presetName.trim()}>
            Save preset
          </button>
        </form>
      </div>
    </Sheet>
  );
}
