export interface StoredDocumentRecord {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  sketchbookId: string | null;
  paperId?: string;
  width?: number;
  height?: number;
  /** Small preview data URL (derived). */
  thumb: string | null;
  /** Complete `.doodle` archive bytes. */
  archive: Uint8Array;
}

export interface SketchbookRecord {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
}

export interface RecoveryRecord {
  documentId: string;
  title: string;
  archive: Uint8Array;
  savedAt: number;
}

export class StorageError extends Error {
  readonly code: 'quota' | 'unavailable' | 'io';
  constructor(code: 'quota' | 'unavailable' | 'io', message: string) {
    super(message);
    this.name = 'StorageError';
    this.code = code;
  }
}

/** Persistence contract. The web app uses IndexedDB; tests and future native shells can swap drivers. */
export interface StorageDriver {
  listDocuments(): Promise<StoredDocumentRecord[]>;
  getDocument(id: string): Promise<StoredDocumentRecord | null>;
  putDocument(record: StoredDocumentRecord): Promise<void>;
  deleteDocument(id: string): Promise<void>;

  listSketchbooks(): Promise<SketchbookRecord[]>;
  putSketchbook(record: SketchbookRecord): Promise<void>;
  deleteSketchbook(id: string): Promise<void>;

  getSetting<T>(key: string): Promise<T | null>;
  setSetting<T>(key: string, value: T): Promise<void>;

  getRecovery(): Promise<RecoveryRecord | null>;
  setRecovery(record: RecoveryRecord): Promise<void>;
  clearRecovery(): Promise<void>;

  estimateUsage?(): Promise<{ usage: number; quota: number } | null>;
  close?(): void;
}

export function toStorageError(error: unknown): StorageError {
  if (error instanceof StorageError) return error;
  const name = (error as { name?: string } | null)?.name ?? '';
  if (name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED') {
    return new StorageError(
      'quota',
      'Your device storage is full. Export or delete a sketchbook page to free up space.',
    );
  }
  const message = error instanceof Error ? error.message : String(error);
  return new StorageError('io', `Could not save to local storage (${message}).`);
}
