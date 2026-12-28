import {
  StorageError,
  toStorageError,
  type RecoveryRecord,
  type SketchbookRecord,
  type StorageDriver,
  type StoredDocumentRecord,
} from './driver';

const DB_NAME = 'opendoodle';
const DB_VERSION = 1;
const STORE_DOCUMENTS = 'documents';
const STORE_SKETCHBOOKS = 'sketchbooks';
const STORE_SETTINGS = 'settings';
const STORE_RECOVERY = 'recovery';
const RECOVERY_KEY = 'current';

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(toStorageError(req.error));
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(toStorageError(tx.error));
    tx.onabort = () => reject(toStorageError(tx.error));
  });
}

/**
 * IndexedDB storage driver. User data lives in IndexedDB — separate from service-worker
 * caches, which are disposable (Kovina Data Storage Standard).
 */
export class IndexedDbDriver implements StorageDriver {
  private dbPromise: Promise<IDBDatabase> | null = null;
  private readonly dbName: string;
  private readonly factory: IDBFactory;

  constructor(opts: { dbName?: string; factory?: IDBFactory } = {}) {
    this.dbName = opts.dbName ?? DB_NAME;
    this.factory = opts.factory ?? globalThis.indexedDB;
  }

  private open(): Promise<IDBDatabase> {
    if (!this.factory) {
      return Promise.reject(
        new StorageError('unavailable', 'Local storage is not available in this browser.'),
      );
    }
    if (!this.dbPromise) {
      this.dbPromise = new Promise((resolve, reject) => {
        let req: IDBOpenDBRequest;
        try {
          req = this.factory.open(this.dbName, DB_VERSION);
        } catch (error) {
          reject(toStorageError(error));
          return;
        }
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_DOCUMENTS)) {
            db.createObjectStore(STORE_DOCUMENTS, { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains(STORE_SKETCHBOOKS)) {
            db.createObjectStore(STORE_SKETCHBOOKS, { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains(STORE_SETTINGS)) {
            db.createObjectStore(STORE_SETTINGS, { keyPath: 'key' });
          }
          if (!db.objectStoreNames.contains(STORE_RECOVERY)) {
            db.createObjectStore(STORE_RECOVERY, { keyPath: 'key' });
          }
        };
        req.onsuccess = () => {
          const db = req.result;
          db.onversionchange = () => db.close();
          resolve(db);
        };
        req.onerror = () => reject(toStorageError(req.error));
        req.onblocked = () =>
          reject(new StorageError('unavailable', 'Storage is blocked by another OpenDoodle tab. Close it and try again.'));
      });
    }
    return this.dbPromise;
  }

  private async store<T>(name: string, mode: IDBTransactionMode, fn: (store: IDBObjectStore) => Promise<T> | T): Promise<T> {
    const db = await this.open();
    const tx = db.transaction(name, mode);
    const done = transactionDone(tx);
    let result: T;
    try {
      result = await fn(tx.objectStore(name));
    } catch (error) {
      try {
        tx.abort();
      } catch {
        // already finished
      }
      throw error;
    }
    await done;
    return result;
  }

  async listDocuments(): Promise<StoredDocumentRecord[]> {
    return this.store(STORE_DOCUMENTS, 'readonly', (s) => request<StoredDocumentRecord[]>(s.getAll()));
  }

  async getDocument(id: string): Promise<StoredDocumentRecord | null> {
    const rec = await this.store(STORE_DOCUMENTS, 'readonly', (s) => request<StoredDocumentRecord | undefined>(s.get(id)));
    return rec ?? null;
  }

  async putDocument(record: StoredDocumentRecord): Promise<void> {
    await this.store(STORE_DOCUMENTS, 'readwrite', (s) => request(s.put(record)));
  }

  async deleteDocument(id: string): Promise<void> {
    await this.store(STORE_DOCUMENTS, 'readwrite', (s) => request(s.delete(id)));
  }

  async listSketchbooks(): Promise<SketchbookRecord[]> {
    return this.store(STORE_SKETCHBOOKS, 'readonly', (s) => request<SketchbookRecord[]>(s.getAll()));
  }

  async putSketchbook(record: SketchbookRecord): Promise<void> {
    await this.store(STORE_SKETCHBOOKS, 'readwrite', (s) => request(s.put(record)));
  }

  async deleteSketchbook(id: string): Promise<void> {
    await this.store(STORE_SKETCHBOOKS, 'readwrite', (s) => request(s.delete(id)));
  }

  async getSetting<T>(key: string): Promise<T | null> {
    const rec = await this.store(STORE_SETTINGS, 'readonly', (s) =>
      request<{ key: string; value: T } | undefined>(s.get(key)),
    );
    return rec ? rec.value : null;
  }

  async setSetting<T>(key: string, value: T): Promise<void> {
    await this.store(STORE_SETTINGS, 'readwrite', (s) => request(s.put({ key, value })));
  }

  async getRecovery(): Promise<RecoveryRecord | null> {
    const rec = await this.store(STORE_RECOVERY, 'readonly', (s) =>
      request<{ key: string; value: RecoveryRecord } | undefined>(s.get(RECOVERY_KEY)),
    );
    return rec ? rec.value : null;
  }

  async setRecovery(record: RecoveryRecord): Promise<void> {
    await this.store(STORE_RECOVERY, 'readwrite', (s) => request(s.put({ key: RECOVERY_KEY, value: record })));
  }

  async clearRecovery(): Promise<void> {
    await this.store(STORE_RECOVERY, 'readwrite', (s) => request(s.delete(RECOVERY_KEY)));
  }

  async estimateUsage(): Promise<{ usage: number; quota: number } | null> {
    try {
      if (navigator.storage?.estimate) {
        const est = await navigator.storage.estimate();
        return { usage: est.usage ?? 0, quota: est.quota ?? 0 };
      }
    } catch {
      // estimate is optional
    }
    return null;
  }

  close(): void {
    this.dbPromise?.then((db) => db.close()).catch(() => {});
    this.dbPromise = null;
  }
}
