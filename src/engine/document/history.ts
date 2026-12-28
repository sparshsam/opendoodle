export interface HistoryEntry {
  label: string;
  bytes: number;
  undo: () => void;
  redo: () => void;
}

export const DEFAULT_HISTORY_BYTES = 96 * 1024 * 1024;
export const DEFAULT_HISTORY_ENTRIES = 100;

/** Bounded undo/redo stack. */
export class HistoryManager {
  private past: HistoryEntry[] = [];
  private future: HistoryEntry[] = [];
  private bytes = 0;
  readonly maxBytes: number;
  readonly maxEntries: number;

  constructor(maxBytes = DEFAULT_HISTORY_BYTES, maxEntries = DEFAULT_HISTORY_ENTRIES) {
    this.maxBytes = maxBytes;
    this.maxEntries = maxEntries;
  }

  get canUndo(): boolean {
    return this.past.length > 0;
  }

  get canRedo(): boolean {
    return this.future.length > 0;
  }

  get undoLabel(): string | null {
    return this.past.length ? this.past[this.past.length - 1].label : null;
  }

  get redoLabel(): string | null {
    return this.future.length ? this.future[this.future.length - 1].label : null;
  }

  get size(): number {
    return this.past.length;
  }

  get byteSize(): number {
    return this.bytes;
  }

  push(entry: HistoryEntry): void {
    this.past.push(entry);
    this.bytes += entry.bytes;
    this.future = [];
    this.trim();
  }

  undo(): HistoryEntry | null {
    const entry = this.past.pop();
    if (!entry) return null;
    this.bytes -= entry.bytes;
    entry.undo();
    this.future.push(entry);
    return entry;
  }

  redo(): HistoryEntry | null {
    const entry = this.future.pop();
    if (!entry) return null;
    entry.redo();
    this.past.push(entry);
    this.bytes += entry.bytes;
    return entry;
  }

  clear(): void {
    this.past = [];
    this.future = [];
    this.bytes = 0;
  }

  private trim(): void {
    while (this.past.length > this.maxEntries || (this.bytes > this.maxBytes && this.past.length > 1)) {
      const removed = this.past.shift();
      if (removed) this.bytes -= removed.bytes;
    }
    if (this.bytes < 0) this.bytes = 0;
  }
}
