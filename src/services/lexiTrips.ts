/**
 * Lexi's trips: turns what the visitor told Lexi (place, days, dates, travellers, budget) into the address of a
 * page that is already searched: holiday packages, hotels, flights, cruises, cabs, things to do or visa help.
 * The visitor never types the same details again, and is never sent to a request form for a trip or a stay.
 *
 * The details come from /api/guide.php ("open" actions). localTrip() reads simple requests here in the browser,
 * for when the guide is busy or gave no page.
 */
import { ALL_PACKAGES, packagesForDestination } from '../data/catalog';
import { DOMESTIC_DESTINATIONS, INTERNATIONAL_DESTINATIONS } from '../data/navDestinations';
import { BUDGETS, DURATIONS, inCategory } from '../components/holidays/holidayData';
import type { HolidayPackage } from '../types/travel';
import { stayApi } from './cabApi';

export type OpenKind = 'holidays' | 'stays' | 'flights' | 'cruises' | 'cabs' | 'things' | 'visa';
export interface OpenAction {
  type: 'open'; kind: OpenKind;
  place?: string; nights?: number; checkin?: string; checkout?: string;
  adults?: number; children?: number; budget?: number; theme?: string; stars?: number;
  from?: string; fromName?: string; to?: string; cab?: string;
}

const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (from: string, n: number) => { const d = new Date(`${from}T00:00:00`); d.setDate(d.getDate() + n); return ymd(d); };
const today = () => ymd(new Date());
const future = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) && v >= today() ? v : '');
const url = (path: string, q: Record<string, string | number | undefined>) => {
  const u = new URLSearchParams();
  Object.entries(q).forEach(([k, v]) => { if (v !== undefined && v !== '' && v !== 0) u.set(k, String(v)); });
  const s = u.toString();
  return s ? `${path}?${s}` : path;
};

/* ---- holiday packages ---- */
interface Dest { slug: string; region: 'domestic' | 'international'; name: string; words: string[] }
const DESTS: Dest[] = [
  ...DOMESTIC_DESTINATIONS.map((d) => ({ slug: d.slug, region: 'domestic' as const, name: d.state, words: [d.state, d.slug] })),
  ...INTERNATIONAL_DESTINATIONS.map((d) => ({ slug: d.slug, region: 'international' as const, name: d.country, words: [d.country, d.slug] }))
].map((d) => ({ ...d, words: d.words.map(plain) }));

/** the same words the packages page searches in */
const textOf = (p: HolidayPackage) => plain([p.title, p.destinationName, p.overview].join(' '));

/** the packages for a place, and the page that lists only them */
function packagesAt(place: string): { list: HolidayPackage[]; path: string; q: string } {
  const w = plain(place);
  if (!w) return { list: ALL_PACKAGES, path: '/packages', q: '' };
  const d = DESTS.find((x) => x.words.includes(w));
  if (d) {
    const list = packagesForDestination(d.slug);
    if (list.length) return { list, path: `/${d.region}/${d.slug}`, q: '' };
  }
  const list = ALL_PACKAGES.filter((p) => w.split(' ').every((x) => textOf(p).includes(x)));
  return list.length ? { list, path: '/packages', q: place } : { list: [], path: '/packages', q: '' };
}

const CATS = ['honeymoon', 'family', 'adventure'];
const THEMES = ['beach', 'hills', 'spiritual', 'luxury'];

async function holidaysUrl(a: OpenAction): Promise<string> {
  const { list, path, q } = packagesAt(a.place || '');
  // only that place's packages, never everyone else's: with none ready, the stays there
  if (a.place && !list.length) return staysUrl(a);
  let left = list;
  const extra: Record<string, string> = {};
  // a filter is used only when it leaves something to see
  const keep = (key: string, value: string, test: (p: HolidayPackage) => boolean) => {
    const next = left.filter(test);
    if (next.length) { left = next; extra[key] = value; }
  };
  if (a.theme && CATS.includes(a.theme)) keep('cat', a.theme, (p) => inCategory(a.theme!, p, undefined));
  else if (a.theme && THEMES.includes(a.theme)) keep('theme', a.theme, (p) => (p.themes || []).includes(a.theme!));
  const dur = a.nights ? DURATIONS.find((d) => d.test(a.nights!)) : undefined;
  if (dur) keep('dur', dur.key, (p) => dur.test(p.durationNights));
  if (a.budget) {
    const caps: Array<[string, number]> = [['b1', 0], ['b2', 25000], ['b3', 50000], ['b4', 100000]];
    const keys = caps.filter(([, lowest]) => a.budget! > lowest).map(([k]) => k);
    if (keys.length < caps.length) keep('bud', keys.join(','), (p) => BUDGETS.some((b) => keys.includes(b.key) && b.test(p.startingPrice || 0)));
  }
  return url(path, { q, ...extra, via: 'lexi', date: future(a.checkin), adults: a.adults, children: a.children });
}

