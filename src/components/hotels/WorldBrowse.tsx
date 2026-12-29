import { cardPhoto } from '../../utils/hotelPhoto';
import React, { useEffect, useRef, useState } from 'react';
import { BedDouble, ChevronLeft, ChevronRight, List, Map as MapIcon, MapPin, Search, SlidersHorizontal, Star, X } from 'lucide-react';
import { stayApi } from '../../services/cabApi';
import { HotelMap } from './HotelMap';
import { CompareToggle, COMPARE_MAX, type CompareHotel } from './Compare';
import { CityPanel, CountryGrid } from './WhereExplorer';
import '../../styles/hotels-list.css';

/**
 * Every hotel our partner lists (Nuitee, /stay-api/world/browse): a country at a time, filtered by the partner
 * itself (city or area, name or brand, stars, guest rating, reviews, property type, amenities), 30 to a page with
 * the true total. Each page then asks the partner for that page's prices on the visitor's dates.
 */

interface BrowseHotel { id: string; name: string; address: string; city: string; stars: number; rating: number; reviewCount: number; photo: string; type: string; chain: string; amenities: string[]; lat: number | null; lng: number | null; country?: string }
interface BrowsePage { country: string; city: string; hotels: BrowseHotel[]; total: number; page: number; perPage: number; pages: number; countries?: number; sorted?: number; sortedFrom?: number; options: { types: string[]; amenities: string[] } }
interface Price { total: number; currency: string; refundable: boolean; board: string; breakfast: boolean }

export interface BrowseFilters { cc: string; city: string; exact: boolean; sort: '' | 'rating' | 'reviews'; name: string; stars: number[]; rating: number; reviews: number; types: string[]; amenities: string[]; page: number }

const TYPES = ['Hotels', 'Resorts', 'Apartments', 'Villas & holiday homes', 'Homestays & guest houses', 'Hostels', 'B&Bs & inns', 'Heritage & palaces', 'Lodges & camps', 'Houseboats', 'Motels'];
const AMENITIES = ['Free WiFi', 'Swimming pool', 'Free parking', 'Restaurant', 'Fitness centre', 'Spa', 'Airport shuttle', 'Bar', 'Room service', 'Air conditioning', '24-hour front desk', 'Family rooms', 'Wheelchair accessible', 'Pets allowed', 'Kitchen'];
const SCORES: Array<[number, string]> = [[9, 'Exceptional: 9+'], [8, 'Excellent: 8+'], [7, 'Very good: 7+'], [6, 'Good: 6+']];
const REVIEWS: Array<[number, string]> = [[100, '100+ reviews'], [500, '500+ reviews'], [1000, '1,000+ reviews']];
const scoreWord = (n: number) => (n >= 9 ? 'Exceptional' : n >= 8.5 ? 'Excellent' : n >= 8 ? 'Very good' : n >= 7 ? 'Good' : n >= 6 ? 'Pleasant' : 'Fair');
const inr = (n: number) => n.toLocaleString('en-IN');
const money = (n: number, currency: string) => {
  try { return new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: currency === 'INR' ? 0 : 2 }).format(n); } catch { return `${currency} ${n.toFixed(2)}`; }
};

/** the browse filters kept in the address, so the back button and a shared link bring the same list */
export function browseFromUrl(q: URLSearchParams, fallbackCountry: string): BrowseFilters {
  const listOf = (k: string) => (q.get(k) || '').split('|').map((x) => x.trim()).filter(Boolean);
  return {
    cc: /^(ALL|[A-Za-z]{2})$/.test(q.get('cc') || '') ? (q.get('cc') as string).toUpperCase() : fallbackCountry,
    city: (q.get('area') || '').slice(0, 80),
    exact: q.get('ex') === '1',
    sort: q.get('sort') === 'rating' || q.get('sort') === 'reviews' ? (q.get('sort') as 'rating' | 'reviews') : '',
    name: (q.get('name') || '').slice(0, 60),
    stars: (q.get('stars') || '').split(',').map(Number).filter((n) => n >= 1 && n <= 5),
    rating: Number(q.get('score')) || 0,
    reviews: Number(q.get('reviews')) || 0,
    types: listOf('types').filter((t) => TYPES.includes(t)),
    amenities: listOf('amen').filter((a) => AMENITIES.includes(a)),
    page: Math.max(0, (Number(q.get('pg')) || 1) - 1)
  };
}
function toUrl(f: BrowseFilters) {
  const q = new URLSearchParams(window.location.search);
  ['city', 'q', 'country', 'pid', 'cc', 'area', 'ex', 'sort', 'name', 'stars', 'score', 'reviews', 'types', 'amen', 'pg'].forEach((k) => q.delete(k));
  q.set('all', '1');
  q.set('cc', f.cc);
  if (f.city) q.set('area', f.city);
  if (f.city && f.exact) q.set('ex', '1');
  if (f.sort) q.set('sort', f.sort);
  if (f.name) q.set('name', f.name);
  if (f.stars.length) q.set('stars', f.stars.join(','));
  if (f.rating) q.set('score', String(f.rating));
  if (f.reviews) q.set('reviews', String(f.reviews));
  if (f.types.length) q.set('types', f.types.join('|'));
  if (f.amenities.length) q.set('amen', f.amenities.join('|'));
  if (f.page) q.set('pg', String(f.page + 1));
  window.history.replaceState(null, '', `${window.location.pathname}?${q}`);
}

