import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BedDouble, CheckCircle2, Coffee, List, Map as MapIcon, MapPin, Search, SlidersHorizontal, Star, X, ChevronRight } from 'lucide-react';
import { HotelMap } from './HotelMap';
import { PriceDates } from './PriceDates';
import { CompareToggle, COMPARE_MAX, type CompareHotel } from './Compare';
import '../../styles/hotels-list.css';

/**
 * Worldwide hotel results (Nuitee, through /stay-api/world/search), laid out like the big hotel sites: filters on
 * the side with counts, sort on top, one wide card per hotel. Every filter works on what Nuitee sent for this
 * search (stars, guest score, meal plans, free cancellation, property type, amenities, brand); a filter with
 * nothing behind it is not shown.
 */

export interface WorldOffer { offerId: string; name: string; board: string; sleeps: number; rooms: number; total: number; currency: string; payAtHotel: number; refundable: boolean; freeCancelUntil: string | null }
export interface WorldHotelCard {
  id: string; name: string; address: string; stars: number; rating: number; reviewCount: number; photo: string;
  /** the cheapest room for the dates; missing when the hotel is listed but has no room free for them */
  from?: WorldOffer;
  lat?: number | null; lng?: number | null; type?: string; chain?: string; amenities?: string[];
  breakfastFrom?: number; freeCancelFrom?: number; payAtHotel?: boolean; roomCount?: number;
}
interface Stay { city?: string; checkIn?: string; nights: number; rooms: number; adults: number; children: number }

type SortBy = 'best' | 'price' | 'price_desc' | 'rating' | 'stars';
const SORTS: [SortBy, string][] = [['best', 'Popular'], ['price', 'Price: low to high'], ['price_desc', 'Price: high to low'], ['rating', 'Guest rating'], ['stars', 'Star rating']];
const SCORES: Array<[number, string]> = [[9, 'Exceptional: 9+'], [8, 'Excellent: 8+'], [7, 'Very good: 7+'], [6, 'Good: 6+']];
const INR_BANDS: Array<[number, number, string]> = [[0, 2000, 'Under ₹2,000'], [2000, 4000, '₹2,000 – ₹4,000'], [4000, 7000, '₹4,000 – ₹7,000'], [7000, 12000, '₹7,000 – ₹12,000'], [12000, Infinity, '₹12,000+']];
const TOP_AMENITIES = ['Free WiFi', 'Swimming pool', 'Free parking', 'Restaurant', 'Fitness centre', 'Spa', 'Airport shuttle', 'Bar'];
const scoreWord = (n: number) => (n >= 9 ? 'Exceptional' : n >= 8.5 ? 'Excellent' : n >= 8 ? 'Very good' : n >= 7 ? 'Good' : n >= 6 ? 'Pleasant' : 'Fair');
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const money = (n: number, currency: string) => {
  try { return new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: currency === 'INR' ? 0 : 2 }).format(n); } catch { return `${currency} ${n.toFixed(2)}`; }
};

interface Filters { name: string; band: string[]; stars: number[]; score: number; breakfast: boolean; freeCancel: boolean; payAtHotel: boolean; types: string[]; amenities: string[]; chains: string[] }
const EMPTY: Filters = { name: '', band: [], stars: [], score: 0, breakfast: false, freeCancel: false, payAtHotel: false, types: [], amenities: [], chains: [] };
type Key = keyof Filters;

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
  /** a day picked on the price-by-date strip */
  onDay?: (day: string) => void;
  childrenAges?: string;
}
/** cards drawn at a time: a big city can bring thousands of hotels */
const BATCH = 30;

