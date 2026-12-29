/**
 * What this browser remembers for a signed-in customer: saved trips, holiday cart, recent activity, viewed
 * holidays and travel tastes. Signing out puts it away under the account and leaves the site empty for the next
 * person; signing in again on this device brings it back, together with anything saved as a guest meanwhile.
 */
import type { Client } from './clientAuth';

const OWNER = 'tg-owner';
const LISTS = ['tg.tripBoard.v1', 'tg.holidayCart.v1', 'tg-recent-v1', 'tg-viewed'];
const KEEP = [...LISTS, 'tg-prefs', 'tg-hotel-last', 'tg-act-last'];
/** half-filled forms and the chat: personal details, never kept after signing out */
const VISIT = ['tg-hotel-checkout', 'tg-compare', 'tg-b2b-join', 'tg-sg-picks', 'tg-after-profile', 'tg.lexi.lead', 'tg.lexi.part', 'tg.lexi.v1', 'tg.lexi.sid'];
/** the saved lists read themselves again */
export const ACCOUNT_DATA = 'tg:account-data';

const put = (id: string) => `tg-acct:${id}`;
const idOf = (c: Client) => String(c.id || c.mobile || c.email || '');
const parse = (v: string | null): unknown => { try { return JSON.parse(v || 'null'); } catch { return null; } };
const same = (x: unknown) => (x && typeof x === 'object' ? String((x as { id?: string; key?: string }).id || (x as { key?: string }).key || JSON.stringify(x)) : String(x));
const tell = () => window.dispatchEvent(new Event(ACCOUNT_DATA));

/** nobody is signed in any more; true when an account was */
export function leaveAccount(): boolean {
  try {
    const id = localStorage.getItem(OWNER);
    if (!id) return false;
    const all: Record<string, string> = {};
    for (const k of KEEP) { const v = localStorage.getItem(k); if (v) all[k] = v; localStorage.removeItem(k); }
    localStorage.removeItem(OWNER);
    localStorage.setItem(put(id), JSON.stringify(all));
    for (const k of VISIT) sessionStorage.removeItem(k);
  } catch { /* private mode: nothing is kept there */ }
  tell();
  return true;
}

/** this customer is signed in */
export function enterAccount(c: Client) {
  const id = idOf(c);
  if (!id) return;
  try {
    const owner = localStorage.getItem(OWNER);
    if (owner === id) return;
    if (owner) leaveAccount();
    const old = (parse(localStorage.getItem(put(id))) || {}) as Record<string, string>;
    for (const k of KEEP) {
      const now = localStorage.getItem(k);
      if (!old[k]) continue;
      const a = parse(now), b = parse(old[k]);
      if (LISTS.includes(k) && Array.isArray(a) && Array.isArray(b)) { const seen = new Set(a.map(same)); localStorage.setItem(k, JSON.stringify([...a, ...b.filter((x) => !seen.has(same(x)))])); }
      else if (!now) localStorage.setItem(k, old[k]);
    }
    localStorage.removeItem(put(id));
    localStorage.setItem(OWNER, id);
  } catch { /* private mode */ }
  tell();
}
