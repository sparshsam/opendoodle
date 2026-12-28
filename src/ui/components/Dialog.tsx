import { useEffect, useRef, type ReactNode } from 'react';
import { Glyph } from '../icons/Glyphs';

interface DialogProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  actions?: ReactNode;
}

/** Centered accessible modal dialog (confirmation, help, naming). */
export function Dialog({ open, title, onClose, children, actions }: DialogProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    previousFocus.current = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    if (panel && !panel.contains(document.activeElement)) {
      const field = panel.querySelector<HTMLElement>('input:not([type="hidden"]), textarea, select');
      (field ?? panel).focus();
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab' || !panel) return;
      const items = Array.from(
        panel.querySelectorAll<HTMLElement>('button:not(:disabled), [href], input, select, textarea'),
      ).filter((el) => el.offsetParent !== null);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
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
    <div className="dialog-root">
      <div className="dialog-scrim" onClick={onClose} aria-hidden="true" />
      <div ref={panelRef} className="dialog-panel" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
        <header className="dialog-panel__head">
          <h2 className="dialog-panel__title">{title}</h2>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close dialog">
            <Glyph name="close" size={18} />
          </button>
        </header>
        <div className="dialog-panel__body">{children}</div>
        {actions ? <footer className="dialog-panel__foot">{actions}</footer> : null}
      </div>
    </div>
  );
}
