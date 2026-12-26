/**
 * Cruises. TripGalileo sells partner cruises; the cruise partner's API is being connected by the owner
 * (2026-12-24). Until CRUISES_LIVE is true nothing is searched and no ships, sailings, cabins or prices are
 * shown: a cruise search becomes a request to the travel team (a CRM lead), who share real sailings.
 *
 * The booking flow once the API is in: search → sailings → a sailing's itinerary and cabin types →
 * cabin and guest details → booking request (no online payment yet) → My bookings.
 */
export type CruiseLength = '' | '2-4' | '5-7' | '8-14' | '15+';
export const CRUISE_LENGTHS: Array<[CruiseLength, string]> = [['', 'Any length'], ['2-4', '2–4 nights'], ['5-7', '5–7 nights'], ['8-14', '8–14 nights'], ['15+', '15+ nights']];
export const CABIN_TYPES = ['Inside', 'Ocean view', 'Balcony', 'Suite'] as const;

/** to is the place the cruise goes to (named in its title or text); port and date are the Viator cruise search (a port from the list, a day); month, nights and cabins are the ocean-cruise request */
export interface CruiseQuery { where: string; whereSub: string; port: string; to: string; date: string; month: string; nights: CruiseLength; cabins: number; a: number; c: number }

/** sailings are searched only once the partner API is connected */
export const CRUISES_LIVE = false;

export const emptyCruise = (): CruiseQuery => ({ where: '', whereSub: '', port: '', to: '', date: '', month: '', nights: '', cabins: 1, a: 2, c: 0 });

// a missing value (null, '') is the default, not 0
const clamp = (v: unknown, lo: number, hi: number, d: number) => { if (v === null || v === undefined || v === '') return d; const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };

export function readCruise(search: string): CruiseQuery {
  const q = new URLSearchParams(search);
  const month = /^\d{4}-\d{2}$/.test(q.get('month') || '') ? (q.get('month') as string) : '';
  const nights = (CRUISE_LENGTHS.find(([k]) => k === q.get('nights'))?.[0] ?? '') as CruiseLength;
  const cabins = clamp(q.get('cabins'), 1, 6, 1);
  return {
    where: (q.get('where') || '').slice(0, 80), whereSub: (q.get('whereSub') || '').slice(0, 80), month, nights, cabins,
    to: (q.get('to') || '').replace(/\s+/g, ' ').trim().slice(0, 60),
    port: /^\d{1,9}$/.test(q.get('port') || '') ? (q.get('port') as string) : '', date: /^\d{4}-\d{2}-\d{2}$/.test(q.get('date') || '') ? (q.get('date') as string) : '',
    // a day cruise (a port from the list) has no cabins: up to 20 adults and 10 children
    ...(/^\d{1,9}$/.test(q.get('port') || '') ? { a: clamp(q.get('a'), 1, 20, 2), c: clamp(q.get('c'), 0, 10, 0) } : { a: clamp(q.get('a'), cabins, cabins * 4, Math.max(2, cabins)), c: clamp(q.get('c'), 0, cabins * 3, 0) })
  };
}

export function cruiseUrl(c: CruiseQuery): string {
  const u = new URLSearchParams();
  if (c.port) u.set('port', c.port);
  if (c.where) { u.set('where', c.where); if (c.whereSub) u.set('whereSub', c.whereSub); }
  if (c.to) u.set('to', c.to);
  if (c.date) u.set('date', c.date);
  if (c.month) u.set('month', c.month);
  if (c.nights) u.set('nights', c.nights);
  u.set('cabins', String(c.cabins)); u.set('a', String(c.a)); u.set('c', String(c.c));
  return `/cruises?${u}`;
}

export const monthName = (m: string, long = false) => {
  if (!m) return 'Any month';
  const d = new Date(`${m}-01T00:00:00`);
  return d.toLocaleDateString('en-IN', { month: long ? 'long' : 'short', year: 'numeric' });
};
export const lengthName = (n: CruiseLength) => CRUISE_LENGTHS.find(([k]) => k === n)?.[1] || 'Any length';
/** a day cruise: guests only, no cabins */
export const travellersName = (c: CruiseQuery) => `${c.a + c.c} guest${c.a + c.c === 1 ? '' : 's'}${c.c ? ` (${c.c} ${c.c === 1 ? 'child' : 'children'})` : ''}`;
export const guestsName = (c: CruiseQuery) => `${c.a + c.c} guest${c.a + c.c === 1 ? '' : 's'}, ${c.cabins} cabin${c.cabins === 1 ? '' : 's'}`;

/** the next 18 months, for the sailing month picker */
export function nextMonths(n = 18): string[] {
  const out: string[] = [];
  const d = new Date(); d.setDate(1);
  for (let i = 0; i < n; i++) { out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`); d.setMonth(d.getMonth() + 1); }
  return out;
}

/** the request the travel team gets (the CRM lead's notes) */
export const cruiseNotes = (c: CruiseQuery, cabinType: string) =>
  `Cruise request | Sailing from / region: ${c.where || 'Open to ideas'} | Month: ${monthName(c.month, true)} | Length: ${lengthName(c.nights)} | Cabins ${c.cabins}, Adults ${c.a}, Children ${c.c} | Cabin type: ${cabinType || 'Any'}`;