/** what we sell, for the guide: "Maldives: 5 days" (so it never promises a package that does not exist) */
export function holidaySummary(): string[] {
  return DESTS.map((d) => {
    const days = [...new Set(packagesForDestination(d.slug).map((p) => p.durationNights + 1))].sort((x, y) => x - y);
    return days.length ? `${d.name}: ${days.join(', ')} days` : '';
  }).filter(Boolean).slice(0, 60);
}

/* ---- hotels ---- */
interface Place { id: string; name: string; kind: string; country: string }
let countries: Promise<Array<{ code: string; name: string }>> | null = null;
// a country that is one city: its city search is the better list
const CITY_STATES = ['SG', 'HK', 'MO', 'MC'];
const quick = <T,>(p: Promise<T>, none: T) => Promise.race([p.catch(() => none), new Promise<T>((ok) => setTimeout(() => ok(none), 6000))]);

async function staysUrl(a: OpenAction): Promise<string> {
  const place = (a.place || '').trim();
  const checkIn = future(a.checkin) || (a.nights || a.checkout ? addDays(today(), 7) : '');
  const out = checkIn ? (future(a.checkout) > checkIn ? a.checkout! : addDays(checkIn, Math.min(30, a.nights || 2))) : '';
  const adults = a.adults || undefined;
  const who = { in: checkIn, out, adults, rooms: adults ? Math.max(1, Math.ceil(adults / 3)) : undefined, ages: a.children ? Array(Math.min(6, a.children)).fill('8').join(',') : '' };
  if (!place) return url('/hotels', who);
  countries ??= stayApi<{ countries: Array<{ code: string; name: string }> }>('/world/countries').then((r) => r.countries).catch(() => { countries = null; return []; });
  const all = await quick(countries, []);
  const land = all.find((c) => plain(c.name) === plain(place) && !CITY_STATES.includes(c.code));
  // a whole country ("Maldives"): every hotel there, with prices for the dates
  if (land) return url('/hotels', { all: 1, city: land.name, country: land.code, cc: land.code, stars: a.stars, ...who });
  const found = await quick(stayApi<{ places: Place[] }>(`/world/places?q=${encodeURIComponent(place)}`).then((r) => r.places), [] as Place[]);
  const hit = found.find((p) => p.kind === 'city' && plain(p.name) === plain(place)) || found.find((p) => p.kind === 'city');
  if (a.stars && hit) return url('/hotels', { all: 1, city: hit.name, country: hit.country, cc: hit.country, area: hit.name, stars: a.stars, ...who });
  return url('/hotels', { city: hit?.name || place, country: hit?.country, pid: hit?.id, ...who });
}

/* ---- the rest ---- */
async function flightsUrl(a: OpenAction): Promise<string> {
  const { searchAirports } = await import('../data/airportsData');
  const at = (code = '', name = '') => {
    const byCode = /^[A-Z]{3}$/.test(code) ? searchAirports(code).find((x) => x.code === code) : undefined;
    return byCode || (name ? searchAirports(name)[0] : undefined);
  };
  const from = at(a.from, a.fromName), to = at(a.to, a.place);
  // only where to: the page has it filled in, the visitor picks where from
  if (!from && to) return url('/flights', { to: to.code, toName: to.city, date: future(a.checkin), a: a.adults, c: a.children });
  if (!from || !to || from.code === to.code) return '/flights';
  const date = future(a.checkin) || addDays(today(), 14);
  const ret = future(a.checkout) > date ? a.checkout : a.nights ? addDays(date, a.nights) : '';
  return url('/flights', { from: from.code, fromName: from.city, to: to.code, toName: to.city, date, ret, a: a.adults || 1, c: a.children });
}

