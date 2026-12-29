import { cardPhoto } from '../../utils/hotelPhoto';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BedDouble, CheckCircle2, ChevronRight, Coffee, List, Map as MapIcon, MapPin, Search, SlidersHorizontal, Star, X } from 'lucide-react';
import { HotelMap } from './HotelMap';
import { CompareToggle, COMPARE_MAX, type CompareHotel } from './Compare';
import { PROMO } from '../../data/promo';
import '../../styles/hotels-list.css';

/**
 * Worldwide hotel results (Nuitee, through /stay-api/world/search), laid out like Expedia: a map card, "Compare
 * properties" and the property-name search on top of the side bar, then every filter group with real counts;
 * All stays / Hotels / Homes, the property count and the sort on top of the list. Every filter works on what Nuitee
 * sent for this search. An option that no stay in this search has is shown greyed out with 0, never invented.
 */

export interface WorldOffer { offerId: string; name: string; board: string; sleeps: number; rooms: number; total: number; currency: string; payAtHotel: number; refundable: boolean; freeCancelUntil: string | null }
export interface WorldHotelCard {
  id: string; name: string; address: string; stars: number; rating: number; reviewCount: number; photo: string;
  /** the cheapest room for the dates; missing when the hotel is listed but has no room free for them */
  from?: WorldOffer;
  lat?: number | null; lng?: number | null; type?: string; chain?: string; amenities?: string[];
  breakfastFrom?: number; freeCancelFrom?: number; payAtHotel?: boolean; roomCount?: number;
  /** meals any room comes with for the dates: All inclusive, Breakfast, Lunch, Dinner */
  meals?: string[];
}
interface Stay { city?: string; checkIn?: string; nights: number; rooms: number; adults: number; children: number }

type SortBy = 'best' | 'price' | 'price_desc' | 'rating' | 'stars';
const SORTS: [SortBy, string][] = [['best', 'Recommended'], ['price', 'Price: low to high'], ['price_desc', 'Price: high to low'], ['rating', 'Guest rating'], ['stars', 'Star rating']];
const SCORES: Array<[number, string]> = [[9, 'Wonderful 9+'], [8, 'Very good 8+'], [7, 'Good 7+']];
const scoreWord = (n: number) => (n >= 9 ? 'Exceptional' : n >= 8.5 ? 'Excellent' : n >= 8 ? 'Very good' : n >= 7 ? 'Good' : n >= 6 ? 'Pleasant' : 'Fair');
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const money = (n: number, currency: string) => {
  try { return new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: currency === 'INR' ? 0 : 2 }).format(n); } catch { return `${currency} ${n.toFixed(2)}`; }
};
const CARD_AMENITIES = ['Free WiFi', 'Swimming pool', 'Free parking', 'Restaurant', 'Fitness centre', 'Spa', 'Airport shuttle', 'Bar'];
/** homes, as Expedia means them: a place of your own (flats, villas, holiday homes), not a hotel room */
const HOMES = /apartment|villa|holiday home|aparthotel|chalet|cottage|homestay|condo|cabin|bungalow|country house|farm stay/i;
const kindOf = (h: WorldHotelCard): 'homes' | 'hotels' => (HOMES.test(h.type || '') ? 'homes' : 'hotels');

// ---------------------------------------------------------------- filter options (each a test on real data)

interface Ctx { night: number; inr: boolean; cheap: number }
interface Opt { id: string; label: React.ReactNode; test: (h: WorldHotelCard, c: Ctx) => boolean; plain: string }
const has = (...names: string[]) => (h: WorldHotelCard) => names.some((n) => (h.amenities || []).includes(n));
const mealsOf = (h: WorldHotelCard) => h.meals || (h.breakfastFrom ? ['Breakfast'] : []);
const meal = (m: string) => (h: WorldHotelCard) => mealsOf(h).includes(m) || (m === 'Breakfast' && !!h.breakfastFrom);
const isType = (re: RegExp) => (h: WorldHotelCard) => re.test(h.type || '');
/** our partner does not list this yet: always 0, shown greyed out */
const none = () => false;
const o = (id: string, label: React.ReactNode, test: Opt['test'], plain = typeof label === 'string' ? label : id): Opt => ({ id, label, test, plain });

