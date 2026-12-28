import { getInstrument } from '../../engine/instruments';
import type { GlyphName } from '../icons/Glyphs';
import { Glyph } from '../icons/Glyphs';
import type { EditorController, UiSnapshot } from '../editor/editor-controller';

export function InstrumentDock({ controller, snap }: { controller: EditorController; snap: UiSnapshot }) {
  const def = getInstrument(snap.instrumentId);
  const size = snap.instrumentSettings.size ?? 4;
  return (
    <div className="instrument-dock" role="toolbar" aria-label="Drawing supplies">
      <button
        type="button"
        className="dock-btn dock-btn--instrument"
        onClick={() => controller.openPanel('case')}
        aria-label={`Open pencil case. Current supply: ${def.name}`}
        title="Open the pencil case"
      >
        <span className="dock-btn__glyph">
          <Glyph name={def.glyph as GlyphName} size={22} />
          {def.family !== 'eraser' ? (
            <span className="dock-btn__dot" style={{ background: snap.color }} aria-hidden="true" />
          ) : null}
        </span>
        <span className="dock-btn__text">
          <small>Supply</small>
          <strong>{def.name}</strong>
        </span>
        <Glyph name="chevron-down" size={15} />
      </button>
      <span className="dock-sep" aria-hidden="true" />
      <button
        type="button"
        className="dock-btn dock-btn--swatch"
        onClick={() => controller.openPanel('color')}
        aria-label={`Color ${snap.color}. Open color tray`}
        title="Color tray"
      >
        <span className="dock-swatch" style={{ background: snap.color }} aria-hidden="true" />
        <span className="dock-btn__text">
          <small>Color</small>
          <strong className="mono">{snap.color.toUpperCase()}</strong>
        </span>
      </button>
      <span className="dock-sep" aria-hidden="true" />
      <button
        type="button"
        className="dock-btn dock-btn--size"
        onClick={() => controller.openPanel('size')}
        aria-label={`Size ${Math.round(size)} pixels. Adjust size`}
        title="Adjust size"
      >
        <span className="dock-size-dot" aria-hidden="true">
          <span style={{ width: Math.max(2, Math.min(20, size)), height: Math.max(2, Math.min(20, size)) }} />
        </span>
        <span className="dock-btn__text">
          <small>Size</small>
          <strong className="mono">{Math.round(size)} px</strong>
        </span>
      </button>
      <span className="dock-sep" aria-hidden="true" />
      <button
        type="button"
        className="dock-btn dock-btn--icon"
        onClick={() => controller.openPanel('instrument')}
        aria-label="Instrument settings and presets"
        title="Settings & presets"
      >
        <Glyph name="sliders" size={20} />
      </button>
    </div>
  );
}
