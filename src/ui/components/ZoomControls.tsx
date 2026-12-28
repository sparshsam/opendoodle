import { Glyph } from '../icons/Glyphs';
import type { EditorController, UiSnapshot } from '../editor/editor-controller';

export function ZoomControls({ controller, snap }: { controller: EditorController; snap: UiSnapshot }) {
  return (
    <div className="zoom-controls" role="group" aria-label="Zoom">
      <button type="button" className="zoom-btn" onClick={() => controller.zoomBy(1 / 1.2)} aria-label="Zoom out" title="Zoom out (−)">
        <Glyph name="zoom-out" size={17} />
      </button>
      <button
        type="button"
        className="zoom-btn zoom-btn--value mono"
        onClick={() => controller.fitView()}
        aria-label={`Zoom ${snap.zoomPercent} percent. Reset to fit page`}
        title="Fit page to screen (0)"
      >
        {snap.zoomPercent}%
      </button>
      <button type="button" className="zoom-btn" onClick={() => controller.zoomBy(1.2)} aria-label="Zoom in" title="Zoom in (+)">
        <Glyph name="zoom-in" size={17} />
      </button>
      <button type="button" className="zoom-btn" onClick={() => controller.fitView()} aria-label="Fit page to screen" title="Fit page (0)">
        <Glyph name="fit" size={17} />
      </button>
    </div>
  );
}
