export type Theme = 'dark' | 'light';

const STORAGE_KEY = 'opendoodle.theme';

export function readStoredTheme(): Theme | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored === 'dark' || stored === 'light' ? stored : null;
  } catch {
    return null;
  }
}

export function systemPrefersLight(): boolean {
  try {
    return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-color-scheme: light)').matches;
  } catch {
    return false;
  }
}

/** Dark is the default; system preference is respected on first visit. */
export function preferredTheme(): Theme {
  return readStoredTheme() ?? (systemPrefersLight() ? 'light' : 'dark');
}

export function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  root.setAttribute('data-theme', theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'light' ? '#fdfcfa' : '#000000');
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // private mode may block localStorage — theme still applies for the session
  }
}

export function currentAppliedTheme(): Theme {
  return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
}

export function initTheme(): Theme {
  const theme = preferredTheme();
  const root = document.documentElement;
  root.setAttribute('data-theme', theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'light' ? '#fdfcfa' : '#000000');
  return theme;
}
