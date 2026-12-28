import type { AutosaveStatus } from '../../engine/storage/autosave';
import { OfflineNotice } from './Header';

const LABELS: Record<AutosaveStatus, string> = {
  saved: 'Saved locally',
  dirty: 'Unsaved changes',
  saving: 'Saving…',
  error: 'Save failed',
};

export function AutosaveSchedulerText({ status, error }: { status: AutosaveStatus; error: string | null }) {
  return (
    <span className="autosave-status" role="status" aria-live="polite" title={error ?? 'Artwork is saved on this device'}>
      <span className={`autosave-status__dot autosave-status__dot--${status}`} aria-hidden="true" />
      <span className="autosave-status__label">{LABELS[status]}</span>
      <OfflineNotice subtle />
    </span>
  );
}
