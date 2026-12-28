let counter = 0;

/** Collision-resistant id, works in browsers and Node. */
export function uid(prefix = ''): string {
  const c = globalThis.crypto;
  let base: string;
  if (c && typeof c.randomUUID === 'function') {
    base = c.randomUUID();
  } else if (c && typeof c.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    c.getRandomValues(bytes);
    base = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  } else {
    counter += 1;
    base = `${Date.now().toString(36)}-${counter.toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }
  return prefix ? `${prefix}_${base}` : base;
}
