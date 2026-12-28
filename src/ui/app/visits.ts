const VISITS_KEY = 'opendoodle.visits';
const SESSION_FLAG = 'opendoodle.session-counted';

/** Count meaningful sessions for the deferred PWA install prompt (never on first visit). */
export function recordVisit(): number {
  try {
    const already = sessionStorage.getItem(SESSION_FLAG);
    let visits = Number(localStorage.getItem(VISITS_KEY) ?? '0') || 0;
    if (!already) {
      visits += 1;
      localStorage.setItem(VISITS_KEY, String(visits));
      sessionStorage.setItem(SESSION_FLAG, '1');
    }
    return visits;
  } catch {
    return 1;
  }
}

export function visitCount(): number {
  try {
    return Number(localStorage.getItem(VISITS_KEY) ?? '0') || 0;
  } catch {
    return 1;
  }
}
