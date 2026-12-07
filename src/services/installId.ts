/**
 * This phone's TripGalileo install: a random ID made the first time the app opens and kept on the
 * phone (a new one after the app is removed and installed again). The CRM's "Mobile app" page counts
 * installs by it. Nothing personal is in it.
 */
const KEY = 'tg.install.id';
let cached = '';

export function installId(): string {
  if (cached) return cached;
  try {
    cached = localStorage.getItem(KEY) || '';
  } catch {
    /* private mode: a new ID for this session */
  }
  if (!/^[A-Za-z0-9-]{16,64}$/.test(cached)) {
    const r = typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : Array.from({ length: 4 }, () => Math.random().toString(16).slice(2, 10)).join('-');
    cached = 'tga-' + r;
    try { localStorage.setItem(KEY, cached); } catch { /* ignore */ }
  }
  return cached;
}

/** true the first time the app is opened on this phone (before installId() is ever called) */
export function isFirstOpen(): boolean {
  try { return !localStorage.getItem(KEY); } catch { return false; }
}
