import { Glyph, type GlyphName } from '../icons/Glyphs';
import type { EditorController, ToolId, UiSnapshot } from '../editor/editor-controller';

interface ToolEntry {
  id: ToolId;
  label: string;
  glyph: GlyphName;
  key: string;
}

const TOOLS: ToolEntry[] = [
  { id: 'select', label: 'Select & transform', glyph: 'select', key: 'V' },
  { id: 'fill', label: 'Fill with color', glyph: 'bucket', key: 'G' },
  { id: 'shape', label: 'Shapes', glyph: 'shape', key: 'U' },
  { id: 'smudge', label: 'Smudge', glyph: 'smudge', key: 'M' },
  { id: 'ruler', label: 'Ruler', glyph: 'ruler', key: 'R' },
  { id: 'stencil', label: 'Stencil', glyph: 'stencil', key: 'O' },
  { id: 'eyedropper', label: 'Pick color', glyph: 'eyedropper', key: 'I' },
];

export function ToolsRail({ controller, snap }: { controller: EditorController; snap: UiSnapshot }) {
  const symmetryOn = snap.symmetryMode !== 'off';
  return (
    <div className="tools-rail" role="toolbar" aria-label="Tools" aria-orientation="vertical">
      {TOOLS.map((tool) => (
        <button
          key={tool.id}
          type="button"
          className={`rail-button${snap.tool === tool.id ? ' is-active' : ''}`}
          aria-pressed={snap.tool === tool.id}
          aria-label={`${tool.label} (${tool.key})`}
          title={`${tool.label} (${tool.key})`}
          onClick={() => controller.setTool(tool.id)}
        >
          <Glyph name={tool.id === 'select' && snap.selectionTool === 'lasso' ? 'lasso' : tool.glyph} size={20} />
        </button>
      ))}
      <span className="rail-divider" aria-hidden="true" />
      <button
        type="button"
        className={`rail-button${symmetryOn ? ' is-active' : ''}`}
        aria-label={`Symmetry${symmetryOn ? ` (${snap.symmetryMode})` : ''}`}
        title="Symmetry"
        onClick={() => controller.openPanel('symmetry')}
      >
        <Glyph name="symmetry" size={20} />
      </button>
    </div>
  );
}
