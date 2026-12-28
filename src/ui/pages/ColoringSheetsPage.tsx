import { useCallback, useState } from 'react';
import { Header } from '../components/Header';
import { Footer } from '../components/Footer';
import { useServices } from '../app/services';
import { navigate } from '../app/router';
import { COLORING_SHEETS } from '../../engine/content/sheet-art';
import { Glyph } from '../icons/Glyphs';
import { errorMessage } from '../errors';

export default function ColoringSheetsPage() {
  const { repo } = useServices();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const openSheet = useCallback(
    async (sheetId: string) => {
      if (busyId) return;
      setBusyId(sheetId);
      setError(null);
      try {
        const sheet = COLORING_SHEETS.find((s) => s.id === sheetId);
        if (!sheet) return;
        const book = await repo.ensureDefaultSketchbook();
        const { createColoringDocument } = await import('../editor/import');
        const doc = await createColoringDocument(sheet, { sketchbookId: book.id });
        await repo.saveDocument(doc);
        navigate(`/draw/${encodeURIComponent(doc.id)}`);
      } catch (err) {
        setError(errorMessage(err, 'Could not open that coloring sheet.'));
        setBusyId(null);
      }
    },
    [busyId, repo],
  );

  return (
    <div className="page">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Header />
      <main id="main" className="sheets-page">
        <header className="sheets-hero">
          <p className="overline">Coloring sheets</p>
          <h1 className="display display--section">Pick a page. Fill it with color.</h1>
          <p className="section-lede">
            Eight original line drawings made for OpenDoodle. Each opens as a fresh page with the lines safely locked
            beneath your colors — use the bucket to flood a shape, or paint over it with any brush.
          </p>
        </header>
        {error ? (
          <div className="inline-alert" role="alert">
            <span>{error}</span>
            <button type="button" className="icon-button" aria-label="Dismiss error" onClick={() => setError(null)}>
              <Glyph name="close" size={16} />
            </button>
          </div>
        ) : null}
        <ul className="sheets-grid">
          {COLORING_SHEETS.map((sheet) => (
            <li key={sheet.id} className="sheet-card">
              <div className="sheet-card__art">
                <img
                  src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(sheet.svg)}`}
                  alt={`${sheet.title} line drawing`}
                  width={1200}
                  height={1500}
                  loading="lazy"
                />
              </div>
              <div className="sheet-card__info">
                <h2 className="sheet-card__title">{sheet.title}</h2>
                <p className="sheet-card__desc">{sheet.description}</p>
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => void openSheet(sheet.id)}
                  disabled={busyId !== null}
                >
                  {busyId === sheet.id ? 'Opening…' : 'Color this page'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      </main>
      <Footer />
    </div>
  );
}
