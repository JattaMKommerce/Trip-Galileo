import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Lock, MapPin, Printer, Search, XCircle } from 'lucide-react';
import { PageHero } from '../components/site/PageHero';
import { navigate, usePageTitle } from '../router';
import { useSite } from '../context/SiteContext';
import { stayApi, CabApiError as ApiError, type Fields } from '../services/cabApi';
import { WorldResults, type WorldHotelCard } from '../components/hotels/WorldResults';
import { WorldBrowse, browseFromUrl } from '../components/hotels/WorldBrowse';
import { WorldHotelDetail, type DetailOffer, type DetailView } from '../components/hotels/WorldHotelDetail';
import { BookingProgress, IndicativeNote, PayLaterNote, StatusChips } from '../components/booking/PayPending';

/**
 * Hotels worldwide (Nuitee, through TripGalileo_Platform /stay-api/world): search a city anywhere, see a
 * hotel's rooms, fill in the guest, pay in Nuitee's secure payment box, and the booking is confirmed.
 * Prices, the hold and the booking are all decided on the server; this page only shows them.
 */

/** canBook: false while only looking is open (NUITEE_SHOWCASE): the visitor asks us to book instead */
export interface WorldOptions { on: boolean; canBook?: boolean; sandbox: boolean; /** every visitor, sandbox prices: our team confirms the price */ indicative?: boolean; currency: string; /** false: no payment gateway yet, the booking is submitted with payment pending */ payNow?: boolean }
type Offer = DetailOffer;
type HotelCard = WorldHotelCard;
interface StayInfo { checkIn: string; checkOut: string; nights: number; rooms: number; adults: number; children: number; city?: string; country?: string }
/** /world/search: one page of priced hotels; catalogue = hotels listed in the city (read up to a cap) */
interface SearchResult { stay: StayInfo; hotels: HotelCard[]; unpriced?: HotelCard[]; notShown?: number; page?: number; more?: boolean; catalogue?: number; catalogueCapped?: boolean; lastAdded?: number }
type HotelView = DetailView & { stay: StayInfo };
/** a suggestion while typing where to: Nuitee's places (cities, areas, sights, hotels) with their country */
interface Place { id: string; name: string; address: string; kind: 'city' | 'area' | 'landmark' | 'hotel'; country: string }
const KIND: Record<Place['kind'], string> = { city: 'City', area: 'Area', landmark: 'Sight', hotel: 'Hotel' };
/** priced hotels first, then the city's other listed hotels (no room for the dates) */
const withListed = (r: SearchResult): SearchResult => {
  const have = new Set(r.hotels.map((h) => h.id));
  return { ...r, hotels: [...r.hotels, ...(r.unpriced || []).filter((h) => !have.has(h.id))] };
};

/** occasions, as the big hotel sites group them: each a few real destinations (searched live when chosen) */
const OCCASIONS: Array<[string, Array<[string, string]>]> = [
  ['Popular', [['Goa', 'IN'], ['Dubai', 'AE'], ['Bali', 'ID'], ['Jaipur', 'IN'], ['Singapore', 'SG'], ['Manali', 'IN'], ['Bangkok', 'TH'], ['Paris', 'FR'], ['Mumbai', 'IN'], ['London', 'GB'], ['New York', 'US'], ['Maldives', 'MV']]],
  ['Beach', [['Goa', 'IN'], ['Andaman and Nicobar Islands', 'IN'], ['Varkala', 'IN'], ['Puducherry', 'IN'], ['Gokarna', 'IN'], ['Bali', 'ID'], ['Phuket', 'TH'], ['Maldives', 'MV'], ['Mauritius', 'MU'], ['Boracay', 'PH']]],
  ['Hills & snow', [['Manali', 'IN'], ['Shimla', 'IN'], ['Munnar', 'IN'], ['Darjeeling', 'IN'], ['Gangtok', 'IN'], ['Ooty', 'IN'], ['Srinagar', 'IN'], ['Mussoorie', 'IN'], ['Interlaken', 'CH'], ['Zermatt', 'CH']]],
  ['Royal stays', [['Udaipur', 'IN'], ['Jaipur', 'IN'], ['Jodhpur', 'IN'], ['Jaisalmer', 'IN'], ['Mysuru', 'IN'], ['Agra', 'IN'], ['Hyderabad', 'IN']]],
  ['Pilgrimage', [['Varanasi', 'IN'], ['Amritsar', 'IN'], ['Tirupati', 'IN'], ['Rishikesh', 'IN'], ['Shirdi', 'IN'], ['Puri', 'IN'], ['Haridwar', 'IN'], ['Katra', 'IN'], ['Mecca', 'SA']]],
  ['Weekend getaways', [['Lonavala', 'IN'], ['Coorg', 'IN'], ['Mahabaleshwar', 'IN'], ['Alibag', 'IN'], ['Nainital', 'IN'], ['Rishikesh', 'IN'], ['Pondicherry', 'IN'], ['Chikmagalur', 'IN']]],
  ['City breaks', [['Dubai', 'AE'], ['Singapore', 'SG'], ['London', 'GB'], ['Paris', 'FR'], ['New York', 'US'], ['Istanbul', 'TR'], ['Tokyo', 'JP'], ['Delhi', 'IN'], ['Bengaluru', 'IN'], ['Kuala Lumpur', 'MY']]]
];
const LAST = 'tg-hotel-last';
interface Ask { country: string; city: string; place: string; check_in: string; check_out: string; rooms: string; adults: string; ages: string[] }

