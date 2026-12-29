/**
 * Your recent activity: what this visitor looked at or searched for, newest first, so they can carry on
 * where they left off (the home page shows it under the search). Everyone gets it, signed in or not:
 * it is kept in this browser only (nothing is sent anywhere), at most 12 entries, and the visitor can
 * remove one or clear them all. Only real pages they opened are recorded, never suggestions.
 */
import { useSyncExternalStore } from 'react';
import { ACCOUNT_DATA } from './accountData';

/** checkout: a booking they started and did not finish (removed once it is submitted) */
export type RecentKind = 'hotel' | 'stay-search' | 'package' | 'flight-search' | 'checkout';
export interface RecentItem {
  key: string;          // one entry per thing (the same hotel viewed again moves to the top)
  kind: RecentKind;
  title: string;
  sub: string;
  to: string;           // where it opens again
  image?: string;
  at: number;           // when (ms)
}

const KEY = 'tg-recent-v1';
const MAX = 12;
const listeners = new Set<() => void>();
let items: RecentItem[] = read();

function read(): RecentItem[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(raw) ? raw.filter((x) => x && typeof x.key === 'string' && typeof x.to === 'string' && x.to.startsWith('/')).slice(0, MAX) : [];
  } catch {
    return [];
  }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { /* private mode: kept for this visit only */ }
  listeners.forEach((l) => l());
}

if (typeof window !== 'undefined') window.addEventListener(ACCOUNT_DATA, () => { items = read(); listeners.forEach((l) => l()); });

export function recordRecent(item: Omit<RecentItem, 'at'>) {
  if (!item.title.trim() || !item.to.startsWith('/')) return;
  const clean: RecentItem = { ...item, title: item.title.slice(0, 120), sub: item.sub.slice(0, 140), at: Date.now() };
  items = [clean, ...items.filter((x) => x.key !== item.key)].slice(0, MAX);
  save();
}
export function removeRecent(key: string) { items = items.filter((x) => x.key !== key); save(); }
export function clearRecent() { items = []; save(); }

export function useRecent(): RecentItem[] {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => listeners.delete(cb); },
    () => items,
    () => items
  );
}

/** "12 Jan" from 2027-01-12 */
export const shortDay = (iso: string) => {
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};
/** "just now", "5 min ago", "3 h ago", "2 days ago" */
export const ago = (ms: number) => {
  const m = Math.max(0, Math.round((Date.now() - ms) / 60000));
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return `${d} day${d === 1 ? '' : 's'} ago`;
};
