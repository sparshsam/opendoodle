import { useEffect, useRef, type ReactNode } from 'react';
import { Glyph } from '../icons/Glyphs';

interface SheetProps {
  open: boolean;
  title: string;
  onClose: () => void;
  variant?: 'bottom' | 'side';
  children: ReactNode;
  footer?: ReactNode;
  id?: string;
  wide?: boolean;
}

/** Accessible non-modal-looking dialog panel: focuses inside, traps Tab, closes on Escape/backdrop. */
export function Sheet({ open, title, onClose, variant = 'side', children, footer, id, wide }: SheetProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });
  const titleId = `${id ?? 'sheet'}-title`;

  useEffect(() => {
    if (!open) return;
    previousFocus.current = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    if (panel && !panel.contains(document.activeElement)) {
      panel.focus();
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab' || !panel) return;
      const focusables = Array.from(
        panel.querySelectorAll<HTMLElement>('button:not(:disabled), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'),
      ).filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      previousFocus.current?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className={`sheet-root sheet-root--${variant}`}>
      <div className="sheet-scrim" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        className={`sheet-panel sheet-panel--${variant}${wide ? ' sheet-panel--wide' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <header className="sheet-panel__head">
          <h2 id={titleId} className="sheet-panel__title">
            {title}
          </h2>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close panel">
            <Glyph name="close" size={18} />
          </button>
        </header>
        <div className="sheet-panel__body">{children}</div>
        {footer ? <footer className="sheet-panel__foot">{footer}</footer> : null}
      </div>
    </div>
  );
}
