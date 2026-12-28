export type AutosaveStatus = 'saved' | 'dirty' | 'saving' | 'error';

export interface AutosaveOptions {
  save: () => Promise<void>;
  /** Debounce after the last change. */
  delay?: number;
  /** Maximum wait between saves during continuous activity. */
  maxInterval?: number;
  onStatus?: (status: AutosaveStatus) => void;
  /** Return true while a save must wait (e.g. a selection is mid-transform). */
  isBlocked?: () => boolean;
}

/**
 * Debounced autosave with a max-interval safety net for continuous drawing.
 * Saves are serialized so an in-flight write is never overlapped.
 */
export class AutosaveScheduler {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private maxTimer: ReturnType<typeof setTimeout> | null = null;
  private inflight: Promise<void> | null = null;
  private pending = false;
  private disposed = false;
  private status: AutosaveStatus = 'saved';
  private readonly opts: Required<Pick<AutosaveOptions, 'save' | 'delay' | 'maxInterval'>> &
    Pick<AutosaveOptions, 'onStatus' | 'isBlocked'>;

  constructor(opts: AutosaveOptions) {
    this.opts = {
      save: opts.save,
      delay: opts.delay ?? 1200,
      maxInterval: opts.maxInterval ?? 8000,
      onStatus: opts.onStatus,
      isBlocked: opts.isBlocked,
    };
  }

  get currentStatus(): AutosaveStatus {
    return this.status;
  }

  private setStatus(status: AutosaveStatus): void {
    if (this.status === status) return;
    this.status = status;
    this.opts.onStatus?.(status);
  }

  markDirty(): void {
    if (this.disposed) return;
    if (this.status !== 'saving') this.setStatus('dirty');
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.flush();
    }, this.opts.delay);
    if (!this.maxTimer) {
      this.maxTimer = setTimeout(() => {
        this.maxTimer = null;
        void this.flush();
      }, this.opts.maxInterval);
    }
  }

  async flush(): Promise<void> {
    if (this.disposed) return;
    if (this.opts.isBlocked?.()) {
      this.markDirty();
      return;
    }
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.maxTimer) {
      clearTimeout(this.maxTimer);
      this.maxTimer = null;
    }
    if (this.inflight) {
      this.pending = true;
      return this.inflight;
    }
    this.inflight = (async () => {
      this.setStatus('saving');
      try {
        await this.opts.save();
        this.setStatus('saved');
      } catch (error) {
        this.setStatus('error');
        console.error('[OpenDoodle] autosave failed', error);
      } finally {
        this.inflight = null;
      }
      if (this.pending && !this.disposed) {
        this.pending = false;
        await this.flush();
      }
    })();
    return this.inflight;
  }

  /** Flush without throwing — used on pagehide where we cannot await. */
  flushBestEffort(): void {
    void this.flush().catch(() => {});
  }

  dispose(): void {
    this.disposed = true;
    if (this.timer) clearTimeout(this.timer);
    if (this.maxTimer) clearTimeout(this.maxTimer);
    this.timer = null;
    this.maxTimer = null;
  }
}
