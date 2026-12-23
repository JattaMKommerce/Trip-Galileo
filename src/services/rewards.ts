/**
 * TripGalileo Rewards (tier + TripGalileo Cash) for the signed-in customer, from TripGalileo_Platform's
 * /stay-api/me/rewards (src/account/rewards.ts). The platform says whether it is on for this visitor
 * (testers only until the owner says it is ready): when it is off, nothing about rewards is shown.
 */
import { useEffect, useSyncExternalStore } from 'react';
import { stayApi } from './cabApi';

export interface Rewards {
  enabled: boolean;
  signedIn: boolean;
  name?: string;
  email?: string;
  tier?: { name: string; elements: number; year: number; next: { name: string; at: number; need: number } | null; keptFrom?: number };
  cash?: { available: number; pending: number; currency: 'INR' };
  rates?: Record<'hotel' | 'stay' | 'holiday' | 'cab' | 'flight', number>;
  tiers?: Array<{ name: string; at: number }>;
  history?: Array<{ ref: string; kind: string; title: string; amount: number; status: string; tripEnd: string; note: string; at: string }>;
}

let state: { key: string; data: Rewards | null; loading: boolean } = { key: '', data: null, loading: false };
const subs = new Set<() => void>();
const set = (s: typeof state) => { state = s; subs.forEach((f) => f()); };

export function loadRewards(key: string, force = false) {
  if (!key) { if (state.key) set({ key: '', data: null, loading: false }); return; }
  if (!force && state.key === key && (state.data || state.loading)) return;
  set({ key, data: force && state.key === key ? state.data : null, loading: true });
  stayApi<Rewards>('/me/rewards')
    .then((d) => { if (state.key === key) set({ key, data: d, loading: false }); })
    .catch(() => { if (state.key === key) set({ key, data: { enabled: false, signedIn: false }, loading: false }); });
}

/** the rewards of whoever is signed in (key: their account id), loaded once and shared by the menu and the page */
export function useRewards(key: string): { data: Rewards | null; loading: boolean; reload: () => void } {
  useEffect(() => { loadRewards(key); }, [key]);
  const s = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state, () => state);
  return { data: s.key === key ? s.data : null, loading: s.loading, reload: () => loadRewards(key, true) };
}

/** ₹1,234.50: the cash is kept in rupees, so it is shown exactly, never converted */
export const cash = (n: number) => `₹${(Math.round(n * 100) / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** "0 of 5 trip elements to unlock Silver" */
export const progressLine = (r: Rewards) => {
  const t = r.tier;
  if (!t) return '';
  if (!t.next) return `${t.name} tier, the highest. Thank you for travelling with us.`;
  return `${t.elements} of ${t.next.at} trip element${t.next.at === 1 ? '' : 's'} to unlock ${t.next.name}`;
};
