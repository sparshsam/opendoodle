import { getInstrument } from '../../engine/instruments';
import { Sheet } from './Sheet';
import { Slider } from './Slider';
import type { EditorController, UiSnapshot } from '../editor/editor-controller';

const QUICK_SIZES = [1, 2, 4, 8, 16, 32, 64];

export function SizePanel({ controller, snap }: { controller: EditorController; snap: UiSnapshot }) {
  const def = getInstrument(snap.instrumentId);
  const control = def.controls.find((c) => c.key === 'size');
  if (!control) return null;
  const value = snap.instrumentSettings.size ?? control.default;
  return (
    <Sheet open={snap.panel === 'size'} title="Size" onClose={() => controller.closePanel()} variant="side" id="size-panel">
      <div className="size-preview" aria-hidden="true">
        <span
          className="size-preview__dot"
          style={{
            width: Math.min(140, Math.max(4, value * 2)),
            height: Math.min(140, Math.max(4, value * 2)),
            background: snap.color,
          }}
        />
        <span className="mono size-preview__value">{Math.round(value)} px</span>
      </div>
      <Slider
        id="dock-size-slider"
        label={`${def.name} size`}
        value={value}
        min={control.min}
        max={control.max}
        step={control.step}
        unit="px"
        onChange={(v) => controller.updateSetting('size', v)}
      />
      <div className="chip-row" aria-label="Quick sizes">
        {QUICK_SIZES.filter((s) => s >= control.min && s <= control.max).map((s) => (
          <button
            key={s}
            type="button"
            className={`chip${Math.round(value) === s ? ' is-active' : ''}`}
            aria-pressed={Math.round(value) === s}
            onClick={() => controller.updateSetting('size', s)}
          >
            {s}
          </button>
        ))}
      </div>
      <p className="panel-note">Tip: use [ and ] to nudge the size without leaving the canvas.</p>
    </Sheet>
  );
}
