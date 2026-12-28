import { useEffect, useState } from 'react';
import {
  FAMILY_LABELS,
  FAMILY_ORDER,
  getInstrument,
  listByFamily,
  type FamilyId,
} from '../../engine/instruments';
import type { GlyphName } from '../icons/Glyphs';
import { Glyph } from '../icons/Glyphs';
import { Sheet } from './Sheet';
import type { EditorController, UiSnapshot } from '../editor/editor-controller';

export function PencilCase({ controller, snap }: { controller: EditorController; snap: UiSnapshot }) {
  const currentFamily = getInstrument(snap.instrumentId).family;
  const [family, setFamily] = useState<FamilyId>(currentFamily);
  useEffect(() => {
    if (snap.panel === 'case') setFamily(getInstrument(snap.instrumentId).family);
  }, [snap.panel, snap.instrumentId]);

  const instruments = listByFamily(family);
  return (
    <Sheet
      open={snap.panel === 'case'}
      title="The pencil case"
      onClose={() => controller.closePanel()}
      variant="bottom"
      wide
      id="pencil-case"
    >
      <p className="sheet-lede">
        Twenty-two supplies across six material families. Every one has its own physical character.
      </p>
      <div className="family-tabs" role="tablist" aria-label="Supply families">
        {FAMILY_ORDER.map((f) => (
          <button
            key={f}
            type="button"
            role="tab"
            aria-selected={family === f}
            className={`family-tab${family === f ? ' is-active' : ''}`}
            onClick={() => setFamily(f)}
          >
            {FAMILY_LABELS[f].label}
            <small>{listByFamily(f).length}</small>
          </button>
        ))}
      </div>
      <p className="family-blurb">{FAMILY_LABELS[family].blurb}</p>
      <ul className="supply-grid" role="listbox" aria-label={`${FAMILY_LABELS[family].label} supplies`}>
        {instruments.map((def) => {
          const active = def.id === snap.instrumentId;
          return (
            <li key={def.id}>
              <button
                type="button"
                role="option"
                aria-selected={active}
                className={`supply${active ? ' is-active' : ''}`}
                onClick={() => controller.selectInstrument(def.id)}
              >
                <span className="supply__glyph">
                  <Glyph name={def.glyph as GlyphName} size={26} />
                  {def.family !== 'eraser' ? (
                    <span className="supply__dot" style={{ background: def.defaultColor }} aria-hidden="true" />
                  ) : null}
                </span>
                <span className="supply__text">
                  <strong>{def.name}</strong>
                  <small>{def.description}</small>
                </span>
                {active ? (
                  <span className="supply__check" aria-hidden="true">
                    <Glyph name="check" size={15} />
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}
