import { useEffect, useState } from 'react';
import { ACCOUNT_DATA } from '../../services/accountData';

/**
 * "Trip board" — the visitor's saved journeys (wishlist), kept in localStorage
 * and shared live between every card, the floating pill and the drawer.
 */
const KEY = 'tg.tripBoard.v1';
const listeners = new Set<(ids: string[]) => void>();

function read(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

let saved: string[] = typeof window === 'undefined' ? [] : read();

function write(next: string[]) {
  saved = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* private mode — keep in memory only */
  }
  listeners.forEach((l) => l(next));
}

// signed in or out: another person's list, or none
if (typeof window !== 'undefined') window.addEventListener(ACCOUNT_DATA, () => { saved = read(); listeners.forEach((l) => l(saved)); });

export const tripBoard = {
  ids: () => saved,
  has: (slug: string) => saved.includes(slug),
  toggle(slug: string) {
    write(saved.includes(slug) ? saved.filter((s) => s !== slug) : [...saved, slug]);
  },
  remove(slug: string) {
    write(saved.filter((s) => s !== slug));
  },
  clear() {
    write([]);
  }
};

export function useTripBoard() {
  const [ids, setIds] = useState<string[]>(saved);
  useEffect(() => {
    listeners.add(setIds);
    const onStorage = (e: StorageEvent) => e.key === KEY && write(read());
    window.addEventListener('storage', onStorage);
    return () => {
      listeners.delete(setIds);
      window.removeEventListener('storage', onStorage);
    };
  }, []);
  return { ids, has: (slug: string) => ids.includes(slug), toggle: tripBoard.toggle, remove: tripBoard.remove, clear: tripBoard.clear };
}

/** Opens the trip board drawer from anywhere (e.g. after saving the first trip). */
export const openTripBoard = () => window.dispatchEvent(new CustomEvent('tg:tripboard'));
