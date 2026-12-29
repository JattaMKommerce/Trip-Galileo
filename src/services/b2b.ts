import { useEffect, useState } from 'react';
import { IS_APP } from './apiBase';
import { stayApi } from './cabApi';
import { MARKETPLACE_LIVE } from './marketplace';
import { TESTER_EVENT } from './tester';

/** TripGalileo for Business (TripGalileo_Platform src/b2b): kinds of business, their tools, the account. */
export interface Tool { key: string; name: string; text: string; group?: string; parts?: string[]; price?: number }
export interface Question { key: string; label: string; kind: 'text' | 'long' | 'number' | 'one' | 'many' | 'site'; options?: string[]; required?: boolean; hint?: string; later?: boolean }
export interface BusinessType { key: string; name: string; text: string; group: string; extras: string[]; best: number; ask: Question[]; /** what its own CRM holds */ crm?: string }
export type B2bOptions = { on: false } | { on: true; payments: boolean; trialDays: number; graceDays?: number; samplePrices: boolean; gst: number; payWith: { key: string; name: string; text: string }[]; included: string[]; types: BusinessType[]; tools: Tool[]; groups?: Record<string, string> };
/** a business's own website, read by our server; found: false when it did not answer */
export interface SitePreview { url: string; host: string; found: boolean; title: string; text: string; image: string; icon: string; /** wordpress, wix, shopify, squarespace, blogger or '' */ made?: string }
export interface B2bAccount {
  code: string; type: string; typeName: string; businessName: string; name: string; email: string; mobile: string; city: string;
  status: 'new' | 'active' | 'paused' | 'declined'; emailOk: boolean; mobileOk: boolean; trial: { days: number; left: number | null; ends: string | null };
  order: { ref: string; created_at: string; trial_days: number; bill: [string, string][]; emailed: boolean; pay: string; lines: { name: string }[]; amounts: { items: { price: number }[]; subtotal: number; gst: number; total: number; sample: boolean } | null } | null; draft: { type: string; answers: Record<string, string | string[]>; tools: string[]; instead?: string } | null;
  /** its sign-up is complete and our team is checking it */
  waiting?: boolean;
  /** it keeps its own website: what took the place of ours; choose: nothing yet; sitePrice: ours, a month */
  instead?: string; choose?: boolean; sitePrice?: number;
  /** over: a red notice, everything still works until locksOn; locked: only activating works */
  access: { phase: 'none' | 'trial' | 'paid' | 'over' | 'locked'; ends: string | null; left: number | null; locksOn: string | null; lockIn: number | null; asked: boolean };
  domain: string; domainOk: boolean;
  answers: { label: string; value: string }[]; tools: (Tool & { included: boolean; status: 'setup' | 'requested' | 'on' | 'declined'; note: string })[]; more: Tool[];
}
type Got = { account: B2bAccount };

let once: Promise<B2bOptions> | null = null;
export const b2bOptions = () => (once ??= stayApi<B2bOptions>('/b2b/options').catch((e) => { once = null; throw e; }));
export const b2bMe = () => stayApi<{ account: B2bAccount | null }>('/b2b/me').then((r) => r.account);
/** its website's link, and how many enquiries wait for an answer */
export interface SiteSummary { slug: string; live: boolean; enquiries: number; /** the website it already had; connect: it keeps that one */ own?: OwnSummary }
export interface OwnSummary { url: string; host: string; social: boolean; connect: boolean; okAt: string | null; /** asked our team to add the button */ helpAt?: string | null }
export interface OwnSite extends OwnSummary { link: string; preview: SitePreview | null }
/** site: the title of a website that already opens at this name */
export interface MyDomain { domain: string; okAt: string | null; link: string; site?: string }
export type CrmCompany = Record<'name' | 'phone' | 'address' | 'city' | 'state' | 'gst', string>;
/** company: filled in from the sign-up, until the login is made */
export interface CrmSummary { company: CrmCompany | null; ready: boolean; url: string; /** the email of the CRM login it created itself, or '' */ login: string; /** it is being made right now */ making?: boolean }
export const b2bNow = () => stayApi<{ account: B2bAccount | null; website: SiteSummary | null; crm: CrmSummary | null }>('/b2b/me');
export interface ActivityItem { id: number; kind: string; text: string; created_at: string }
export interface SetupStep { key: string; name: string; at: string | null; wait: string; go: string }
export const b2bActivity = (before = 0) => stayApi<{ list: ActivityItem[]; more: boolean; setup: SetupStep[] }>(`/b2b/activity${before ? `?before=${before}` : ''}`);
/** +91 83109 79654 */
export const showMobile = (m: string) => (/^\d{10}$/.test(m) ? `+91 ${m.slice(0, 5)} ${m.slice(5)}` : m);
export const b2bPost = (path: string, body: object = {}) => stayApi<Got>(`/b2b${path}`, body).then((r) => r.account);
export const stayGet = <T,>(path: string) => stayApi<T>(`/b2b${path}`);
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