const GROUPS: Record<string, { title: string; opts: Opt[]; note?: string }> = {
  popular: { title: 'Popular filters', opts: [
    o('p-allinc', 'All inclusive', meal('All inclusive')), o('p-resort', 'Resort', isType(/resort/i)), o('p-bfast', 'Breakfast included', meal('Breakfast')),
    o('p-guest', 'Guesthouse', isType(/guest ?house/i)), o('p-hotel', 'Hotel', isType(/^hotels?$/i))
  ] },
  amenities: { title: 'Property amenities', opts: [
    o('a-shuttle', 'Airport shuttle', has('Airport shuttle')), o('a-pool', 'Pool', has('Swimming pool')), o('a-spa', 'Spa', has('Spa')), o('a-hottub', 'Hot tub', has('Hot tub')),
    o('a-wifi', 'Wifi included', has('Free WiFi')), o('a-parking', 'Parking', has('Free parking')), o('a-gym', 'Gym', has('Fitness centre')), o('a-rest', 'Restaurant', has('Restaurant')),
    o('a-bar', 'Bar', has('Bar')), o('a-ac', 'Air conditioning', has('Air conditioning')), o('a-room', 'Room service', has('Room service')), o('a-desk', '24-hour front desk', has('24-hour front desk')),
    o('a-family', 'Family rooms', has('Family rooms')), o('a-kitchen', 'Kitchen', has('Kitchen')), o('a-pets', 'Pet friendly', has('Pets allowed')), o('a-ev', 'Electric car charging station', has('EV charging'))
  ] },
  payment: { title: 'Payment type', opts: [o('pay-later', 'Reserve now, pay at the property', (h) => !!h.payAtHotel)] },
  cancel: { title: 'Property cancellation options', opts: [o('refund', 'Fully refundable property', (h) => !!h.freeCancelFrom)] },
  meals: { title: 'Meal plans available', opts: [
    o('m-allinc', 'All inclusive', meal('All inclusive')), o('m-bfast', 'Breakfast included', meal('Breakfast')), o('m-dinner', 'Dinner included', meal('Dinner')), o('m-lunch', 'Lunch included', meal('Lunch'))
  ] },
  beach: { title: 'Beach access', opts: [o('b-near', 'Near the beach', has('Beach', 'Beachfront')), o('b-on', 'On the beach', has('Beachfront'))] },
  experience: { title: 'Traveller experience', opts: [
    o('x-family', 'Family friendly', has('Family rooms', 'Kids club', 'Kids play area', 'Babysitting')),
    o('x-adults', 'Adults only', has('Adults only')),
    // a spa or hot tub, and the sea or adults only: said in the label's title so nobody reads it as a promise
    o('x-romantic', <span title="A spa or hot tub, by the sea or adults only">Romantic</span>, (h) => has('Spa', 'Hot tub')(h) && has('Beachfront', 'Sea view', 'Adults only')(h), 'Romantic'),
    // the cheapest quarter of the stays priced in this search (a fixed price would be empty in peak season)
    o('x-budget', <>Budget <small>lowest prices here</small></>, (h, c) => !!h.from && c.night > 0 && c.night <= c.cheap, 'Budget')
  ] },
  availability: { title: 'Availability', opts: [o('avail', 'Only show available properties', (h) => !!h.from)] },
  room: { title: 'Room amenities', opts: [
    o('r-iron', 'Iron', has('Iron')), o('r-connect', 'Connecting rooms available', has('Connecting rooms')), o('r-micro', 'Microwave', has('Microwave')),
    o('r-dish', 'Dishwasher', has('Dishwasher')), o('r-oven', 'Oven', has('Oven')), o('r-kitchen', 'Kitchen', has('Kitchen')), o('r-washer', 'Washer and dryer', has('Washing machine')),
    o('r-fridge', 'Refrigerator', has('Refrigerator')), o('r-coffee', 'Coffee maker', has('Coffee maker'))
  ] },
  views: { title: 'Room views', opts: [
    o('v-ocean', 'Ocean view', has('Sea view')), o('v-water', 'Water view', has('Sea view', 'Lake view')), o('v-city', 'City view', has('City view')),
    o('v-garden', 'Garden view', has('Garden view')), o('v-pool', 'Pool view', has('Pool view')), o('v-mountain', 'Mountain view', has('Mountain view'))
  ] },
  nearby: { title: 'Nearby activities', opts: [
    o('n-museum', 'Museums', none), o('n-spa', 'Spa and wellness', has('Spa')), o('n-theme', 'Theme parks', none), o('n-water', 'Water sports', has('Water sports')),
    o('n-golf', 'Golf', has('Golf')), o('n-casino', 'Casino', has('Casino')), o('n-hiking', 'Hiking', has('Hiking')), o('n-cycle', 'Cycling', has('Cycling'))
  ] },
  access: { title: 'Accessibility', opts: [
    o('ac-park', 'Accessible van parking', has('Accessible parking')), o('ac-ramp', 'Entrance ramp', has('Entrance ramp')), o('ac-rail', 'Handrails in hallways', has('Handrails')),
    o('ac-lift', 'Elevator', has('Lift')), o('ac-wheel', 'Wheelchair accessible', has('Wheelchair accessible')), o('ac-bath', 'Accessible bathroom', has('Accessible bathroom')),
    o('ac-shower', 'Roll-in shower', has('Roll-in shower'))
  ] },
  deals: { title: 'Discounts and offers', opts: [
    o('d-hello', `₹${PROMO.amount} off first stay (${PROMO.code})`, (h) => !!h.from),
    o('d-member', 'Member prices (launching soon)', none), o('d-vip', 'VIP access (launching soon)', none)
  ] },
  bedrooms: { title: 'Number of bedrooms', note: 'Our hotel partner shows bedrooms on each property’s page, not in this list yet.', opts: [
    o('bd-studio', 'Studio', none), o('bd-1', '1', none), o('bd-2', '2', none), o('bd-3', '3', none), o('bd-4', '4+', none)
  ] }
};
const OPT: Record<string, Opt> = Object.fromEntries(Object.values(GROUPS).flatMap((g) => g.opts.map((x) => [x.id, x])));

