/** What this visitor has looked at (on this device), for "Recommended for you". Kept in localStorage only. */
const KEY = 'tg-viewed';
const MAX = 20;

export function viewedSlugs(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, MAX) : [];
  } catch {
    return [];
  }
}

export function rememberViewed(slug: string) {
  if (!slug) return;
  try {
    localStorage.setItem(KEY, JSON.stringify([slug, ...viewedSlugs().filter((x) => x !== slug)].slice(0, MAX)));
  } catch { /* private mode */ }
}

export interface TravelPrefs { budget: 'any' | 'u25' | '25to75' | 'o75'; who: 'any' | 'solo' | 'couple' | 'family' | 'group'; likes: string[] }
const PKEY = 'tg-prefs';
export const DEFAULT_PREFS: TravelPrefs = { budget: 'any', who: 'any', likes: [] };

export function loadPrefs(): TravelPrefs {
  try {
    const p = JSON.parse(localStorage.getItem(PKEY) || 'null');
    return p && typeof p === 'object' ? { ...DEFAULT_PREFS, ...p, likes: Array.isArray(p.likes) ? p.likes.slice(0, 8) : [] } : DEFAULT_PREFS;
  } catch {
    return DEFAULT_PREFS;
  }
}
export function savePrefs(p: TravelPrefs) {
  try { localStorage.setItem(PKEY, JSON.stringify(p)); } catch { /* private mode */ }
}
