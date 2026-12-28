import { useEffect, useState } from 'react';
import { Link } from '../app/router';
import { Glyph } from '../icons/Glyphs';
import type { EditorController, UiSnapshot } from '../editor/editor-controller';
import { AutosaveSchedulerText } from './AutosaveStatus';

function TitleInput({ controller, title }: { controller: EditorController; title: string }) {
  const [value, setValue] = useState(title);
  useEffect(() => {
    setValue(title);
  }, [title]);
  const commit = () => {
    const next = value.trim() || 'Untitled page';
    if (next !== title) controller.setTitle(next);
    setValue(next);
  };
  return (
    <input
      className="editor-title"
      value={value}
      aria-label="Page title"
      maxLength={120}
      spellCheck={false}
      onChange={(e) => setValue(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.currentTarget.blur();
        } else if (e.key === 'Escape') {
          setValue(title);
          e.currentTarget.blur();
        }
      }}
    />
  );
}

export function TopBar({ controller, snap }: { controller: EditorController; snap: UiSnapshot }) {
  return (
    <header className="editor-topbar">
      <div className="editor-topbar__group">
        <Link to="/" className="icon-button" aria-label="Back to the desk" title="Back to the desk">
          <Glyph name="back" size={19} />
        </Link>
        <TitleInput controller={controller} title={snap.title} />
        <AutosaveSchedulerText status={snap.saveStatus} error={snap.saveError} />
      </div>
      <div className="editor-topbar__group editor-topbar__group--right">
        <button
          type="button"
          className="icon-button"
          onClick={() => controller.undo()}
          disabled={!snap.canUndo}
          aria-label={snap.undoLabel ? `Undo ${snap.undoLabel}` : 'Undo'}
          title={snap.undoLabel ? `Undo ${snap.undoLabel} (Ctrl/Cmd+Z)` : 'Undo (Ctrl/Cmd+Z)'}
        >
          <Glyph name="undo" size={19} />
        </button>
        <button
          type="button"
          className="icon-button"
          onClick={() => controller.redo()}
          disabled={!snap.canRedo}
          aria-label={snap.redoLabel ? `Redo ${snap.redoLabel}` : 'Redo'}
          title={snap.redoLabel ? `Redo ${snap.redoLabel} (Ctrl/Cmd+Shift+Z)` : 'Redo (Ctrl/Cmd+Shift+Z)'}
        >
          <Glyph name="redo" size={19} />
        </button>
        <button
          type="button"
          className="btn btn--secondary btn--small editor-topbar__layers"
          onClick={() => controller.openPanel('layers')}
          aria-label={`Layers, ${snap.layers.length} total`}
        >
          <Glyph name="layers" size={16} />
          <span className="editor-topbar__label">Layers</span>
          <span className="count-pill">{snap.layers.length}</span>
        </button>
        <button
          type="button"
          className="icon-button"
          onClick={() => controller.openPanel('more')}
          aria-label="More actions"
          title="Export, paper and help"
        >
          <Glyph name="more" size={19} />
        </button>
      </div>
    </header>
  );
}