/** Rooms & guests: one field that opens steppers, as on the big hotel sites */
const GuestsPicker: React.FC<{ rooms: string; adults: string; ages: string[]; onChange: (v: { rooms?: string; adults?: string; ages?: string[] }) => void }> = ({ rooms, adults, ages, onChange }) => {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', off);
    return () => document.removeEventListener('mousedown', off);
  }, [open]);
  const r = Number(rooms), a = Number(adults);
  const Step: React.FC<{ label: string; sub?: string; n: number; min: number; max: number; set: (n: number) => void }> = ({ label, sub, n, min, max, set }) => (
    <div className="wh-step"><span><b>{label}</b>{sub && <small>{sub}</small>}</span>
      <button type="button" onClick={() => set(n - 1)} disabled={n <= min} aria-label={`Fewer ${label.toLowerCase()}`}>−</button><em>{n}</em>
      <button type="button" onClick={() => set(n + 1)} disabled={n >= max} aria-label={`More ${label.toLowerCase()}`}>+</button></div>
  );
  return (
    <div className="wh-guests" ref={box}>
      <button type="button" id="wh-guests" className="form-control wh-guests-btn" onClick={() => setOpen(!open)} aria-expanded={open} data-testid="wh-guests">
        {plural(r, 'room')} · {plural(a, 'adult')}{ages.length ? ` · ${plural(ages.length, 'child', 'children')}` : ''}
      </button>
      {open && (
        <div className="wh-guests-pop">
          <Step label="Rooms" n={r} min={1} max={5} set={(n) => onChange({ rooms: String(n), adults: String(Math.max(a, n)) })} />
          <Step label="Adults" sub="13 years and over" n={a} min={r} max={r * 6} set={(n) => onChange({ adults: String(n) })} />
          <Step label="Children" sub="0 to 12 years" n={ages.length} min={0} max={8} set={(n) => onChange({ ages: Array.from({ length: n }, (_, i) => ages[i] ?? '8') })} />
          {ages.length > 0 && (
            <div className="wh-ages">
              {ages.map((v, i) => (
                <select key={i} className="form-control" aria-label={`Age of child ${i + 1}`} value={v} onChange={(e) => onChange({ ages: ages.map((x, j) => (j === i ? e.target.value : x)) })}>
                  {Array.from({ length: 18 }, (_, n) => n).map((n) => <option key={n} value={n}>{n === 0 ? 'Under 1' : `${n} yr`}</option>)}
                </select>
              ))}
            </div>
          )}
          <button type="button" className="btn btn-primary wh-guests-done" onClick={() => setOpen(false)}>Done</button>
        </div>
      )}
    </div>
  );
};

/** "Where to": type a city, area, sight or hotel anywhere; the country comes with the choice */
const WhereTo: React.FC<{ value: string; country: string; countryName: string; onType: (v: string) => void; onPick: (p: Place) => void }> = ({ value, country, countryName, onType, onPick }) => {
  const [list, setList] = useState<Place[]>([]);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  const [typed, setTyped] = useState(false);
  useEffect(() => {
    if (!typed) return;
    const q = value.trim();
    if (q.length < 2) { setList([]); return; }
    let live = true;
    const t = setTimeout(() => {
      stayApi<{ places: Place[] }>(`/world/places?q=${encodeURIComponent(q)}`).then((r) => { if (live) { setList(r.places); setAt(-1); } }).catch(() => live && setList([]));
    }, 250);
    return () => { live = false; clearTimeout(t); };
  }, [value, typed]);
  const pick = (p: Place) => { onPick(p); setOpen(false); setTyped(false); setList([]); };
  return (
    <div className="wh-where">
      <input id="wh-city" className="form-control" value={value} placeholder="City, area, sight or hotel" maxLength={80} autoComplete="off"
        role="combobox" aria-expanded={open && list.length > 0} aria-controls="wh-where-list" aria-autocomplete="list"
        onChange={(e) => { onType(e.target.value); setTyped(true); setOpen(true); }}
        onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (!open || !list.length) return;
          if (e.key === 'ArrowDown') { e.preventDefault(); setAt((i) => Math.min(list.length - 1, i + 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((i) => Math.max(0, i - 1)); }
          else if (e.key === 'Enter' && at >= 0) { e.preventDefault(); pick(list[at]); }
          else if (e.key === 'Escape') setOpen(false);
        }} data-testid="wh-where" />
      {countryName && value.trim() && !typed && <small className="wh-where-country" data-testid="wh-country-name"><MapPin size={12} /> {countryName}</small>}
      {open && list.length > 0 && (
        <ul id="wh-where-list" className="wh-where-list" role="listbox">
          {list.map((p, i) => (
            <li key={p.id} role="option" aria-selected={i === at} className={i === at ? 'is-on' : ''} onMouseDown={(e) => { e.preventDefault(); pick(p); }}>
              <MapPin size={15} />
              <span><b>{p.name}</b><small>{p.address}</small></span>
              <em>{KIND[p.kind]}</em>
            </li>
          ))}
        </ul>
      )}
      {country && <input type="hidden" name="country" value={country} />}
    </div>
  );
};