interface Props {
  countries: { code: string; name: string }[];
  byCountry: Record<string, number>;
  worldTotal: number;
  initial: BrowseFilters;
  /** the dates and guests in the search bar, for the prices */
  stay: { check_in: string; check_out: string; rooms: string; adults: string; children_ages: string };
  nights: number;
  busy: boolean;
  onOpen: (id: string) => void;
  /** a day picked on the price-by-date strip: the stay moves to it */
  onDay?: (day: string) => void;
  /** the hotels on show: the search bar's calendar prices each day for them */
  onIds?: (ids: string[]) => void;
  compare: CompareHotel[];
  onCompare: (h: CompareHotel) => void;
}

export const WorldBrowse: React.FC<Props> = ({ countries, byCountry, worldTotal, initial, stay, nights, busy, onOpen, onIds, compare, onCompare }) => {
  const [view, setView] = useState<'list' | 'map'>('list');
  const [f, setF] = useState<BrowseFilters>(initial);
  const [cityText, setCityText] = useState(initial.city);
  const [nameText, setNameText] = useState(initial.name);
  const [data, setData] = useState<BrowsePage | null>(null);
  const idsKey = data ? data.hotels.slice(0, 30).map((h) => h.id).join(',') : '';
  useEffect(() => { onIds?.(idsKey ? idsKey.split(',') : []); }, [idsKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [prices, setPrices] = useState<Record<string, Price> | null>(null);
  const [pricing, setPricing] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [allAmen, setAllAmen] = useState(false);
  const [jump, setJump] = useState('');
  const seq = useRef(0);
  const top = useRef<HTMLDivElement>(null);

  // a change to a filter starts again at page 1
  const change = (x: Partial<BrowseFilters>) => setF((o) => ({ ...o, ...x, page: 'page' in x ? (x.page as number) : 0 }));
  // typing in the city or name boxes searches once the visitor stops typing
  useEffect(() => {
    const t = setTimeout(() => { if (cityText.trim() !== f.city || nameText.trim() !== f.name) change({ city: cityText.trim(), exact: cityText.trim() === f.city && f.exact, name: nameText.trim() }); }, 700);
    return () => clearTimeout(t);
  }, [cityText, nameText]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    toUrl(f);
    const n = ++seq.current;
    setLoading(true);
    setError('');
    const q = new URLSearchParams({ country: f.cc, page: String(f.page) });
    if (f.cc === 'ALL') { /* the filters are per country */ } else if (f.city) { q.set('city', f.city); if (f.exact) q.set('exact', '1'); }
    if (f.cc !== 'ALL' && f.sort) q.set('sort', f.sort);
    if (f.cc !== 'ALL') {
      if (f.name) q.set('name', f.name);
      if (f.stars.length) q.set('stars', f.stars.join(','));
      if (f.rating) q.set('rating', String(f.rating));
      if (f.reviews) q.set('reviews', String(f.reviews));
      if (f.types.length) q.set('types', f.types.join('|'));
      if (f.amenities.length) q.set('amenities', f.amenities.join('|'));
    }
    stayApi<BrowsePage>(`/world/browse?${q}`)
      .then((r) => { if (n === seq.current) { setData(r); setPrices(null); } })
      .catch((e) => { if (n === seq.current) setError(e instanceof Error ? e.message : 'Hotels could not load. Please try again.'); })
      .finally(() => { if (n === seq.current) setLoading(false); });
  }, [f]);

  // the prices of the hotels on this page, for the dates in the bar
  const stayKey = `${stay.check_in}|${stay.check_out}|${stay.rooms}|${stay.adults}|${stay.children_ages}`;
  useEffect(() => {
    if (!data?.hotels.length || !stay.check_in || !stay.check_out) return;
    const n = seq.current;
    setPricing(true);
    stayApi<{ prices: Record<string, Price> }>('/world/browse-prices', { hotel_ids: data.hotels.map((h) => h.id).join(','), ...stay })
      .then((r) => { if (n === seq.current) setPrices(r.prices); })
      .catch(() => { if (n === seq.current) setPrices({}); })
      .finally(() => { if (n === seq.current) setPricing(false); });
  }, [data, stayKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    document.documentElement.classList.toggle('hl-filters-open', drawer);
    return () => document.documentElement.classList.remove('hl-filters-open');
  }, [drawer]);

  const goPage = (p: number) => {
    change({ page: p });
    top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const toggle = (k: 'types' | 'amenities', v: string) => change({ [k]: f[k].includes(v) ? f[k].filter((y) => y !== v) : [...f[k], v] });
  const toggleStar = (n: number) => change({ stars: f.stars.includes(n) ? f.stars.filter((y) => y !== n) : [...f.stars, n].sort() });
  const clearAll = () => { setCityText(''); setNameText(''); change({ city: '', exact: false, name: '', stars: [], rating: 0, reviews: 0, types: [], amenities: [] }); };

  const all = f.cc === 'ALL';
  const nameOf = (cc: string) => countries.find((c) => c.code === cc)?.name || cc;
  const countryName = all ? 'the world' : nameOf(f.cc);

  const sorted = [...countries].filter((c) => (byCountry[c.code] ?? 1) > 0).sort((a, b) => a.name.localeCompare(b.name));
  const chips: Array<[string, () => void]> = all ? [] : [
    ...(f.city ? [[`In ${f.city}`, () => { setCityText(''); change({ city: '', exact: false }); }] as [string, () => void]] : []),
    ...(f.name ? [[`“${f.name}”`, () => { setNameText(''); change({ name: '' }); }] as [string, () => void]] : []),
    ...f.stars.map((n) => [`${n} star`, () => toggleStar(n)] as [string, () => void]),
    ...(f.rating ? [[`Guest rating ${f.rating}+`, () => change({ rating: 0 })] as [string, () => void]] : []),
    ...(f.reviews ? [[`${inr(f.reviews)}+ reviews`, () => change({ reviews: 0 })] as [string, () => void]] : []),
    ...f.types.map((t) => [t, () => toggle('types', t)] as [string, () => void]),
    ...f.amenities.map((a) => [a, () => toggle('amenities', a)] as [string, () => void])
  ];

  const Box: React.FC<{ on: boolean; set: () => void; label: React.ReactNode; radio?: string }> = ({ on, set, label, radio }) => (
    <label className="hl-chk">
      <input type={radio ? 'radio' : 'checkbox'} name={radio} checked={on} onChange={set} />
      <span>{label}</span>
    </label>
  );

  const pages = data?.pages || 1;
  const nums = (() => {
    const out: number[] = [];
    for (let p = Math.max(0, f.page - 2); p <= Math.min(pages - 1, f.page + 2); p++) out.push(p);
    return out;
  })();

  return (
    <div ref={top} className="hl-layout wb" data-testid="world-browse">
      <aside className={`hl-filters ${drawer ? 'is-open' : ''}`} aria-label="Hotel filters">
        <div className="hl-fhead">
          <h3>Filters</h3>
          {chips.length > 0 && <button type="button" className="hl-link" onClick={clearAll}>Clear all</button>}
          <button type="button" className="hl-fclose" onClick={() => setDrawer(false)} aria-label="Close filters"><X size={18} /></button>
        </div>
        <div className="hl-fblock">
          <h4>Country</h4>
          <select className="form-control wb-country" value={f.cc} onChange={(e) => { setCityText(''); change({ cc: e.target.value, city: '' }); }} aria-label="Country" data-testid="wb-country">
            <option value="ALL">Worldwide{worldTotal ? ` · ${inr(worldTotal)}` : ''}</option>
            {sorted.map((c) => <option key={c.code} value={c.code}>{c.name}{byCountry[c.code] ? ` · ${inr(byCountry[c.code])}` : ''}</option>)}
          </select>
        </div>
        {all && <p className="wb-hint wb-pick">Showing every hotel, country by country. Choose a country to filter by city, stars, guest rating, type and amenities.</p>}
        <fieldset className="wb-set" disabled={all}>
        <div className="hl-fblock">
          <h4>City or area</h4>
          <div className="wr-name"><MapPin size={14} /><input value={cityText} onChange={(e) => setCityText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') change({ city: cityText.trim(), exact: false }); }} placeholder={`Anywhere in ${countryName}`} aria-label="City or area" data-testid="wb-city" /></div>
        </div>
        <div className="hl-fblock">
          <h4>Hotel name or brand</h4>
          <div className="wr-name"><Search size={14} /><input value={nameText} onChange={(e) => setNameText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') change({ name: nameText.trim() }); }} placeholder="e.g. Taj, Marriott" aria-label="Hotel name or brand" data-testid="wb-name" /></div>
        </div>
        <div className="hl-fblock">
          <h4>Star rating</h4>
          {[5, 4, 3, 2, 1].map((n) => <Box key={n} on={f.stars.includes(n)} set={() => toggleStar(n)} label={<>{n} <Star size={12} fill="currentColor" className="wr-star" /></>} />)}
        </div>
        <div className="hl-fblock">
          <h4>Guest rating</h4>
          <Box radio="wb-score" on={!f.rating} set={() => change({ rating: 0 })} label="Any" />
          {SCORES.map(([n, l]) => <Box radio="wb-score" key={n} on={f.rating === n} set={() => change({ rating: n })} label={l} />)}
        </div>
        <div className="hl-fblock">
          <h4>Reviews</h4>
          <Box radio="wb-reviews" on={!f.reviews} set={() => change({ reviews: 0 })} label="Any" />
          {REVIEWS.map(([n, l]) => <Box radio="wb-reviews" key={n} on={f.reviews === n} set={() => change({ reviews: n })} label={l} />)}
        </div>
        <div className="hl-fblock">
          <h4>Property type</h4>
          {TYPES.map((t) => <Box key={t} on={f.types.includes(t)} set={() => toggle('types', t)} label={t} />)}
        </div>
        <div className="hl-fblock">
          <h4>Amenities</h4>
          {(allAmen ? AMENITIES : AMENITIES.slice(0, 8)).map((a) => <Box key={a} on={f.amenities.includes(a)} set={() => toggle('amenities', a)} label={a} />)}
          <button type="button" className="hl-link" onClick={() => setAllAmen(!allAmen)}>{allAmen ? 'Show fewer' : `+ ${AMENITIES.length - 8} more`}</button>
          {f.amenities.length > 1 && <small className="wb-hint">Hotels with any of these</small>}
        </div>
        </fieldset>
        <button type="button" className="hl-fapply" onClick={() => setDrawer(false)}>Show {data ? inr(data.total) : ''} hotels</button>
      </aside>

      <div className="hl-results">
        <div className="hl-bar">
          <span className="hl-count" aria-live="polite" data-testid="wb-count">
            {data ? <><b>{inr(data.total)}</b> {data.total === 1 ? 'hotel' : 'hotels'} {all ? `worldwide, in ${data.countries || ''} countries` : `in ${data.city ? `${data.city}, ` : ''}${nameOf(data.country)}`}</> : 'Finding hotels…'}
            {!all && !chips.length && worldTotal > 0 && <small className="wb-of"> of {inr(worldTotal)} worldwide</small>}
          </span>
          {all ? <span className="wb-sortnote">{data?.hotels[0]?.country ? `Now showing ${nameOf(data.hotels[0].country)}` : ''}</span> : (
            <label className="wb-sort"><span>Sort</span>
              <select value={f.sort} onChange={(e) => change({ sort: e.target.value as BrowseFilters['sort'] })} aria-label="Sort by" data-testid="wb-sort">
                <option value="">Popular</option>
                <option value="rating">Guest rating: high to low</option>
                <option value="reviews">Most reviewed</option>
              </select>
            </label>
          )}
          <div className="wb-view" role="group" aria-label="View">
            <button type="button" className={view === 'list' ? 'on' : ''} onClick={() => setView('list')}><List size={14} /> List</button>
            <button type="button" className={view === 'map' ? 'on' : ''} onClick={() => setView('map')} data-testid="wb-map-btn"><MapIcon size={14} /> Map</button>
          </div>
          <button type="button" className="hl-ftoggle" onClick={() => setDrawer(true)}><SlidersHorizontal size={15} /> Filters{chips.length ? ` (${chips.length})` : ''}</button>
        </div>
        {chips.length > 0 && (
          <div className="wb-chips">
            {chips.map(([l, off]) => <button key={l} type="button" onClick={off}>{l} <X size={12} /></button>)}
            <button type="button" className="wb-clear" onClick={clearAll}>Clear all</button>
          </div>
        )}
        {all && worldTotal > 0 && <CountryGrid countries={countries} byCountry={byCountry} total={worldTotal} onPick={(cc) => { setCityText(''); change({ cc, city: '', exact: false }); }} />}
        {!all && !f.city && <CityPanel country={f.cc} countryName={countryName} onPick={(c) => { setCityText(c); change({ city: c, exact: true }); top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} />}
        {!all && f.city && <button type="button" className="wb-back" onClick={() => { setCityText(''); change({ city: '', exact: false }); }}><ChevronLeft size={15} /> All places in {countryName}</button>}
        {data && f.sort && !all && (
          <p className="wb-sortinfo">{data.sortedFrom ? `Sorted by ${f.sort === 'rating' ? 'guest rating' : 'number of reviews'}: the ${inr(data.sorted || 0)} hotels ${f.sort === 'rating' ? `rated ${data.sortedFrom}+` : `with ${inr(data.sortedFrom)}+ reviews`}. Choose a city to sort every hotel.` : `Sorted by ${f.sort === 'rating' ? 'guest rating (hotels with 10 or more reviews first)' : 'number of reviews'}: all ${inr(data.sorted || 0)} hotels.`}</p>
        )}
        {/* price by date: inside the calendar of the search bar above (no strip here) */}
        <p className="hl-note">{nights > 0 ? `Prices are for ${nights} ${nights === 1 ? 'night' : 'nights'} on your dates in the search bar above, from our hotel partner, and are a guide until our team confirms them.` : 'Choose dates above to see prices.'}</p>
        {error && <div className="form-error" role="alert">{error} <button type="button" className="hl-link" onClick={() => setF({ ...f })}>Try again</button></div>}
        {loading && !data && <div className="wh-skel" aria-label="Finding hotels">{Array.from({ length: 4 }, (_, n) => <div key={n} />)}</div>}

        {data && data.hotels.length === 0 && !loading && (
          <div className="hl-empty">
            <h3>No hotel matches these filters</h3>
            <p>Remove a filter, or try another city or country.</p>
            <button type="button" className="btn btn-primary" onClick={clearAll}>Clear filters</button>
          </div>
        )}
        {data && data.hotels.length > 0 && view === 'map' && (
          <div className="wb-mapbox">
            <HotelMap pins={data.hotels.filter((h) => h.lat && h.lng).map((h) => {
              const p = prices?.[h.id];
              return { id: h.id, lat: h.lat as number, lng: h.lng as number, label: p ? money(p.total / Math.max(1, nights), p.currency) : h.rating ? `★ ${h.rating.toFixed(1)}` : h.name.slice(0, 14), title: h.name, sub: [h.city, h.rating ? `${h.rating.toFixed(1)} · ${inr(h.reviewCount)} reviews` : ''].filter(Boolean).join(' · '), photo: h.photo };
            })} onOpen={onOpen} />
            <small className="wb-mapnote">The {data.hotels.length} hotels on this page. Tap a pin to see the hotel.</small>
          </div>
        )}
        {data && data.hotels.length > 0 && view === 'list' && (
          <div className={`hl-list${loading ? ' wb-loading' : ''}`}>
            {data.hotels.map((h) => {
              const p = prices?.[h.id];
              const amen = h.amenities.slice(0, 4);
              return (
                <article className={`hc wr-card${prices && !p ? ' is-full' : ''}`} key={h.id} data-testid="wb-card">
                  <button type="button" className="hc-img" onClick={() => onOpen(h.id)} disabled={busy} aria-label={`See rooms at ${h.name}`}>
                    {h.photo ? <img {...cardPhoto(h.photo)} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <BedDouble size={36} />}
                  </button>
                  <div className="hc-body">
                    <div className="hc-top">
                      {h.type && h.type !== 'Hotels' && <span className="hc-place">{h.type.replace(/s$/, '')}</span>}
                      {h.chain && <span className="hc-place">{h.chain}</span>}
                      <CompareToggle on={compare.some((c) => c.id === h.id)} full={compare.length >= COMPARE_MAX}
                        onToggle={() => onCompare({ ...h, price: p ? { total: p.total, currency: p.currency, nights: Math.max(1, nights) } : null })} />
                    </div>
                    <h3 className="hc-title"><button type="button" className="wr-name-btn" onClick={() => onOpen(h.id)} disabled={busy}>{h.name}</button>
                      {h.stars > 0 && <span className="wr-stars" aria-label={`${h.stars} stars`}>{Array.from({ length: Math.min(5, Math.round(h.stars)) }, (_, i) => <Star key={i} size={12} fill="currentColor" />)}</span>}
                    </h3>
                    <p className="hc-hotels"><MapPin size={13} /> {[h.address, h.city, all && h.country ? nameOf(h.country) : ''].filter(Boolean).join(', ')}
                      {h.lat && h.lng ? <a className="wr-map" href={`https://www.google.com/maps/search/?api=1&query=${h.lat},${h.lng}`} target="_blank" rel="noopener noreferrer">Map</a> : null}
                    </p>
                    {h.rating > 0 && <p className="wr-score"><b>{h.rating.toFixed(1)}</b><span>{scoreWord(h.rating)}</span>{h.reviewCount > 0 && <small>{inr(h.reviewCount)} reviews</small>}</p>}
                    {amen.length > 0 && <ul className="hc-inc wr-amen">{amen.map((a) => <li key={a} className="is-off">{a}</li>)}</ul>}
                    {p && (
                      <ul className="hc-inc">
                        {p.breakfast && <li>Breakfast available</li>}
                        {p.refundable ? <li>Free cancellation available</li> : <li className="is-off">Non-refundable</li>}
                      </ul>
                    )}
                  </div>
                  {p ? (
                    <div className="hc-price">
                      <span className="hc-from">Starts from</span>
                      <strong>{money(p.total / Math.max(1, nights), p.currency)}</strong>
                      <span className="hc-per">per night</span>
                      <span className="hc-total">{money(p.total, p.currency)} for {nights} {nights === 1 ? 'night' : 'nights'}</span>
                      <button type="button" className="hc-book" onClick={() => onOpen(h.id)} disabled={busy}>See rooms <ChevronRight size={14} /></button>
                    </div>
                  ) : (
                    <div className="hc-price wr-full">
                      {pricing || !prices ? <span className="hc-per wb-pricing">Checking prices…</span> : <><span className="wr-full-tag">No rooms for your dates</span><span className="hc-per">Try other dates, or see the hotel</span></>}
                      <button type="button" className="hc-book is-ghost" onClick={() => onOpen(h.id)} disabled={busy}>See hotel <ChevronRight size={14} /></button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {data && pages > 1 && (
          <nav className="wb-pages" aria-label="Pages" data-testid="wb-pages">
            <button type="button" disabled={f.page === 0 || loading} onClick={() => goPage(f.page - 1)}><ChevronLeft size={15} /> Previous</button>
            {nums[0]! > 0 && <><button type="button" onClick={() => goPage(0)}>1</button>{nums[0]! > 1 && <span>…</span>}</>}
            {nums.map((p) => <button key={p} type="button" className={p === f.page ? 'on' : ''} aria-current={p === f.page ? 'page' : undefined} disabled={loading} onClick={() => goPage(p)}>{inr(p + 1)}</button>)}
            {nums[nums.length - 1]! < pages - 1 && <><span>…</span><button type="button" onClick={() => goPage(pages - 1)}>{inr(pages)}</button></>}
            <button type="button" disabled={f.page >= pages - 1 || loading} onClick={() => goPage(f.page + 1)}>Next <ChevronRight size={15} /></button>
            <form className="wb-jump" onSubmit={(e) => { e.preventDefault(); const n = Math.round(Number(jump)); if (n >= 1 && n <= pages) { goPage(n - 1); setJump(''); } }}>
              <small>Page {inr(f.page + 1)} of {inr(pages)}</small>
              <input type="number" min={1} max={pages} value={jump} onChange={(e) => setJump(e.target.value)} placeholder="Page" aria-label="Go to page" data-testid="wb-jump" />
              <button type="submit" disabled={!jump}>Go</button>
            </form>
          </nav>
        )}
      </div>
    </div>
  );
};
