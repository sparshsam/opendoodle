import {
  toStorageError,
  type RecoveryRecord,
  type SketchbookRecord,
  type StorageDriver,
  type StoredDocumentRecord,
} from './driver';

/** In-memory storage driver for tests, SSR and temporary sessions. */
export class MemoryDriver implements StorageDriver {
  documents = new Map<string, StoredDocumentRecord>();
  sketchbooks = new Map<string, SketchbookRecord>();
  settings = new Map<string, unknown>();
  recovery: RecoveryRecord | null = null;
  /** Simulate a storage failure on the next put (for quota tests). */
  failNextPut = false;

  async listDocuments(): Promise<StoredDocumentRecord[]> {
    return [...this.documents.values()].map((d) => ({ ...d }));
  }
  async getDocument(id: string): Promise<StoredDocumentRecord | null> {
    const d = this.documents.get(id);
    return d ? { ...d } : null;
  }
  async putDocument(record: StoredDocumentRecord): Promise<void> {
    if (this.failNextPut) {
      this.failNextPut = false;
      const err = new Error('quota') as Error & { name: string };
      err.name = 'QuotaExceededError';
      throw toStorageError(err);
    }
    this.documents.set(record.id, { ...record });
  }
  async deleteDocument(id: string): Promise<void> {
    this.documents.delete(id);
  }
  async listSketchbooks(): Promise<SketchbookRecord[]> {
    return [...this.sketchbooks.values()].map((s) => ({ ...s }));
  }
  async putSketchbook(record: SketchbookRecord): Promise<void> {
    this.sketchbooks.set(record.id, { ...record });
  }
  async deleteSketchbook(id: string): Promise<void> {
    this.sketchbooks.delete(id);
  }
  async getSetting<T>(key: string): Promise<T | null> {
    return (this.settings.has(key) ? this.settings.get(key) : null) as T | null;
  }
  async setSetting<T>(key: string, value: T): Promise<void> {
    this.settings.set(key, value);
  }
  async getRecovery(): Promise<RecoveryRecord | null> {
    return this.recovery ? { ...this.recovery } : null;
  }
  async setRecovery(record: RecoveryRecord): Promise<void> {
    this.recovery = { ...record };
  }
  async clearRecovery(): Promise<void> {
    this.recovery = null;
  }
  async estimateUsage(): Promise<{ usage: number; quota: number } | null> {
    return null;
  }
  close(): void {
    // nothing to release
  }
}
