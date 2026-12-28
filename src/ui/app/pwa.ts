import { Emitter } from '../../engine/core/emitter';

export interface PwaState {
  online: boolean;
  updateAvailable: boolean;
  canInstall: boolean;
  installed: boolean;
  installPromptDismissed: boolean;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

/**
 * PWA lifecycle: service-worker registration, non-modal update notification, deferred install
 * prompt and online/offline state. Never blocks the app — registration failures are quiet.
 */
export class PwaController {
  readonly events = new Emitter<{ change: PwaState }>();
  private state: PwaState = {
    online: typeof navigator === 'undefined' ? true : navigator.onLine,
    updateAvailable: false,
    canInstall: false,
    installed: false,
    installPromptDismissed: false,
  };
  private deferredPrompt: BeforeInstallPromptEvent | null = null;
  private registration: ServiceWorkerRegistration | null = null;
  private initialized = false;

  init(opts: { autoRegister?: boolean } = {}): void {
    if (this.initialized || typeof window === 'undefined') return;
    this.initialized = true;
    this.state.installed =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true;

    window.addEventListener('online', () => this.patch({ online: true }));
    window.addEventListener('offline', () => this.patch({ online: false }));

    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      this.deferredPrompt = event as BeforeInstallPromptEvent;
      this.patch({ canInstall: true });
    });
    window.addEventListener('appinstalled', () => {
      this.deferredPrompt = null;
      this.patch({ canInstall: false, installed: true });
    });

    const autoRegister = opts.autoRegister ?? import.meta.env.PROD;
    if (autoRegister && 'serviceWorker' in navigator) {
      void this.register();
    }
  }

  private patch(partial: Partial<PwaState>): void {
    this.state = { ...this.state, ...partial };
    this.events.emit('change', this.state);
  }

  getState = (): PwaState => this.state;

  subscribe = (listener: () => void): (() => void) => this.events.on('change', listener);

  private async register(): Promise<void> {
    try {
      const hadController = !!navigator.serviceWorker.controller;
      const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      this.registration = registration;
      if (hadController) {
        // A returning visitor: any new worker taking control means an update is ready.
        navigator.serviceWorker.addEventListener('controllerchange', () => {
          this.patch({ updateAvailable: true });
        });
      }
      registration.addEventListener('updatefound', () => {
        const next = registration.installing;
        if (!next) return;
        next.addEventListener('statechange', () => {
          if (next.state === 'installed' && navigator.serviceWorker.controller) {
            this.patch({ updateAvailable: true });
          }
        });
      });
    } catch (error) {
      // Quiet failure — the app keeps working without a service worker.
      console.info('[OpenDoodle] service worker registration skipped', error);
    }
  }

  /** Check for a new service worker (e.g. when returning to the tab). */
  async checkForUpdate(): Promise<void> {
    try {
      await this.registration?.update();
    } catch {
      // offline is fine
    }
  }

  applyUpdate(): void {
    this.registration?.waiting?.postMessage({ type: 'SKIP_WAITING' });
    window.location.reload();
  }

  async promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
    if (!this.deferredPrompt) return 'unavailable';
    const prompt = this.deferredPrompt;
    this.deferredPrompt = null;
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      this.patch({ canInstall: false });
      return choice.outcome;
    } catch {
      return 'unavailable';
    }
  }

  dismissInstall(): void {
    this.patch({ installPromptDismissed: true });
  }
}