interface Booking {
  ref: string; status: string; statusText: string; sandbox: boolean; indicative?: boolean; hotel: { id: string; name: string; address: string; city: string; country: string };
  room: string; board: string; checkIn: string; checkOut: string; nights: number; rooms: number; adults: number; children: number; total: number; currency: string;
  refundable: boolean; freeCancelUntil: string | null; guest: string; hotelConfirmation: string; refund: { amount: number; fee: number } | null; canCancel: boolean;
  /** a submitted request (not booked, not paid) the customer can still withdraw */
  canWithdraw?: boolean; payment?: { state: string; text: string; paid: number }; submittedAt?: string;
}
interface Started { token: string; booking: Booking; priceChanged: boolean; cancellationChanged: boolean; payment: { secretKey: string; publicKey: string; returnUrl: string } | null }

declare global {
  interface Window { LiteAPIPayment?: new (config: Record<string, unknown>) => { handlePayment: () => void } }
}

const PAY_SCRIPT = 'https://payment-wrapper.liteapi.travel/dist/liteAPIPayment.js?v=a1';
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const inDays = (n: number) => ymd(new Date(Date.now() + n * 86400_000));
const plusDays = (day: string, n: number) => {
  const d = new Date(`${day}T12:00:00`);
  d.setDate(d.getDate() + n);
  return ymd(d);
};
const nice = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const money = (n: number, currency: string) => {
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: currency === 'INR' ? 0 : 2 }).format(n);
  } catch {
    return `${currency} ${n.toFixed(2)}`;
  }
};
/** the address, with the city only when the address does not already name it */
const place = (address: string, city: string) => (address && city && address.toLowerCase().includes(city.toLowerCase()) ? address : [address, city].filter(Boolean).join(', '));
const guests = (s: { adults: number; children: number }) => `${plural(s.adults, 'adult')}${s.children ? `, ${plural(s.children, 'child', 'children')}` : ''}`;

const FieldError: React.FC<{ f: Fields; k: string }> = ({ f, k }) => (f[k] ? <div className="cab-field-error">{f[k]}</div> : null);

let payScript: Promise<void> | null = null;
export function loadPayScript(): Promise<void> {
  if (window.LiteAPIPayment) return Promise.resolve();
  payScript ??= new Promise<void>((ok, fail) => {
    const s = document.createElement('script');
    s.src = PAY_SCRIPT;
    s.async = true;
    s.onload = () => ok();
    s.onerror = () => {
      payScript = null;
      fail(new Error('The payment box could not load. Please check your connection and try again.'));
    };
    document.head.appendChild(s);
  });
  return payScript;
}


const CancelLine: React.FC<{ o: { refundable: boolean; freeCancelUntil: string | null } }> = ({ o }) =>
  o.refundable ? (
    <span className="world-cancel ok"><CheckCircle2 size={14} /> Free cancellation{o.freeCancelUntil ? ` until ${when(o.freeCancelUntil)}` : ''}</span>
  ) : (
    <span className="world-cancel no"><XCircle size={14} /> Non-refundable</span>
  );


