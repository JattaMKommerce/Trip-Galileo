import { stayApi } from './cabApi';

/**
 * Tours and activities from Viator, through our own server (/stay-api/activities). The Viator key is only
 * on the server. It is an affiliate key: real tours, reviews and live prices, but no booking, so the
 * customer's choice becomes a request that our team books (nothing is charged here).
 * Things to Do: testers only until the owner switches ACTIVITIES_PUBLIC on. Cruises have their own switch, CRUISES_PUBLIC.
 */

export interface ActivityOptions { on: boolean; cruises?: boolean; sandbox: boolean; currency: string; canBook: boolean }
let once: Promise<ActivityOptions> | null = null;
export const activityOptions = (): Promise<ActivityOptions> => {
  once ??= stayApi<ActivityOptions>('/activities/options').catch(() => ({ on: false, sandbox: false, currency: 'INR', canBook: false }));
  return once;
};
/** cruises open to this visitor (their own switch; an older server only answers `on`) */
export const cruisesOpen = (o: ActivityOptions) => o.cruises ?? o.on;
/** said wherever cruise prices are not final yet */
export const CRUISE_GUIDE_NOTE = 'Prices and times are a guide. Our team confirms the real price and availability with you before anything is booked or charged.';

export interface ActivityPlace { id: string; name: string; parent: string }
export interface ActivityCard { place?: string; code: string; title: string; blurb: string; image: string; rating: number; reviews: number; duration: string; minutes?: number; from: number; was: number; currency: string; flags: string[] }
export interface ActivityResults { total: number; page: number; per: number; products: ActivityCard[]; cruises?: { count: number; place: string } | null }
export interface TourStop { place: string; text: string; duration: string; passBy: boolean; admission: string }
export interface Tour {
  code: string; title: string; description: string; images: { src: string; big: string; caption: string }[];
  rating: number; reviewCount: number; duration: string; from: number; currency: string;
  freeCancellation: boolean; privateTour: boolean; skipTheLine: boolean; maxGroup: number;
  included: string[]; excluded: string[];
  itinerary: { type: string; text: string; stops: TourStop[]; days: { title: string; day: number; stops: TourStop[] }[] };
  meeting: { start: string[]; end: string[]; pickup: string; pickupNote: string; note: string };
  cancellation: string; info: string[]; languages: string[];
  bands: { band: string; from: number; to: number; min: number; max: number }[];
  minTravellers: number; maxTravellers: number; needsAdult: boolean;
  options: { code: string; title: string; description: string }[];
  operator: string; timeZone: string;
  reviews: { name: string; rating: number; date: string; title: string; text: string; source: string }[];
}
export interface TourSlot { option: string; title: string; time: string; available: boolean; reason: string; total: number; currency: string }
export interface TourCheck { code: string; date: string; people: number; pax: Record<string, number>; options: TourSlot[] }

export const SORTS: [string, string][] = [['rating', 'Top rated'], ['price', 'Price: low to high'], ['price-desc', 'Price: high to low'], ['duration', 'Shortest first'], ['new', 'Newest']];
export const FILTERS: [string, string][] = [['FREE_CANCELLATION', 'Free cancellation'], ['PRIVATE_TOUR', 'Private tour'], ['SKIP_THE_LINE', 'Skip the line']];

const placeCache = new Map<string, Promise<ActivityPlace[]>>();
export const activityPlaces = (q: string): Promise<ActivityPlace[]> => {
  const k = q.trim().toLowerCase();
  if (k.length < 2) return Promise.resolve([]);
  if (!placeCache.has(k)) placeCache.set(k, stayApi<{ places: ActivityPlace[] }>(`/activities/places?q=${encodeURIComponent(k)}`).then((r) => r.places || []).catch(() => { placeCache.delete(k); return []; }));
  return placeCache.get(k)!;
};