async function thingsUrl(a: OpenAction): Promise<string> {
  if (!a.place) return '/sightseeing';
  const { SIGHTSEEING } = await import('../data/sightseeing');
  const w = plain(a.place);
  const hit = SIGHTSEEING.find((x) => plain(x.city) === w) || SIGHTSEEING.find((x) => plain(x.city).includes(w));
  return url('/sightseeing', { where: a.place, city: hit?.city });
}

/** "cruise in Dubai" leaves from Dubai; "cruise to Phi Phi" goes there, from any port */
async function cruisePlace(place: string): Promise<Record<string, string>> {
  if (!place) return {};
  const { cruisePorts } = await import('./activities');
  const p = (await quick(cruisePorts().then((r) => r.list), [])).filter((x) => plain(x.name) === plain(place)).sort((x, y) => y.count - x.count)[0];
  return p ? { port: p.id, where: p.name, whereSub: p.country } : { to: place };
}

/** the page for what the visitor asked, already searched */
export async function openUrl(a: OpenAction): Promise<string> {
  switch (a.kind) {
    case 'stays': return staysUrl(a);
    case 'flights': return flightsUrl(a);
    case 'cruises': return url('/cruises', { ...(await cruisePlace(a.place || '')), date: future(a.checkin), a: a.adults, c: a.children });
    case 'cabs': return url('/cabs', { city: a.place, type: a.cab });
    case 'things': return thingsUrl(a);
    case 'visa': return url('/visa', { country: a.place });
    default: return holidaysUrl(a);
  }
}

const KIND_NAME: Record<OpenKind, string> = { holidays: 'holidays', stays: 'stays', flights: 'flights', cruises: 'cruises', cabs: 'cabs', things: 'things to do', visa: 'visa help' };
/** the button under Lexi's reply: "See Maldives holidays" */
export const openLabel = (a: OpenAction) => `See ${a.place ? `${a.place} ` : ''}${KIND_NAME[a.kind]}`;

/* ---- simple requests, read here ---- */
const STAY = /\b(hotels?|stays?|staying|resorts?|rooms?|homestays?|villas?|hostels?|accommodation)\b/i;
const TRIP = /\b(trips?|packages?|holidays?|vacations?|honeymoon|tours?|itinerary|getaway|\d{1,2}\s*(?:days?|nights?))\b/i;
const OTHER = /\b(flights?|fly|cabs?|taxi|cruises?|visas?|cancel\w*|refund\w*|my booking|activities|things to do|sightseeing|agency|agent|partner|crm)\b/i;

/** a plain trip or stay request with a place we know, or null */
export function localTrip(text: string): OpenAction | null {
  if (OTHER.test(text)) return null;
  const stay = STAY.test(text);
  if (!stay && !TRIP.test(text)) return null;
  const t = ` ${plain(text)} `;
  const names = [...DESTS.map((d) => d.name), 'Bali', 'Kashmir', 'Manali', 'Shimla', 'Munnar', 'Srinagar', 'Leh', 'Ladakh', 'Andaman', 'Dubai', 'Phuket', 'Bangkok', 'Paris', 'London', 'Coorg', 'Ooty', 'Jaipur', 'Udaipur', 'Rishikesh'];
  const place = names.find((n) => t.includes(` ${plain(n)} `));
  if (!place) return null;
  const nights = t.match(/\b(\d{1,2}) nights?\b/), days = t.match(/\b(\d{1,2}) days?\b/);
  const n = nights ? Number(nights[1]) : days ? Math.max(1, Number(days[1]) - 1) : undefined;
  const people = t.match(/\b(\d{1,2}) (?:adults?|people|persons?|guests?|of us)\b/);
  return { type: 'open', kind: stay ? 'stays' : 'holidays', place, nights: n, adults: people ? Number(people[1]) : /\b(couple|honeymoon)\b/.test(t) ? 2 : undefined, theme: /\bhoneymoon\b/.test(t) ? 'honeymoon' : /\bfamily\b/.test(t) ? 'family' : undefined };
}