export const WorldResults: React.FC<Props> = ({ stay, hotels, busy, onOpen, catalogue = 0, catalogueCapped, more, moreBusy, moreError, onMore, indicative, compare = [], onCompare, onDay, childrenAges = '' }) => {
  const [view, setView] = useState<'list' | 'map'>('list');
  const [f, setF] = useState<Filters>(EMPTY);
  const [sortBy, setSortBy] = useState<SortBy>('best');
  const [drawer, setDrawer] = useState(false);
  const [allAmen, setAllAmen] = useState(false);
  const [upTo, setUpTo] = useState(BATCH);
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
  /** the price we show: the cheapest room that matches the meal and cancellation filters (0 = no room for the dates) */
  const priceOf = (h: WorldHotelCard, x = f) => (!h.from ? 0 : x.breakfast && h.breakfastFrom ? h.breakfastFrom : x.freeCancel && h.freeCancelFrom ? h.freeCancelFrom : h.from.total);
  const [onlyFree, setOnlyFree] = useState(false);
  const withRooms = useMemo(() => hotels.filter((h) => h.from).length, [hotels]);
  const perNight = (h: WorldHotelCard, x = f) => priceOf(h, x) / nights;

  const pass = (h: WorldHotelCard, skip?: Key) => {
    if (skip !== 'name' && f.name && !`${h.name} ${h.address} ${h.chain || ''}`.toLowerCase().includes(f.name.trim().toLowerCase())) return false;
    if (onlyFree && !h.from) return false;
    if (skip !== 'band' && f.band.length && !h.from) return false;
    if (skip !== 'band' && f.band.length && !INR_BANDS.some(([lo, hi, l]) => f.band.includes(l) && perNight(h) >= lo && perNight(h) < hi)) return false;
    if (skip !== 'stars' && f.stars.length && !f.stars.includes(Math.min(5, Math.max(1, Math.round(h.stars)))) && !(f.stars.includes(0) && !h.stars)) return false;
    if (skip !== 'score' && f.score && h.rating < f.score) return false;
    if (skip !== 'breakfast' && f.breakfast && !h.breakfastFrom) return false;
    if (skip !== 'freeCancel' && f.freeCancel && !h.freeCancelFrom) return false;
    if (skip !== 'payAtHotel' && f.payAtHotel && !h.payAtHotel) return false;
    if (skip !== 'types' && f.types.length && !f.types.includes(h.type || '')) return false;
    if (skip !== 'amenities' && f.amenities.length && !f.amenities.every((a) => (h.amenities || []).includes(a))) return false;
    if (skip !== 'chains' && f.chains.length && !f.chains.includes(h.chain || '')) return false;
    return true;
  };
  const count = (skip: Key, test: (h: WorldHotelCard) => boolean) => hotels.filter((h) => pass(h, skip) && test(h)).length;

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
  }, [hotels, f, sortBy, onlyFree]);

  const tally = (pick: (h: WorldHotelCard) => string[]) => {
    const m = new Map<string, number>();
    hotels.forEach((h) => pick(h).forEach((v) => v && m.set(v, (m.get(v) || 0) + 1)));
    return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([v]) => v);
  };
  const types = useMemo(() => tally((h) => [h.type || '']), [hotels]);
  const amenities = useMemo(() => tally((h) => h.amenities || []).sort((a, b) => (TOP_AMENITIES.indexOf(a) + 1 || 99) - (TOP_AMENITIES.indexOf(b) + 1 || 99)), [hotels]);
  const chains = useMemo(() => tally((h) => [h.chain || '']).slice(0, 12), [hotels]);

  const toggle = <K extends 'band' | 'types' | 'amenities' | 'chains'>(k: K, v: string) => setF((x) => ({ ...x, [k]: x[k].includes(v) ? x[k].filter((y) => y !== v) : [...x[k], v] }));
  const toggleStar = (n: number) => setF((x) => ({ ...x, stars: x.stars.includes(n) ? x.stars.filter((y) => y !== n) : [...x.stars, n] }));
  const active = (onlyFree ? 1 : 0) + f.band.length + f.stars.length + f.types.length + f.amenities.length + f.chains.length + (f.score ? 1 : 0) + (f.breakfast ? 1 : 0) + (f.freeCancel ? 1 : 0) + (f.payAtHotel ? 1 : 0) + (f.name ? 1 : 0);

  const Box: React.FC<{ on: boolean; set: () => void; n: number; label: React.ReactNode; radio?: boolean }> = ({ on, set, n, label, radio }) => (
    <label className={`hl-chk ${n === 0 && !on ? 'is-zero' : ''}`}>
      <input type={radio ? 'radio' : 'checkbox'} name={radio ? 'wr-score' : undefined} checked={on} onChange={set} disabled={n === 0 && !on} />
      <span>{label}</span><em>{n}</em>
    </label>
  );

  const nb = count('breakfast', (h) => !!h.breakfastFrom);
  const nc = count('freeCancel', (h) => !!h.freeCancelFrom);
  const np = count('payAtHotel', (h) => !!h.payAtHotel);

  return (
    <div className="hl-layout wrl" data-testid="world-results-list">
      <aside className={`hl-filters ${drawer ? 'is-open' : ''}`} aria-label="Hotel filters">
        <div className="hl-fhead">
          <strong><SlidersHorizontal size={15} /> Filters</strong>
          {active > 0 && <button type="button" className="hl-link" onClick={() => { setF(EMPTY); setOnlyFree(false); }}>Clear all</button>}
          <button type="button" className="hl-fclose" onClick={() => setDrawer(false)} aria-label="Close filters"><X size={18} /></button>
        </div>
        <div className="hl-fblock">
          <div className="wr-name"><Search size={14} /><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Hotel name or area" aria-label="Search by hotel name or area" /></div>
        </div>
        {(nb > 0 || nc > 0 || np > 0 || withRooms < hotels.length) && (
          <div className="hl-fblock">
            <h4>Popular</h4>
            {withRooms < hotels.length && <Box on={onlyFree} set={() => setOnlyFree(!onlyFree)} n={withRooms} label="Rooms free for my dates" />}
            {nb > 0 && <Box on={f.breakfast} set={() => setF({ ...f, breakfast: !f.breakfast })} n={nb} label={<><Coffee size={13} /> Breakfast included</>} />}
            {nc > 0 && <Box on={f.freeCancel} set={() => setF({ ...f, freeCancel: !f.freeCancel })} n={nc} label="Free cancellation" />}
            {np > 0 && <Box on={f.payAtHotel} set={() => setF({ ...f, payAtHotel: !f.payAtHotel })} n={np} label="Pay at hotel" />}
          </div>
        )}
        {currency === 'INR' && (
          <div className="hl-fblock">
            <h4>Price <small>per night</small></h4>
            {INR_BANDS.map(([lo, hi, l]) => <Box key={l} on={f.band.includes(l)} set={() => toggle('band', l)} n={count('band', (h) => !!h.from && perNight(h) >= lo && perNight(h) < hi)} label={l} />)}
          </div>
        )}
        <div className="hl-fblock">
          <h4>Star rating</h4>
          {[5, 4, 3, 2, 1].map((n) => {
            const c = count('stars', (h) => Math.min(5, Math.max(1, Math.round(h.stars))) === n && h.stars > 0);
            return c || f.stars.includes(n) ? <Box key={n} on={f.stars.includes(n)} set={() => toggleStar(n)} n={c} label={<>{n} <Star size={12} fill="currentColor" className="wr-star" /></>} /> : null;
          })}
        </div>
        <div className="hl-fblock">
          <h4>Guest rating</h4>
          <Box radio on={!f.score} set={() => setF({ ...f, score: 0 })} n={count('score', () => true)} label="Any" />
          {SCORES.map(([n, l]) => <Box radio key={n} on={f.score === n} set={() => setF({ ...f, score: n })} n={count('score', (h) => h.rating >= n)} label={l} />)}
        </div>
        {types.length > 1 && (
          <div className="hl-fblock">
            <h4>Property type</h4>
            {types.map((t) => <Box key={t} on={f.types.includes(t)} set={() => toggle('types', t)} n={count('types', (h) => h.type === t)} label={t} />)}
          </div>
        )}
        {amenities.length > 0 && (
          <div className="hl-fblock">
            <h4>Amenities</h4>
            {(allAmen ? amenities : amenities.slice(0, 8)).map((a) => <Box key={a} on={f.amenities.includes(a)} set={() => toggle('amenities', a)} n={count('amenities', (h) => (h.amenities || []).includes(a))} label={a} />)}
            {amenities.length > 8 && <button type="button" className="hl-link" onClick={() => setAllAmen(!allAmen)}>{allAmen ? 'Show fewer' : `+ ${amenities.length - 8} more`}</button>}
          </div>
        )}
        {chains.length > 1 && (
          <div className="hl-fblock">
            <h4>Brands</h4>
            {chains.map((c) => <Box key={c} on={f.chains.includes(c)} set={() => toggle('chains', c)} n={count('chains', (h) => h.chain === c)} label={c} />)}
          </div>
        )}
        <button type="button" className="hl-fapply" onClick={() => setDrawer(false)}>Show {shown.length} hotels</button>
      </aside>

      <div className="hl-results">
        <div className="hl-bar">
          <span className="hl-count" aria-live="polite" data-testid="world-count"><b>{shown.length.toLocaleString('en-IN')}</b> {shown.length === 1 ? 'hotel' : 'hotels'}{stay.city ? ` in ${stay.city}` : ''} · {withRooms.toLocaleString('en-IN')} with rooms for your dates</span>
          <div className="hl-sort" role="radiogroup" aria-label="Sort by">
            <span>Sort</span>
            {SORTS.map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={sortBy === k} className={sortBy === k ? 'is-on' : ''} onClick={() => setSortBy(k)}>{l}</button>)}
          </div>
          <select className="hl-sort-m" aria-label="Sort by" value={sortBy} onChange={(e) => setSortBy(e.target.value as SortBy)}>
            {SORTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <div className="wb-view" role="group" aria-label="View">
            <button type="button" className={view === 'list' ? 'on' : ''} onClick={() => setView('list')}><List size={14} /> List</button>
            <button type="button" className={view === 'map' ? 'on' : ''} onClick={() => setView('map')} data-testid="wr-map-btn"><MapIcon size={14} /> Map</button>
          </div>
          <button type="button" className="hl-ftoggle" onClick={() => setDrawer(true)}><SlidersHorizontal size={15} /> Filters{active ? ` (${active})` : ''}</button>
        </div>
        {onDay && stay.checkIn && withRooms > 0 && (
          <PriceDates mode="list" hotelIds={hotels.filter((h) => h.from).slice(0, 30).map((h) => h.id)} checkIn={stay.checkIn} nights={nights} rooms={String(stay.rooms)} adults={String(stay.adults)} childrenAges={childrenAges} onPick={onDay} />
        )}
        <p className="hl-note">{plural(nights, 'night')} · {plural(stay.rooms, 'room')} · {plural(stay.adults, 'adult')}{stay.children ? `, ${plural(stay.children, 'child', 'children')}` : ''}. {indicative ? 'Prices are a guide from our hotel partner (our team confirms the final price before you pay) and include taxes unless shown as payable at the hotel.' : 'Prices are live from our hotel partner and include taxes unless shown as payable at the hotel.'}
          {catalogue > 0 && <> Our hotel partner lists {Math.max(catalogue, hotels.length).toLocaleString('en-IN')}{catalogueCapped ? '+' : ''} hotels in {stay.city || 'this city'}{more ? '; load more below to price the rest' : ''}.</>}</p>

        {view === 'map' && shown.length > 0 ? (
          <div className="wb-mapbox">
            <HotelMap pins={shown.filter((h) => h.lat && h.lng).slice(0, 400).map((h) => ({ id: h.id, lat: h.lat as number, lng: h.lng as number, label: h.from ? money(priceOf(h) / nights, h.from.currency) : 'No rooms', title: h.name, sub: h.rating ? `${h.rating.toFixed(1)} ${scoreWord(h.rating)} · ${h.reviewCount.toLocaleString('en-IN')} reviews` : h.address, photo: h.photo }))} onOpen={onOpen} />
            <small className="wb-mapnote">{Math.min(400, shown.filter((h) => h.lat && h.lng).length).toLocaleString('en-IN')} hotels on the map, with these filters. Tap a pin to see the hotel.</small>
          </div>
        ) : shown.length === 0 ? (
          <div className="hl-empty">
            <h3>No hotel matches these filters</h3>
            <p>Remove a filter to see more hotels.</p>
            <button type="button" className="btn btn-primary" onClick={() => { setF(EMPTY); setOnlyFree(false); }}>Clear filters</button>
          </div>
        ) : (
          <div className="hl-list">
            {shown.slice(0, upTo).map((h) => {
              const price = priceOf(h);
              const amen = (h.amenities || []).filter((a) => TOP_AMENITIES.includes(a)).slice(0, 4);
              const o = h.from;
              return (
                <article className={`hc wr-card${o ? '' : ' is-full'}`} key={h.id} data-testid="world-hotel-card">
                  <button type="button" className="hc-img" onClick={() => onOpen(h.id)} disabled={busy} aria-label={`See rooms at ${h.name}`}>
                    {h.photo ? <img src={h.photo} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <BedDouble size={36} />}
                  </button>
                  <div className="hc-body">
                    <div className="hc-top">
                      {h.type && h.type !== 'Hotels' && <span className="hc-place">{h.type.replace(/s$/, '')}</span>}
                      {h.chain && <span className="hc-place">{h.chain}</span>}
                      {onCompare && <CompareToggle on={compare.some((c) => c.id === h.id)} full={compare.length >= COMPARE_MAX}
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
                    {o && (
                      <ul className="hc-inc">
                        {h.breakfastFrom ? <li><Coffee size={13} /> Breakfast {h.breakfastFrom === o.total ? 'included' : 'available'}</li> : null}
                        {h.freeCancelFrom ? <li><CheckCircle2 size={13} /> Free cancellation{h.freeCancelFrom === o.total ? '' : ' available'}</li> : <li className="is-off">Non-refundable</li>}
                      </ul>
                    )}
                  </div>
                  {!o ? (
                    <div className="hc-price wr-full">
                      <span className="wr-full-tag">No rooms for your dates</span>
                      <span className="hc-per">Try other dates, or see the hotel</span>
                      <button type="button" className="hc-book is-ghost" onClick={() => onOpen(h.id)} disabled={busy}>See hotel <ChevronRight size={14} /></button>
                    </div>
                  ) : (
                  <div className="hc-price">
                    <span className="hc-from">{f.breakfast && h.breakfastFrom ? 'With breakfast' : f.freeCancel && h.freeCancelFrom ? 'Free cancellation' : 'Starts from'}</span>
                    <strong>{money(price / nights, o.currency)}</strong>
                    <span className="hc-per">per night</span>
                    <span className="hc-total">{money(price, o.currency)} for {plural(nights, 'night')}</span>
                    {o.payAtHotel > 0 && price === o.total && <span className="hc-per">+ {money(o.payAtHotel, o.currency)} taxes at the hotel</span>}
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
            <button type="button" className="btn btn-outline" onClick={() => setUpTo((n) => n + BATCH * 2)} data-testid="world-show-more">Show more hotels ({(shown.length - upTo).toLocaleString('en-IN')} more)</button>
          </div>
        )}
        {shown.length <= upTo && more && onMore && (
          <div className="hl-more">
            {moreError && <div className="form-error" role="alert">{moreError}</div>}
            <button type="button" className="btn btn-primary" onClick={onMore} disabled={moreBusy} data-testid="world-load-more">
              {moreBusy ? `Finding more hotels in ${stay.city || 'this city'}…` : `Load more hotels in ${stay.city || 'this city'}`}
            </button>
            <small>We check prices and free rooms for the next hotels on the list. This can take up to 15 seconds.</small>
          </div>
        )}
      </div>
    </div>
  );
};
