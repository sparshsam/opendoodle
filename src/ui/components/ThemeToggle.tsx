import { useCallback, useEffect, useState } from 'react';
import { applyTheme, currentAppliedTheme, type Theme } from '../app/theme';
import { Glyph } from '../icons/Glyphs';

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(() =>
    typeof document === 'undefined' ? 'dark' : currentAppliedTheme(),
  );

  useEffect(() => {
    setTheme(currentAppliedTheme());
  }, []);

  const toggle = useCallback(() => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    setTheme(next);
  }, [theme]);

  return (
    <button
      type="button"
      className="icon-button"
      onClick={toggle}
      aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
    >
      <Glyph name={theme === 'dark' ? 'sun' : 'moon'} size={18} />
    </button>
  );
}