/** words in many addresses that are not a place (Goa's "vaddo" is a ward, "road" is a road) */
const NOT_A_PLACE = new Set(('road beach north south east west near house plot street opposite opp behind beside next main hotel ward village city colony floor building complex survey temple bank market school church lane cross area sector phase block society station highway national state post office district taluka tower plaza residency resort resorts villa villas apartment apartments junction circle court stand gate marg bypass vaddo waddo wado india '
  + 'first second third shop number estate garden gardens park hill view point avenue drive bazaar chowk ground nagar layout extension').split(' '));
const title = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);

interface Filters { name: string; kind: 'all' | 'hotels' | 'homes'; min: number; max: number; stars: number[]; score: number; types: string[]; chains: string[]; areas: string[]; tags: string[] }
const EMPTY: Filters = { name: '', kind: 'all', min: 0, max: 0, stars: [], score: 0, types: [], chains: [], areas: [], tags: [] };
type Skip = string;

interface Props {
  stay: Stay; hotels: WorldHotelCard[]; busy: boolean; onOpen: (id: string) => void;
  /** hotels listed in the city (Nuitee's catalogue, read up to a cap: capped = "at least") */
  catalogue?: number; catalogueCapped?: boolean;
  /** more hotels can be priced from the server ("Load more") */
  more?: boolean; moreBusy?: boolean; moreError?: string; onMore?: () => void;
  /** prices from the partner's preview (sandbox) connection: our team confirms the final price */
  indicative?: boolean;
  compare?: CompareHotel[];
  onCompare?: (h: CompareHotel) => void;
  childrenAges?: string;
}
/** cards drawn at a time: a big city can bring thousands of hotels */
const BATCH = 30;
/** options shown in a long group before "See more" */
const FEW = 6;

/** a small OpenStreetMap picture around the stays, for the "View in a map" card */
const MiniMap: React.FC<{ lat: number; lng: number }> = ({ lat, lng }) => {
  const z = 11, n = 2 ** z, r = (lat * Math.PI) / 180;
  const cx = ((lng + 180) / 360) * n * 256, cy = ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n * 256;
  const tx = Math.floor(cx / 256), ty = Math.floor(cy / 256);
  const tiles: Array<[number, number]> = [];
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) tiles.push([tx + dx, ty + dy]);
  return (
    <div className="wr-minimap" aria-hidden="true">
      {tiles.map(([x, y]) => <img key={`${x}-${y}`} src={`https://tile.openstreetmap.org/${z}/${((x % n) + n) % n}/${y}.png`} alt="" loading="lazy" referrerPolicy="no-referrer"
        style={{ left: `calc(50% + ${x * 256 - cx}px)`, top: `calc(50% + ${y * 256 - cy}px)` }} />)}
      <MapPin className="wr-minimap-pin" size={30} fill="currentColor" />
      <small className="wr-minimap-c">© OpenStreetMap</small>
    </div>
  );
};

/** "View terms" on the HELLO500 banner: the real rules of the one saving we offer */
const OfferTerms: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);
  return createPortal(
    <div className="wr-terms-bg" onClick={onClose} role="presentation">
      <div className="wr-terms" role="dialog" aria-modal="true" aria-labelledby="wr-terms-t" onClick={(e) => e.stopPropagation()} data-testid="wr-terms">
        <button type="button" className="wr-terms-x" onClick={onClose} aria-label="Close"><X size={18} /></button>
        <h3 id="wr-terms-t">Your first-stay saving</h3>
        <p>Code <b>{PROMO.code}</b> takes ₹{PROMO.amount} off your first booking with TripGalileo: a stay, a holiday or a cab.</p>
        <p>It is for new customers and can be used once per customer. Add the code when you book or ask us to book, and our team takes ₹{PROMO.amount} off the final price before you pay.</p>
        <p>The saving is the same for every new customer. It is not set from your personal data, your searches or your device, and signing out or clearing cookies does not change it.</p>
        <p>For more information, see our <a href="/terms" data-testid="wr-terms-link">Privacy Statement</a>.</p>
      </div>
    </div>,
    document.body
  );
};