/** search, hotel, guest and payment, inside the hotels page */
export const WorldHotels: React.FC<{ opts: WorldOptions }> = ({ opts }) => {
  const { client } = useSite();
  const q = new URLSearchParams(window.location.search);
  const [countries, setCountries] = useState<{ code: string; name: string }[]>([]);
  const [s, setS] = useState<Ask>(() => {
    const day = (v: string | null) => (/^\d{4}-\d{2}-\d{2}$/.test(v || '') && (v as string) >= inDays(0) ? (v as string) : '');
    let last: Partial<Ask> = {};
    try { last = JSON.parse(localStorage.getItem(LAST) || '{}') as Partial<Ask>; } catch { /* none */ }
    const city = (q.get('city') || q.get('q') || '').slice(0, 80);
    const from = city ? {} : last;
    const checkIn = day(q.get('in')) || day(from.check_in || null) || inDays(7);
    const out = day(q.get('out')) || day(from.check_out || null);
    return {
      country: (q.get('country') || q.get('cc') || from.country || 'IN').toUpperCase().slice(0, 2),
      city: city || from.city || 'Goa',
      place: (city ? q.get('pid') : from.place) || '',
      check_in: checkIn, check_out: out && out > checkIn ? out : plusDays(checkIn, 2),
      rooms: q.get('rooms') || from.rooms || '1', adults: q.get('adults') || from.adults || '2',
      ages: (q.get('ages') ? (q.get('ages') as string).split(',').filter((x) => /^\d{1,2}$/.test(x)) : from.ages) || []
    };
  });
  const [occasion, setOccasion] = useState('Popular');
  /** every hotel our partner lists, with filters ("All hotels"), instead of a destination search */
  const [all, setAll] = useState(q.get('all') === '1');
  const allRef = useRef(all);
  allRef.current = all;
  const [results, setResults] = useState<SearchResult | null>(null);
  /** hotels our partner lists worldwide, counted from every country's list */
  const [world, setWorld] = useState<{ total: number; countries: number; byCountry: Record<string, number> } | null>(null);
  const [asked, setAsked] = useState<Record<string, string> | null>(null);
  const [moreBusy, setMoreBusy] = useState(false);
  const [moreError, setMoreError] = useState('');
  const [hotel, setHotel] = useState<HotelView | null>(null);
  const [offer, setOffer] = useState<Offer | null>(null);
  const [started, setStarted] = useState<Started | null>(null);
  const [who, setWho] = useState(() => {
    const full = String(client?.display_name || client?.name || '').trim().split(/\s+/);
    return { first_name: full[0] || '', last_name: full.slice(1).join(' '), email: String(client?.email || ''), mobile: String(client?.mobile || ''), special_requests: '', agree: false };
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fields, setFields] = useState<Fields>({});
  const canBook = opts.canBook !== false;
  const payNow = opts.payNow === true;
  /** booking is not open to this visitor yet: the hotel goes to our team as a request */
  const askUs = (hotelName: string, city: string, nights: number) =>
    navigate(`/enquiry?${new URLSearchParams({ destination: `${hotelName}, ${city}`.slice(0, 120), nights: String(nights || 3) })}`);
  const top = useRef<HTMLDivElement>(null);
  const scrollUp = () => top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  // hotels show as soon as the page opens: the search in the address, the last search, or Goa
  useEffect(() => { if (!all) void find(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    stayApi<{ countries: { code: string; name: string }[] }>('/world/countries').then((r) => setCountries(r.countries)).catch(() => setCountries([]));
  }, []);
  useEffect(() => {
    let tries = 0;
    let t: ReturnType<typeof setTimeout>;
    const load = () => stayApi<{ total: number; countries: number; byCountry: Record<string, number>; pending: boolean }>('/world/stats')
      .then((r) => { if (r.total > 0) setWorld(r); else if (++tries < 6) t = setTimeout(load, 30000); })
      .catch(() => undefined);
    void load();
    return () => clearTimeout(t);
  }, []);

  const fail = (err: unknown) => {
    setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    setFields(err instanceof ApiError ? err.fields : {});
  };
  const stayBody = (x: Ask = s) => ({ check_in: x.check_in, check_out: x.check_out, rooms: x.rooms, adults: x.adults, children_ages: x.ages.join(',') });
  const set = (k: 'country' | 'city' | 'check_in' | 'check_out' | 'rooms' | 'adults') => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const v = e.target.value;
    setS((x) => {
      const n = { ...x, [k]: v };
      if (k === 'check_in' && v && n.check_out <= v) n.check_out = plusDays(v, 1);
      if (k === 'rooms' && Number(n.adults) < Number(v)) n.adults = v;
      if (k === 'country') { n.city = ''; n.place = ''; }
      return n;
    });
  };

  const find = async (e?: React.FormEvent, over?: Partial<Ask>) => {
    e?.preventDefault();
    const cur: Ask = { ...s, ...over };
    if (over) setS(cur);
    setAll(false);
    setBusy(true);
    setError('');
    setFields({});
    setHotel(null);
    setOffer(null);
    try {
      // typed a place without choosing a suggestion: take the best match, so the country is always right
      let { country, city, place } = cur;
      if (!place && city.trim().length >= 2) {
        const hit = await stayApi<{ places: Place[] }>(`/world/places?q=${encodeURIComponent(city.trim())}`).then((r) => r.places.find((p) => p.kind === 'city' || p.kind === 'area') || r.places[0]).catch(() => undefined);
        if (hit) {
          if (hit.kind === 'hotel') { setBusy(false); await pickPlace(hit); return; }
          ({ country } = hit); city = hit.name; place = hit.id;
          setS((x) => ({ ...x, country, city, place }));
        }
      }
      const q: Record<string, string> = { country, city, ...stayBody(cur) };
      if (place) q.place_id = place;
      setMoreError('');
      setResults(withListed(await stayApi<SearchResult>('/world/search', q)));
      setAsked(q);
      // the search stays in the address (refresh or share it) and is offered again next visit
      const done: Ask = { ...cur, country, city, place };
      try { localStorage.setItem(LAST, JSON.stringify(done)); } catch { /* private mode */ }
      // the visitor moved on to All hotels while this search ran: that list keeps the address
      if (allRef.current) return;
      const u = new URLSearchParams({ city, country, in: done.check_in, out: done.check_out, rooms: done.rooms, adults: done.adults });
      if (place) u.set('pid', place);
      if (done.ages.length) u.set('ages', done.ages.join(','));
      window.history.replaceState(window.history.state, '', `${window.location.pathname}?${u}`);
    } catch (err) {
      setResults(null);
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  /** the next page of hotels in the same city (big cities have thousands: Nuitee prices them a page at a time) */
  const loadMore = async () => {
    if (!results || !asked || moreBusy) return;
    setMoreBusy(true);
    setMoreError('');
    try {
      const next = await stayApi<SearchResult>('/world/search', { ...asked, page: String((results.page || 0) + 1) });
      setResults((r) => {
        if (!r) return r;
        // a hotel listed without a room may get one priced on the next page: the priced card takes its place
        const fresh = new Map(next.hotels.map((h) => [h.id, h]));
        const have = new Set(r.hotels.map((h) => h.id));
        const kept = r.hotels.filter((h) => h.from || !fresh.has(h.id));
        const priced = kept.filter((h) => h.from), listed = kept.filter((h) => !h.from);
        const added = next.hotels.filter((h) => !priced.some((p) => p.id === h.id));
        return { ...r, hotels: [...priced, ...added, ...listed], page: next.page, more: next.more, lastAdded: added.filter((h) => !have.has(h.id)).length };
      });
    } catch (err) {
      setMoreError(err instanceof Error ? err.message : 'Could not load more hotels. Please try again.');
    } finally {
      setMoreBusy(false);
    }
  };

  /** a suggestion: a hotel opens straight away, a city or area fills the search with its country */
  const pickPlace = async (p: Place) => {
    setS((x) => ({ ...x, city: p.name, country: p.country, place: p.kind === 'hotel' ? '' : p.id }));
    if (p.kind !== 'hotel') return;
    setBusy(true);
    try {
      const r = await stayApi<{ hotel: { id: string; name: string; city: string } | null }>(`/world/find-hotel?name=${encodeURIComponent(p.name)}&country=${p.country}`);
      if (r.hotel) {
        setS((x) => ({ ...x, city: r.hotel!.city || p.name, place: '' }));
        setBusy(false);
        await openHotel(r.hotel.id);
        return;
      }
      // not on our partner's list by that name: search the area around it instead
      setS((x) => ({ ...x, place: p.id }));
    } catch { /* the visitor can still search */ }
    setBusy(false);
  };

  const openHotel = async (id: string) => {
    setBusy(true);
    setError('');
    try {
      setHotel(await stayApi<HotelView>('/world/hotel', { hotel_id: id, ...stayBody() }));
      scrollUp();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  const book = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offer) return;
    setBusy(true);
    setError('');
    setFields({});
    try {
      const r = await stayApi<Started>('/world/book', { offer_id: offer.offerId, first_name: who.first_name, last_name: who.last_name, email: who.email, mobile: who.mobile, special_requests: who.special_requests, agree: who.agree ? 'yes' : '' });
      // no payment gateway yet: the booking is submitted (payment pending); its own page shows where it stands
      if (!r.payment) return navigate(`/hotels/world/booking?t=${encodeURIComponent(r.token)}`);
      setStarted(r);
      scrollUp();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  // Nuitee's payment box, shown once the room is held
  useEffect(() => {
    if (!started?.payment) return;
    const pay = started.payment;
    let gone = false;
    loadPayScript()
      .then(() => {
        if (gone || !window.LiteAPIPayment) return;
        const box = document.getElementById('world-pay');
        if (box) box.innerHTML = '';
        new window.LiteAPIPayment({
          publicKey: pay.publicKey,
          secretKey: pay.secretKey,
          returnUrl: pay.returnUrl,
          targetElement: '#world-pay',
          appearance: { theme: 'flat' },
          options: { business: { name: 'TripGalileo' } }
        }).handlePayment();
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'The payment box could not load.'));
    return () => {
      gone = true;
    };
  }, [started]);

  const setW = (k: 'first_name' | 'last_name' | 'email' | 'mobile' | 'special_requests') => (e: React.ChangeEvent<HTMLInputElement>) => setWho((x) => ({ ...x, [k]: e.target.value }));
  const nights = s.check_in && s.check_out && s.check_out > s.check_in ? Math.round((Date.parse(s.check_out) - Date.parse(s.check_in)) / 86400_000) : 0;

  // ---- 4. pay
  if (started) {
    const b = started.booking;
    return (
      <div className="enquiry-card" ref={top} data-testid="world-pay-step">
        <h2 className="enquiry-title">Pay securely</h2>
        <p className="enquiry-subtitle">{b.hotel.name} · {b.room}{b.board ? ` · ${b.board}` : ''}</p>
        <div className="stay-summary">
          <div><span>Dates</span><b>{nice(b.checkIn)} → {nice(b.checkOut)}</b><small>{plural(b.nights, 'night')}</small></div>
          <div><span>Guests</span><b>{plural(b.rooms, 'room')}</b><small>{guests(b)}</small></div>
          <div><span>Total</span><b>{money(b.total, b.currency)}</b><small>Booking {b.ref}</small></div>
        </div>
        {started.priceChanged && <div className="form-error" role="status">The hotel's price changed slightly since your search. The total above is the final price.</div>}
        <p><CancelLine o={b} /></p>
        {b.sandbox && <div className="world-test-note">Test mode: no real booking and no real money. Use card <b>4242 4242 4242 4242</b>, any future date and any 3-digit CVC.</div>}
        <div id="world-pay" className="world-pay" />
        {error && <div className="form-error" role="alert">{error}</div>}
        <p className="cab-note"><Lock size={13} /> Payment is taken by our hotel partner Nuitee on a secure page; TripGalileo never sees your card number. After paying you come back here and your booking is confirmed.</p>
        <button type="button" className="btn btn-link" onClick={() => { setStarted(null); setError(''); }}>&larr; Change the room or guest details</button>
      </div>
    );
  }

  // ---- 3. guest details for the chosen room
  if (hotel && offer) {
    return (
      <div ref={top}>
      <form className="enquiry-card" onSubmit={book} noValidate data-testid="world-guest">
        <button type="button" className="btn btn-link cab-back" onClick={() => { setOffer(null); setError(''); setFields({}); }}>&larr; Back to rooms</button>
        <h2 className="enquiry-title">{hotel.hotel.name}</h2>
        <p className="enquiry-subtitle"><MapPin size={14} /> {place(hotel.hotel.address, hotel.hotel.city)}</p>
        <div className="stay-summary">
          <div><span>Room</span><b>{offer.name}</b><small>{offer.board || 'Room only'}</small></div>
          <div><span>Dates</span><b>{nice(hotel.stay.checkIn)} → {nice(hotel.stay.checkOut)}</b><small>{plural(hotel.stay.nights, 'night')}{hotel.hotel.checkIn ? ` · check-in from ${hotel.hotel.checkIn}` : ''}</small></div>
          <div><span>Guests</span><b>{plural(hotel.stay.rooms, 'room')}</b><small>{guests(hotel.stay)}</small></div>
        </div>
        <table className="stay-price">
          <tbody>
            <tr className="stay-price-total"><td>{payNow ? 'Total to pay now' : 'Total'}</td><td>{money(offer.total, offer.currency)}</td></tr>
            {offer.payAtHotel > 0 && <tr><td>Local taxes, paid at the hotel</td><td>{money(offer.payAtHotel, offer.currency)}</td></tr>}
          </tbody>
        </table>
        <p><CancelLine o={offer} /></p>
        <div className="cab-step">
          <h3 className="cab-step-title">Main guest (as on their photo ID)</h3>
          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="wh-first">First name *</label>
              <input id="wh-first" className="form-control" value={who.first_name} onChange={setW('first_name')} autoComplete="given-name" maxLength={60} />
              <FieldError f={fields} k="first_name" />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="wh-last">Last name *</label>
              <input id="wh-last" className="form-control" value={who.last_name} onChange={setW('last_name')} autoComplete="family-name" maxLength={60} />
              <FieldError f={fields} k="last_name" />
            </div>
          </div>
          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="wh-email">Email *</label>
              <input id="wh-email" type="email" className="form-control" value={who.email} onChange={setW('email')} autoComplete="email" />
              <FieldError f={fields} k="email" />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="wh-mobile">Mobile / WhatsApp *</label>
              <input id="wh-mobile" type="tel" inputMode="tel" className="form-control" value={who.mobile} onChange={setW('mobile')} placeholder="+91 98765 43210" autoComplete="tel" />
              <FieldError f={fields} k="mobile" />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="wh-req">Requests for the hotel</label>
            <input id="wh-req" className="form-control" value={who.special_requests} onChange={setW('special_requests')} placeholder="e.g. late arrival, twin beds (not guaranteed)" maxLength={500} />
          </div>
          <label className="world-agree">
            <input type="checkbox" checked={who.agree} onChange={(e) => setWho((x) => ({ ...x, agree: e.target.checked }))} />
            <span>I accept the booking terms and this room's cancellation policy{offer.refundable ? '' : ' (non-refundable)'}.</span>
          </label>
          <FieldError f={fields} k="agree" />
          {error && <div className="form-error" role="alert">{error}</div>}
          {!payNow && <PayLaterNote what="hotel" />}
          {opts.indicative && !opts.sandbox && <IndicativeNote what="hotel" />}
          <button type="submit" className="btn btn-primary cab-wide" disabled={busy} data-testid="world-submit"><Lock size={16} /> {busy ? (payNow ? 'Holding your room…' : 'Checking the price with the hotel…') : payNow ? `Continue to payment · ${money(offer.total, offer.currency)}` : `Submit booking · ${money(offer.total, offer.currency)}`}</button>
        </div>
      </form>
      </div>
    );
  }

  // ---- 2. a hotel and its rooms
  if (hotel) {
    const h = hotel.hotel;
    return (
      <div ref={top} className="world-hotel">
        <WorldHotelDetail
          view={hotel}
          canBook={canBook}
          busy={busy}
          similar={results?.hotels || []}
          onChoose={(o) => { setOffer(o); setError(''); setFields({}); scrollUp(); }}
          onAsk={() => askUs(h.name, h.city, hotel.stay.nights)}
          onOpenHotel={(id) => void openHotel(id)}
          onBack={() => { setHotel(null); setError(''); }}
        />
        {error && <div className="form-error" role="alert">{error}</div>}
      </div>
    );
  }

  // ---- 1. search: the bar on top, occasions, then the hotels with the filters beside them
  const chips = OCCASIONS.find((o) => o[0] === occasion)?.[1] || [];
  return (
    <div ref={top} className="wh">
      <form className="wh-bar" onSubmit={find} noValidate data-testid="world-search">
        <div className="wh-bar-in">
          <div className="form-group wh-f-where">
            <label className="form-label" htmlFor="wh-city">Where to</label>
            <WhereTo value={s.city} country={s.country} countryName={(countries.find((c) => c.code === s.country)?.name || '') + (world?.byCountry[s.country] ? ` · ${world.byCountry[s.country].toLocaleString('en-IN')} hotels` : '')}
              onType={(v) => setS((x) => ({ ...x, city: v, place: '' }))} onPick={(p) => { if (p.kind === 'hotel') void pickPlace(p); else void find(undefined, { city: p.name, country: p.country, place: p.id }); }} />
            <FieldError f={fields} k="city" />
            <FieldError f={fields} k="country" />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="wh-in">Check-in</label>
            <input id="wh-in" type="date" min={inDays(0)} className="form-control" value={s.check_in} onChange={set('check_in')} />
            <FieldError f={fields} k="check_in" />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="wh-out">Check-out{nights ? <em className="wh-n"> · {plural(nights, 'night')}</em> : null}</label>
            <input id="wh-out" type="date" min={s.check_in ? plusDays(s.check_in, 1) : inDays(1)} className="form-control" value={s.check_out} onChange={set('check_out')} />
            <FieldError f={fields} k="check_out" />
          </div>
          <div className="form-group wh-f-guests">
            <label className="form-label" htmlFor="wh-guests">Rooms &amp; guests</label>
            <GuestsPicker rooms={s.rooms} adults={s.adults} ages={s.ages} onChange={(v) => setS((x) => ({ ...x, ...v }))} />
            <FieldError f={fields} k="adults" />
            <FieldError f={fields} k="children_ages" />
          </div>
          <button type="submit" className="btn btn-primary wh-go" disabled={busy}><Search size={17} /> {busy && !hotel && !all ? 'Searching…' : 'Search'}</button>
        </div>
      </form>

      <div className="wh-occ" role="tablist" aria-label="Find hotels by occasion">
        <button type="button" role="tab" aria-selected={all} className={`wh-all${all ? ' on' : ''}`} onClick={() => setAll(true)} data-testid="wh-all">All hotels{world ? ` · ${world.total.toLocaleString('en-IN')}` : ''}</button>
        {OCCASIONS.map(([o]) => <button key={o} type="button" role="tab" aria-selected={!all && occasion === o} className={!all && occasion === o ? 'on' : ''} onClick={() => { setOccasion(o); if (all) void find(); }}>{o}</button>)}
        {world && <span className="wh-world" data-testid="world-total">{world.total.toLocaleString('en-IN')} hotels in {world.countries} countries</span>}
      </div>
      {!all && <div className="wh-dests" data-testid="wh-dests">
        {chips.map(([name, cc]) => (
          <button key={name + cc} type="button" className={s.city.toLowerCase() === name.toLowerCase() ? 'on' : ''} disabled={busy} onClick={() => void find(undefined, { city: name, country: cc, place: '' })}>
            <MapPin size={13} /> {name}
          </button>
        ))}
      </div>}
      {opts.sandbox && <div className="world-test-note wh-note">Test mode, shown only to testers: bookings made here are tests and no real money is taken.</div>}
      {opts.indicative && !opts.sandbox && <IndicativeNote what="hotel" />}
      {!canBook && <div className="world-test-note world-showcase-note wh-note">Online booking opens soon: choose a room and tap <b>Ask us to book</b>, and our team books it for you.</div>}
      {all && (
        <WorldBrowse countries={countries} byCountry={world?.byCountry || {}} worldTotal={world?.total || 0}
          initial={browseFromUrl(new URLSearchParams(window.location.search), 'ALL')} stay={stayBody()} nights={nights} busy={busy} onOpen={(id) => void openHotel(id)} />
      )}
      {all && error && <div className="form-error" role="alert">{error}</div>}
      {!all && error && !results && <div className="form-error" role="alert">{error}</div>}
      {!all && busy && !results && (
        <div className="wh-skel" aria-label="Finding hotels">{Array.from({ length: 4 }, (_, n) => <div key={n} />)}</div>
      )}

      {!all && results && (
        <div className="stay-results" data-testid="world-results">
          {error && <div className="form-error" role="alert">{error}</div>}
          {results.hotels.length === 0 ? (
            <div className="cab-none"><p>We found no hotels in <strong>{results.stay.city}</strong> for these dates and guests{results.catalogue ? ` (we checked ${results.catalogue.toLocaleString('en-IN')} hotels listed there)` : ''}. Check the spelling, try a nearby city or other dates.</p></div>
          ) : (
            <>
              <WorldResults stay={results.stay} hotels={results.hotels} busy={busy} onOpen={(id) => void openHotel(id)}
                catalogue={results.catalogue} catalogueCapped={results.catalogueCapped} more={!!results.more} moreBusy={moreBusy} moreError={moreError} onMore={() => void loadMore()} indicative={!!opts.indicative && !opts.sandbox} />
            </>
          )}
        </div>
      )}
    </div>
  );
};

/** /hotels/world/booking?t=…: the customer's booking. Coming back from the payment box confirms it. */
export const WorldBookingPage: React.FC = () => {
  usePageTitle('Your hotel booking | TripGalileo');
  const token = new URLSearchParams(window.location.search).get('t') || '';
  const [b, setB] = useState<Booking | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const [sure, setSure] = useState(false);

  useEffect(() => {
    if (!/^[A-Za-z0-9_-]{32}$/.test(token)) {
      setError('This booking link is not valid.');
      setBusy(false);
      return;
    }
    (async () => {
      try {
        let r = await stayApi<{ booking: Booking }>(`/world/booking/${token}`);
        if (r.booking.status === 'started') r = await stayApi<{ booking: Booking }>(`/world/booking/${token}/confirm`, {});
        setB(r.booking);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Something went wrong. Please refresh the page.');
      } finally {
        setBusy(false);
      }
    })();
  }, [token]);

  const cancel = async () => {
    setBusy(true);
    setError('');
    try {
      setB((await stayApi<{ booking: Booking }>(`/world/booking/${token}/cancel`, {})).booking);
      setSure(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const ok = b?.status === 'confirmed';
  /** submitted without online payment: requested → (CRM staff) confirmed_offline or request_cancelled */
  const submitted = !!b && ['requested', 'request_cancelled', 'confirmed_offline'].includes(b.status);
  const paid = !!b?.payment && ['paid', 'refunded', 'partially_refunded'].includes(b.payment.state);
  return (
    <>
      <PageHero title="Your hotel booking" subtitle="Keep this page: it shows your booking and lets you cancel it." crumbs={[{ label: 'Home', to: '/' }, { label: 'Hotels', to: '/hotels' }, { label: 'Your booking' }]} />
      <div className="site-content-white">
        <section className="section-wrapper">
          <div className="container stay-wrap">
            {busy && !b && <div className="enquiry-card"><p>Loading your booking… please keep this page open.</p></div>}
            {error && !b && <div className="enquiry-card"><div className="form-error" role="alert">{error}</div></div>}
            {b && (
              <div className={`enquiry-card${ok ? ' enquiry-success' : ''}`} data-testid="world-booking">
                {ok ? <CheckCircle2 size={44} className="enquiry-success-icon" /> : null}
                <h3>{ok ? `Booked! Your reference is ${b.ref}` : b.status === 'requested' ? `Booking submitted · ${b.ref}` : `${b.statusText} · ${b.ref}`}</h3>
                {submitted && <StatusChips status={b.status} paymentText={b.payment?.text || 'Payment pending'} sandbox={b.sandbox} />}
                {b.sandbox && <div className="world-test-note">Test booking: no real reservation, no real money.</div>}
                {b.indicative && b.status === 'requested' && <IndicativeNote what="hotel" booked />}
                {submitted && <BookingProgress what="hotel" status={b.status} paymentText={b.payment?.text || 'Payment pending'} submittedAt={b.submittedAt} confirmation={b.hotelConfirmation} />}
                {b.status === 'requested' && <p>We have your booking request and the price we checked with the hotel. <b>It is not booked or confirmed yet</b> and nothing has been charged: our team will contact you on WhatsApp or by phone to complete payment, then book the room and send the hotel’s confirmation here. The price can change until payment.</p>}
                {b.status === 'request_cancelled' && <p>This booking request is cancelled. Nothing was booked and nothing was charged.</p>}
                {b.status === 'confirmed_offline' && <p>Our team has confirmed this booking with the hotel{b.hotelConfirmation ? '' : '; the hotel’s confirmation number will appear here'}. Please carry a photo ID for every guest.</p>}
                {b.status === 'failed' && <p>The room could not be booked, so nothing was booked. If your card was charged, the amount is released back to it automatically within a few working days. Please search again or contact TripGalileo.</p>}
                {(b.status === 'check' || b.status === 'booking') && <p>We are confirming this booking with the hotel. You will get a WhatsApp message as soon as it is confirmed. Please do not pay again.</p>}
                <div className="stay-summary">
                  <div><span>Hotel</span><b>{b.hotel.name}</b><small>{place(b.hotel.address, b.hotel.city)}</small></div>
                  <div><span>Dates</span><b>{nice(b.checkIn)} → {nice(b.checkOut)}</b><small>{plural(b.nights, 'night')}</small></div>
                  <div><span>Room</span><b>{b.room}</b><small>{b.board || 'Room only'} · {plural(b.rooms, 'room')}, {guests(b)}</small></div>
                </div>
                <table className="stay-price">
                  <tbody>
                    <tr><td>Main guest</td><td>{b.guest}</td></tr>
                    <tr className="stay-price-total"><td>{paid || !b.payment ? 'Total paid' : submitted ? 'Total (price checked when you submitted)' : 'Total'}</td><td>{money(b.total, b.currency)}</td></tr>
                    {submitted && b.payment && <tr><td>Payment</td><td data-testid="payment-row">{b.payment.text}</td></tr>}
                    {b.hotelConfirmation && <tr><td>Hotel confirmation no.</td><td>{b.hotelConfirmation}</td></tr>}
                    {b.refund && <tr><td>Refund</td><td>{money(b.refund.amount, b.currency)}{b.refund.fee ? ` (cancellation charge ${money(b.refund.fee, b.currency)})` : ''}</td></tr>}
                  </tbody>
                </table>
                {ok && <p><CancelLine o={b} /></p>}
                {ok && <p className="cab-note">Please carry a photo ID for every guest. The hotel's confirmation number appears here once the hotel sends it.</p>}
                {error && <div className="form-error" role="alert">{error}</div>}
                <div className="world-actions">
                  <button type="button" className="btn btn-outline" onClick={() => window.print()}><Printer size={15} /> Print</button>
                  {b.canCancel && !sure && <button type="button" className="btn btn-outline" onClick={() => setSure(true)}>Cancel booking</button>}
                  {b.canWithdraw && !sure && <button type="button" className="btn btn-outline" onClick={() => setSure(true)} data-testid="withdraw">Cancel request</button>}
                </div>
                {b.canWithdraw && sure && (
                  <div className="cab-none" role="alert">
                    <p>Cancel this booking request? Nothing has been charged, so there is nothing to refund.</p>
                    <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void cancel()} data-testid="withdraw-yes">{busy ? 'Cancelling…' : 'Yes, cancel it'}</button>{' '}
                    <button type="button" className="btn btn-link" onClick={() => setSure(false)}>Keep it</button>
                  </div>
                )}
                {b.canCancel && sure && (
                  <div className="cab-none" role="alert">
                    <p>{b.refundable && b.freeCancelUntil && new Date(b.freeCancelUntil) > new Date() ? 'You will get a full refund.' : b.refundable ? 'A cancellation charge may apply.' : 'This room is non-refundable: you will not get the money back.'} Cancel this booking?</p>
                    <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void cancel()}>{busy ? 'Cancelling…' : 'Yes, cancel it'}</button>{' '}
                    <button type="button" className="btn btn-link" onClick={() => setSure(false)}>Keep it</button>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </div>
    </>
  );
};
