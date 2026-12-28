import { PAPERS } from '../../engine/content/papers';
import { Sheet } from './Sheet';
import { PaperPreview } from './PaperPreview';
import type { EditorController, UiSnapshot } from '../editor/editor-controller';

export function PaperPanel({ controller, snap }: { controller: EditorController; snap: UiSnapshot }) {
  return (
    <Sheet open={snap.panel === 'paper'} title="Paper" onClose={() => controller.closePanel()} variant="side" id="paper-panel">
      <p className="sheet-lede">
        The paper sits beneath your layers — change it any time without touching your artwork. Texture also shapes how
        dry media catches the page.
      </p>
      <ul className="paper-grid">
        {PAPERS.map((paper) => {
          const active = paper.id === snap.paperId;
          return (
            <li key={paper.id}>
              <button
                type="button"
                className={`paper-option${active ? ' is-active' : ''}`}
                aria-pressed={active}
                onClick={() => controller.setPaper(paper.id)}
              >
                <PaperPreview paperId={paper.id} size={76} className="paper-option__preview" />
                <span className="paper-option__text">
                  <strong>{paper.name}</strong>
                  <small>{paper.description}</small>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}
