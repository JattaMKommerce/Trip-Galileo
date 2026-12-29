/**
 * Website ⇄ CRM (TravBizz "Galileo" CRM Website API) through our own proxy at /api/crm.php.
 *
 * The CRM's field names were taken from its API docs; where the docs don't show a field,
 * the mappers accept several likely names. Run `npm run crm:inspect` once the key is set to
 * print the real response shapes and tighten these mappings if anything shows up empty.
 */
import { HolidayPackage, ItineraryDay, GITSlot } from '../types/travel';
import { img } from '../data/images';

import { apiUrl } from './apiBase';
const PROXY = apiUrl('/api/crm.php');

export const CRM_ENABLED = import.meta.env.VITE_CRM_ENABLED === '1';

type Row = Record<string, unknown>;

interface CrmList<T = Row> {
  status: string;
  data?: T[];
  total?: number;
  message?: string;
}

async function crmGet<T = Row>(params: Record<string, string | number>): Promise<T> {
  const qs = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]));
  // a dropped connection (mobile data) or a busy server: two more tries before giving up
  let res: Response | null = null;
  for (let turn = 0; ; turn++) {
    try { res = await fetch(`${PROXY}?${qs}`, { headers: { Accept: 'application/json' } }); } catch (e) { res = null; if (turn >= 2) throw e; }
    if (res && res.status < 500 && res.status !== 429) break;
    if (turn >= 2) break;
    await new Promise((r) => setTimeout(r, 600 * (turn + 1)));
  }
  if (!res) throw new Error('CRM not reached');
  const json = await res.json().catch(() => ({ status: 'error', message: 'Bad response' }));
  if (!res.ok || json.status === 'error') throw new Error(json.message || `CRM error ${res.status}`);
  return json as T;
}

/* ───────────── helpers that tolerate different column names ───────────── */

function pick(row: Row | undefined, keys: string[]): unknown {
  if (!row) return undefined;
  for (const k of keys) {
    const v = row[k];
    if (v !== undefined && v !== null && v !== '') return v;
  }
  return undefined;
}
const str = (row: Row | undefined, keys: string[], fallback = '') => {
  const v = pick(row, keys);
  return v === undefined ? fallback : String(v).trim();
};

/** Hosts that no longer serve our images (old vendor CRM) — treat their URLs as missing. */
const DEAD_IMAGE_HOSTS = /(^|\.)travbizz\.(com|online|in)$/i;

