import { CRM_ENABLED, createCrmLead } from './crm';
import { PROMO } from '../data/promo';

/**
 * Single entry point for every enquiry on the site (package, visa, MICE, contact, group seat, trip planner).
 *
 * With VITE_CRM_ENABLED=1 the enquiry becomes a Client + Query in the CRM (via /api/crm.php → lead.create).
 * Otherwise, if VITE_LEADS_ENDPOINT is set, the lead is POSTed there as JSON.
 * A copy is always kept in the visitor's localStorage as a last-resort backup.
 */

export type LeadSource =
  | 'package'
  | 'group-departure'
  | 'destination'
  | 'visa'
  | 'mice'
  | 'contact'
  | 'trip-planner'
  | 'transit'
  | 'general'
  | 'demo-request'
  | 'partner-request';

export interface Lead {
  source: LeadSource;
  name: string;
  mobile: string;
  email?: string;
  fromDestination?: string;
  destination?: string;
  travelDate?: string;
  adults?: number;
  children?: number;
  notes?: string;
  /** sent to the CRM only: never kept in the visitor's browser (ID numbers) */
  privateNotes?: string;
  packageSlug?: string;
  packageTitle?: string;
  slotId?: string;
  estimatedAmount?: number;
  company?: string;
  extra?: Record<string, string | number | undefined>;
}

export interface StoredLead extends Lead {
  id: string;
  createdAt: string;
  page: string;
  utm?: Record<string, string>;
  tenant?: string;
}

const STORAGE_KEY = 'tg_leads';

function readUtm(): Record<string, string> | undefined {
  const q = new URLSearchParams(window.location.search);
  const utm: Record<string, string> = {};
  ['utm_source', 'utm_medium', 'utm_campaign', 'gclid', 'fbclid'].forEach((k) => {
    const v = q.get(k) || sessionStorage.getItem(k);
    if (v) {
      utm[k] = v;
      sessionStorage.setItem(k, v);
    }
  });
  return Object.keys(utm).length ? utm : undefined;
}

// Capture campaign params on first load so they survive navigation.
readUtm();

export function validateLead(lead: Pick<Lead, 'name' | 'mobile' | 'email'>): string | null {
  if (!lead.name.trim()) return 'Please enter your name.';
  const digits = lead.mobile.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 13) return 'Please enter a valid 10-digit mobile number.';
  if (lead.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email.trim())) return 'Please enter a valid email address.';
  return null;
}

/* Enquiries that could not reach the CRM (connection or server down) wait in the visitor's browser
   and are sent again on their next page load, so none is lost to an outage. */
type CrmPayload = Parameters<typeof createCrmLead>[0];
type Pending = { key: string; payload: CrmPayload; at: number; tries: number };
const PENDING = 'tg_leads_pending';
const pendingKey = (p: CrmPayload) => [p.mobile.replace(/\D/g, ''), p.source, p.package_slug || p.destination || ''].join('|');
function readPending(): Pending[] {
  try { return JSON.parse(localStorage.getItem(PENDING) || '[]') as Pending[]; } catch { return []; }
}
function writePending(list: Pending[]) {
  try { localStorage.setItem(PENDING, JSON.stringify(list.slice(0, 20))); } catch { /* private mode */ }
}
function queuePending(key: string, payload: CrmPayload) {
  writePending([{ key, payload, at: Date.now(), tries: 0 }, ...readPending().filter((p) => p.key !== key)]);
}
function dropPending(key: string) {
  const list = readPending();
  if (list.some((p) => p.key === key)) writePending(list.filter((p) => p.key !== key));
}
let resending = false;
/** Called once when the site loads (App.tsx). */
export async function resendPendingLeads() {
  if (resending || !CRM_ENABLED) return;
  resending = true;
  try {
    for (const p of readPending()) {
      // a week old, or refused 5 times: give up
      if (Date.now() - p.at > 7 * 86400000 || p.tries >= 5) { dropPending(p.key); continue; }
      try {
        await createCrmLead({ ...p.payload, message: `${p.payload.message || ''}\n(Sent again automatically: the first attempt on ${new Date(p.at).toLocaleString('en-IN')} did not reach the CRM.)` });
        dropPending(p.key);
      } catch (e) {
        const err = e as Error & { retryable?: boolean };
        if (!(err instanceof TypeError) && !err.retryable) { dropPending(p.key); continue; }
        writePending(readPending().map((x) => (x.key === p.key ? { ...x, tries: x.tries + 1 } : x)));
        break;   // still down: try again next time
      }
    }
  } finally {
    resending = false;
  }
}