export interface ActivityQuery { dest: string; where: string; q: string; date: string; sort: string; flags: string[]; pg: number }
export const readActivityQuery = (s: URLSearchParams): ActivityQuery => ({
  dest: /^\d+$/.test(s.get('dest') || '') ? s.get('dest')! : '',
  where: (s.get('where') || '').slice(0, 80),
  q: (s.get('q') || '').slice(0, 80),
  date: /^\d{4}-\d{2}-\d{2}$/.test(s.get('date') || '') ? s.get('date')! : '',
  sort: SORTS.some(([k]) => k === s.get('sort')) ? s.get('sort')! : 'rating',
  flags: (s.get('flags') || '').split(',').filter((f) => FILTERS.some(([k]) => k === f)),
  pg: Math.min(50, Math.max(1, Number(s.get('pg')) || 1))
});
export const activityUrl = (a: Partial<ActivityQuery>): string => {
  const p = new URLSearchParams();
  if (a.dest) p.set('dest', a.dest);
  if (a.where) p.set('where', a.where);
  if (!a.dest && a.q) p.set('q', a.q);
  if (a.date) p.set('date', a.date);
  if (a.sort && a.sort !== 'rating') p.set('sort', a.sort);
  if (a.flags?.length) p.set('flags', a.flags.join(','));
  if (a.pg && a.pg > 1) p.set('pg', String(a.pg));
  const s = p.toString();
  return `/sightseeing${s ? `?${s}` : ''}`;
};
/** a tour's page; pax: the group already chosen (the cruise search's adults and children) */
export const tourUrl = (code: string, date = '', pax?: { a: number; c: number }, from = '') =>
  `/sightseeing/tour?code=${encodeURIComponent(code)}${date ? `&date=${date}` : ''}${pax ? `&a=${pax.a}&c=${pax.c}` : ''}${from ? `&from=${from}` : ''}`;

/** day, river and dinner cruises for a port or region (Viator has no ocean cruises with cabins) */
export interface CruiseTours { place: ActivityPlace | null; total: number; page: number; per: number; products: ActivityCard[]; types: { key: string; label: string; count: number }[]; partial: boolean; to?: string; fromPorts?: CruisePortItem[] }
export interface CruiseFilters { type: string; sort: string; length: string; rating: number; flags: string[] }
export const noCruiseFilters = (): CruiseFilters => ({ type: '', sort: 'rating', length: '', rating: 0, flags: [] });
export const searchCruiseTours = (q: { all?: boolean; to?: string; port: string; where: string; country: string; month: string; page: number } & CruiseFilters) =>
  stayApi<CruiseTours>('/activities/cruises', {
    all: q.all || undefined, to: q.to || undefined, port: q.port || undefined, where: q.where, country: q.country || undefined, month: q.month || undefined, type: q.type || undefined, page: q.page,
    sort: q.sort !== 'rating' ? q.sort : undefined, length: q.length || undefined, rating: q.rating || undefined, flags: q.flags.length ? q.flags : undefined
  });
/** "Port · Kerala, India" → "India" */
export const countryOfSub = (sub: string) => { const after = sub.includes('·') ? sub.split('·').pop()! : ''; return after.split(',').pop()!.trim(); };

/** every port with at least one Viator cruise (the server's daily cruise list), for the Cruises dropdown */
export interface CruisePortItem { id: string; name: string; country: string; count: number }
export interface CruisePorts { builtAt: string; total: number; ports: number; countries: number; popular: string[]; list: CruisePortItem[] }
let portsOnce: Promise<CruisePorts> | null = null;
export const cruisePorts = (): Promise<CruisePorts> => {
  portsOnce ??= stayApi<CruisePorts>('/activities/cruise-ports').catch((e) => { portsOnce = null; throw e; });
  return portsOnce;
};

export interface CruiseDest { name: string; count: number }
const destsOnce = new Map<string, Promise<CruiseDest[]>>();
/** the places cruises go to, from one port or from every port */
export const cruiseDests = (port: string): Promise<CruiseDest[]> => {
  let p = destsOnce.get(port);
  if (!p) {
    p = stayApi<{ list: CruiseDest[] }>(`/activities/cruise-destinations${port ? `?port=${port}` : ''}`).then((r) => r.list).catch((e) => { destsOnce.delete(port); throw e; });
    destsOnce.set(port, p);
  }
  return p;
};

export const searchActivities = (a: ActivityQuery) =>
  stayApi<ActivityResults>('/activities/search', { dest: a.dest || undefined, q: a.dest ? undefined : a.q || a.where, date: a.date || undefined, sort: a.sort, flags: a.flags, page: a.pg });
export const loadTour = (code: string) => stayApi<{ tour: Tour }>(`/activities/tour/${encodeURIComponent(code)}`).then((r) => r.tour);
export const checkTour = (code: string, date: string, pax: Record<string, number>) => stayApi<TourCheck>('/activities/check', { code, date, pax });

export const BAND_NAMES: Record<string, string> = { ADULT: 'Adults', SENIOR: 'Seniors', YOUTH: 'Youth', CHILD: 'Children', INFANT: 'Infants', TRAVELER: 'Travellers' };
const LAST = 'tg-act-last';
export const rememberSearch = (a: ActivityQuery) => { try { localStorage.setItem(LAST, JSON.stringify({ dest: a.dest, where: a.where, q: a.q })); } catch { /* private mode */ } };
export const lastSearch = (): Partial<ActivityQuery> | null => { try { const v = JSON.parse(localStorage.getItem(LAST) || 'null'); return v && (v.dest || v.q) ? v : null; } catch { return null; } };
