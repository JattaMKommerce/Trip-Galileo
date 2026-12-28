import { useEffect, useState } from 'react';
import { IS_APP } from './apiBase';
import { stayApi } from './cabApi';
import { MARKETPLACE_LIVE } from './marketplace';
import { TESTER_EVENT } from './tester';

/** TripGalileo for Business (TripGalileo_Platform src/b2b): kinds of business, their tools, the account. */
export interface Tool { key: string; name: string; text: string; group?: string; parts?: string[]; price?: number }
export interface Question { key: string; label: string; kind: 'text' | 'long' | 'number' | 'one' | 'many' | 'site'; options?: string[]; required?: boolean; hint?: string; later?: boolean }
export interface BusinessType { key: string; name: string; text: string; group: string; extras: string[]; best: number; ask: Question[] }
export type B2bOptions = { on: false } | { on: true; payments: boolean; trialDays: number; included: string[]; types: BusinessType[]; tools: Tool[]; groups?: Record<string, string> };
/** a business's own website, read by our server; found: false when it did not answer */
export interface SitePreview { url: string; host: string; found: boolean; title: string; text: string; image: string; icon: string }
export interface B2bAccount {
  code: string; type: string; typeName: string; businessName: string; name: string; email: string; mobile: string; city: string;
  status: 'new' | 'active' | 'paused' | 'declined'; emailOk: boolean; trial: { days: number; left: number | null; ends: string | null };
  order: { ref: string; created_at: string } | null; draft: { type: string; answers: Record<string, string | string[]>; tools: string[] } | null;
  answers: { label: string; value: string }[]; tools: (Tool & { included: boolean; status: 'setup' | 'requested' | 'on' | 'declined'; note: string })[]; more: Tool[];
}
type Got = { account: B2bAccount };

let once: Promise<B2bOptions> | null = null;
export const b2bOptions = () => (once ??= stayApi<B2bOptions>('/b2b/options').catch((e) => { once = null; throw e; }));
export const b2bMe = () => stayApi<{ account: B2bAccount | null }>('/b2b/me').then((r) => r.account);
export const b2bPost = (path: string, body: object = {}) => stayApi<Got>(`/b2b${path}`, body).then((r) => r.account);
export const b2bSend = <T,>(path: string, body: object = {}) => stayApi<T>(`/b2b${path}`, body);

/** is TripGalileo for Business open to this visitor (testers first, everyone later) */
export function useB2bOpen(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!MARKETPLACE_LIVE || IS_APP) return;
    let live = true;
    const ask = () => b2bOptions().then((o) => { if (live) setOn(o.on); }).catch(() => undefined);
    const again = () => { once = null; void ask(); };
    void ask();
    window.addEventListener(TESTER_EVENT, again);
    return () => { live = false; window.removeEventListener(TESTER_EVENT, again); };
  }, []);
  return on;
}
