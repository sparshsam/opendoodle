import { uid } from '../core/ids';
import type { DoodleDocument } from '../document/document';
import { parseDoodle, serializeDoodle, DoodleFormatError, pureImageCodec, type ImageCodec } from '../format/doodle';
import { exportSketchbookArchive, importSketchbookArchive, ArchiveError } from '../format/archive';
import {
  StorageError,
  type RecoveryRecord,
  type SketchbookRecord,
  type StorageDriver,
  type StoredDocumentRecord,
} from './driver';

export interface LibraryDocumentSummary {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  sketchbookId: string | null;
  paperId: string | null;
  width: number | null;
  height: number | null;
  thumb: string | null;
}

export interface SaveDocumentOptions {
  thumb?: string | null;
  preview?: Uint8Array | null;
  clearRecovery?: boolean;
}

export interface ImportSummary {
  documents: number;
  sketchbooks: number;
  skipped: number;
  errors: string[];
}

const DEFAULT_SKETCHBOOK_TITLE = 'My Sketchbook';

function pngToDataUrl(png: Uint8Array): string | null {
  try {
    let binary = '';
    for (let i = 0; i < png.length; i++) binary += String.fromCharCode(png[i]);
    const b64 = typeof btoa === 'function' ? btoa(binary) : Buffer.from(png).toString('base64');
    return `data:image/png;base64,${b64}`;
  } catch {
    return null;
  }
}

/**
 * High-level artwork library over a StorageDriver. Handles .doodle serialization, recovery,
 * sketchbooks, settings and whole-library import/export.
 */
export class ArtworkRepository {
  readonly driver: StorageDriver;
  private readonly codec: ImageCodec;
  private readonly clock: () => number;

  constructor(driver: StorageDriver, codec: ImageCodec = pureImageCodec, clock: () => number = () => Date.now()) {
    this.driver = driver;
    this.codec = codec;
    this.clock = clock;
  }

  private async serialize(doc: DoodleDocument, preview?: Uint8Array | null): Promise<Uint8Array> {
    return serializeDoodle(doc, { codec: this.codec, preview: preview ?? null });
  }

