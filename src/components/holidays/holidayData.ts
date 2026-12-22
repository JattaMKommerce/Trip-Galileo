import { useEffect, useState } from 'react';
import { HolidayPackage } from '../../types/travel';
import { HolidayFacts, fetchHolidayFacts, holidayPrice } from '../../services/crm';
import { cabApi } from '../../services/cabApi';
import { DOMESTIC_DESTINATIONS, INTERNATIONAL_DESTINATIONS } from '../../data/navDestinations';
import { packageSlugs } from '../../data/catalog';

/**
 * Everything the holiday pages show comes from the CRM (packages, hotel categories with their prices,
 * inclusions, day-wise places and photos, fixed departures). Nothing here is made up: a package with no
 * price in the CRM is "price on request", a filter with no data behind it shows no options.
 */

export const crmIdOf = (p: HolidayPackage) => (p as HolidayPackage & { crmId?: string }).crmId || '';

let facts: Map<string, HolidayFacts> | null = null;
/** CRM facts per package (hotel categories, inclusions, route, photos, departures), loaded once */
export function useHolidayFacts() {
  const [state, setState] = useState<{ facts: Map<string, HolidayFacts> | null; failed: boolean }>({ facts, failed: false });
  useEffect(() => {
    if (facts) return;
    let on = true;
    fetchHolidayFacts()
      .then((m) => { facts = m; if (on) setState({ facts: m, failed: false }); })
      .catch(() => on && setState({ facts: null, failed: true }));
    return () => { on = false; };
  }, []);
  return state;
}

let views: Map<string, number> | null = null;
/** how many people looked at each holiday in the last 90 days (TripGalileo's own visit log) */
export function usePopularity() {
  const [v, setV] = useState<Map<string, number> | null>(views);
  useEffect(() => {
    if (views) return;
    let on = true;
    cabApi<{ packages: Array<{ slug: string; views: number }> }>('/holidays/popular')
      .then((r) => { views = new Map(r.packages.map((x) => [x.slug, x.views])); if (on) setV(views); })
      .catch(() => { views = new Map(); if (on) setV(views); });
    return () => { on = false; };
  }, []);
  return v;
}

export const factsFor = (p: HolidayPackage, m?: Map<string, HolidayFacts> | null) => m?.get(crmIdOf(p));
export const priceOf = (p: HolidayPackage, m?: Map<string, HolidayFacts> | null) => holidayPrice(p, factsFor(p, m));

/** places the package visits, in order, with nights in each (falls back to the CRM destination list) */
export function routeOf(p: HolidayPackage, f?: HolidayFacts): Array<{ city: string; nights: number }> {
  if (f && f.route.length) return f.route;
  return p.destinationName.split(/\s*,\s*/).filter(Boolean).map((city) => ({ city, nights: 0 }));
}

/** the navbar destinations (Indian states or countries) a package belongs to */
export function placesOf(p: HolidayPackage): Array<{ slug: string; name: string }> {
  const list = p.region === 'domestic'
    ? DOMESTIC_DESTINATIONS.map((d) => ({ slug: d.slug, name: d.state }))
    : INTERNATIONAL_DESTINATIONS.map((d) => ({ slug: d.slug, name: d.country }));
  return packageSlugs(p).map((s) => list.find((d) => d.slug === s)).filter(Boolean) as Array<{ slug: string; name: string }>;
}

/** a fixed departure of this package that starts within the next `days` days */
export function soonDeparture(p: HolidayPackage, f: HolidayFacts | undefined, days = 45) {
  const today = new Date().toISOString().slice(0, 10);
  const until = new Date(Date.now() + days * 86400_000).toISOString().slice(0, 10);
  const fromSlots = (p.gitSlots || []).filter((s) => s.startDate >= today && s.startDate <= until && s.remainingSeats > 0).map((s) => ({ start: s.startDate, seats: s.remainingSeats }));
  const fromFacts = (f?.departures || []).filter((d) => d.start <= until).map((d) => ({ start: d.start, seats: d.seats }));
  return [...fromSlots, ...fromFacts].sort((a, b) => a.start.localeCompare(b.start))[0];
}

export const CATEGORIES = [
  { key: 'all', label: 'All packages' },
  { key: 'honeymoon', label: 'Honeymoon' },
  { key: 'family', label: 'Family' },
  { key: 'adventure', label: 'Adventure' },
  { key: 'lastminute', label: 'Last-minute deals' }
] as const;

export function inCategory(cat: string, p: HolidayPackage, f?: HolidayFacts) {
  if (cat === 'all' || !cat) return true;
  if (cat === 'lastminute') return !!soonDeparture(p, f);
  return (p.themes || []).includes(cat);
}

export const DURATIONS = [
  { key: 'd1', label: 'Up to 3 nights', test: (n: number) => n <= 3 },
  { key: 'd2', label: '4 – 6 nights', test: (n: number) => n >= 4 && n <= 6 },
  { key: 'd3', label: '7 – 9 nights', test: (n: number) => n >= 7 && n <= 9 },
  { key: 'd4', label: '10+ nights', test: (n: number) => n >= 10 }
];

export const BUDGETS = [
  { key: 'b1', label: 'Under ₹25,000', test: (x: number) => x > 0 && x < 25000 },
  { key: 'b2', label: '₹25,000 – ₹50,000', test: (x: number) => x >= 25000 && x < 50000 },
  { key: 'b3', label: '₹50,000 – ₹1,00,000', test: (x: number) => x >= 50000 && x < 100000 },
  { key: 'b4', label: '₹1,00,000+', test: (x: number) => x >= 100000 },
  { key: 'b0', label: 'Price on request', test: (x: number) => x <= 0 }
];

export const SORTS = [
  { key: 'popular', label: 'Popularity' },
  { key: 'price-asc', label: 'Price: low to high' },
  { key: 'price-desc', label: 'Price: high to low' },
  { key: 'dur-asc', label: 'Duration: shortest first' },
  { key: 'dur-desc', label: 'Duration: longest first' }
];

export interface Guests { adults: number; children: number; rooms: number }
export const readGuests = (q: URLSearchParams): Guests => {
  const n = (k: string, d: number, lo: number, hi: number) => { const v = parseInt(q.get(k) || '', 10); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
  return { adults: n('adults', 2, 1, 20), children: n('children', 0, 0, 10), rooms: n('rooms', 1, 1, 10) };
};
export const guestLabel = (g: Guests) =>
  `${g.adults} adult${g.adults === 1 ? '' : 's'}${g.children ? `, ${g.children} child${g.children === 1 ? '' : 'ren'}` : ''} · ${g.rooms} room${g.rooms === 1 ? '' : 's'}`;

/** keep the visitor's trip (from, date, guests) on links to a package */
export function tripParams(q: URLSearchParams, extra: Record<string, string> = {}) {
  const out = new URLSearchParams();
  ['from', 'date', 'adults', 'children', 'rooms'].forEach((k) => { const v = q.get(k); if (v) out.set(k, v); });
  Object.entries(extra).forEach(([k, v]) => out.set(k, v));
  const s = out.toString();
  return s ? `?${s}` : '';
}