export const WorldResults: React.FC<Props> = ({ stay, hotels, busy, onOpen, more, moreBusy, moreError, onMore, compare = [], onCompare }) => {
  const [view, setView] = useState<'list' | 'map'>('list');
  const [f, setF] = useState<Filters>(EMPTY);
  const [sortBy, setSortBy] = useState<SortBy>('best');
  const [drawer, setDrawer] = useState(false);
  const [open, setOpen] = useState<string[]>([]);
  const [upTo, setUpTo] = useState(BATCH);
  const [cmpOn, setCmpOn] = useState(() => compare.length > 0);
  const [terms, setTerms] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  // a new search starts clean; "Load more" adds hotels and keeps the filters
  useEffect(() => { setF(EMPTY); setUpTo(BATCH); }, [stay]);
  useEffect(() => { setUpTo(BATCH); }, [f, sortBy]);
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinel.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) setUpTo((n) => n + BATCH); }, { rootMargin: '600px 0px' });
    io.observe(el);
    return () => io.disconnect();
  });
  useEffect(() => {
    document.documentElement.classList.toggle('hl-filters-open', drawer);
    return () => document.documentElement.classList.remove('hl-filters-open');
  }, [drawer]);

  const nights = Math.max(1, stay.nights);
  const currency = hotels.find((h) => h.from)?.from?.currency || 'INR';
  const inr = currency === 'INR';
  const wantBfast = f.tags.includes('p-bfast') || f.tags.includes('m-bfast');
  const wantRefund = f.tags.includes('refund');
  /** the price we show for the whole stay: the cheapest room that matches the meal and cancellation filters (0 = no room) */
  const priceOf = (h: WorldHotelCard) => (!h.from ? 0 : wantBfast && h.breakfastFrom ? h.breakfastFrom : wantRefund && h.freeCancelFrom ? h.freeCancelFrom : h.from.total);
  /** "Budget": up to this price a night, the cheapest quarter of the stays priced in this search */
  const cheap = useMemo(() => {
    const n = hotels.filter((h) => h.from).map((h) => h.from!.total / nights).sort((a, b) => a - b);
    return n.length ? n[Math.max(0, Math.floor(n.length / 4) - 1)] : 0;
  }, [hotels, nights]);
  const ctx = (h: WorldHotelCard): Ctx => ({ night: priceOf(h) / nights, inr, cheap });

  // Popular locations: the place names that many of these stays' addresses share (Calangute, Anjuna, Baga…)
  const areas = useMemo(() => {
    const city = (stay.city || '').toLowerCase().split(/\W+/);
    const m = new Map<string, number>();
    hotels.forEach((h) => new Set((h.address.toLowerCase().match(/[a-z]{4,}/g) || [])).forEach((w) => {
      if (!NOT_A_PLACE.has(w) && !city.includes(w)) m.set(w, (m.get(w) || 0) + 1);
    }));
    const least = Math.max(3, Math.round(hotels.length * 0.02));
    return [...m.entries()].filter(([, n]) => n >= least).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([w]) => w);
  }, [hotels, stay.city]);
  const inArea = (h: WorldHotelCard, w: string) => new RegExp(`\\b${w}\\b`, 'i').test(h.address);

  const pass = (h: WorldHotelCard, skip?: Skip) => {
    if (skip !== 'name' && f.name && !`${h.name} ${h.chain || ''}`.toLowerCase().includes(f.name.trim().toLowerCase())) return false;
    if (skip !== 'kind' && f.kind !== 'all' && kindOf(h) !== f.kind) return false;
    if (skip !== 'price' && (f.min || f.max)) {
      const p = priceOf(h);
      if (!p || (f.min && p < f.min) || (f.max && p > f.max)) return false;
    }
    if (skip !== 'stars' && f.stars.length && !(h.stars > 0 && f.stars.includes(Math.min(5, Math.max(1, Math.round(h.stars)))))) return false;
    if (skip !== 'score' && f.score && h.rating < f.score) return false;
    if (skip !== 'types' && f.types.length && !f.types.includes(h.type || '')) return false;
    if (skip !== 'chains' && f.chains.length && !f.chains.includes(h.chain || '')) return false;
    if (skip !== 'areas' && f.areas.length && !f.areas.some((w) => inArea(h, w))) return false;
    for (const t of f.tags) if (t !== skip && OPT[t] && !OPT[t].test(h, ctx(h))) return false;
    return true;
  };
  const count = (skip: Skip, test: (h: WorldHotelCard) => boolean) => hotels.filter((h) => pass(h, skip) && test(h)).length;
  /** the lowest price a night among the stays an option would show */
  const fromOf = (skip: Skip, test: (h: WorldHotelCard) => boolean) => {
    let lo = Infinity;
    hotels.forEach((h) => { if (h.from && pass(h, skip) && test(h)) lo = Math.min(lo, priceOf(h) / nights); });
    return Number.isFinite(lo) ? money(lo, currency) : '';
  };

  const shown = useMemo(() => {
    const out = hotels.filter((h) => pass(h));
    const cmp: Record<SortBy, (a: WorldHotelCard, b: WorldHotelCard) => number> = {
      best: () => 0,
      price: (a, b) => (priceOf(a) || Infinity) - (priceOf(b) || Infinity),
      price_desc: (a, b) => priceOf(b) - priceOf(a),
      rating: (a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount,
      stars: (a, b) => b.stars - a.stars || b.rating - a.rating
    };
    // hotels with a room for the dates first, then the rest of the city's list
    const sorted = sortBy === 'best' ? out : out.sort(cmp[sortBy]);
    return [...sorted.filter((h) => h.from), ...sorted.filter((h) => !h.from)];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hotels, f, sortBy]);

  const tally = (pick: (h: WorldHotelCard) => string) => {
    const m = new Map<string, number>();
    hotels.forEach((h) => { const v = pick(h); if (v) m.set(v, (m.get(v) || 0) + 1); });
    return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([v]) => v);
  };
  const types = useMemo(() => tally((h) => h.type || ''), [hotels]); // eslint-disable-line react-hooks/exhaustive-deps
  const chains = useMemo(() => tally((h) => h.chain || '').slice(0, 15), [hotels]); // eslint-disable-line react-hooks/exhaustive-deps

  // Total price: the range and a histogram of every priced stay
  const prices = useMemo(() => hotels.filter((h) => h.from).map((h) => h.from!.total), [hotels]);
  const pLo = prices.length ? Math.floor(Math.min(...prices)) : 0;
  const pHi = prices.length ? Math.ceil(Math.max(...prices)) : 0;
  const BINS = 28;
  const bins = useMemo(() => {
    const b = new Array(BINS).fill(0) as number[];
    if (pHi > pLo) hotels.forEach((h) => { if (h.from && pass(h, 'price')) b[Math.max(0, Math.min(BINS - 1, Math.floor(((priceOf(h) - pLo) / (pHi - pLo)) * BINS)))]++; });
    return b;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hotels, f, pLo, pHi]);
  const binMax = Math.max(1, ...bins);
  const step = Math.max(1, Math.round((pHi - pLo) / 200));
  const curMin = f.min || pLo, curMax = f.max || pHi;

  const flip = (k: 'types' | 'chains' | 'areas' | 'tags', v: string) => setF((x) => ({ ...x, [k]: x[k].includes(v) ? x[k].filter((y) => y !== v) : [...x[k], v] }));
  const flipStar = (n: number) => setF((x) => ({ ...x, stars: x.stars.includes(n) ? x.stars.filter((y) => y !== n) : [...x.stars, n] }));
  const active = f.tags.length + f.stars.length + f.types.length + f.chains.length + f.areas.length + (f.score ? 1 : 0) + (f.min || f.max ? 1 : 0) + (f.name ? 1 : 0);
  const clear = () => setF((x) => ({ ...EMPTY, kind: x.kind }));

  const box = (key: string, on: boolean, set: () => void, n: number, label: React.ReactNode, right?: string, radio?: boolean, testId?: string) => (
    <label key={key} className={`hl-chk${n === 0 && !on ? ' is-zero' : ''}`} data-testid={testId}>
      <input type={radio ? 'radio' : 'checkbox'} name={radio ? 'wr-score' : undefined} checked={on} onChange={set} disabled={n === 0 && !on} />
      <span>{label}</span><em>{right || n}</em>
    </label>
  );
  const moreBtn = (id: string, total: number) => (total > FEW
    ? <button type="button" className="hl-link wr-more" onClick={() => setOpen((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]))}>{open.includes(id) ? 'See less' : `See more (${total - FEW})`}</button>
    : null);
  const few = <T,>(id: string, list: T[]) => (open.includes(id) ? list : list.slice(0, FEW));
  /**
   * one group of tick boxes from GROUPS: only options some stay here has can be ticked; the rest are named on one
   * quiet line ("not listed yet"), never shown as tick boxes that do nothing
   */
  const group = (id: string, fromPrice = false) => {
    const g = GROUPS[id];
    const rows = g.opts.map((x) => ({ x, n: count(x.id, (h) => x.test(h, ctx(h))) }));
    // an option stays put while the visitor filters: what decides is whether any stay in this search has it
    const live = rows.filter((r) => f.tags.includes(r.x.id) || hotels.some((h) => r.x.test(h, ctx(h))));
    const missing = rows.filter((r) => !live.includes(r)).map((r) => r.x.plain);
    return (
      <div className="hl-fblock" key={id} data-testid={`wr-g-${id}`}>
        <h4>{g.title}</h4>
        {few(id, live).map(({ x, n }) => box(x.id, f.tags.includes(x.id), () => flip('tags', x.id), n, x.label,
          fromPrice && n ? fromOf(x.id, (h) => x.test(h, ctx(h))) : undefined, false, `wr-o-${x.id}`))}
        {moreBtn(id, live.length)}
        {g.note ? <p className="wr-gnote">{g.note}</p>
          : missing.length > 0 && <p className="wr-gnote">{live.length ? 'Not listed here yet: ' : `Not listed by stays${stay.city ? ` in ${stay.city}` : ''} yet: `}{missing.join(', ')}.</p>}
      </div>
    );
  };
  const kinds: Array<[Filters['kind'], string]> = [['all', 'All stays'], ['hotels', 'Hotels'], ['homes', 'Homes']];
  const mid = useMemo(() => {
    const ll = hotels.filter((h) => h.lat && h.lng);
    if (!ll.length) return null;
    const med = (a: number[]) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)];
    return { lat: med(ll.map((h) => h.lat as number)), lng: med(ll.map((h) => h.lng as number)) };
  }, [hotels]);
  const toMap = () => { setView('map'); setDrawer(false); top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };

  return (
    <div className="hl-layout wrl" data-testid="world-results-list">
      <aside className={`hl-filters ${drawer ? 'is-open' : ''}`} aria-label="Hotel filters">
        <div className="hl-fhead">
          <strong><SlidersHorizontal size={15} /> Filters</strong>
          {active > 0 && <button type="button" className="hl-link" onClick={clear}>Clear all</button>}
          <button type="button" className="hl-fclose" onClick={() => setDrawer(false)} aria-label="Close filters"><X size={18} /></button>
        </div>

        {mid && (
          <button type="button" className="wr-mapcard" onClick={view === 'map' ? () => setView('list') : toMap} data-testid="wr-mapcard">
            <MiniMap lat={mid.lat} lng={mid.lng} />
            <span className="wr-mapcard-go">{view === 'map' ? <><List size={15} /> Back to the list</> : <><MapIcon size={15} /> View in a map</>}</span>
          </button>
        )}
        {onCompare && (
          <div className="wr-cmpcard" data-testid="wr-cmpcard">
            <div><b>Compare properties</b><span>Get a side-by-side view of up to {COMPARE_MAX} properties</span></div>
            <button type="button" role="switch" aria-checked={cmpOn} aria-label="Compare properties" className={`wr-switch${cmpOn ? ' on' : ''}`} onClick={() => setCmpOn(!cmpOn)} data-testid="wr-cmp-switch"><i /></button>
          </div>
        )}
        <div className="wr-namebox">
          <h4>Search by property name</h4>
          <div className="wr-name"><Search size={15} /><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Marriott" aria-label="Search by property name" data-testid="wr-name" />
            {f.name && <button type="button" onClick={() => setF({ ...f, name: '' })} aria-label="Clear the name"><X size={14} /></button>}</div>
        </div>
        <h3 className="wr-filterby">Filter by</h3>

        {pHi > pLo && (
          <div className="hl-fblock" data-testid="wr-g-price">
            <h4>Total price <small>{plural(nights, 'night')}, taxes included</small></h4>
            <div className="wr-hist" aria-hidden="true">
              {bins.map((n, i) => {
                const at = pLo + ((i + 0.5) / BINS) * (pHi - pLo);
                return <i key={i} className={at >= curMin && at <= curMax ? 'on' : ''} style={{ height: `${n ? 8 + (n / binMax) * 92 : 0}%` }} />;
              })}
            </div>
            <div className="wr-range">
              <input type="range" min={pLo} max={pHi} step={step} value={curMin} aria-label="Lowest total price" data-testid="wr-pmin"
                onChange={(e) => { const v = Math.min(Number(e.target.value), curMax - step); setF({ ...f, min: v <= pLo ? 0 : v }); }} />
              <input type="range" min={pLo} max={pHi} step={step} value={curMax} aria-label="Highest total price" data-testid="wr-pmax"
                onChange={(e) => { const v = Math.max(Number(e.target.value), curMin + step); setF({ ...f, max: v >= pHi ? 0 : v }); }} />
            </div>
            <div className="wr-pboxes">
              <span><small>Min</small><b>{money(curMin, currency)}</b></span>
              <span><small>Max</small><b>{money(curMax, currency)}{f.max ? '' : '+'}</b></span>
            </div>
          </div>
        )}
        {group('popular')}
        {types.length > 0 && (
          <div className="hl-fblock" data-testid="wr-g-types">
            <h4>Property type</h4>
            {few('types', types).map((t) => {
              const n = count('types', (h) => h.type === t);
              return box(t, f.types.includes(t), () => flip('types', t), n, t, n ? fromOf('types', (h) => h.type === t) || String(n) : undefined);
            })}
            {moreBtn('types', types.length)}
          </div>
        )}
        <div className="hl-fblock" data-testid="wr-g-brand">
          <h4>Property brand</h4>
          {chains.length ? few('chains', chains).map((c) => box(c, f.chains.includes(c), () => flip('chains', c), count('chains', (h) => h.chain === c), c))
            : <p className="wr-gnote">These stays are independent: none belongs to a hotel brand.</p>}
          {moreBtn('chains', chains.length)}
        </div>
        {areas.length > 0 && (
          <div className="hl-fblock" data-testid="wr-g-areas">
            <h4>Popular locations</h4>
            {few('areas', areas).map((w) => box(w, f.areas.includes(w), () => flip('areas', w), count('areas', (h) => inArea(h, w)), title(w)))}
            {moreBtn('areas', areas.length)}
          </div>
        )}
        {group('amenities')}
        {group('payment')}
        {group('cancel')}
        {group('meals', true)}
        <div className="hl-fblock" data-testid="wr-g-score">
          <h4>Guest rating</h4>
          {box('any', !f.score, () => setF({ ...f, score: 0 }), count('score', () => true), 'Any', undefined, true)}
          {SCORES.map(([n, l]) => {
            const c = count('score', (h) => h.rating >= n);
            return box(String(n), f.score === n, () => setF({ ...f, score: n }), c, l, c ? fromOf('score', (h) => h.rating >= n) || String(c) : undefined, true);
          })}
        </div>
        <div className="hl-fblock" data-testid="wr-g-stars">
          <h4>Star rating</h4>
          <div className="wr-stars-grid">
            {[1, 2, 3, 4, 5].map((n) => {
              const test = (h: WorldHotelCard) => h.stars > 0 && Math.min(5, Math.max(1, Math.round(h.stars))) === n;
              const c = count('stars', test);
              return (
                <button key={n} type="button" className={f.stars.includes(n) ? 'on' : ''} disabled={!c && !f.stars.includes(n)} onClick={() => flipStar(n)} aria-pressed={f.stars.includes(n)} aria-label={`${n} star${n === 1 ? '' : 's'}, ${c} stays`} title={`${c} stays`} data-testid={`wr-star-${n}`}>
                  <span>{n} <Star size={13} fill="currentColor" /></span>
                </button>
              );
            })}
          </div>
        </div>
        {group('beach')}
        {group('experience')}
        {group('availability')}
        {group('room')}
        {group('views')}
        {group('nearby')}
        {group('access')}
        {group('deals')}
        {group('bedrooms')}
        <button type="button" className="hl-fapply" onClick={() => setDrawer(false)}>Show {shown.length.toLocaleString('en-IN')} properties</button>
      </aside>

      <div className="hl-results" ref={top}>
        <div className="wr-deal" data-testid="wr-deal">
          <picture className="wr-deal-ico"><source srcSet="/images/home/discount-tag.webp" type="image/webp" /><img src="/images/home/discount-tag.png" alt="" width={38} height={38} /></picture>
          <div><b>Up to ₹{PROMO.amount} off your first stay, just for you</b><span>Use code {PROMO.code} when you book. Our team takes it off the final price.</span></div>
          <button type="button" className="hl-link" onClick={() => setTerms(true)} data-testid="wr-terms-btn">View terms</button>
        </div>
        {terms && <OfferTerms onClose={() => setTerms(false)} />}

        <div className="wr-kinds" role="tablist" aria-label="Kind of stay">
          {kinds.map(([k, l]) => {
            const n = count('kind', (h) => k === 'all' || kindOf(h) === k);
            return <button key={k} type="button" role="tab" aria-selected={f.kind === k} className={f.kind === k ? 'on' : ''} onClick={() => setF({ ...f, kind: k })} data-testid={`wr-kind-${k}`}>{l}<small>{n.toLocaleString('en-IN')}</small></button>;
          })}
        </div>

        <div className="wr-bar">
          <span className="wr-count" aria-live="polite" data-testid="world-count">{shown.length >= 100 ? `${(Math.floor(shown.length / 100) * 100).toLocaleString('en-IN')}+` : shown.length.toLocaleString('en-IN')} {shown.length === 1 ? 'property' : 'properties'}</span>
          <button type="button" className="hl-ftoggle" onClick={() => setDrawer(true)}><SlidersHorizontal size={14} /> Filters{active ? ` (${active})` : ''}</button>
          {view === 'map' && <button type="button" className="wr-tolist" onClick={() => setView('list')}><List size={14} /> List</button>}
          <label className="wr-sort"><span>Sort by</span>
            <select aria-label="Sort by" value={sortBy} onChange={(e) => setSortBy(e.target.value as SortBy)} data-testid="hl-sort">
              {SORTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
        </div>

        {view === 'map' && shown.length > 0 ? (
          <div className="wb-mapbox">
            <HotelMap pins={shown.filter((h) => h.lat && h.lng).slice(0, 400).map((h) => ({ id: h.id, lat: h.lat as number, lng: h.lng as number, label: h.from ? money(priceOf(h) / nights, h.from.currency) : 'No rooms', title: h.name, sub: h.rating ? `${h.rating.toFixed(1)} ${scoreWord(h.rating)} · ${h.reviewCount.toLocaleString('en-IN')} reviews` : h.address, photo: h.photo }))} onOpen={onOpen} />
            <small className="wb-mapnote">{Math.min(400, shown.filter((h) => h.lat && h.lng).length).toLocaleString('en-IN')} stays on the map, with these filters. Tap a pin to see the stay.</small>
          </div>
        ) : shown.length === 0 ? (
          <div className="hl-empty">
            <h3>No stay matches these filters</h3>
            <p>Remove a filter to see more stays.</p>
            <button type="button" className="btn btn-primary" onClick={() => setF(EMPTY)}>Clear filters</button>
          </div>
        ) : (
          <div className="hl-list">
            {shown.slice(0, upTo).map((h) => {
              const price = priceOf(h);
              const amen = (h.amenities || []).filter((a) => CARD_AMENITIES.includes(a)).slice(0, 4);
              const of = h.from;
              return (
                <article className={`hc wr-card${of ? '' : ' is-full'}`} key={h.id} data-testid="world-hotel-card">
                  <button type="button" className="hc-img" onClick={() => onOpen(h.id)} disabled={busy} aria-label={`See rooms at ${h.name}`}>
                    {h.photo ? <img {...cardPhoto(h.photo)} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <BedDouble size={36} />}
                  </button>
                  <div className="hc-body">
                    <div className="hc-top">
                      {h.type && h.type !== 'Hotels' && <span className="hc-place">{h.type.replace(/s$/, '')}</span>}
                      {h.chain && <span className="hc-place">{h.chain}</span>}
                      {onCompare && cmpOn && <CompareToggle on={compare.some((c) => c.id === h.id)} full={compare.length >= COMPARE_MAX}
                        onToggle={() => onCompare({ id: h.id, name: h.name, photo: h.photo, stars: h.stars, rating: h.rating, reviewCount: h.reviewCount, address: h.address, city: stay.city, type: h.type, chain: h.chain, amenities: h.amenities, lat: h.lat, lng: h.lng, price: h.from ? { total: h.from.total, currency: h.from.currency, nights } : null })} />}
                    </div>
                    <h3 className="hc-title"><button type="button" className="wr-name-btn" onClick={() => onOpen(h.id)} disabled={busy}>{h.name}</button>
                      {h.stars > 0 && <span className="wr-stars" aria-label={`${h.stars} stars`}>{Array.from({ length: Math.min(5, Math.round(h.stars)) }, (_, i) => <Star key={i} size={12} fill="currentColor" />)}</span>}
                    </h3>
                    {h.address && (
                      <p className="hc-hotels"><MapPin size={13} /> {h.address}
                        {h.lat && h.lng ? <a className="wr-map" href={`https://www.google.com/maps/search/?api=1&query=${h.lat},${h.lng}`} target="_blank" rel="noopener noreferrer">Map</a> : null}
                      </p>
                    )}
                    {h.rating > 0 && (
                      <p className="wr-score"><b>{h.rating.toFixed(1)}</b><span>{scoreWord(h.rating)}</span>{h.reviewCount > 0 && <small>{h.reviewCount.toLocaleString('en-IN')} reviews</small>}</p>
                    )}
                    {amen.length > 0 && <ul className="hc-inc wr-amen">{amen.map((a) => <li key={a} className="is-off">{a}</li>)}</ul>}
                    {of && (
                      <ul className="hc-inc">
                        {h.breakfastFrom ? <li><Coffee size={13} /> Breakfast {h.breakfastFrom === of.total ? 'included' : 'available'}</li> : null}
                        {h.freeCancelFrom ? <li><CheckCircle2 size={13} /> Free cancellation{h.freeCancelFrom === of.total ? '' : ' available'}</li> : <li className="is-off">Non-refundable</li>}
                      </ul>
                    )}
                  </div>
                  {!of ? (
                    <div className="hc-price wr-full">
                      <span className="wr-full-tag">No rooms for your dates</span>
                      <span className="hc-per">Try other dates, or see the stay</span>
                      <button type="button" className="hc-book is-ghost" onClick={() => onOpen(h.id)} disabled={busy}>See stay <ChevronRight size={14} /></button>
                    </div>
                  ) : (
                  <div className="hc-price">
                    <span className="hc-from">{wantBfast && h.breakfastFrom ? 'With breakfast' : wantRefund && h.freeCancelFrom ? 'Free cancellation' : 'Starts from'}</span>
                    <strong>{money(price / nights, of.currency)}</strong>
                    <span className="hc-per">per night</span>
                    <span className="hc-total">{money(price, of.currency)} for {plural(nights, 'night')}</span>
                    {of.payAtHotel > 0 && price === of.total && <span className="hc-per">+ {money(of.payAtHotel, of.currency)} taxes at the hotel</span>}
                    <button type="button" className="hc-book" onClick={() => onOpen(h.id)} disabled={busy}>See rooms <ChevronRight size={14} /></button>
                  </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
        {view === 'list' && shown.length > upTo && (
          <div ref={sentinel} className="hl-more">
            <button type="button" className="btn btn-outline" onClick={() => setUpTo((n) => n + BATCH * 2)} data-testid="world-show-more">Show more stays ({(shown.length - upTo).toLocaleString('en-IN')} more)</button>
          </div>
        )}
        {shown.length <= upTo && more && onMore && (
          <div className="hl-more">
            {moreError && <div className="form-error" role="alert">{moreError}</div>}
            <button type="button" className="btn btn-primary" onClick={onMore} disabled={moreBusy} data-testid="world-load-more">
              {moreBusy ? `Finding more stays in ${stay.city || 'this city'}…` : `Load more stays in ${stay.city || 'this city'}`}
            </button>
            <small>We check prices and free rooms for the next stays on the list. This can take up to 15 seconds.</small>
          </div>
        )}
      </div>
    </div>
  );
};
