import { ACCOUNT_DATA } from './accountData';
import { useEffect, useState } from 'react';
import { cabApi, CabApiError } from './cabApi';

/**
 * The holiday cart: a stay, cabs and tour packages the customer wants to book together.
 * Kept in this browser (localStorage) and shared live between the pages and the header, like the
 * wishlist. Only what was asked is kept (room, dates, pickup…): prices are always worked out again by
 * the marketplace server (/cab-api/cart/check and /cart/book), never taken from here.
 */
export type CartKind = 'stay' | 'cab' | 'tour';
export type CartAsk = { kind: CartKind } & Record<string, string | number>;
export interface CartItem {
  id: string;
  ask: CartAsk;
  /** as shown when it was added; the cart page checks it again */
  title: string;
  summary: string;
  total: string | null;
}
export interface Checked {
  ok: boolean;
  kind: CartKind;
  /** e.g. "Free cancellation until Thu 10 Dec 2026, 11:59 pm" */
  cancel?: string | null;
  title?: string;
  summary?: string;
  total?: string | null;
  totalPaise?: number | null;
  request?: boolean;
  error?: string;
  fields?: Record<string, string>;
}

const KEY = 'tg.holidayCart.v1';
export const MAX_CART_ITEMS = 8;
const listeners = new Set<(items: CartItem[]) => void>();

function read(): CartItem[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(v) ? v.filter((x) => x && typeof x.id === 'string' && x.ask && ['stay', 'cab', 'tour'].includes(x.ask.kind)) : [];
  } catch {
    return [];
  }
}

let saved: CartItem[] = typeof window === 'undefined' ? [] : read();

function write(next: CartItem[]) {
  saved = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* private mode: keep in memory only */
  }
  listeners.forEach((l) => l(next));
}

if (typeof window !== 'undefined') window.addEventListener(ACCOUNT_DATA, () => { saved = read(); listeners.forEach((l) => l(saved)); });

export const holidayCart = {
  items: () => saved,
  remove(id: string) {
    write(saved.filter((i) => i.id !== id));
  },
  removeMany(ids: string[]) {
    write(saved.filter((i) => !ids.includes(i.id)));
  },
  clear() {
    write([]);
  },
  /**
   * Checks one part with the server (price, rooms left, pickup time) and adds it when it can be booked.
   * Throws CabApiError with the server's reason and field messages when it cannot.
   */
  async add(ask: CartAsk): Promise<CartItem> {
    if (saved.length >= MAX_CART_ITEMS) throw new CabApiError(`A holiday cart holds up to ${MAX_CART_ITEMS} parts. Book these first.`);
    const r = await cabApi<{ items: Checked[] }>('/cart/check', { items: [ask] });
    const c = r.items[0];
    if (!c?.ok) throw new CabApiError(c?.error || 'This cannot be added now.', c?.fields || {});
    const item: CartItem = { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`, ask, title: c.title || '', summary: c.summary || '', total: c.total ?? null };
    write([...saved, item]);
    return item;
  }
};

export function useHolidayCart() {
  const [items, setItems] = useState<CartItem[]>(saved);
  useEffect(() => {
    listeners.add(setItems);
    const onStorage = (e: StorageEvent) => e.key === KEY && write(read());
    window.addEventListener('storage', onStorage);
    return () => {
      listeners.delete(setItems);
      window.removeEventListener('storage', onStorage);
    };
  }, []);
  return items;
}
