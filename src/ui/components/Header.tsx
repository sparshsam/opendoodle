import { useEffect, useState } from 'react';
import { Link, useRoute } from '../app/router';
import { useServices } from '../app/services';
import { visitCount } from '../app/visits';
import { Glyph } from '../icons/Glyphs';
import { ThemeToggle } from './ThemeToggle';
import { Wordmark } from './Wordmark';
import { usePwaState } from './usePwaState';

export function InstallButton({ compact = false }: { compact?: boolean }) {
  const { pwa } = useServices();
  const state = usePwaState();
  const [visits, setVisits] = useState(0);
  useEffect(() => {
    setVisits(visitCount());
  }, []);
  if (!state.canInstall || state.installed || state.installPromptDismissed || visits < 2) return null;
  return (
    <button
      type="button"
      className={compact ? 'btn btn--secondary btn--small' : 'btn btn--primary'}
      onClick={() => void pwa.promptInstall()}
    >
      <Glyph name="install" size={16} />
      <span className="install-label">Install app</span>
    </button>
  );
}

export function OfflineNotice({ subtle = false }: { subtle?: boolean }) {
  const state = usePwaState();
  if (state.online) return null;
  return (
    <span className={`offline-notice${subtle ? ' offline-notice--subtle' : ''}`} role="status" aria-live="polite">
      Offline — everything still works
    </span>
  );
}

export function UpdateBanner() {
  const { pwa } = useServices();
  const state = usePwaState();
  if (!state.updateAvailable) return null;
  return (
    <div className="update-banner" role="status" aria-live="polite">
      <span>A new version of OpenDoodle is ready. Your artwork is saved.</span>
      <button type="button" className="btn btn--secondary btn--small" onClick={() => pwa.applyUpdate()}>
        Reload
      </button>
    </div>
  );
}

export function Header() {
  const route = useRoute();
  return (
    <header className="site-header">
      <div className="site-header__inner">
        <Wordmark size="md" />
        <nav className="site-nav" aria-label="Primary">
          <Link to="/" className={`site-nav__link${route.name === 'desk' ? ' is-active' : ''}`}>
            Desk
          </Link>
          <Link to="/sheets" className={`site-nav__link${route.name === 'sheets' ? ' is-active' : ''}`}>
            Sheets
          </Link>
          <Link
            to="/about"
            className={`site-nav__link site-nav__link--about${route.name === 'about' ? ' is-active' : ''}`}
          >
            About
          </Link>
        </nav>
        <div className="site-header__actions">
          <OfflineNotice subtle />
          <InstallButton compact />
          <ThemeToggle />
        </div>
      </div>
      <UpdateBanner />
    </header>
  );
}
