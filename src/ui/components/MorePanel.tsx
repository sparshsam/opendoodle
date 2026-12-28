import { Link } from '../app/router';
import { Glyph } from '../icons/Glyphs';
import { Sheet } from './Sheet';
import type { EditorController, UiSnapshot } from '../editor/editor-controller';

export function MorePanel({ controller, snap }: { controller: EditorController; snap: UiSnapshot }) {
  const closeThen = (fn: () => void | Promise<void>) => {
    controller.closePanel();
    void fn();
  };
  return (
    <Sheet open={snap.panel === 'more'} title="This page" onClose={() => controller.closePanel()} variant="side" id="more-panel">
      <ul className="menu-list">
        <li>
          <button type="button" className="menu-row" onClick={() => closeThen(() => controller.exportPng(true))}>
            <Glyph name="download" size={18} />
            <span>
              <strong>Export PNG</strong>
              <small>Flattened artwork with its paper</small>
            </span>
          </button>
        </li>
        <li>
          <button type="button" className="menu-row" onClick={() => closeThen(() => controller.exportPng(false))}>
            <Glyph name="download" size={18} />
            <span>
              <strong>Export transparent PNG</strong>
              <small>Just your ink and paint, no paper</small>
            </span>
          </button>
        </li>
        <li>
          <button type="button" className="menu-row" onClick={() => closeThen(() => controller.exportDoodle())}>
            <Glyph name="file" size={18} />
            <span>
              <strong>Save .doodle artwork</strong>
              <small>Open format with every layer kept editable</small>
            </span>
          </button>
        </li>
        <li>
          <button
            type="button"
            className="menu-row"
            onClick={() => {
              controller.openPanel('paper');
            }}
          >
            <Glyph name="grid" size={18} />
            <span>
              <strong>Change paper</strong>
              <small>Currently {snap.paperId.replace(/-/g, ' ')}</small>
            </span>
          </button>
        </li>
        <li>
          <button
            type="button"
            className="menu-row"
            onClick={() => {
              controller.openPanel('help');
            }}
          >
            <Glyph name="help" size={18} />
            <span>
              <strong>Help &amp; shortcuts</strong>
              <small>Gestures, keys and instrument tips</small>
            </span>
          </button>
        </li>
        <li>
          <Link to="/about" className="menu-row" onClick={() => controller.closePanel()}>
            <Glyph name="sparkle" size={18} />
            <span>
              <strong>About OpenDoodle</strong>
              <small>Privacy, licence and the Kovina studio</small>
            </span>
          </Link>
        </li>
      </ul>
    </Sheet>
  );
}
