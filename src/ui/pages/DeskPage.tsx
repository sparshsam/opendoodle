import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Header } from '../components/Header';
import { Footer } from '../components/Footer';
import { Link, navigate } from '../app/router';
import { useServices } from '../app/services';
import { Glyph } from '../icons/Glyphs';
import { Dialog } from '../components/Dialog';
import { createDocument } from '../../engine/document/document';
import { PAPER_BY_ID, RELATIVE_TIME } from '../format-helpers';
import { COLORING_SHEETS } from '../../engine/content/sheet-art';
import type { LibraryDocumentSummary } from '../../engine/storage/repository';
import type { SketchbookRecord } from '../../engine/storage/driver';
import { errorMessage } from '../errors';
import { PaperPreview } from '../components/PaperPreview';

interface StarterEntry {
  id: string;
  title: string;
  description: string;
  file: string;
}

const COVER_TINTS = ['#cc4b2a', '#2f5d9e', '#4d7c3a', '#b5452b', '#6b4a8a', '#1f7a6b', '#c69a3e', '#8a3b55'];

export default function DeskPage() {
  const { repo } = useServices();
  const [loading, setLoading] = useState(true);
  const [books, setBooks] = useState<SketchbookRecord[]>([]);
  const [documents, setDocuments] = useState<LibraryDocumentSummary[]>([]);
  const [activeBook, setActiveBook] = useState<string>('all');
  const [starterList, setStarterList] = useState<StarterEntry[]>([]);
  const [recovery, setRecovery] = useState<{ documentId: string; title: string; savedAt: number } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [bookDialog, setBookDialog] = useState<null | { mode: 'new' } | { mode: 'edit'; book: SketchbookRecord }>(null);
  const [bookName, setBookName] = useState('');
  const [pageDialog, setPageDialog] = useState<LibraryDocumentSummary | null>(null);
  const [pageTitle, setPageTitle] = useState('');
  const [pageBook, setPageBook] = useState<string>('');
  const [confirmDelete, setConfirmDelete] = useState<null | { kind: 'page' | 'book'; id: string; title: string }>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    try {
      const [b, d] = await Promise.all([repo.listSketchbooks(), repo.listDocuments()]);
      setBooks(b);
      setDocuments(d);
      const recoveryDoc = await repo.loadRecovery();
      if (recoveryDoc) {
        const record = await repo.driver.getDocument(recoveryDoc.document.id);
        if (!record || recoveryDoc.savedAt > record.updatedAt) {
          setRecovery({
            documentId: recoveryDoc.document.id,
            title: recoveryDoc.document.title,
            savedAt: recoveryDoc.savedAt,
          });
        } else setRecovery(null);
      } else setRecovery(null);
    } catch (err) {
      setError(errorMessage(err, 'Could not read your local library.'));
    } finally {
      setLoading(false);
    }
  }, [repo]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    let cancelled = false;
    fetch('/starters/manifest.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && Array.isArray(data)) setStarterList(data);
      })
      .catch(() => {
        // starters are optional
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = useMemo(
    () => (activeBook === 'all' ? documents : documents.filter((d) => d.sketchbookId === activeBook)),
    [documents, activeBook],
  );
  const bookNameById = useMemo(() => new Map(books.map((b) => [b.id, b.title])), [books]);

  const createNewPage = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const book = activeBook !== 'all' ? books.find((b) => b.id === activeBook) : await repo.ensureDefaultSketchbook();
      const sketchbookId = book?.id ?? null;
      if (!books.some((b) => b.id === sketchbookId)) {
        // refresh sketchbook list if auto-created
        setBooks(await repo.listSketchbooks());
      }
      const paperId = await repo.getSetting<string>('lastPaper', 'warm-cream');
      const doc = createDocument({ paperId: PAPER_BY_ID[paperId] ? paperId : 'warm-cream', sketchbookId });
      await repo.saveDocument(doc);
      navigate(`/draw/${encodeURIComponent(doc.id)}`);
    } catch (err) {
      setError(errorMessage(err, 'Could not create a new page.'));
      setBusy(false);
    }
  }, [activeBook, books, busy, repo]);

  // PWA shortcut "New page" opens /?new=1
  useEffect(() => {
    if (loading) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('new') === '1') {
      window.history.replaceState({}, '', '/');
      void createNewPage();
    }
  }, [loading, createNewPage]);

  const handleFiles = useCallback(
    async (files: File[] | null) => {
      if (!files || files.length === 0) return;
      setBusy(true);
      setError(null);
      setNotice(null);
      try {
        const book =
          activeBook !== 'all' ? books.find((b) => b.id === activeBook) : await repo.ensureDefaultSketchbook();
        const sketchbookId = book?.id ?? null;
        let lastOpenedId: string | null = null;
        const messages: string[] = [];
        for (const file of files) {
          const lower = file.name.toLowerCase();
          const buffer = await file.arrayBuffer();
          const bytes = new Uint8Array(buffer);
          if (file.type.startsWith('image/') || /\.(png|jpe?g|webp|svg)$/.test(lower)) {
            const { createDocumentFromImageFile } = await import('../editor/import');
            const doc = await createDocumentFromImageFile(file, { sketchbookId });
            await repo.saveDocument(doc);
            lastOpenedId = doc.id;
            messages.push(`Imported image “${doc.title}”.`);
          } else if (lower.endsWith('.doodle')) {
            const summary = await repo.importDoodle(bytes, { sketchbookId });
            lastOpenedId = summary.id;
            messages.push(`Imported “${summary.title}”.`);
          } else if (lower.endsWith('.zip')) {
            const summary = await repo.importArchive(bytes);
            messages.push(
              `Imported ${summary.documents} page${summary.documents === 1 ? '' : 's'}` +
                (summary.sketchbooks ? ` and ${summary.sketchbooks} sketchbook${summary.sketchbooks === 1 ? '' : 's'}` : '') +
                (summary.skipped ? ` · skipped ${summary.skipped}` : '') +
                '.',
            );
            if (summary.errors.length) messages.push(summary.errors.join(' '));
          } else {
            throw new Error(`“${file.name}” is not a .doodle artwork, OpenDoodle export or image.`);
          }
        }
        setNotice(messages.join(' '));
        await refresh();
        setBusy(false);
        if (lastOpenedId) navigate(`/draw/${encodeURIComponent(lastOpenedId)}`);
      } catch (err) {
        setError(errorMessage(err, 'That file could not be imported.'));
        setBusy(false);
      }
    },
    [activeBook, books, refresh, repo],
  );

  const exportLibrary = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const zip = await repo.exportAll();
      const blob = new Blob([new Uint8Array(zip)], { type: 'application/zip' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `export-opendoodle-${new Date().toISOString().slice(0, 10)}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setNotice('Your library export is downloading.');
    } catch (err) {
      setError(errorMessage(err, 'Could not export your library.'));
    } finally {
      setBusy(false);
    }
  }, [repo]);

  const openStarter = useCallback(
    async (entry: StarterEntry) => {
      setBusy(true);
      setError(null);
      try {
        const book = await repo.ensureDefaultSketchbook();
        const res = await fetch(`/starters/${entry.file}`);
        if (!res.ok) throw new Error('That starter page is unavailable.');
        const bytes = new Uint8Array(await res.arrayBuffer());
        const summary = await repo.importDoodle(bytes, { sketchbookId: book.id });
        navigate(`/draw/${encodeURIComponent(summary.id)}`);
      } catch (err) {
        setError(errorMessage(err, 'Could not open that starter page.'));
        setBusy(false);
      }
    },
    [repo],
  );

  const saveBook = async () => {
    if (!bookDialog) return;
    const name = bookName.trim() || 'Untitled sketchbook';
    try {
      if (bookDialog.mode === 'new') {
        const created = await repo.createSketchbook(name);
        setActiveBook(created.id);
      } else {
        await repo.renameSketchbook(bookDialog.book.id, name);
      }
      setBookDialog(null);
      await refresh();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const savePageMeta = async () => {
    if (!pageDialog) return;
    try {
      const title = pageTitle.trim() || 'Untitled page';
      if (title !== pageDialog.title) {
        const loaded = await repo.loadDocument(pageDialog.id);
        if (loaded) {
          loaded.document.title = title;
          await repo.saveDocument(loaded.document, { thumb: pageDialog.thumb });
        }
      }
      if ((pageBook || null) !== (pageDialog.sketchbookId ?? null)) {
        await repo.moveDocument(pageDialog.id, pageBook || null);
      }
      setPageDialog(null);
      await refresh();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const doDelete = async () => {
    if (!confirmDelete) return;
    try {
      if (confirmDelete.kind === 'page') await repo.deleteDocument(confirmDelete.id);
      else {
        await repo.deleteSketchbook(confirmDelete.id);
        if (activeBook === confirmDelete.id) setActiveBook('all');
      }
      setConfirmDelete(null);
      await refresh();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const isEmpty = documents.length === 0 && !recovery;

  if (loading) {
    return (
      <div className="page page--desk">
        <Header />
        <main id="main" className="desk">
          <div className="desk-loading" role="status" aria-live="polite">
            Opening your desk…
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="page page--desk">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Header />
      <main id="main" className="desk">
        {error ? (
          <div className="inline-alert" role="alert">
            <span>{error}</span>
            <button type="button" className="icon-button" aria-label="Dismiss error" onClick={() => setError(null)}>
              <Glyph name="close" size={16} />
            </button>
          </div>
        ) : null}
        {notice ? (
          <div className="inline-notice" role="status">
            <span>{notice}</span>
            <button type="button" className="icon-button" aria-label="Dismiss message" onClick={() => setNotice(null)}>
              <Glyph name="close" size={16} />
            </button>
          </div>
        ) : null}
        {recovery ? (
          <div className="inline-notice inline-notice--recovery" role="status">
            <span>
              <Glyph name="sparkle" size={16} /> A page from your last session (<em>{recovery.title}</em>) is ready to
              recover.
            </span>
            <button
              type="button"
              className="btn btn--primary btn--small"
              onClick={() => navigate(`/draw/${encodeURIComponent(recovery.documentId)}`)}
            >
              Recover
            </button>
          </div>
        ) : null}

        {isEmpty ? (
          <section className="hero-desk" aria-labelledby="hero-title">
            <p className="overline">A Kovina studio · Free &amp; open source</p>
            <h1 id="hero-title" className="display display--hero">
              A blank page
              <br />
              is waiting.
            </h1>
            <p className="hero-desk__lede">
              Twenty-two real-feeling art supplies, your favorite paper and a quiet desk. Pick up a pencil, a brush
              or a pastel — everything stays on your device, always yours.
            </p>
            <div className="hero-desk__ctas">
              <button type="button" className="btn btn--primary btn--large" onClick={() => void createNewPage()} disabled={busy}>
                <Glyph name="plus" size={18} />
                Open a fresh page
              </button>
              <Link to="/sheets" className="btn btn--secondary btn--large">
                Color a sheet
              </Link>
            </div>
            <div className="hero-desk__papers" aria-hidden="true">
              <PaperPreview paperId="warm-cream" size={120} className="hero-paper hero-paper--1" />
              <PaperPreview paperId="cold-press" size={120} className="hero-paper hero-paper--2" />
              <PaperPreview paperId="dot-grid" size={120} className="hero-paper hero-paper--3" />
            </div>
          </section>
        ) : (
          <>
            <section className="desk-head" aria-labelledby="desk-title">
              <div>
                <p className="overline">Your desk</p>
                <h1 id="desk-title" className="display display--section">
                  Pick up where you left off.
                </h1>
              </div>
              <div className="desk-head__actions">
                <button type="button" className="btn btn--primary btn--large" onClick={() => void createNewPage()} disabled={busy}>
                  <Glyph name="plus" size={18} />
                  New page
                </button>
                <button type="button" className="btn btn--secondary" onClick={() => fileInputRef.current?.click()} disabled={busy}>
                  <Glyph name="upload" size={16} />
                  Import
                </button>
                <button type="button" className="btn btn--secondary" onClick={() => void exportLibrary()} disabled={busy}>
                  <Glyph name="download" size={16} />
                  Export library
                </button>
              </div>
            </section>

            <section className="desk-section" aria-labelledby="recent-title">
              <div className="section-head">
                <h2 id="recent-title" className="section-title">
                  Pages
                </h2>
                <div className="chip-row" role="tablist" aria-label="Filter pages by sketchbook">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeBook === 'all'}
                    className={`chip${activeBook === 'all' ? ' is-active' : ''}`}
                    onClick={() => setActiveBook('all')}
                  >
                    All pages
                  </button>
                  {books.map((book) => (
                    <button
                      key={book.id}
                      type="button"
                      role="tab"
                      aria-selected={activeBook === book.id}
                      className={`chip${activeBook === book.id ? ' is-active' : ''}`}
                      onClick={() => setActiveBook(book.id)}
                    >
                      {book.title}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="chip chip--action"
                    onClick={() => {
                      setBookName('');
                      setBookDialog({ mode: 'new' });
                    }}
                  >
                    <Glyph name="plus" size={13} /> New sketchbook
                  </button>
                </div>
              </div>
              {filtered.length === 0 ? (
                <div className="empty-state">
                  <h3>{activeBook === 'all' ? 'No pages yet' : 'This sketchbook is empty'}</h3>
                  <p>Open a fresh page and make your first mark.</p>
                  <button type="button" className="btn btn--primary" onClick={() => void createNewPage()} disabled={busy}>
                    <Glyph name="plus" size={16} /> Open a fresh page
                  </button>
                </div>
              ) : (
                <ul className="page-grid">
                  {filtered.map((doc) => (
                    <li key={doc.id} className="page-card">
                      <div className="page-card__paper">
                        <Link to={`/draw/${encodeURIComponent(doc.id)}`} className="page-card__thumb-link" aria-label={`Open ${doc.title}`}>
                          {doc.thumb ? (
                            <img src={doc.thumb} alt="" className="page-card__thumb" width={320} height={240} />
                          ) : (
                            <PaperPreview paperId={doc.paperId ?? 'warm-cream'} size={160} className="page-card__blank" />
                          )}
                        </Link>
                        <button
                          type="button"
                          className="icon-button page-card__menu"
                          aria-label={`Page options for ${doc.title}`}
                          onClick={() => {
                            setPageDialog(doc);
                            setPageTitle(doc.title);
                            setPageBook(doc.sketchbookId ?? '');
                          }}
                        >
                          <Glyph name="more" size={16} />
                        </button>
                      </div>
                      <Link to={`/draw/${encodeURIComponent(doc.id)}`} className="page-card__title">
                        {doc.title}
                      </Link>
                      <p className="page-card__meta">
                        {RELATIVE_TIME(doc.updatedAt)}
                        {doc.sketchbookId && bookNameById.has(doc.sketchbookId) ? ` · ${bookNameById.get(doc.sketchbookId)}` : ''}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {books.length > 0 ? (
              <section className="desk-section" aria-labelledby="books-title">
                <div className="section-head">
                  <h2 id="books-title" className="section-title">
                    Sketchbooks
                  </h2>
                </div>
                <ul className="book-grid">
                  {books.map((book, index) => {
                    const count = documents.filter((d) => d.sketchbookId === book.id).length;
                    return (
                      <li key={book.id} className="book-card">
                        <button
                          type="button"
                          className={`book-card__cover${activeBook === book.id ? ' is-active' : ''}`}
                          style={{ ['--book-tint' as string]: COVER_TINTS[index % COVER_TINTS.length] }}
                          onClick={() => setActiveBook(activeBook === book.id ? 'all' : book.id)}
                          aria-pressed={activeBook === book.id}
                        >
                          <span className="book-card__spine" aria-hidden="true" />
                          <span className="book-card__name">{book.title}</span>
                          <span className="book-card__count">
                            {count} page{count === 1 ? '' : 's'}
                          </span>
                        </button>
                        <button
                          type="button"
                          className="icon-button book-card__menu"
                          aria-label={`Edit sketchbook ${book.title}`}
                          onClick={() => {
                            setBookName(book.title);
                            setBookDialog({ mode: 'edit', book });
                          }}
                        >
                          <Glyph name="more" size={16} />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ) : null}
          </>
        )}

        <section className="desk-section" aria-labelledby="sheets-teaser-title">
          <div className="section-head">
            <h2 id="sheets-teaser-title" className="section-title">
              Coloring sheets
            </h2>
            <Link to="/sheets" className="text-link">
              All sheets <Glyph name="chevron-right" size={14} />
            </Link>
          </div>
          <ul className="sheet-strip">
            {COLORING_SHEETS.slice(0, 4).map((sheet) => (
              <li key={sheet.id} className="sheet-strip__item">
                <Link to="/sheets" className="sheet-strip__link">
                  <img
                    src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(sheet.svg)}`}
                    alt=""
                    loading="lazy"
                    width={240}
                    height={300}
                    className="sheet-strip__img"
                  />
                  <span className="sheet-strip__title">{sheet.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {starterList.length > 0 ? (
          <section className="desk-section" aria-labelledby="starters-title">
            <div className="section-head">
              <h2 id="starters-title" className="section-title">
                Starter pages
              </h2>
            </div>
            <p className="section-lede">Sample sketches made with OpenDoodle — open a copy and make it yours.</p>
            <ul className="starter-row">
              {starterList.map((entry) => (
                <li key={entry.id} className="starter-card">
                  <button type="button" className="starter-card__button" onClick={() => void openStarter(entry)} disabled={busy}>
                    <Glyph name="sparkle" size={18} />
                    <span>
                      <strong>{entry.title}</strong>
                      <small>{entry.description}</small>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <input
          ref={fileInputRef}
          type="file"
          className="visually-hidden"
          accept=".doodle,.zip,image/png,image/jpeg,image/webp,image/svg+xml"
          multiple
          onChange={(e) => {
            const files = e.target.files ? Array.from(e.target.files) : [];
            e.target.value = '';
            void handleFiles(files);
          }}
          aria-label="Import artwork, export archive or image"
        />
      </main>
      <Footer />

      <Dialog
        open={bookDialog !== null}
        title={bookDialog?.mode === 'edit' ? 'Edit sketchbook' : 'New sketchbook'}
        onClose={() => setBookDialog(null)}
        actions={
          <>
            {bookDialog?.mode === 'edit' ? (
              <button
                type="button"
                className="btn btn--danger"
                onClick={() => {
                  const book = bookDialog.book;
                  setBookDialog(null);
                  setConfirmDelete({ kind: 'book', id: book.id, title: book.title });
                }}
              >
                Delete
              </button>
            ) : null}
            <button type="button" className="btn btn--secondary" onClick={() => setBookDialog(null)}>
              Cancel
            </button>
            <button type="button" className="btn btn--primary" onClick={() => void saveBook()}>
              {bookDialog?.mode === 'edit' ? 'Save' : 'Create sketchbook'}
            </button>
          </>
        }
      >
        <label className="field">
          <span className="field__label">Sketchbook name</span>
          <input
            className="input"
            value={bookName}
            maxLength={60}
            placeholder="e.g. Watercolor studies"
            onChange={(e) => setBookName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void saveBook();
            }}
            autoFocus
          />
        </label>
      </Dialog>

      <Dialog
        open={pageDialog !== null}
        title="Page settings"
        onClose={() => setPageDialog(null)}
        actions={
          <>
            <button
              type="button"
              className="btn btn--danger"
              onClick={() => {
                if (!pageDialog) return;
                const target = pageDialog;
                setPageDialog(null);
                setConfirmDelete({ kind: 'page', id: target.id, title: target.title });
              }}
            >
              Delete page
            </button>
            <button type="button" className="btn btn--secondary" onClick={() => setPageDialog(null)}>
              Cancel
            </button>
            <button type="button" className="btn btn--primary" onClick={() => void savePageMeta()}>
              Save
            </button>
          </>
        }
      >
        <label className="field">
          <span className="field__label">Title</span>
          <input
            className="input"
            value={pageTitle}
            maxLength={120}
            onChange={(e) => setPageTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void savePageMeta();
            }}
          />
        </label>
        <label className="field">
          <span className="field__label">Sketchbook</span>
          <select className="input" value={pageBook} onChange={(e) => setPageBook(e.target.value)}>
            <option value="">No sketchbook</option>
            {books.map((b) => (
              <option key={b.id} value={b.id}>
                {b.title}
              </option>
            ))}
          </select>
        </label>
      </Dialog>

      <Dialog
        open={confirmDelete !== null}
        title={confirmDelete?.kind === 'page' ? 'Delete this page?' : 'Delete this sketchbook?'}
        onClose={() => setConfirmDelete(null)}
        actions={
          <>
            <button type="button" className="btn btn--secondary" onClick={() => setConfirmDelete(null)}>
              Keep it
            </button>
            <button type="button" className="btn btn--danger" onClick={() => void doDelete()}>
              Delete
            </button>
          </>
        }
      >
        <p>
          {confirmDelete?.kind === 'page'
            ? `“${confirmDelete.title}” will be removed from your device. This cannot be undone.`
            : `“${confirmDelete?.title}” will be removed. Its pages stay on your desk.`}
        </p>
      </Dialog>
    </div>
  );
}