export function resolveCrmImage(raw: string, fallback: string): string {
  const v = (raw || '').trim();
  if (!v) return fallback;
  try {
    if (/^https?:\/\//i.test(v) && DEAD_IMAGE_HOSTS.test(new URL(v).hostname)) return fallback;
  } catch {
    return fallback;
  }
  if (/^https?:\/\/(?:127\.0\.0\.1|localhost):8080\/crm\//i.test(v)) {
    return v.replace(/^https?:\/\/(?:127\.0\.0\.1|localhost):8080\/crm\//i, 'https://tripgalileo.com/crm/');
  }
  if (/^https?:\/\//i.test(v) || v.startsWith('/')) return v;
  const m = v.match(/_(20\d{2})(\d{2})\d{2,}/);
  if (m) return `https://tripgalileo.com/crm/uploads/media/${m[1]}/${m[2]}/${v}`;
  return fallback;
}
const num = (row: Row | undefined, keys: string[], fallback = 0) => {
  const v = Number(pick(row, keys));
  return Number.isFinite(v) && v > 0 ? v : fallback;
};

/** CRM rich text → plain text (we render our own layout). */
export function stripHtml(html: string): string {
  if (!html) return '';
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return (doc.body.textContent || '').replace(/\s+\n/g, '\n').replace(/[ \t]+/g, ' ').trim();
}

/** Terms are stored as rich text or newline lists — return clean bullet lines. */
function toLines(value: unknown): string[] {
  if (!value) return [];
  if (Array.isArray(value)) return value.map(String).map((s) => s.trim()).filter(Boolean);
  const html = String(value);
  if (/<li/i.test(html)) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    return [...doc.querySelectorAll('li')].map((li) => (li.textContent || '').trim()).filter(Boolean);
  }
  return stripHtml(html.replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n'))
    .split(/\n+/)
    .map((s) => s.replace(/^[•\-*\d.)\s]+/, '').trim())
    .filter(Boolean);
}

function splitDestinations(value: unknown): string[] {
  if (!value) return [];
  if (Array.isArray(value)) return value.map((v) => (typeof v === 'object' && v ? str(v as Row, ['name', 'title', 'destination']) : String(v))).filter(Boolean);
  const s = String(value).trim();
  if (s.startsWith('[')) {
    try {
      const parsed = JSON.parse(s);
      if (Array.isArray(parsed)) return splitDestinations(parsed);
    } catch {
      /* fall through to delimiter split */
    }
  }
  return s.split(/[,|/]/).map((x) => x.trim()).filter(Boolean);
}

export function slugify(s: string): string {
  return s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-');
}

/** Map CRM destination text ("Srinagar", "Sinagpore", "Bāli") to our navbar destination slugs. */
const DEST_ALIASES: Record<string, string> = {
  srinagar: 'kashmir', gulmarg: 'kashmir', pahalgam: 'kashmir', sonmarg: 'kashmir', sonmargh: 'kashmir', jammu: 'kashmir', katra: 'kashmir', kashmir: 'kashmir',
  leh: 'ladak', ladak: 'ladak', ladakh: 'ladak', manali: 'manali', shimla: 'manali', munnar: 'munnar', alleppey: 'munnar', kerala: 'munnar',
  sikkim: 'sikkim', gangtok: 'sikkim', darjeeling: 'westbengal', meghalaya: 'meghalaya', shillong: 'meghalaya', assam: 'assam', 'arunachal pradesh': 'arunachal',
  goa: 'goa', andaman: 'andaman', jaipur: 'rajasthan', udaipur: 'rajasthan', rajasthan: 'rajasthan', varanasi: 'uttarpradesh', agra: 'uttarpradesh', delhi: 'delhi',
  'himachal pradesh': 'manali', 'leh ladakh': 'ladak', 'leh-ladakh': 'ladak',
  dubai: 'dubai', 'abu dhabi': 'dubai', bangkok: 'thailand', pattaya: 'thailand', phuket: 'thailand', thailand: 'thailand', krabi: 'thailand',
  bali: 'bali', 'bāli': 'bali', singapore: 'singapore', sinagpore: 'singapore', malaysia: 'malaysia', 'kuala lumpur': 'malaysia', langkawi: 'malaysia',
  maldives: 'maldives', mauritius: 'mauritius', colombo: 'srilanka', kandy: 'srilanka', bentota: 'srilanka', srilanka: 'srilanka', 'sri lanka': 'srilanka',
  kathmandu: 'nepal', pokhara: 'nepal', nepal: 'nepal', bhutan: 'bhutan', tbilisi: 'batumi', batumi: 'batumi', georgia: 'batumi',
  seoul: 'seoul', busan: 'seoul', hanoi: 'vietnam', 'da nang': 'vietnam', halong: 'vietnam', 'ho chi minh city': 'vietnam', 'phu quoc': 'vietnam', vietnam: 'vietnam',
  hongkong: 'hongkong', 'hong kong': 'hongkong', macau: 'hongkong', shenzhen: 'hongkong', switzerland: 'switzerland', france: 'france', italy: 'italy',
  germany: 'germany', belgium: 'switzerland', paris: 'france', turkey: 'turkey', istanbul: 'turkey', japan: 'japan', egypt: 'egypt',
  // every menu place: state / country names and their main towns
  'andhra pradesh': 'andhra', visakhapatnam: 'andhra', vizag: 'andhra', 'araku valley': 'andhra', araku: 'andhra',
  'bodh gaya': 'bihar', rajgir: 'bihar', nalanda: 'bihar', patna: 'bihar', pinjore: 'chandigarh',
  raipur: 'chhattisgarh', jagdalpur: 'chhattisgarh', chitrakote: 'chhattisgarh', daman: 'daman-diu', diu: 'daman-diu',
  'old delhi': 'delhi', 'new delhi': 'delhi', ahmedabad: 'gujarat', kutch: 'gujarat', 'rann of kutch': 'gujarat', 'statue of unity': 'gujarat',
  kurukshetra: 'haryana', gurugram: 'haryana', ranchi: 'jharkhand', netarhat: 'jharkhand',
  karnataka: 'karnataka', coorg: 'karnataka', mysuru: 'karnataka', mysore: 'karnataka', bengaluru: 'karnataka', hampi: 'karnataka',
  agatti: 'lakshadweep', bangaram: 'lakshadweep', 'madhya pradesh': 'madhyapradesh', khajuraho: 'madhyapradesh', orchha: 'madhyapradesh', bandhavgarh: 'madhyapradesh',
  mumbai: 'maharashtra', lonavala: 'maharashtra', mahabaleshwar: 'maharashtra', imphal: 'manipur', 'loktak lake': 'manipur', aizawl: 'mizoram',
  kohima: 'nagaland', 'dzukou valley': 'nagaland', puri: 'odisha', konark: 'odisha', bhubaneswar: 'odisha',
  pondicherry: 'puducherry', auroville: 'puducherry', amritsar: 'punjab', 'tamil nadu': 'tamilnadu', ooty: 'tamilnadu', kodaikanal: 'tamilnadu', madurai: 'tamilnadu',
  hyderabad: 'telangana', agartala: 'tripura', unakoti: 'tripura', 'west bengal': 'westbengal', kalimpong: 'westbengal', kolkata: 'westbengal',
  'uttar pradesh': 'uttarpradesh', rishikesh: 'uttarakhand', mussoorie: 'uttarakhand', 'port blair': 'andaman', havelock: 'andaman', 'neil island': 'andaman',
  thekkady: 'munnar', kochi: 'munnar', ubud: 'bali', seminyak: 'bali', 'nusa penida': 'bali', lucerne: 'switzerland', interlaken: 'switzerland', zermatt: 'switzerland', zurich: 'switzerland',
  athens: 'greece', santorini: 'greece', 'belle mare': 'mauritius', male: 'maldives', nairobi: 'kenya', 'masai mara': 'kenya', cappadocia: 'turkey', tokyo: 'japan', kyoto: 'japan',
  sydney: 'australia', melbourne: 'australia', 'gold coast': 'australia', vienna: 'austria', salzburg: 'austria', hallstatt: 'austria', baku: 'azerbaijan', gabala: 'azerbaijan',
  cairo: 'egypt', luxor: 'egypt', aswan: 'egypt', amsterdam: 'netherlands', 'new zealand': 'newzealand', auckland: 'newzealand', rotorua: 'newzealand', queenstown: 'newzealand',
  muscat: 'oman', nizwa: 'oman', 'wahiba sands': 'oman', manila: 'philippines', boracay: 'philippines', palawan: 'philippines', 'el nido': 'philippines',
  'saudi arabia': 'saudi', riyadh: 'saudi', alula: 'saudi', jeddah: 'saudi', mahe: 'seychelles', praslin: 'seychelles', 'la digue': 'seychelles',
  'south africa': 'southafrica', 'cape town': 'southafrica', kruger: 'southafrica', johannesburg: 'southafrica', barcelona: 'spain', madrid: 'spain', seville: 'spain',
  'united kingdom': 'uk', london: 'uk', edinburgh: 'uk', 'scottish highlands': 'uk', 'united states': 'usa', 'new york': 'usa', 'las vegas': 'usa', 'los angeles': 'usa', 'san francisco': 'usa'
};

export function destinationSlugsFor(names: string[]): string[] {
  const out = names.map((n) => DEST_ALIASES[n.toLowerCase()] || slugify(n)).filter(Boolean);
  return [...new Set(out)];
}

const THEME_KEYS: Array<[RegExp, string]> = [
  [/honeymoon|romant|couple/i, 'honeymoon'], [/family|kid/i, 'family'], [/adventure|trek|raft/i, 'adventure'],
  [/beach|island/i, 'beach'], [/hill|mountain|snow/i, 'hills'], [/pilgrim|spiritual|temple|relig/i, 'spiritual'], [/luxury|premium/i, 'luxury']
];

/* ───────────── packages ───────────── */

export interface CrmPackage extends HolidayPackage {
  crmId: string;
  detailLoaded?: boolean;
}

function mapPackageSummary(row: Row, themeNames: Record<string, string>): CrmPackage {
  const id = str(row, ['id', 'itinerary_id']);
  const rawTitle = str(row, ['website_title', 'title', 'itinerary_name', 'package_name', 'name'], 'Holiday Package');
  // sample holidays added in the CRM end in "(Sample)": the tag shows on the site instead
  const sample = /\(\s*sample\s*\)/i.test(rawTitle);
  const title = sample ? rawTitle.replace(/\s*\(\s*sample\s*\)\s*/i, ' ').trim() : rawTitle;
  const nights = num(row, ['nights', 'total_nights', 'no_of_nights', 'night'], 0);
  const days = num(row, ['days', 'total_days', 'no_of_days', 'day'], nights ? nights + 1 : 1);
  const destNames = splitDestinations(pick(row, ['destinations', 'destination', 'destination_names', 'cities', 'locations']));
  const regionRaw = str(row, ['website_itinerary_type', 'itinerary_type', 'region']).toLowerCase();
  const themeName = themeNames[str(row, ['website_theme_id', 'theme_id'])] || str(row, ['theme', 'theme_name', 'website_theme']);
  const themes = THEME_KEYS.filter(([re]) => re.test(`${themeName} ${title}`)).map(([, k]) => k);
  const image = str(row, ['banner_image', 'cover_image', 'image_url', 'image', 'thumbnail_url', 'featured_image']);
  const price = num(row, ['website_price', 'starting_price', 'price', 'per_adult_price', 'adult_price', 'package_price', 'total_price', 'public_price', 'total_amount']);
  const slugRaw = str(row, ['slug', 'website_slug', 'seo_slug', 'url_slug']);

  return {
    crmId: id,
    id: `crm-${id}`,
    slug: slugRaw ? slugify(slugRaw) : `${slugify(title)}-${id}`,
    title,
    destinationId: destinationSlugsFor(destNames)[0] || slugify(title),
    destinationName: destNames.slice(0, 3).join(', ') || title,
    destinationSlugs: destinationSlugsFor(destNames),
    region: regionRaw.includes('dom') ? 'domestic' : 'international',
    durationDays: days,
    durationNights: nights || Math.max(days - 1, 0),
    startingPrice: price,
    sample,
    currency: str(row, ['currency_code', 'currency'], 'INR'),
    imageUrl: resolveCrmImage(image, img('plane')),
    galleryImages: [],
    badges: undefined,
    themes,
    overview: stripHtml(str(row, ['website_description', 'short_description', 'description', 'overview', 'meta_description'])),
    agencyId: num(row, ['agency_id'], 0),
    agencyName: str(row, ['agency_name']),
    highlights: [],
    dayItinerary: [],
    inclusions: [],
    exclusions: [],
    policies: { payment: [], cancellation: [], notes: [] }
  };
}

let themeCache: Record<string, string> | null = null;
async function themeNames(): Promise<Record<string, string>> {
  if (themeCache) return themeCache;
  try {
    const r = await crmGet<CrmList>({ endpoint: 'select', table: 'website_themes', limit: 100 });
    const rows = r.data || [];
    themeCache = Object.fromEntries(rows.map((t) => [str(t, ['id']), str(t, ['title', 'name', 'theme_name'])]));
  } catch {
    themeCache = {};
  }
  return themeCache;
}

/** All website-visible packages (CRM: Itineraries with "Live on Website"). */
export async function fetchCrmPackages(): Promise<CrmPackage[]> {
  const themes = await themeNames();
  const all: CrmPackage[] = [];
  for (let page = 1; page <= 10; page++) {
    let r: CrmList;
    // a later page that still does not arrive never empties the whole list
    try { r = await crmGet<CrmList>({ endpoint: 'packages', limit: 50, page }); } catch (e) { if (all.length) break; throw e; }
    const rows = r.data || [];
    all.push(...rows.map((row) => mapPackageSummary(row, themes)));
    if (rows.length < 50 || (r.total && all.length >= r.total)) break;
  }
  return all;
}

/** Full package: days, day services, hotel options, terms and group slots. */
export async function fetchCrmPackageDetail(summary: CrmPackage): Promise<CrmPackage> {
  const r = await crmGet<Row>({ endpoint: 'package', id: summary.crmId });
  const data = (r.data as Row) || r;
  const pkgRow = (pick(data, ['package', 'itinerary']) as Row) || data;
  const days = (pick(data, ['days', 'package_days', 'itinerary_days']) as Row[]) || [];
  const services = (pick(data, ['services', 'package_services', 'itinerary_services']) as Row[]) || [];
  const options = (pick(data, ['package_options', 'options', 'hotel_types', 'itinerary_hotel_types']) as Row[]) || [];
  const terms = (pick(data, ['terms', 'package_terms', 'itinerary_terms']) as Row[]) || [];

  let slots: Row[] = [];
  try {
    const s = await crmGet<CrmList>({ endpoint: 'select', table: 'git_slots', itinerary_id: summary.crmId, limit: 50 });
    slots = s.data || [];
  } catch {
    /* not a group package */
  }

  const base = mapPackageSummary(pkgRow, await themeNames());
  const servicesForDay = (day: Row, index: number) => {
    if (Array.isArray(day.services) && day.services.length > 0) return day.services as Row[];
    return services.filter((sv) => {
      const dayId = str(sv, ['day_id', 'itinerary_day_id']);
      return dayId ? dayId === str(day, ['id']) : num(sv, ['day_number', 'day_no', 'day']) === index + 1;
    });
  };

  const dayPhoto = (d: Row): string | undefined => {
    const g = pick(d, ['gallery_images']);
    const list = Array.isArray(g) ? g.map(String) : typeof g === 'string' && g.trim().startsWith('[') ? (() => { try { return (JSON.parse(g) as unknown[]).map(String); } catch { return []; } })() : [];
    const raw = [str(d, ['banner_image']), ...list].find((u) => /^https?:\/\//.test(u) || u.startsWith('/'));
    return raw ? resolveCrmImage(raw, '') || undefined : undefined;
  };
  const dayItinerary: ItineraryDay[] = days.map((d, i) => {
    const sv = servicesForDay(d, i);
    const hotels = sv.filter((x) => /hotel/i.test(str(x, ['service_type', 'type', 'category'])));
    const others = sv.filter((x) => !/hotel/i.test(str(x, ['service_type', 'type', 'category'])));
    return {
      dayNumber: num(d, ['day_number', 'day_no', 'day'], i + 1),
      title: str(d, ['title', 'day_title', 'heading', 'name'], `Day ${i + 1}`),
      location: str(d, ['destination', 'city', 'location', 'destination_name'], base.destinationName),
      description: stripHtml(str(d, ['description', 'day_description', 'details', 'content'])),
      activities: others.map((x) => str(x, ['item_title', 'title', 'service_name', 'name'])).filter(Boolean),
      hotelRecommendation: hotels.map((x) => str(x, ['item_title', 'title', 'hotel_name', 'service_name', 'name'])).filter(Boolean).join(', ') || undefined,
      image: dayPhoto(d)
    };
  });

  const termOf = (re: RegExp) =>
    terms.filter((t) => re.test(str(t, ['title', 'term_title', 'type', 'name']))).flatMap((t) => toLines(pick(t, ['content', 'description', 'details', 'items'])));

  const optionPrices = options.map((o) => num(o, ['per_adult', 'adult_price', 'public_price', 'price', 'package_cost', 'total'])).filter((n) => n > 0);

  const gitSlots: GITSlot[] = slots
    .filter((s) => num(s, ['status'], 1) === 1)
    .map((s) => {
      const fmt = (iso: string) => new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      const start = str(s, ['start_date']);
      const end = str(s, ['end_date']);
      const prices = [
        { key: 'twin_adult', label: 'Adult (Twin Sharing)', amount: num(s, ['double_price']) },
        { key: 'single_adult', label: 'Adult (Single Occupancy)', amount: num(s, ['single_price']) },
        { key: 'triple_adult', label: 'Adult (Triple Sharing)', amount: num(s, ['triple_price']) },
        { key: 'child_with_bed', label: 'Child (With Bed)', amount: num(s, ['cwb_price']) },
        { key: 'child_no_bed', label: 'Child (No Bed)', amount: num(s, ['cnb_price']) }
      ].filter((p) => p.amount > 0);
      return {
        id: `crm-slot-${str(s, ['id'])}`,
        startDate: start,
        endDate: end,
        startLabel: start ? fmt(start) : '',
        endLabel: end ? fmt(end) : '',
        totalSeats: num(s, ['group_pax', 'total_seats'], 0),
        remainingSeats: num(s, ['remaining_seats'], 0),
        currency: str(s, ['currency_code'], 'INR'),
        prices
      };
    })
    .filter((s) => s.startDate && s.prices.length > 0);

  const hotelsByOption = options
    .map((o) => {
      const name = str(o, ['name', 'option_name', 'hotel_type', 'type_name', 'title']);
      const price = num(o, ['per_adult', 'adult_price', 'public_price', 'price', 'package_cost']);
      return name ? `${name}${price ? ` – from ₹${price.toLocaleString('en-IN')} per adult` : ''}` : '';
    })
    .filter(Boolean);

  return {
    ...summary,
    ...base,
    crmId: summary.crmId,
    id: summary.id,
    slug: summary.slug,
    startingPrice: summary.startingPrice || (optionPrices.length ? Math.min(...optionPrices) : 0),
    imageUrl: base.imageUrl !== img('plane') ? base.imageUrl : summary.imageUrl,
    overview: base.overview || summary.overview,
    hotelOptions: hotelsByOption,
    dayItinerary,
    inclusions: termOf(/inclu/i),
    exclusions: termOf(/exclu/i),
    policies: { payment: termOf(/payment/i), cancellation: termOf(/cancel|refund/i), notes: termOf(/note|important|terms/i) },
    gitSlots,
    detailLoaded: true
  };
}

/** Clean CRM-authored HTML before rendering: drop scripts, embeds, inline handlers and javascript: links. */
export function sanitizeHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script,style,iframe,object,embed,form,link,meta').forEach((el) => el.remove());
  doc.querySelectorAll('*').forEach((el) => {
    [...el.attributes].forEach((a) => {
      if (/^on/i.test(a.name) || (/^(href|src)$/i.test(a.name) && /^\s*javascript:/i.test(a.value))) el.removeAttribute(a.name);
    });
  });
  return doc.body.innerHTML;
}

/* ───────────── blogs ───────────── */

export interface CrmBlog {
  slug: string;
  title: string;
  excerpt: string;
  image: string;
  date: string;
  html: string;
}

export async function fetchCrmBlogs(): Promise<CrmBlog[]> {
  const r = await crmGet<CrmList>({ endpoint: 'select', table: 'website_content', item_type: 'blog', limit: 50 });
  return (r.data || [])
    .filter((b) => num(b, ['status'], 1) === 1)
    .map((b) => {
      const html = str(b, ['content', 'description', 'body']);
      return {
        slug: slugify(str(b, ['slug'], str(b, ['title']))),
        title: str(b, ['title', 'name']),
        excerpt: str(b, ['short_description', 'subtitle', 'meta_description']) || stripHtml(html).slice(0, 160),
        image: resolveCrmImage(str(b, ['image_url', 'image', 'banner_image', 'thumbnail_url']), img('planning')),
        date: str(b, ['publish_date', 'published_at', 'created_at']).slice(0, 10),
        html
      };
    });
}

/* ───────────── enquiries ───────────── */

export interface CrmLead {
  name: string;
  mobile: string;
  email?: string;
  from_destination?: string;
  destination?: string;
  travel_date?: string;
  nights?: number;
  adults?: number;
  children?: number;
  budget?: string;
  message?: string;
  source?: string;
  form_context?: string;
  visa_type?: string;
  purpose_of_visit?: string;
  return_date?: string;
  package_id?: string;
  package_slug?: string;
  package_title?: string;
  page?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  gclid?: string;
  fbclid?: string;
  website?: string; // honeypot
}

export async function createCrmLead(lead: CrmLead): Promise<void> {
  const res = await fetch(`${PROXY}?endpoint=lead.create`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(lead)
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.status === 'error') {
    console.error('CRM lead.create failed:', res.status, json.message);
    const refused = res.status === 429 || res.status === 422;
    const err = new Error(
      refused
        ? json.message
        : "We couldn't send your enquiry right now. Please message us on WhatsApp or call — we'll respond right away."
    ) as Error & { retryable?: boolean };
    // the server or CRM was down (not a refusal): leads.ts keeps it and sends it again later
    err.retryable = !refused;
    throw err;
  }
}

/* ───────────── multi-vendor partner agency marketplace ───────────── */

export interface PartnerAgency {
  id: number;
  agency_name: string;
  slug: string;
  owner_name: string;
  email: string;
  mobile: string;
  city: string;
  gst_number: string;
  pan_number?: string;
  support_phone?: string;
  bio?: string;
  bank_account_name?: string;
  bank_account_number?: string;
  bank_ifsc?: string;
  upi_id?: string;
  kyc_status?: string;
  terms_accepted_at?: string;
  commission_percent: number;
  platform_fee_flat: number;
  status: 'pending' | 'approved' | 'suspended';
  created_at: string;
  package_count?: number;
  booking_count?: number;
  platform_fee_total?: number;
}

export interface PartnerPackage {
  id: number;
  title: string;
  nights: number;
  days: number;
  destinations: string;
  description?: string;
  banner_image?: string;
  total_amount: number;
  currency_code: string;
  website_itinerary_type: string;
  website_show?: number;
  /** pending | approved | rejected — partner packages need admin approval before they go live */
  marketplace_status?: string;
  created_at: string;
}

export interface PartnerBooking {
  id: number;
  opportunity_code: string;
  opportunity_name: string;
  from_destination: string;
  to_destination: string;
  destination: string;
  start_date: string;
  adults: number;
  children: number;
  amount: number;
  platform_fee: number;
  agency_payout: number;
  payout_status?: string;
  payout_ref?: string;
  status: string;
  client_first_name: string;
  client_mobile: string;
  created_at: string;
}

export interface PartnerStats {
  total_packages: number;
  total_bookings: number;
  gross_revenue: number;
  platform_fee_total: number;
  net_earnings: number;
  pending_payout?: number;
  settled_payout?: number;
}

async function agencyPost<T = Record<string, unknown>>(endpoint: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${PROXY}?endpoint=${encodeURIComponent(endpoint)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body)
  });
  const json = await res.json().catch(() => ({ status: 'error', message: 'Invalid response' }));
  if (!res.ok || json.status === 'error') throw new Error(json.message || `Error ${res.status}`);
  return json as T;
}