export async function submitLead({ privateNotes, ...lead }: Lead, tenant?: string): Promise<StoredLead> {
  const stored: StoredLead = {
    ...lead,
    id: `L${Date.now().toString(36).toUpperCase()}`,
    createdAt: new Date().toISOString(),
    page: window.location.pathname,
    utm: readUtm(),
    tenant
  };

  try {
    const existing: StoredLead[] = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    existing.unshift(stored);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(existing.slice(0, 200)));
  } catch {
    /* storage full or disabled — ignore */
  }

  if (CRM_ENABLED) {
    // Single source of truth: send directly to the PHP CRM via /api/crm.php (no duplicate SQLite write).
    const details = [
      `Source: website – ${lead.source}`,
      lead.packageTitle ? `Package: ${lead.packageTitle}` : '',
      lead.slotId && lead.slotId !== 'custom' ? `Group departure slot: ${lead.slotId}` : '',
      lead.estimatedAmount ? `Estimate shown: ₹${Math.round(lead.estimatedAmount).toLocaleString('en-IN')}` : '',
      lead.company ? `Company: ${lead.company}` : '',
      lead.extra?.groupSize ? `Group size: ${lead.extra.groupSize}` : '',
      lead.source === 'visa' && lead.extra?.purpose ? `Purpose of trip: ${lead.extra.purpose}` : '',
      lead.source === 'visa' && lead.extra?.returnDate ? `Return date: ${lead.extra.returnDate}` : '',
      lead.source === 'visa' && lead.adults ? `Travellers: ${lead.adults}` : '',
      lead.notes ? `Notes: ${lead.notes}` : '',
      lead.source !== 'visa' && lead.source !== 'demo-request' && lead.source !== 'partner-request' ? PROMO.note : '',
      `Page: ${stored.page}`,
      stored.utm ? `Campaign: ${Object.entries(stored.utm).map(([k, v]) => `${k}=${v}`).join(', ')}` : ''
    ].filter(Boolean);
    const payload: Parameters<typeof createCrmLead>[0] = {
      name: lead.name.trim(),
      mobile: lead.mobile.trim(),
      email: lead.email?.trim() || undefined,
      from_destination: lead.fromDestination?.trim() || undefined,
      destination: lead.destination || lead.packageTitle || undefined,
      travel_date: lead.travelDate || undefined,
      adults: lead.adults,
      children: lead.children,
      budget: lead.extra?.budget ? String(lead.extra.budget) : undefined,
      source: lead.source,
      // the CRM files these as Visa queries (service type Visa, title "Name - Visa - Country")
      form_context: lead.source === 'visa' ? 'visa' : undefined,
      visa_type: lead.source === 'visa' && lead.extra?.visaType ? String(lead.extra.visaType) : undefined,
      purpose_of_visit: lead.source === 'visa' && lead.extra?.purpose ? String(lead.extra.purpose) : undefined,
      return_date: lead.source === 'visa' && lead.extra?.returnDate ? String(lead.extra.returnDate) : undefined,
      package_id: lead.packageSlug?.startsWith('crm-') ? lead.packageSlug.slice(4) : undefined,
      package_slug: lead.packageSlug || undefined,
      package_title: lead.packageTitle || undefined,
      page: stored.page,
      utm_source: stored.utm?.utm_source,
      utm_medium: stored.utm?.utm_medium,
      utm_campaign: stored.utm?.utm_campaign,
      gclid: stored.utm?.gclid,
      fbclid: stored.utm?.fbclid,
      message: details.join('\n')
    };
    const key = pendingKey(payload);
    try {
      await createCrmLead(privateNotes ? { ...payload, message: `${privateNotes}\n${payload.message}` } : payload);
    } catch (e) {
      // offline, or the server / CRM was down: keep it and send it again on the visitor's next page load
      const err = e as Error & { retryable?: boolean };
      if (err instanceof TypeError || err.retryable) queuePending(key, privateNotes ? { ...payload, message: `${payload.message}\n(ID details were not saved: please ask the customer.)` } : payload);
      throw e;
    }
    dropPending(key);
    return stored;
  }

  const endpoint = import.meta.env.VITE_LEADS_ENDPOINT as string | undefined;
  if (endpoint) {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(stored)
    });
    if (!res.ok) throw new Error('Could not send your enquiry. Please try WhatsApp or call us.');
  } else {
    // Offline/local-only fallback when CRM_ENABLED is off
    await fetch('/api/local-crm/leads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: lead.name.trim(),
        mobile: lead.mobile.trim(),
        email: lead.email?.trim() || '',
        destination: lead.destination || lead.packageTitle || '',
        package_title: lead.packageTitle || '',
        package_slug: lead.packageSlug || '',
        travel_date: lead.travelDate || '',
        adults: lead.adults ?? 2,
        children: lead.children ?? 0,
        budget: lead.estimatedAmount || (lead.extra?.budget ? Number(String(lead.extra.budget).replace(/\D/g, '')) : 0),
        source: lead.source,
        page: stored.page,
        utm: stored.utm,
        notes: lead.notes || ''
      })
    }).catch(() => undefined);
  }
  return stored;
}

export function leadWhatsAppText(agencyName: string, lead: Lead): string {
  const lines = [
    `Hi ${agencyName}! 👋`,
    '',
    lead.packageTitle ? `I'm interested in *${lead.packageTitle}*.` : lead.source === 'visa' ? `I need help with a visa.` : `I'd like help planning a trip.`,
    `*Name:* ${lead.name || '-'}`,
    lead.destination ? `*${lead.source === 'visa' ? 'Country' : 'Destination'}:* ${lead.destination}` : '',
    lead.travelDate ? `*Travel date:* ${lead.travelDate}` : '',
    lead.adults !== undefined ? `*Travellers:* ${lead.adults} adults${lead.children ? `, ${lead.children} children` : ''}` : '',
    lead.notes ? `*Notes:* ${lead.notes}` : '',
    lead.source !== 'visa' && lead.source !== 'demo-request' && lead.source !== 'partner-request' ? `*Promo code:* ${PROMO.code}` : ''
  ].filter(Boolean);
  return lines.join('\n');
}
