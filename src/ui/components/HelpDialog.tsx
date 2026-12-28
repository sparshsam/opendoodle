import { Dialog } from './Dialog';
import type { EditorController, UiSnapshot } from '../editor/editor-controller';

const SHORTCUTS: [string, string][] = [
  ['V', 'Select tool'],
  ['B', 'Back to drawing'],
  ['G', 'Fill with color'],
  ['U', 'Shapes'],
  ['M', 'Smudge'],
  ['R / O', 'Ruler / stencil'],
  ['I', 'Pick color'],
  ['[ / ]', 'Smaller / larger supply'],
  ['Ctrl/Cmd + Z', 'Undo'],
  ['Ctrl/Cmd + Shift + Z', 'Redo'],
  ['Ctrl/Cmd + C / X / V', 'Copy, cut, paste selection'],
  ['Enter', 'Place a floating selection'],
  ['Delete', 'Delete selected pixels'],
  ['Escape', 'Cancel, place, or deselect'],
  ['Space + drag', 'Pan the desk'],
  ['+ / − / 0', 'Zoom in, zoom out, fit page'],
  ['?', 'Open this help'],
];

export function HelpDialog({ controller, snap }: { controller: EditorController; snap: UiSnapshot }) {
  return (
    <Dialog open={snap.panel === 'help'} title="Help & shortcuts" onClose={() => controller.closePanel()}>
      <div className="help-grid">
        <section>
          <h3>Drawing</h3>
          <p>
            Pick a supply from the pencil case at the bottom, then draw on the page. Mouse, touch and stylus all work —
            on a pressure-sensitive pen or tablet, press lighter for finer, lighter marks and tilt to shade with
            graphite and pencils. Two fingers pan and pinch-zoom on touch screens; scroll or Ctrl+scroll zooms with a
            mouse.
          </p>
        </section>
        <section>
          <h3>Rulers, stencils &amp; symmetry</h3>
          <p>
            Choose the ruler or stencil tool and drag on the page to place a guide. While a guide is near, strokes snap
            along its edge — anywhere within about 16 screen pixels. The symmetry tool mirrors or repeats every stroke as
            you draw. Both live on the page until you clear them.
          </p>
        </section>
        <section>
          <h3>Selecting &amp; moving</h3>
          <p>
            Choose Select, drag a rectangle or lasso an area, then drag inside it to move. Use the round handles to
            scale or rotate, and press Enter (or tap Place) when you are happy. Flip, copy, cut, paste and delete work
            on the active layer.
          </p>
        </section>
        <section>
          <h3>Your work</h3>
          <p>
            Every change is saved automatically on this device, with a recovery copy in case the tab closes mid-stroke.
            Export a PNG or a .doodle file any time from the ••• menu. Nothing is ever uploaded.
          </p>
        </section>
      </div>
      <h3 className="help-shortcuts-title">Keyboard shortcuts</h3>
      <dl className="shortcut-list">
        {SHORTCUTS.map(([keys, action]) => (
          <div key={keys} className="shortcut-row">
            <dt>
              <kbd>{keys}</kbd>
            </dt>
            <dd>{action}</dd>
          </div>
        ))}
      </dl>
    </Dialog>
  );
}
