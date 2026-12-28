import { Sheet } from './Sheet';
import { Slider } from './Slider';
import type { EditorController, UiSnapshot } from '../editor/editor-controller';

const MODES: { id: 'off' | 'vertical' | 'horizontal' | 'radial'; label: string; hint: string }[] = [
  { id: 'off', label: 'Off', hint: 'Draw freely.' },
  { id: 'vertical', label: 'Vertical mirror', hint: 'Every mark is mirrored left ↔ right.' },
  { id: 'horizontal', label: 'Horizontal mirror', hint: 'Every mark is mirrored top ↕ bottom.' },
  { id: 'radial', label: 'Radial', hint: 'Every mark is repeated in a mandala around the centre.' },
];

export function SymmetryPanel({ controller, snap }: { controller: EditorController; snap: UiSnapshot }) {
  const mode = snap.symmetryMode;
  const hint = MODES.find((m) => m.id === mode)?.hint;
  return (
    <Sheet open={snap.panel === 'symmetry'} title="Symmetry" onClose={() => controller.closePanel()} variant="side" id="symmetry-panel">
      <p className="sheet-lede">Symmetry mirrors every stroke as you draw — perfect for mandalas, snowflakes and patterns.</p>
      <div className="option-list" role="group" aria-label="Symmetry mode">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            className={`option-card${mode === m.id ? ' is-active' : ''}`}
            aria-pressed={mode === m.id}
            onClick={() => controller.setSymmetryMode(m.id)}
          >
            <strong>{m.label}</strong>
            <small>{m.hint}</small>
          </button>
        ))}
      </div>
      {mode === 'radial' ? (
        <div className="panel-section">
          <Slider
            id="symmetry-segments"
            label="Segments"
            value={snap.symmetrySegments}
            min={2}
            max={12}
            step={1}
            onChange={(v) => controller.setSymmetrySegments(v)}
          />
        </div>
      ) : null}
      <p className="panel-note">{hint} Symmetry guides appear faintly on the canvas while a mode is on.</p>
    </Sheet>
  );
}