export const partnerApi = {
  signup: (p: { agency_name: string; owner_name: string; email: string; mobile: string; city?: string; gst_number?: string; password: string }) =>
    agencyPost<{ agency: PartnerAgency; token: string; message: string }>('agency.signup', p),
  login: (email: string, password: string) =>
    agencyPost<{ agency: PartnerAgency; token: string; message: string }>('agency.login', { email, password }),
  dashboard: (token: string) =>
    agencyPost<{ agency: PartnerAgency; packages: PartnerPackage[]; bookings: PartnerBooking[]; stats: PartnerStats }>('agency.dashboard', { token }),
  createPackage: (token: string, p: { title: string; destination: string; nights: number; price: number; region: 'domestic' | 'international'; description?: string; banner_image?: string }) =>
    agencyPost<{ package_id: number; message: string }>('agency.package.create', { token, ...p }),
  updatePackage: (token: string, p: { package_id: number; title: string; nights: number; price: number; description?: string; banner_image?: string }) =>
    agencyPost<{ message: string }>('agency.package.update', { token, ...p }),
  togglePackage: (token: string, package_id: number, website_show: boolean) =>
    agencyPost<{ message: string }>('agency.package.toggle', { token, package_id, website_show }),
  updateBooking: (token: string, p: { booking_id: number; status?: string; amount?: number }) =>
    agencyPost<{ message: string }>('agency.booking.update', { token, ...p }),
  updateProfile: (token: string, p: Record<string, unknown>) =>
    agencyPost<{ agency: PartnerAgency; message: string }>('agency.profile.update', { token, ...p }),
  listAgencies: () => agencyList()
  // Approving agencies, packages and payouts is done in CRM → Settings → Partner Agencies (admins only).
};