  async listDocuments(): Promise<LibraryDocumentSummary[]> {
    const records = await this.driver.listDocuments();
    return records
      .map((r) => ({
        id: r.id,
        title: r.title,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
        sketchbookId: r.sketchbookId,
        paperId: r.paperId ?? null,
        width: r.width ?? null,
        height: r.height ?? null,
        thumb: r.thumb ?? null,
      }))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async saveDocument(doc: DoodleDocument, opts: SaveDocumentOptions = {}): Promise<StoredDocumentRecord> {
    doc.updatedAt = this.clock();
    const archive = await this.serialize(doc, opts.preview);
    const record: StoredDocumentRecord = {
      id: doc.id,
      title: doc.title,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
      sketchbookId: doc.sketchbookId,
      paperId: doc.paperId,
      width: doc.canvas.width,
      height: doc.canvas.height,
      thumb: opts.thumb ?? doc.thumb ?? null,
      archive,
    };
    await this.driver.putDocument(record);
    if (opts.clearRecovery !== false) {
      await this.driver.clearRecovery();
    }
    return record;
  }

  async loadDocument(id: string): Promise<{ document: DoodleDocument; thumb: string | null; preview: Uint8Array | null } | null> {
    const record = await this.driver.getDocument(id);
    if (!record) return null;
    const parsed = await parseDoodle(record.archive, { codec: this.codec });
    parsed.document.thumb = record.thumb ?? undefined;
    return { document: parsed.document, thumb: record.thumb, preview: parsed.preview };
  }

  async deleteDocument(id: string): Promise<void> {
    await this.driver.deleteDocument(id);
    const recovery = await this.driver.getRecovery();
    if (recovery?.documentId === id) await this.driver.clearRecovery();
  }

  async moveDocument(id: string, sketchbookId: string | null): Promise<void> {
    const record = await this.driver.getDocument(id);
    if (!record) throw new StorageError('io', 'That page no longer exists.');
    await this.driver.putDocument({ ...record, sketchbookId });
  }

  async setThumb(id: string, thumb: string | null): Promise<void> {
    const record = await this.driver.getDocument(id);
    if (!record) return;
    await this.driver.putDocument({ ...record, thumb });
  }

  // --- Sketchbooks ----------------------------------------------------------

  async listSketchbooks(): Promise<SketchbookRecord[]> {
    return (await this.driver.listSketchbooks()).sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async ensureDefaultSketchbook(): Promise<SketchbookRecord> {
    const books = await this.listSketchbooks();
    if (books.length > 0) return books[books.length - 1];
    return this.createSketchbook(DEFAULT_SKETCHBOOK_TITLE);
  }

  async createSketchbook(title: string): Promise<SketchbookRecord> {
    const now = this.clock();
    const book: SketchbookRecord = {
      id: uid('book'),
      title: title.trim() || 'Untitled sketchbook',
      createdAt: now,
      updatedAt: now,
    };
    await this.driver.putSketchbook(book);
    return book;
  }

  async renameSketchbook(id: string, title: string): Promise<void> {
    const books = await this.driver.listSketchbooks();
    const book = books.find((b) => b.id === id);
    if (!book) return;
    await this.driver.putSketchbook({ ...book, title: title.trim() || book.title, updatedAt: this.clock() });
  }

  async deleteSketchbook(id: string): Promise<void> {
    await this.driver.deleteSketchbook(id);
    const records = await this.driver.listDocuments();
    for (const rec of records) {
      if (rec.sketchbookId === id) await this.driver.putDocument({ ...rec, sketchbookId: null });
    }
  }

  // --- Recovery ---------------------------------------------------------------

  async saveRecovery(doc: DoodleDocument): Promise<void> {
    const archive = await this.serialize(doc, null);
    const record: RecoveryRecord = {
      documentId: doc.id,
      title: doc.title,
      archive,
      savedAt: this.clock(),
    };
    await this.driver.setRecovery(record);
  }

  async loadRecovery(): Promise<{ document: DoodleDocument; savedAt: number } | null> {
    const record = await this.driver.getRecovery();
    if (!record) return null;
    try {
      const parsed = await parseDoodle(record.archive, { codec: this.codec });
      return { document: parsed.document, savedAt: record.savedAt };
    } catch {
      // A damaged recovery journal must never block the app — discard it quietly.
      await this.driver.clearRecovery().catch(() => {});
      return null;
    }
  }

  async clearRecovery(): Promise<void> {
    await this.driver.clearRecovery();
  }

  // --- Settings ----------------------------------------------------------------

  async getSetting<T>(key: string, fallback: T): Promise<T> {
    const value = await this.driver.getSetting<T>(key);
    return value === null || value === undefined ? fallback : value;
  }

  async setSetting<T>(key: string, value: T): Promise<void> {
    await this.driver.setSetting(key, value);
  }

  // --- Import / export -----------------------------------------------------------

  /** Import a single `.doodle` file as a new page. */
  async importDoodle(bytes: Uint8Array, opts: { sketchbookId?: string | null; newId?: boolean } = {}): Promise<LibraryDocumentSummary> {
    const parsed = await parseDoodle(bytes, { codec: this.codec });
    const now = this.clock();
    const doc = parsed.document;
    if (opts.newId !== false) doc.id = uid('doc');
    doc.createdAt = now;
    doc.updatedAt = now;
    doc.sketchbookId = opts.sketchbookId ?? doc.sketchbookId ?? null;
    doc.thumb = undefined;
    const thumb = parsed.preview ? pngToDataUrl(parsed.preview) : null;
    const record = await this.saveDocument(doc, { clearRecovery: false, preview: parsed.preview, thumb });
    return {
      id: record.id,
      title: record.title,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      sketchbookId: record.sketchbookId,
      paperId: record.paperId ?? null,
      width: record.width ?? null,
      height: record.height ?? null,
      thumb: record.thumb,
    };
  }

  /** Export the whole library as an OpenDoodle archive ZIP. */
  async exportAll(date = new Date()): Promise<Uint8Array> {
    const [books, records] = await Promise.all([this.driver.listSketchbooks(), this.driver.listDocuments()]);
    return exportSketchbookArchive({
      sketchbooks: books,
      documents: records.map((r) => ({
        id: r.id,
        title: r.title,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
        sketchbookId: r.sketchbookId,
        doodle: r.archive,
      })),
      date,
    });
  }

  /** Import an OpenDoodle export archive. Validates everything before writing; bad entries are skipped. */
  async importArchive(bytes: Uint8Array): Promise<ImportSummary> {
    let parsed;
    try {
      parsed = await importSketchbookArchive(bytes);
    } catch (error) {
      if (error instanceof ArchiveError) throw error;
      throw new ArchiveError('This export could not be read.');
    }
    const summary: ImportSummary = { documents: 0, sketchbooks: 0, skipped: 0, errors: [] };
    const bookIdMap = new Map<string, string>();
    for (const book of parsed.data.sketchbooks ?? []) {
      if (!book || typeof book.id !== 'string') continue;
      const created = await this.createSketchbook(book.title ?? 'Imported sketchbook');
      bookIdMap.set(book.id, created.id);
      summary.sketchbooks++;
    }
    // Validate every artwork first so nothing is half-imported
    const validated: { meta: (typeof parsed.documents)[number]['meta']; doc: DoodleDocument }[] = [];
    for (const item of parsed.documents) {
      try {
        const doodleDoc = await parseDoodle(item.doodle, { codec: this.codec });
        validated.push({ meta: item.meta, doc: doodleDoc.document });
      } catch (error) {
        summary.skipped++;
        summary.errors.push(
          `“${item.meta.title ?? item.meta.id}”: ${error instanceof DoodleFormatError ? error.message : 'unreadable artwork'}`,
        );
      }
    }
    const now = this.clock();
    for (const { meta, doc } of validated) {
      doc.id = uid('doc');
      doc.createdAt = typeof meta.createdAt === 'number' ? meta.createdAt : now;
      doc.updatedAt = typeof meta.updatedAt === 'number' ? meta.updatedAt : now;
      doc.sketchbookId = meta.sketchbookId ? bookIdMap.get(meta.sketchbookId) ?? null : null;
      doc.thumb = undefined;
      try {
        await this.saveDocument(doc, { clearRecovery: false });
        summary.documents++;
      } catch (error) {
        summary.skipped++;
        summary.errors.push(`“${doc.title}”: ${error instanceof Error ? error.message : 'could not save'}`);
      }
    }
    return summary;
  }
}
