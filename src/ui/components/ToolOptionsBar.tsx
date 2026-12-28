import type { EditorController, UiSnapshot } from '../editor/editor-controller';
import type { ShapeType } from '../../engine/tools/shapes';
import { Glyph } from '../icons/Glyphs';
import { Slider } from './Slider';

const SHAPES: { id: ShapeType; label: string }[] = [
  { id: 'line', label: 'Line' },
  { id: 'rectangle', label: 'Rectangle' },
  { id: 'ellipse', label: 'Ellipse' },
  { id: 'polygon', label: 'Polygon' },
];

export function ToolOptionsBar({ controller, snap }: { controller: EditorController; snap: UiSnapshot }) {
  const isSelectContext = snap.tool === 'select' || snap.hasSelection || snap.hasFloating;

  if (isSelectContext) {
    return (
      <div className="tool-options" role="toolbar" aria-label="Selection options">
        {snap.tool === 'select' && !snap.hasFloating ? (
          <div className="segmented" role="group" aria-label="Selection shape">
            <button
              type="button"
              className={`segmented__btn${snap.selectionTool === 'rect' ? ' is-active' : ''}`}
              aria-pressed={snap.selectionTool === 'rect'}
              onClick={() => controller.setSelectionTool('rect')}
              title="Rectangular selection"
            >
              <Glyph name="select" size={15} /> Rect
            </button>
            <button
              type="button"
              className={`segmented__btn${snap.selectionTool === 'lasso' ? ' is-active' : ''}`}
              aria-pressed={snap.selectionTool === 'lasso'}
              onClick={() => controller.setSelectionTool('lasso')}
              title="Freehand lasso selection"
            >
              <Glyph name="lasso" size={15} /> Lasso
            </button>
          </div>
        ) : null}
        {snap.hasSelection || snap.hasFloating ? (
          <>
            <button type="button" className="opt-btn" onClick={() => controller.copyToClipboard()} title="Copy (Ctrl/Cmd+C)">
              <Glyph name="copy" size={15} /> <span>Copy</span>
            </button>
            <button type="button" className="opt-btn" onClick={() => controller.cutToClipboard()} title="Cut (Ctrl/Cmd+X)">
              <Glyph name="cut" size={15} /> <span>Cut</span>
            </button>
            <button type="button" className="opt-btn" onClick={() => controller.flipSelection('x')} title="Flip horizontally">
              <Glyph name="flip-h" size={15} /> <span>Flip H</span>
            </button>
            <button type="button" className="opt-btn" onClick={() => controller.flipSelection('y')} title="Flip vertically">
              <Glyph name="flip-v" size={15} /> <span>Flip V</span>
            </button>
            {!snap.hasFloating ? (
              <button type="button" className="opt-btn" onClick={() => controller.liftSelectionForTransform()} title="Scale or rotate selection">
                <Glyph name="edit" size={15} /> <span>Transform</span>
              </button>
            ) : (
              <button type="button" className="opt-btn opt-btn--primary" onClick={() => controller.endFloating()} title="Place selection (Enter)">
                <Glyph name="place" size={15} /> <span>Place</span>
              </button>
            )}
            <button type="button" className="opt-btn" onClick={() => controller.deleteSelection()} title="Delete selected pixels">
              <Glyph name="trash-selection" size={15} /> <span>Delete</span>
            </button>
            <button type="button" className="opt-btn" onClick={() => controller.deselect()} title="Deselect (Escape)">
              <Glyph name="close" size={15} /> <span>Deselect</span>
            </button>
          </>
        ) : null}
        {snap.hasClipboard ? (
          <button type="button" className="opt-btn" onClick={() => controller.pasteFromClipboard()} title="Paste (Ctrl/Cmd+V)">
            <Glyph name="file" size={15} /> <span>Paste</span>
          </button>
        ) : null}
        {!snap.hasSelection && !snap.hasFloating && snap.tool === 'select' ? (
          <span className="tool-options__hint">Drag on the page to select an area.</span>
        ) : null}
      </div>
    );
  }

  if (snap.tool === 'shape') {
    return (
      <div className="tool-options" role="toolbar" aria-label="Shape options">
        <div className="segmented" role="group" aria-label="Shape type">
          {SHAPES.map((shape) => (
            <button
              key={shape.id}
              type="button"
              className={`segmented__btn${snap.shapeType === shape.id ? ' is-active' : ''}`}
              aria-pressed={snap.shapeType === shape.id}
              onClick={() => controller.setShapeType(shape.id)}
            >
              {shape.label}
            </button>
          ))}
        </div>
        {snap.shapeType !== 'line' ? (
          <button
            type="button"
            className={`opt-btn${snap.shapeFill ? ' is-active' : ''}`}
            aria-pressed={snap.shapeFill}
            onClick={() => controller.setShapeFill(!snap.shapeFill)}
            title="Fill the shape with the current color"
          >
            <Glyph name="bucket" size={15} /> <span>Fill</span>
          </button>
        ) : null}
        {snap.shapeType === 'polygon' ? (
          <div className="stepper" role="group" aria-label="Polygon sides">
            <button type="button" className="stepper__btn" onClick={() => controller.setShapeSides(snap.shapeSides - 1)} aria-label="Fewer sides" disabled={snap.shapeSides <= 3}>
              <Glyph name="minus" size={14} />
            </button>
            <span className="stepper__value mono" aria-live="polite">
              {snap.shapeSides} sides
            </span>
            <button type="button" className="stepper__btn" onClick={() => controller.setShapeSides(snap.shapeSides + 1)} aria-label="More sides" disabled={snap.shapeSides >= 12}>
              <Glyph name="plus" size={14} />
            </button>
          </div>
        ) : null}
        <span className="tool-options__hint">Drag to draw with your current supply.</span>
      </div>
    );
  }

  if (snap.tool === 'smudge') {
    return (
      <div className="tool-options tool-options--sliders" role="toolbar" aria-label="Smudge options">
        <Slider id="smudge-size" label="Size" value={snap.smudgeSize} min={6} max={120} step={1} unit="px" onChange={(v) => controller.setSmudgeSize(v)} />
        <Slider id="smudge-strength" label="Strength" value={snap.smudgeStrength} min={0.1} max={1} step={0.05} unit="%" onChange={(v) => controller.setSmudgeStrength(v)} />
      </div>
    );
  }

  if (snap.tool === 'fill') {
    return (
      <div className="tool-options tool-options--sliders" role="toolbar" aria-label="Fill options">
        <Slider id="fill-tolerance" label="Tolerance" value={snap.fillTolerance} min={0} max={140} step={2} unit="px" onChange={(v) => controller.setFillTolerance(v)} />
        <button
          type="button"
          className={`opt-btn${snap.fillGlobal ? ' is-active' : ''}`}
          aria-pressed={snap.fillGlobal}
          onClick={() => controller.setFillGlobal(!snap.fillGlobal)}
          title="Fill every matching pixel on the page instead of the connected area"
        >
          <Glyph name="sparkle" size={15} /> <span>Fill all matching</span>
        </button>
      </div>
    );
  }

  if (snap.tool === 'ruler' || snap.tool === 'stencil') {
    return (
      <div className="tool-options" role="toolbar" aria-label="Guide options">
        <span className="tool-options__hint">
          {snap.tool === 'ruler' ? 'Drag to lay down a ruler.' : 'Drag to place an oval stencil.'} Strokes near it snap to
          the edge.
        </span>
        {snap.guideCount > 0 ? (
          <button type="button" className="opt-btn" onClick={() => controller.clearGuides()}>
            <Glyph name="trash" size={15} /> <span>Clear guides ({snap.guideCount})</span>
          </button>
        ) : null}
      </div>
    );
  }

  if (snap.tool === 'eyedropper') {
    return (
      <div className="tool-options" role="toolbar" aria-label="Color picker">
        <span className="tool-options__hint">Tap any color on the page to pick it up for your supply.</span>
      </div>
    );
  }

  if (snap.tool === 'draw' && snap.guideCount > 0) {
    return (
      <div className="tool-options" role="toolbar" aria-label="Guide status">
        <span className="tool-options__hint">Snapping to {snap.guideCount} guide{snap.guideCount === 1 ? '' : 's'}.</span>
        <button type="button" className="opt-btn" onClick={() => controller.clearGuides()}>
          <Glyph name="trash" size={15} /> <span>Clear guides</span>
        </button>
      </div>
    );
  }

  return null;
}