/* Partner accounts need agency.* endpoints in the CRM. Until it has them, api/crm.php answers agency.list
   with { available: false } and the site offers a partner request form instead of a sign-in. */
let agencies: Promise<{ agencies: PartnerAgency[]; available?: boolean }> | null = null;
function agencyList() {
  if (!agencies) agencies = crmGet<{ agencies: PartnerAgency[]; available?: boolean }>({ endpoint: 'agency.list' }).catch(() => ({ agencies: [], available: false }));
  return agencies;
}
export const partnerPortalAvailable = () => agencyList().then((r) => r.available !== false);

/* ───────────── holiday facts (listing filters, cards) ───────────── */

/** What the CRM says about each package, read in bulk for the holiday pages: real prices per hotel category,
 *  inclusions (flights, transfers, meals, sightseeing, visa), the route with nights per city, day photos and
 *  group departures. Nothing here is guessed: a fact the CRM does not hold is left out. */
export interface HolidayFacts {
  price: number;                                  // lowest real price per adult (category or package total), 0 = on request
  hotels: Array<{ name: string; price: number }>; // hotel categories with their price per adult, cheapest first
  includes: { flights: boolean; hotel: boolean; transfers: boolean; meals: boolean; sightseeing: boolean; visa: boolean };
  inclusions: string[];
  exclusions: string[];
  route: Array<{ city: string; nights: number }>;
  photos: string[];
  departures: Array<{ start: string; end: string; seats: number; price: number }>;
}

