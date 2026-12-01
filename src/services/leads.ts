import { CRM_ENABLED, createCrmLead } from './crm';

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
  | 'demo-request';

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

export async function submitLead(lead: Lead, tenant?: string): Promise<StoredLead> {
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
      lead.notes ? `Notes: ${lead.notes}` : '',
      `Page: ${stored.page}`,
      stored.utm ? `Campaign: ${Object.entries(stored.utm).map(([k, v]) => `${k}=${v}`).join(', ')}` : ''
    ].filter(Boolean);
    await createCrmLead({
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
    });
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
    lead.packageTitle ? `I'm interested in *${lead.packageTitle}*.` : `I'd like help planning a trip.`,
    `*Name:* ${lead.name || '-'}`,
    lead.destination ? `*Destination:* ${lead.destination}` : '',
    lead.travelDate ? `*Travel date:* ${lead.travelDate}` : '',
    lead.adults !== undefined ? `*Travellers:* ${lead.adults} adults${lead.children ? `, ${lead.children} children` : ''}` : '',
    lead.notes ? `*Notes:* ${lead.notes}` : ''
  ].filter(Boolean);
  return lines.join('\n');
}