async function selectAll(table: string): Promise<Row[]> {
  const out: Row[] = [];
  for (let page = 1; page <= 15; page++) {
    const r = await crmGet<CrmList>({ endpoint: 'select', table, limit: 200, page });
    const rows = r.data || [];
    out.push(...rows);
    if (rows.length < 200 || (r.total && out.length >= r.total)) break;
  }
  return out;
}
const live = (r: Row) => num(r, ['status'], 1) === 1 && !str(r, ['deleted_at']).replace(/^None$|^0000.*/, '');
const FLIGHT = /\b(flights?|air ?fares?|air tickets?|airline tickets?)\b/i;
const NOT = /\b(not included|excluded|excluding|exclude|extra|own cost|on request)\b/i;

let factsPromise: Promise<Map<string, HolidayFacts>> | null = null;
export function fetchHolidayFacts(): Promise<Map<string, HolidayFacts>> {
  if (!factsPromise) {
    factsPromise = (async () => {
      const [options, terms, days, slots] = await Promise.all([
        selectAll('package_options'), selectAll('package_terms'), selectAll('package_days'), selectAll('git_slots').catch(() => [] as Row[])
      ]);
      const by = (list: Row[]) => {
        const m = new Map<string, Row[]>();
        list.forEach((r) => { const id = str(r, ['itinerary_id']); if (id) m.set(id, [...(m.get(id) || []), r]); });
        return m;
      };
      const O = by(options.filter(live)), T = by(terms.filter(live)), D = by(days), S = by(slots.filter(live));
      const ids = new Set([...O.keys(), ...T.keys(), ...D.keys(), ...S.keys()]);
      const out = new Map<string, HolidayFacts>();
      const today = new Date().toISOString().slice(0, 10);
      for (const id of ids) {
        const hotels = (O.get(id) || [])
          .map((o) => ({ name: str(o, ['type_name', 'name']).trim(), price: num(o, ['package_cost', 'price']) }))
          .filter((h) => h.name && h.price > 0)
          .sort((a, b) => a.price - b.price);
        const termLines = (re: RegExp) => (T.get(id) || []).filter((t) => re.test(str(t, ['title']))).flatMap((t) => toLines(pick(t, ['content'])));
        const inclusions = termLines(/inclu/i);
        const exclusions = termLines(/exclu/i);
        const has = (re: RegExp) => inclusions.some((l) => re.test(l) && !NOT.test(l));
        const dayRows = (D.get(id) || []).sort((a, b) => num(a, ['day_number'], 0) - num(b, ['day_number'], 0));
        // a night in the place of every day but the last; all the nights in one place add up (first visit order)
        const route: Array<{ city: string; nights: number }> = [];
        dayRows.slice(0, -1).forEach((d) => {
          const city = str(d, ['destination']).trim();
          if (!city) return;
          const seen = route.find((r) => r.city.toLowerCase() === city.toLowerCase());
          if (seen) seen.nights++;
          else route.push({ city, nights: 1 });
        });
        const photos = [...new Set(dayRows.flatMap((d) => {
          const g = pick(d, ['gallery_images']);
          const list = Array.isArray(g) ? g.map(String) : typeof g === 'string' && g.trim().startsWith('[') ? (() => { try { return (JSON.parse(g) as unknown[]).map(String); } catch { return []; } })() : [];
          return [str(d, ['banner_image']), ...list].filter((u) => /^https?:\/\//.test(u) || u.startsWith('/'));
        }).map((u) => resolveCrmImage(u, '')).filter(Boolean))];
        const departures = (S.get(id) || [])
          .map((s) => ({ start: str(s, ['start_date']), end: str(s, ['end_date']), seats: num(s, ['remaining_seats'], 0), price: num(s, ['double_price', 'single_price'], 0) }))
          .filter((s) => s.start >= today && s.seats > 0)
          .sort((a, b) => a.start.localeCompare(b.start));
        out.set(id, {
          price: hotels[0]?.price || 0,
          hotels,
          includes: { flights: has(FLIGHT), hotel: hotels.length > 0 || has(/\b(hotel|stay|resort|accommodation|nights?)\b/i), transfers: has(/\b(transfers?|pick ?up|drop|cab|car|vehicle)\b/i), meals: has(/\b(breakfast|meals?|dinner|lunch)\b/i), sightseeing: has(/\b(sightseeing|tour|excursion|safari|cruise|visit)\b/i), visa: has(/\bvisa\b/i) },
          inclusions, exclusions, route, photos, departures
        });
      }
      return out;
    })().catch((e) => { factsPromise = null; throw e; });
  }
  return factsPromise;
}

/** the lowest real price per adult: the package's own price or its cheapest hotel category (0 = on request) */
export const holidayPrice = (p: { startingPrice: number }, f?: HolidayFacts) => {
  const xs = [p.startingPrice, f?.price || 0].filter((x) => x > 0);
  return xs.length ? Math.min(...xs) : 0;
};
