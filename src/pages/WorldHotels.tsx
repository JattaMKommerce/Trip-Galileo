import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BedDouble, CheckCircle2, Plane, Coffee, Eye, Lock, MapPin, MessageCircle, Maximize2, Printer, Users, XCircle } from 'lucide-react';
import { navigate, usePageTitle } from '../router';
import { useSite } from '../context/SiteContext';
import { stayApi, CabApiError as ApiError, type Fields } from '../services/cabApi';
import { WorldResults, type WorldHotelCard } from '../components/hotels/WorldResults';
import { WorldBrowse, browseFromUrl } from '../components/hotels/WorldBrowse';
import { HotelMap } from '../components/hotels/HotelMap';
import { ThingsToDo } from '../components/hotels/ThingsToDo';
import { CompareBar, COMPARE_MAX, type CompareHotel } from '../components/hotels/Compare';
import { PageLoader } from '../components/common/PageLoader';
import { TransferPick, defaultTransfer, transferName } from '../components/ride/TransferPick';
import { usePets, useTester } from '../services/tester';
import { BookedReceipt } from '../components/hotels/BookedReceipt';
import { WorldHotelDetail, type DetailOffer, type DetailView } from '../components/hotels/WorldHotelDetail';
import { recordRecent, removeRecent, shortDay } from '../services/recent';
import { BookingProgress, IndicativeNote, PayLaterNote, StatusChips } from '../components/booking/PayPending';
import { PROMO } from '../data/promo';
import { InnerSearch, InnerSlot, InnerAddon } from '../components/explore/InnerSearch';
import { PlaceField, RangeField, airportOptions, cityOnly } from '../components/explore/SuperSearch';
import { useHotelDayPrices } from '../components/hotels/useDayPrices';
import { searchAirports } from '../data/airportsData';
import { locate, nearestAirport } from '../services/nearMe';

/**
 * Hotels worldwide (Nuitee, through TripGalileo_Platform /stay-api/world): search a city anywhere, see a
 * hotel's rooms, fill in the guest, pay in Nuitee's secure payment box, and the booking is confirmed.
 * Prices, the hold and the booking are all decided on the server; this page only shows them.
 */

/** canBook: false while only looking is open (NUITEE_SHOWCASE): the visitor asks us to book instead */
export interface WorldOptions { on: boolean; canBook?: boolean; sandbox: boolean; /** sandbox key + HOTEL_DEMO_BOOK: bookings are confirmed on the supplier's test system with no payment */ demo?: boolean; /** every visitor, sandbox prices: our team confirms the price */ indicative?: boolean; currency: string; /** false: no payment gateway yet, the booking is submitted with payment pending */ payNow?: boolean }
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
  ref: string; status: string; statusText: string; sandbox: boolean; indicative?: boolean; hotel: { id: string; name: string; address: string; city: string; country: string; lat?: number | null; lng?: number | null };
  room: string; board: string; checkIn: string; checkOut: string; nights: number; rooms: number; adults: number; children: number; total: number; currency: string;
  refundable: boolean; freeCancelUntil: string | null; guest: string; hotelConfirmation: string; refund: { amount: number; fee: number } | null; canCancel: boolean;
  /** a submitted request (not booked, not paid) the customer can still withdraw */
  canWithdraw?: boolean; payment?: { state: string; text: string; paid: number }; submittedAt?: string;
  extras?: { meal: string; allergies: string; arrival: string; pickup: string | null; drop: string | null; activities: string[]; guests?: string[]; insurance?: boolean; coupon?: string;
    billing?: { name: string; address: string; city: string; state: string; pincode: string; country: string; gstin: string; company: string } | null } | null;
  /** TEST DEMO: confirmed on the supplier's test system, no payment, not a real reservation */
  demo?: boolean;
  /** TEST DEMO: where our team's check in the CRM stands */
  team?: 'checking' | 'confirmed' | 'cancelled' | null;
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

const IN_STATES = ['Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'];
const CK_STEPS = ['Guests', 'Billing', 'Add-ons & insurance', 'Review & pay'] as const;
/** which checkout step a field the server rejected belongs to */
const stepOf = (k: string) => (/^(first_name|last_name|email|mobile|guests)$/.test(k) ? 0 : k.startsWith('bill_') ? 1 : k === 'arrival_time' ? 2 : 3);
const EMAIL_OK = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const COUPON = 'HELLO500';
interface Billing { name: string; address: string; city: string; state: string; pincode: string; country: string; gst: boolean; gstin: string; company: string }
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
  const { client, openSignIn } = useSite();
  /** the signed-in customer now (a booking needs an account: it then shows in My bookings) */
  const clientRef = useRef(client);
  clientRef.current = client;
  const q = new URLSearchParams(window.location.search);
  // "+ Car" in the home Packages builder
  const [carAdd] = useState(() => q.get('car') === '1');
  // "Add a flight" from the home search: kept from the first address (the page rewrites it after searching)
  const [fly, setFly] = useState(() => {
    const code = (v: string | null) => (/^[A-Z]{3}$/.test(v || '') ? (v as string) : '');
    const from = code(q.get('fly'));
    return from ? { from, fromName: (q.get('flyName') || from).slice(0, 60), to: code(q.get('flyTo')), toName: (q.get('flyToName') || '').slice(0, 60) } : null;
  });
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
  /** the city found from the visitor's location ("Stays near you"), or a note when it could not be found */
  const [near, setNear] = useState<{ city?: string; note?: string; busy?: boolean }>({});
  /** the newest search: an older one that answers late must not replace it */
  // the visitor went to another page while a search ran: its answer must not touch the address any more
  const left = useRef(false);
  useEffect(() => { left.current = false; return () => { left.current = true; }; }, []);
  const searchNo = useRef(0);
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
  /** fill the guest's details from the account, never over what they typed */
  const fillWho = useCallback((c: typeof client) => {
    if (!c) return;
    const full = String(c.display_name || c.name || '').trim().split(/\s+/);
    setWho((x) => ({ ...x, first_name: x.first_name || full[0] || '', last_name: x.last_name || full.slice(1).join(' '), email: x.email || String(c.email || ''), mobile: x.mobile || String(c.mobile || '') }));
  }, []);
  useEffect(() => { fillWho(client); }, [client, fillWho]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fields, setFields] = useState<Fields>({});
  /** the guest's preferences and add-ons, sent with the booking request */
  const pets = usePets();
  const tester = useTester();
  const [prefs, setPrefs] = useState({ meal_pref: '', allergies: '', arrival_time: '', pickup: false, pickup_info: '', drop: false, drop_info: '', car: '', pet: false });
  const [acts, setActs] = useState<string[]>([]);
  const [roomPic, setRoomPic] = useState(0);
  /** the checkout, kept in this tab so Back, a reload or editing never loses what was typed */
  const saved = (() => { try { return JSON.parse(sessionStorage.getItem('tg-hotel-checkout') || '{}') as Record<string, unknown>; } catch { return {}; } })();
  const [ck, setCk] = useState(0);
  const [others, setOthers] = useState<string[]>(() => (Array.isArray(saved.others) ? (saved.others as string[]) : []));
  const [bill, setBill] = useState<Billing>(() => ({ name: '', address: '', city: '', state: '', pincode: '', country: 'IN', gst: false, gstin: '', company: '', ...((saved.bill as Partial<Billing>) || {}) }));
  const [insurance, setInsurance] = useState<'' | 'yes' | 'no'>(() => (saved.insurance === 'yes' || saved.insurance === 'no' ? saved.insurance : ''));
  const [couponOpen, setCouponOpen] = useState(false);
  const [coupon, setCoupon] = useState<{ code: string; on: boolean }>(() => { const c = saved.coupon as { code?: string; on?: boolean } | undefined; return { code: String(c?.code || ''), on: c?.on === true }; });
  const [pay, setPay] = useState<'later'>('later');
  useEffect(() => { try { sessionStorage.setItem('tg-hotel-checkout', JSON.stringify({ others, bill, insurance, coupon })); } catch { /* private mode */ } }, [others, bill, insurance, coupon]);
  /** hotels picked to compare, kept while the visitor looks around */
  const [compare, setCompare] = useState<CompareHotel[]>(() => { try { return (JSON.parse(sessionStorage.getItem('tg-compare') || '[]') as CompareHotel[]).slice(0, COMPARE_MAX); } catch { return []; } });
  useEffect(() => { try { sessionStorage.setItem('tg-compare', JSON.stringify(compare)); } catch { /* private mode */ } }, [compare]);
  const toggleCompare = (h: CompareHotel) => setCompare((l) => (l.some((x) => x.id === h.id) ? l.filter((x) => x.id !== h.id) : l.length >= COMPARE_MAX ? l : [...l, h]));
  const canBook = opts.canBook !== false;
  const payNow = opts.payNow === true;
  /** booking is not open to this visitor yet: the hotel goes to our team as a request */
  const askUs = (hotelName: string, city: string, nights: number) =>
    navigate(`/enquiry?${new URLSearchParams({ destination: `${hotelName}, ${city}`.slice(0, 120), nights: String(nights || 3) })}`);
  const top = useRef<HTMLDivElement>(null);
  // to the top of what is shown, clear of the fixed header (menu bar and category row), after it has drawn
  const scrollUp = () => requestAnimationFrame(() => {
    const el = top.current;
    if (!el) return;
    const head = (document.querySelector('.vita-header') as HTMLElement | null)?.offsetHeight ?? 72;
    window.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + window.scrollY - head - 12), behavior: 'smooth' });
  });

  // hotels show as soon as the page opens: the search in the address, the last search, or Goa
  useEffect(() => {
    if (!all) void find(undefined, undefined, !!q.get('city'));
    // a plain /hotels visit (no city in the address): ask where the visitor is and show the stays near them
    if (!all && !q.get('city') && !q.get('q') && !q.get('hotel')) void nearMeSearch(false);
    // ?hotel=<id> (e.g. from Your recent activity): open that hotel again for the dates in the address
    const id = q.get('hotel');
    if (id && /^[A-Za-z0-9_-]{1,40}$/.test(id)) void openHotel(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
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
  // the search bar: "Add a flight" (as on the home page) and the price of each day inside its calendar
  const [flyFrom, setFlyFrom] = useState(() => ({ name: fly?.fromName || 'Bengaluru', sub: '', code: fly?.from || 'BLR' }));
  const flyFor = (city: string, from = flyFrom) => {
    const d = searchAirports(city)[0];
    return { from: from.code, fromName: from.name, to: d && d.code !== from.code ? d.code : '', toName: d ? cityOnly(d.city) : city };
  };
  const [browseIds, setBrowseIds] = useState<string[]>([]);
  const nightsNow = s.check_in && s.check_out > s.check_in ? Math.round((Date.parse(s.check_out) - Date.parse(s.check_in)) / 86400_000) : 1;
  const dayPrices = useHotelDayPrices({ hotelIds: all ? browseIds : (results?.hotels || []).slice(0, 30).map((h) => h.id), nights: nightsNow, rooms: s.rooms, adults: s.adults, childrenAges: s.ages.join(','), around: s.check_in });
  const stayBody = (x: Ask = s) => ({ check_in: x.check_in, check_out: x.check_out, rooms: x.rooms, adults: x.adults, children_ages: x.ages.join(',') });
  /**
   * "Stays near me": the browser asks the visitor first; the position stays in this browser (only the nearest
   * city's name is searched, see services/nearMe). asked = the visitor tapped the button (say why when it fails).
   */
  const nearMeSearch = async (asked: boolean) => {
    setNear((x) => ({ ...x, busy: true, note: '' }));
    const r = await locate();
    if (!r.ok) {
      setNear({ note: asked ? (r.reason === 'denied' ? 'Location is turned off for TripGalileo. Allow it in your browser to see stays near you.' : 'We could not find your location. Type a city instead.') : '' });
      return;
    }
    const hit = nearestAirport(r.spot);
    if (!hit || hit.km > 250) {
      setNear({ note: asked ? 'We could not find a city near you. Type a city instead.' : '' });
      return;
    }
    const city = cityOnly(hit.airport.city);
    setNear({ city });
    if (allRef.current) return;
    const got = await find(undefined, { city, place: '' }, asked);
    if (got) setNear({ city: got });
  };
  /** remember: false for the automatic first search of a plain /hotels visit (not the visitor's own search) */
  const find = async (e?: React.FormEvent, over?: Partial<Ask>, remember = true) => {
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
      const no = ++searchNo.current;
      const found = withListed(await stayApi<SearchResult>('/world/search', q));
      if (no !== searchNo.current || left.current) return;
      setResults(found);
      setAsked(q);
      // the search stays in the address (refresh or share it) and is offered again next visit
      const done: Ask = { ...cur, country, city, place };
      try { localStorage.setItem(LAST, JSON.stringify(done)); } catch { /* private mode */ }
      const u = new URLSearchParams({ city, country, in: done.check_in, out: done.check_out, rooms: done.rooms, adults: done.adults });
      if (place) u.set('pid', place);
      if (done.ages.length) u.set('ages', done.ages.join(','));
      const guests = Number(done.adults) + done.ages.length;
      if (remember) recordRecent({ key: `stays:${city}:${done.check_in}:${done.check_out}`, kind: 'stay-search', title: `Stays in ${city}`, sub: `${shortDay(done.check_in)} – ${shortDay(done.check_out)} · ${guests} guest${guests === 1 ? '' : 's'}`, to: `/hotels?${u}` });
      // the visitor moved on to All hotels while this search ran: that list keeps the address
      if (allRef.current) return;
      window.history.replaceState(window.history.state, '', `${window.location.pathname}?${u}`);
      return city;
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

  const openHotel = async (id: string, x?: Ask) => {
    setBusy(true);
    setError('');
    try {
      const v = await stayApi<HotelView>('/world/hotel', { hotel_id: id, ...stayBody(x) });
      setHotel(v);
      scrollUp();
      const st = v.stay, guests = st.adults + st.children;
      const u = new URLSearchParams({ city: v.hotel.city || (x ?? s).city, country: v.hotel.country || (x ?? s).country, in: st.checkIn, out: st.checkOut, rooms: String(st.rooms), adults: String(st.adults), hotel: id });
      recordRecent({ key: `hotel:${id}`, kind: 'hotel', title: v.hotel.name, sub: `${v.hotel.city || ''}${v.hotel.city ? ' · ' : ''}${shortDay(st.checkIn)} – ${shortDay(st.checkOut)} · ${guests} guest${guests === 1 ? '' : 's'}`, to: `/hotels?${u}`, image: v.hotel.images[0] });
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  /** a day picked on a price-by-date strip: the stay moves there, same number of nights */
  const moveTo = (day: string) => {
    const n = Math.max(1, s.check_in && s.check_out > s.check_in ? Math.round((Date.parse(s.check_out) - Date.parse(s.check_in)) / 86400_000) : 1);
    const next: Ask = { ...s, check_in: day, check_out: plusDays(day, n) };
    setS(next);
    if (hotel) void openHotel(hotel.hotel.id, next);
    else if (!all) void find(undefined, { check_in: next.check_in, check_out: next.check_out });
  };

  // a checkout they open and leave shows on the home page as "Finish booking" (until it is submitted)
  useEffect(() => {
    if (!offer || !hotel) return;
    const st = hotel.stay, guests = st.adults + st.children;
    const u = new URLSearchParams({ city: hotel.hotel.city || s.city, country: hotel.hotel.country || s.country, in: st.checkIn, out: st.checkOut, rooms: String(st.rooms), adults: String(st.adults), hotel: hotel.hotel.id });
    recordRecent({ key: `checkout:${hotel.hotel.id}`, kind: 'checkout', title: hotel.hotel.name, sub: `${shortDay(st.checkIn)} – ${shortDay(st.checkOut)} · ${guests} guest${guests === 1 ? '' : 's'}`, to: `/hotels?${u}` });
  }, [offer?.offerId, hotel?.hotel.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const book = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!offer) return;
    // only a signed-in customer books (sign up or log in, then this carries on)
    if (canBook && !clientRef.current) { openSignIn((c) => { clientRef.current = c; fillWho(c); }); return; }
    setBusy(true);
    setError('');
    setFields({});
    try {
      const r = await stayApi<Started>('/world/book', {
        offer_id: offer.offerId, first_name: who.first_name, last_name: who.last_name, email: who.email, mobile: who.mobile, special_requests: [prefs.pet ? 'Travelling with a pet: please confirm the hotel accepts pets.' : '', who.special_requests].filter(Boolean).join(' ').slice(0, 300), agree: who.agree ? 'yes' : '',
        meal_pref: prefs.meal_pref, allergies: prefs.allergies, arrival_time: prefs.arrival_time,
        pickup: prefs.pickup ? 'yes' : '', pickup_info: carInfo(prefs.pickup_info), drop: prefs.drop ? 'yes' : '', drop_info: carInfo(prefs.drop_info), activities: acts.join('|'),
        guests: others.map((x) => x.trim()).filter(Boolean).join('|'),
        bill_name: bill.name || `${who.first_name} ${who.last_name}`.trim(), bill_address: bill.address, bill_city: bill.city, bill_state: bill.state, bill_pincode: bill.pincode, bill_country: bill.country,
        bill_gstin: bill.gst ? bill.gstin : '', bill_company: bill.gst ? bill.company : '',
        insurance: insurance === 'yes' ? 'yes' : '', coupon: coupon.on ? COUPON : ''
      });
      try { sessionStorage.removeItem('tg-hotel-checkout'); } catch { /* private mode */ }
      if (hotel) removeRecent(`checkout:${hotel.hotel.id}`);
      // no payment gateway yet: the booking is submitted (or, in the test demo, confirmed); its own page shows where it stands
      if (!r.payment) return navigate(`/hotels/world/booking?t=${encodeURIComponent(r.token)}`);
      setStarted(r);
      scrollUp();
    } catch (err) {
      fail(err);
      if (err instanceof ApiError && err.fields && Object.keys(err.fields).length) setCk(Math.min(...Object.keys(err.fields).map(stepOf)));
    } finally {
      setBusy(false);
    }
  };

  /** the checks a step needs before Next (the server checks everything again) */
  const checkStep = (n: number): Fields => {
    const f: Fields = {};
    if (n === 0) {
      if (!who.first_name.trim()) f.first_name = 'Enter the first name, as on the ID shown at the hotel.';
      if (!who.last_name.trim()) f.last_name = 'Enter the last name, as on the ID.';
      if (!EMAIL_OK.test(who.email.trim())) f.email = 'Enter a valid email address: the booking is sent to it.';
      if (who.mobile.replace(/\D/g, '').length < 7) f.mobile = 'Enter the mobile number: the booking is sent on WhatsApp.';
    }
    if (n === 1) {
      if (!bill.address.trim()) f.bill_address = 'Enter the billing address.';
      if (!bill.city.trim()) f.bill_city = 'Enter the city.';
      if (!bill.state.trim()) f.bill_state = 'Choose the state.';
      if (bill.country === 'IN' ? !/^[1-9][0-9]{5}$/.test(bill.pincode.trim()) : bill.pincode.trim().length < 3) f.bill_pincode = bill.country === 'IN' ? 'Enter the 6-digit pincode.' : 'Enter the postal code.';
      if (bill.gst && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(bill.gstin.trim().toUpperCase())) f.bill_gstin = 'Enter a valid 15-character GSTIN.';
      if (bill.gst && !bill.company.trim()) f.bill_company = 'Enter the company name on the GST registration.';
    }
    if (n === 2 && !insurance) f.insurance = 'Choose whether you want travel insurance.';
    return f;
  };
  const nextStep = () => {
    const f = checkStep(ck);
    setFields(f);
    if (Object.keys(f).length) return;
    setCk((n) => Math.min(n + 1, CK_STEPS.length - 1));
    top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const goStep = (n: number) => {
    // a later step opens only when every step before it is complete
    for (let i = 0; i < n; i++) { const f = checkStep(i); if (Object.keys(f).length) { setFields(f); setCk(i); return; } }
    setFields({});
    setCk(n);
    top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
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

  // the vehicle chosen for the pick-up and drop goes with its details (our team books it and confirms the price)
  const guestsCount = hotel ? hotel.stay.adults + hotel.stay.children : 2;
  const carOf = () => prefs.car || defaultTransfer(guestsCount);
  const carInfo = (info: string) => !tester ? info : `${transferName(carOf())}${prefs.pet ? ', with a pet' : ''}: ${info.trim() || 'details to follow'}`.slice(0, 120);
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

  // ---- 3. review and book: the chosen room in full, the guest, their preferences and add-ons, the price beside it
  if (hotel && offer) {
    const h = hotel.hotel;
    const room = (h.rooms || []).find((r) => offer.roomId && r.id === offer.roomId) || null;
    const photos = room?.photos.length ? room.photos : h.images.slice(0, 6);
    const pic = photos[Math.min(roomPic, Math.max(0, photos.length - 1))];
    const setP = (k: 'meal_pref' | 'allergies' | 'arrival_time' | 'pickup_info' | 'drop_info') => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setPrefs((x) => ({ ...x, [k]: e.target.value }));
    const hasMap = !!(h.lat && h.lng);
    // upgrades from the hotel's own rates for the same room: free cancellation, and other meal plans
    const same = hotel.offers.filter((o) => o.offerId !== offer.offerId && (offer.roomId ? o.roomId === offer.roomId : o.name === offer.name) && o.rooms === offer.rooms);
    const cheapest = (l: Offer[]) => l.sort((x, y) => x.total - y.total)[0] || null;
    const upgrades = {
      cancel: !offer.refundable ? cheapest(same.filter((o) => o.refundable && o.board === offer.board)) : null,
      meals: [...new Set(same.filter((o) => o.board && o.board !== offer.board).map((o) => o.board))].map((bd) => cheapest(same.filter((o) => o.board === bd))!).filter(Boolean).slice(0, 3)
    };
    const discount = coupon.on && offer.currency === 'INR' ? Math.min(500, offer.total) : 0;
    const finalTotal = Math.max(0, offer.total - discount);
    return (
      <div ref={top} className="world-top-anchor">
      <form className="rb" onSubmit={(e) => { e.preventDefault(); if (ck < CK_STEPS.length - 1) nextStep(); else void book(); }} noValidate data-testid="world-guest">
        <button type="button" className="btn btn-link cab-back rb-back" onClick={() => { if (ck > 0) setCk(ck - 1); else { setOffer(null); setError(''); setFields({}); } }}>&larr; {ck > 0 ? `Back to ${CK_STEPS[ck - 1].toLowerCase()}` : 'Back to rooms'}</button>
        <h2 className="rb-title">Complete your booking</h2>
        <ol className="ck-steps" data-testid="ck-steps">
          {CK_STEPS.map((l, i) => (
            <li key={l} className={i === ck ? 'on' : i < ck ? 'done' : ''}>
              <button type="button" onClick={() => goStep(i)} aria-current={i === ck ? 'step' : undefined}><b>{i < ck ? <CheckCircle2 size={15} /> : i + 1}</b><span>{l}</span></button>
            </li>
          ))}
        </ol>
        <div className="rb-grid">
          <div className="rb-main">

            {ck === 0 && (
              <>
            <section className="rb-card" data-testid="ck-guests">
              <h3 className="cab-step-title ck-h">Who's checking in? <small className="ck-req">* Required</small></h3>
              <p className="rb-muted ck-why">Main guest, as on their photo ID. The booking is sent to this email and on WhatsApp to this number.</p>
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
            </section>

            <section className="rb-card" data-testid="ck-others">
              <h3 className="cab-step-title">Other guests <small className="rb-muted">optional, can be added later</small></h3>
              {Array.from({ length: Math.max(0, hotel.stay.adults + hotel.stay.children - 1) }, (_, i) => (
                <div className="form-group" key={i}>
                  <label className="form-label" htmlFor={`ck-g${i}`}>Guest {i + 2}{i >= hotel.stay.adults - 1 ? ' (child)' : ''}: full name</label>
                  <input id={`ck-g${i}`} className="form-control" value={others[i] || ''} onChange={(e) => setOthers((l) => { const n = [...l]; n[i] = e.target.value; return n; })} maxLength={80} placeholder="As on their photo ID" data-testid="ck-guest" />
                </div>
              ))}
              {hotel.stay.adults + hotel.stay.children <= 1 && <p className="rb-muted">Only you are staying. Change the guests on the search to add more.</p>}
              <FieldError f={fields} k="guests" />
              <div className="form-group">
                  <label className="form-label" htmlFor="wh-req">Requests for the hotel</label>
                  <input id="wh-req" className="form-control" value={who.special_requests} onChange={setW('special_requests')} placeholder="e.g. late arrival, twin beds, a quiet room (not guaranteed)" maxLength={300} />
                </div>
  
            </section>
              </>
            )}

            {ck === 1 && (
              <section className="rb-card" data-testid="ck-billing">
                <h3 className="cab-step-title">Billing details</h3>
                <p className="rb-muted ck-why">For your invoice. Taxes are worked out from the billing state.</p>
                <div className="form-group">
                  <label className="form-label" htmlFor="ck-bname">Name on the invoice</label>
                  <input id="ck-bname" className="form-control" value={bill.name} onChange={(e) => setBill((x) => ({ ...x, name: e.target.value }))} placeholder={`${who.first_name} ${who.last_name}`.trim() || 'Full name'} maxLength={120} />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="ck-addr">Address *</label>
                  <input id="ck-addr" className="form-control" value={bill.address} onChange={(e) => setBill((x) => ({ ...x, address: e.target.value }))} placeholder="House / flat, street, area" maxLength={250} autoComplete="street-address" data-testid="ck-addr" />
                  <FieldError f={fields} k="bill_address" />
                </div>
                <div className="ck-grid-3">
                  <div className="form-group">
                    <label className="form-label" htmlFor="ck-city">City *</label>
                    <input id="ck-city" className="form-control" value={bill.city} onChange={(e) => setBill((x) => ({ ...x, city: e.target.value }))} maxLength={80} autoComplete="address-level2" data-testid="ck-city" />
                    <FieldError f={fields} k="bill_city" />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="ck-state">State *</label>
                    {bill.country === 'IN' ? (
                      <select id="ck-state" className="form-control" value={bill.state} onChange={(e) => setBill((x) => ({ ...x, state: e.target.value }))} data-testid="ck-state">
                        <option value="">Choose…</option>
                        {IN_STATES.map((st) => <option key={st}>{st}</option>)}
                      </select>
                    ) : <input id="ck-state" className="form-control" value={bill.state} onChange={(e) => setBill((x) => ({ ...x, state: e.target.value }))} maxLength={80} />}
                    <FieldError f={fields} k="bill_state" />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="ck-pin">{bill.country === 'IN' ? 'Pincode *' : 'Postal code *'}</label>
                    <input id="ck-pin" className="form-control" value={bill.pincode} onChange={(e) => setBill((x) => ({ ...x, pincode: e.target.value }))} inputMode={bill.country === 'IN' ? 'numeric' : 'text'} maxLength={10} autoComplete="postal-code" data-testid="ck-pin" />
                    <FieldError f={fields} k="bill_pincode" />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="ck-country">Country</label>
                  <select id="ck-country" className="form-control" value={bill.country} onChange={(e) => setBill((x) => ({ ...x, country: e.target.value, state: '' }))}>
                    {(countries.length ? countries : [{ code: 'IN', name: 'India' }]).map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
                  </select>
                </div>
                <label className={`rb-tx${bill.gst ? ' on' : ''}`}>
                  <input type="checkbox" checked={bill.gst} onChange={(e) => setBill((x) => ({ ...x, gst: e.target.checked }))} data-testid="ck-gst" />
                  <span><b>I have a GST number</b><small>Claim GST input credit on this stay (business travel)</small></span>
                </label>
                {bill.gst && (
                  <div className="form-grid-2">
                    <div className="form-group">
                      <label className="form-label" htmlFor="ck-gstin">GSTIN *</label>
                      <input id="ck-gstin" className="form-control" value={bill.gstin} onChange={(e) => setBill((x) => ({ ...x, gstin: e.target.value.toUpperCase() }))} maxLength={15} placeholder="29ABCDE1234F1Z5" />
                      <FieldError f={fields} k="bill_gstin" />
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="ck-co">Company name *</label>
                      <input id="ck-co" className="form-control" value={bill.company} onChange={(e) => setBill((x) => ({ ...x, company: e.target.value }))} maxLength={120} />
                      <FieldError f={fields} k="bill_company" />
                    </div>
                  </div>
                )}
              </section>
            )}

            {ck === 2 && (
              <>
                {(upgrades.cancel || upgrades.meals.length > 0) && (
                  <section className="rb-card" data-testid="ck-upgrades">
                    <h3 className="cab-step-title">Upgrade your stay</h3>
                    <p className="rb-muted ck-why">Live prices from the hotel for the same room.</p>
                    <div className="ck-ups">
                      {upgrades.cancel && (
                        <button type="button" className="ck-up" onClick={() => setOffer(upgrades.cancel!)} data-testid="ck-up-cancel">
                          <CheckCircle2 size={18} /><span><b>Free cancellation</b><small><CancelLine o={upgrades.cancel} /></small></span>
                          <em>+{money(upgrades.cancel.total - offer.total, offer.currency)}</em>
                        </button>
                      )}
                      {upgrades.meals.map((m) => (
                        <button type="button" key={m.offerId} className="ck-up" onClick={() => setOffer(m)} data-testid="ck-up-meal">
                          <Coffee size={18} /><span><b>{m.board}</b><small>{m.refundable ? 'Free cancellation' : 'Non-refundable'}</small></span>
                          <em>{m.total >= offer.total ? '+' : '−'}{money(Math.abs(m.total - offer.total), offer.currency)}</em>
                        </button>
                      ))}
                    </div>
                  </section>
                )}
                <section className="rb-card" data-testid="rb-prefs">
                  <h3 className="cab-step-title">Meals and arrival</h3>
              <div className="rb-pref-grid">
                  <div className="form-group">
                    <label className="form-label">Food preference</label>
                    <div className="rb-seg" role="radiogroup" aria-label="Food preference">
                      {['', 'Vegetarian', 'Non-vegetarian', 'Jain', 'Vegan', 'Eggetarian'].map((m) => (
                        <button key={m || 'any'} type="button" role="radio" aria-checked={prefs.meal_pref === m} className={prefs.meal_pref === m ? 'on' : ''} onClick={() => setPrefs((x) => ({ ...x, meal_pref: m }))} data-testid="rb-meal">{m || 'No preference'}</button>
                      ))}
                    </div>
                  </div>
                  <div className="form-grid-2">
                    <div className="form-group">
                      <label className="form-label" htmlFor="rb-allergy">Food allergies</label>
                      <input id="rb-allergy" className="form-control" value={prefs.allergies} onChange={setP('allergies')} placeholder="e.g. peanuts, gluten, shellfish" maxLength={150} />
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="rb-arrive">Arriving at the hotel around</label>
                      <input id="rb-arrive" type="time" className="form-control" value={prefs.arrival_time} onChange={setP('arrival_time')} />
                      <FieldError f={fields} k="arrival_time" />
                    </div>
                  </div>
                </div>
                <h3 className="cab-step-title rb-sub">Pick-up and drop</h3>
                <div className="rb-transfer">
                  <label className={`rb-tx${prefs.pickup ? ' on' : ''}`}>
                    <input type="checkbox" checked={prefs.pickup} onChange={(e) => setPrefs((x) => ({ ...x, pickup: e.target.checked }))} data-testid="rb-pickup" />
                    <span><b>Pick-up to the hotel</b><small>From the airport, station or bus stand on {nice(hotel.stay.checkIn)}</small></span>
                  </label>
                  {prefs.pickup && <input className="form-control" value={prefs.pickup_info} onChange={setP('pickup_info')} placeholder="Flight or train number and arrival time, or the pick-up address" maxLength={120} data-testid="rb-pickup-info" />}
                  <label className={`rb-tx${prefs.drop ? ' on' : ''}`}>
                    <input type="checkbox" checked={prefs.drop} onChange={(e) => setPrefs((x) => ({ ...x, drop: e.target.checked }))} data-testid="rb-drop" />
                    <span><b>Drop from the hotel</b><small>To the airport, station or bus stand on {nice(hotel.stay.checkOut)}</small></span>
                  </label>
                  {prefs.drop && <input className="form-control" value={prefs.drop_info} onChange={setP('drop_info')} placeholder="Flight or train number and departure time, or the drop address" maxLength={120} />}
                  {tester && (prefs.pickup || prefs.drop) && (
                    <>
                      <TransferPick value={carOf()} onChange={(k) => setPrefs((x) => ({ ...x, car: k }))} pax={guestsCount} city={hotel.hotel.city} date={hotel.stay.checkIn} pet={prefs.pet} testid="rb-car" />
                      <p className="rb-muted">Our team books the {transferName(carOf()).replace(/^(Hatchback|Sedan)$/, (m) => m.toLowerCase())} and confirms its price with you before you pay. Nothing is charged now. The driver's name, car number and photos come before the trip.</p>
                    </>
                  )}
                </div>
                {pets && <h3 className="cab-step-title rb-sub">Travelling with a pet?</h3>}
                {pets && <label className={`pet-toggle${prefs.pet ? ' on' : ''}`}>
                  <input type="checkbox" checked={prefs.pet} onChange={(e) => setPrefs((x) => ({ ...x, pet: e.target.checked }))} data-testid="rb-pet" />
                  <span>
                    <b>Yes, a pet is coming with us</b>
                    <small>{hotel.hotel.facilities.some((f) => /pets? (allowed|welcome|friendly)/i.test(f)) || (hotel.hotel.policies || []).some((p) => /pets are allowed/i.test(p.text))
                      ? 'This hotel lists pets as allowed. We tell the hotel, and confirm any pet fee before you pay.'
                      : 'This hotel does not list pets as allowed: our team asks the hotel first and tells you before anything is confirmed.'}</small>
                  </span>
                </label>}
  
                </section>
                <section className="rb-card" data-testid="ck-insurance">
                  <h3 className="cab-step-title">Protect your trip with travel insurance</h3>
                  <p className="rb-muted ck-why">Cover for medical emergencies, trip cancellation, delays and lost baggage. Our team sends you the plans and their price on WhatsApp; you choose before paying.</p>
                  <div className="ck-ins">
                    <label className={`rb-tx${insurance === 'yes' ? ' on' : ''}`}><input type="radio" name="ck-ins" checked={insurance === 'yes'} onChange={() => setInsurance('yes')} data-testid="ck-ins-yes" /><span><b>Yes, send me insurance plans</b><small>Price confirmed by our team before you pay</small></span></label>
                    <label className={`rb-tx${insurance === 'no' ? ' on' : ''}`}><input type="radio" name="ck-ins" checked={insurance === 'no'} onChange={() => setInsurance('no')} data-testid="ck-ins-no" /><span><b>No, I'll travel without insurance</b><small>You can still ask for it later</small></span></label>
                  </div>
                  <FieldError f={fields} k="insurance" />
                </section>
                <section className="rb-card">
                  <ThingsToDo city={h.city} country={h.country} lat={h.lat} lng={h.lng} picked={acts} onToggle={(t) => setActs((a) => (a.includes(t) ? a.filter((x) => x !== t) : [...a, t].slice(0, 10)))} title={`Add sightseeing in ${h.city || 'the area'}`} />
                </section>
              </>
            )}

            {ck === 3 && (
              <>
                <section className="rb-card" data-testid="ck-review">
                  <h3 className="cab-step-title">Check everything once</h3>
                  <dl className="ck-rev">
                    <div data-no-ask><dt>Main guest</dt><dd>{who.first_name} {who.last_name}<small>{who.email} · {who.mobile}</small></dd><button type="button" onClick={() => setCk(0)}>Edit</button></div>
                    {others.some((x) => x.trim()) && <div data-no-ask><dt>Other guests</dt><dd>{others.filter((x) => x.trim()).join(', ')}</dd><button type="button" onClick={() => setCk(0)}>Edit</button></div>}
                    {who.special_requests && <div data-no-ask><dt>Requests</dt><dd>{who.special_requests}</dd><button type="button" onClick={() => setCk(0)}>Edit</button></div>}
                    <div data-no-ask><dt>Billing</dt><dd>{bill.name || `${who.first_name} ${who.last_name}`}<small>{[bill.address, bill.city, bill.state, bill.pincode].filter(Boolean).join(', ')}{bill.gst ? ` · GSTIN ${bill.gstin} (${bill.company})` : ''}</small></dd><button type="button" onClick={() => setCk(1)}>Edit</button></div>
                    <div><dt>Room</dt><dd>{offer.name}<small>{offer.board || 'Room only'} · <CancelLine o={offer} /></small></dd><button type="button" onClick={() => setCk(2)}>Change</button></div>
                    <div><dt>Add-ons</dt><dd>{[prefs.meal_pref && `${prefs.meal_pref} food`, prefs.allergies && `allergies: ${prefs.allergies}`, prefs.arrival_time && `arriving ${prefs.arrival_time}`, prefs.pickup && (tester ? `pick-up (${transferName(carOf())})` : 'pick-up'), prefs.drop && (tester ? `drop (${transferName(carOf())})` : 'drop'), prefs.pet && 'with a pet', ...acts].filter(Boolean).join(' · ') || 'None'}</dd><button type="button" onClick={() => setCk(2)}>Edit</button></div>
                    <div><dt>Insurance</dt><dd>{insurance === 'yes' ? 'Yes: our team sends the plans' : 'No'}</dd><button type="button" onClick={() => setCk(2)}>Edit</button></div>
                  </dl>
                </section>
                <section className="rb-card" data-testid="ck-pay">
                  <h3 className="cab-step-title">Payment details</h3>
                  <div className="ck-pay">
                    <label className={`rb-tx${pay === 'later' ? ' on' : ''}`}><input type="radio" name="ck-pay" checked={pay === 'later'} onChange={() => setPay('later')} />
                      <span><b>{opts.demo ? 'Book now, no payment (TEST DEMO)' : 'Book now, pay later'}</b><small>{opts.demo ? 'Confirmed on our supplier\'s test system. Nothing is charged and it is not a real reservation.' : 'Nothing is charged now: our team contacts you to complete payment, then confirms.'}</small></span></label>
                    <label className="rb-tx is-off"><input type="radio" name="ck-pay" disabled /><span><b>Card, UPI or net banking</b><small>Online payment is coming soon</small></span></label>
                  </div>
                  <label className="world-agree">
                    <input type="checkbox" checked={who.agree} onChange={(e) => setWho((x) => ({ ...x, agree: e.target.checked }))} data-testid="ck-agree" />
                    <span>I accept the booking terms and this room's cancellation policy{offer.refundable ? '' : ' (non-refundable)'}.</span>
                  </label>
                  <FieldError f={fields} k="agree" />
                </section>
              </>
            )}
            {error && <div className="form-error" role="alert">{error}</div>}
            <div className="ck-nav">
              {ck > 0 && <button type="button" className="btn btn-outline" onClick={() => setCk(ck - 1)}>&larr; Back</button>}
              {ck < CK_STEPS.length - 1
                ? <button type="submit" className="btn btn-primary" data-testid="ck-next">Continue to {CK_STEPS[ck + 1].toLowerCase()} &rarr;</button>
                : <button type="submit" className="btn btn-primary" disabled={busy || !who.agree} data-testid="world-submit"><Lock size={16} /> {busy ? (payNow ? 'Holding your room…' : 'Booking with the hotel…') : payNow ? `Continue to payment · ${money(finalTotal, offer.currency)}` : opts.demo ? `Confirm booking (TEST DEMO) · ${money(finalTotal, offer.currency)}` : `Submit booking · ${money(finalTotal, offer.currency)}`}</button>}
            </div>
          </div>

          <aside className="rb-side">
            <section className="rb-card rb-sum-stay" data-testid="rb-room">
              <div className="rb-hotel">
                <div>
                  <h3>{h.name}</h3>
                  <p className="rb-muted"><MapPin size={14} /> {place(h.address, h.city)}</p>
                  {h.rating > 0 && <p className="rb-rate"><b>{h.rating.toFixed(1)}</b> {h.reviewCount > 0 ? `${h.reviewCount.toLocaleString('en-IN')} reviews` : 'Guest rating'}</p>}
                </div>
              </div>
              <div className="rb-dates">
                <div><span>Check-in</span><b>{nice(hotel.stay.checkIn)}</b><small>{h.checkIn ? `from ${h.checkIn}` : ''}</small></div>
                <div className="rb-nights">{plural(hotel.stay.nights, 'night')}</div>
                <div><span>Check-out</span><b>{nice(hotel.stay.checkOut)}</b><small>{h.checkOut ? `by ${h.checkOut}` : ''}</small></div>
                <div><span>Guests</span><b>{plural(hotel.stay.rooms, 'room')}</b><small>{guests(hotel.stay)}</small></div>
              </div>
              <div className="rb-room">
                <div className="rb-gallery">
                  {pic ? <img src={pic} alt={offer.name} referrerPolicy="no-referrer" /> : <div className="rb-noimg"><BedDouble size={40} /></div>}
                  {photos.length > 1 && (
                    <div className="rb-thumbs">
                      {photos.slice(0, 8).map((u, i) => <button key={u} type="button" className={i === roomPic ? 'on' : ''} onClick={() => setRoomPic(i)} aria-label={`Photo ${i + 1}`}><img src={u} alt="" loading="lazy" referrerPolicy="no-referrer" /></button>)}
                    </div>
                  )}
                </div>
                <div className="rb-room-info">
                  <small className="rb-kicker">Your room</small>
                  <h4>{offer.name}</h4>
                  <ul className="rb-facts">
                    {room?.size && <li><Maximize2 size={14} /> {room.size}</li>}
                    {room?.beds && <li><BedDouble size={14} /> {room.beds}</li>}
                    {!!room?.views.length && <li><Eye size={14} /> {room.views.join(', ')}</li>}
                    {(room?.sleeps || offer.sleeps) > 0 && <li><Users size={14} /> Sleeps {room?.sleeps || offer.sleeps}</li>}
                  </ul>
                  <ul className="rb-incl">
                    <li className={/breakfast|board|inclusive/i.test(offer.board) ? 'is-yes' : ''}><Coffee size={14} /> {offer.board || 'Room only'}</li>
                    <li className={offer.refundable ? 'is-yes' : 'is-no'}>{offer.refundable ? <CheckCircle2 size={14} /> : <XCircle size={14} />} <CancelLine o={offer} /></li>
                    {offer.rooms > 1 && <li>{plural(offer.rooms, 'room')} of this type</li>}
                  </ul>
                  {!!room?.amenities.length && <ul className="rb-amen">{room.amenities.slice(0, 12).map((a) => <li key={a}>{a}</li>)}</ul>}
                </div>
              </div>
              {hasMap && (
                <div className="rb-map">
                  <HotelMap height={220} pins={[{ id: h.id, lat: Number(h.lat), lng: Number(h.lng), label: h.name.slice(0, 22), title: h.name, sub: place(h.address, h.city) }]} onOpen={() => window.open(`https://www.google.com/maps/search/?api=1&query=${h.lat},${h.lng}`, '_blank', 'noopener')} openText="Open in Google Maps" />
                  <a className="rb-maplink" href={`https://www.google.com/maps/dir/?api=1&destination=${h.lat},${h.lng}`} target="_blank" rel="noopener noreferrer"><MapPin size={14} /> Directions to the hotel</a>
                </div>
              )}
            </section>
            <div className="rb-card rb-sum" data-testid="rb-summary">
              <h3>Price details</h3>
              <table className="stay-price">
                <tbody>
                  <tr><td>Room charges<small className="rb-muted"> · {plural(hotel.stay.rooms, 'room')} × {plural(hotel.stay.nights, 'night')}</small></td><td>{money(offer.total, offer.currency)}</td></tr>
                  <tr><td className="rb-muted">Taxes and fees</td><td className="rb-muted">Included</td></tr>
                  {offer.payAtHotel > 0 && <tr><td>Local taxes, paid at the hotel</td><td>{money(offer.payAtHotel, offer.currency)}</td></tr>}
                  {discount > 0 && <tr className="ck-disc"><td>Coupon {COUPON}</td><td>−{money(discount, offer.currency)}</td></tr>}
                  {insurance === 'yes' && <tr><td>Travel insurance</td><td className="rb-muted">Quote to follow</td></tr>}
                  {(prefs.pickup || prefs.drop) && <tr><td>{[prefs.pickup && 'Pick-up', prefs.drop && 'drop'].filter(Boolean).join(' and ')}{tester && ` · ${transferName(carOf())}`}</td><td className="rb-muted">Quote to follow</td></tr>}
                  {acts.length > 0 && <tr><td>{plural(acts.length, 'activity', 'activities')}</td><td className="rb-muted">Quote to follow</td></tr>}
                  <tr className="stay-price-total"><td>{payNow ? 'Total to pay now' : 'Final amount'}</td><td data-testid="ck-final">{money(finalTotal, offer.currency)}</td></tr>
                </tbody>
              </table>
              <div className="ck-coupon">
                {coupon.on
                  ? <p className="ck-coupon-on"><CheckCircle2 size={15} /> <b>{COUPON}</b> applied: {money(discount, offer.currency)} off your first booking <button type="button" onClick={() => setCoupon({ code: '', on: false })}>Remove</button></p>
                  : !couponOpen && !fields.coupon ? <button type="button" className="ck-coupon-link" onClick={() => setCouponOpen(true)} data-testid="ck-coupon-open">Use a coupon</button>
                  : <div className="ck-coupon-in">
                      <input className="form-control" value={coupon.code} onChange={(e) => setCoupon({ code: e.target.value.toUpperCase(), on: false })} placeholder="Coupon code" maxLength={20} aria-label="Coupon code" data-testid="ck-coupon" />
                      <button type="button" className="btn btn-outline" onClick={() => { if (coupon.code.trim() === COUPON && offer.currency === 'INR') { setCoupon({ code: COUPON, on: true }); setFields((f) => { const n = { ...f }; delete n.coupon; return n; }); } else setFields((f) => ({ ...f, coupon: offer.currency === 'INR' ? 'This code is not valid.' : 'This code works on prices in rupees.' })); }}>Apply</button>
                    </div>}
                <FieldError f={fields} k="coupon" />
              </div>
              <p className="rb-muted ck-sum-note"><Lock size={12} /> Room price checked live with the hotel. {payNow ? '' : opts.demo ? 'TEST DEMO: nothing is charged.' : 'Nothing is charged now.'}</p>
              {!payNow && !opts.demo && <PayLaterNote what="hotel" />}
              {opts.indicative && !opts.sandbox && !opts.demo && <IndicativeNote what="hotel" />}
            </div>
          </aside>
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
          onChoose={(o) => {
            const go = () => { setOffer(o); setRoomPic(0); setError(''); setFields({}); scrollUp(); };
            // booking needs an account: sign up (or log in, "Welcome back"), then straight on to the checkout
            if (canBook && !clientRef.current) openSignIn((c) => { clientRef.current = c; fillWho(c); go(); });
            else go();
          }}
          onAsk={() => askUs(h.name, h.city, hotel.stay.nights)}
          onOpenHotel={(id) => void openHotel(id)}
          onDay={moveTo}
          childrenAges={s.ages.join(',')}
          onBack={() => { setHotel(null); setError(''); }}
        />
        {error && <div className="form-error" role="alert">{error}</div>}
        <CompareBar list={compare} onRemove={(id) => setCompare((l) => l.filter((x) => x.id !== id))} onClear={() => setCompare([])} onOpen={(id) => void openHotel(id)} />
      </div>
    );
  }

  // ---- 1. search: the bar on top, then the hotels with the filters beside them
  return (
    <div ref={top} className="wh">
      <form className="wh-bar is-pill" onSubmit={find} noValidate>
        <InnerSearch kind="hotels" onSearch={() => void find()} busy={busy && !hotel && !all} testId="world-search"
          addon={<InnerAddon on={!!fly} onChange={(v) => setFly(v ? flyFor(s.city) : null)} text="Add a flight to Smart Bundle & Save*" note={`*₹${PROMO.amount} off your first stay with code ${PROMO.code}`} testId="wh-add-flight" />}>
          {fly && <PlaceField label="Leaving from" value={{ name: flyFrom.name, sub: flyFrom.code ? `${flyFrom.code}${flyFrom.sub ? `, ${flyFrom.sub}` : ''}` : flyFrom.sub }} options={airportOptions}
            onPick={(v) => { const f = { name: v.name, sub: v.sub, code: v.code || '' }; setFlyFrom(f); setFly(flyFor(s.city, f)); }} placeholder="City or airport" icon={<Plane size={20} />} testId="wh-fly-from" />}
          <InnerSlot icon={<MapPin size={20} />} className="wh-f-where">
            <WhereTo value={s.city} country={s.country} countryName={countries.find((c) => c.code === s.country)?.name || ''}
              onType={(v) => setS((x) => ({ ...x, city: v, place: '' }))} onPick={(p) => { if (fly) setFly(flyFor(p.name)); if (p.kind === 'hotel') void pickPlace(p); else void find(undefined, { city: p.name, country: p.country, place: p.id }); }} />
          </InnerSlot>
          <RangeField start={s.check_in} end={s.check_out} min={inDays(0)} testId="wh-dates" onChange={(a, b) => setS((x) => ({ ...x, check_in: a, check_out: b }))}
            prices={dayPrices.prices} low={dayPrices.low} priceNote={dayPrices.note} onView={dayPrices.onView} />
          <InnerSlot icon={<Users size={20} />} className="is-right wh-f-guests">
            <GuestsPicker rooms={s.rooms} adults={s.adults} ages={s.ages} onChange={(v) => setS((x) => ({ ...x, ...v }))} />
          </InnerSlot>
        </InnerSearch>
        {(['city', 'country', 'check_in', 'check_out', 'adults', 'children_ages'] as const).some((k) => fields[k]) && (
          <div className="wh-bar-errs">{(['city', 'country', 'check_in', 'check_out', 'adults', 'children_ages'] as const).map((k) => <FieldError key={k} f={fields} k={k} />)}</div>
        )}
      </form>

      {(near.city || near.note) && !all && <p className={`wh-nearnote${near.note ? ' is-off' : ''}`} data-testid="wh-nearnote">{near.city && s.city === near.city ? <><MapPin size={13} /> Showing stays near you, in {near.city}.</> : near.note}</p>}
      {opts.sandbox && <div className="world-test-note wh-note">Test mode, shown only to testers: bookings made here are tests and no real money is taken.</div>}
      {opts.indicative && !opts.sandbox && <IndicativeNote what="hotel" />}
      {!canBook && <div className="world-test-note world-showcase-note wh-note">Online booking opens soon: choose a room and tap <b>Ask us to book</b>, and our team books it for you.</div>}
      {all && (
        <WorldBrowse countries={countries} byCountry={world?.byCountry || {}} worldTotal={world?.total || 0}
          initial={browseFromUrl(new URLSearchParams(window.location.search), 'ALL')} stay={stayBody()} nights={nights} busy={busy} onOpen={(id) => void openHotel(id)}
          onIds={setBrowseIds} compare={compare} onCompare={toggleCompare} />
      )}
      {all && error && <div className="form-error" role="alert">{error}</div>}
      {!all && error && !results && <div className="form-error" role="alert">{error}</div>}
      {!all && busy && !results && <PageLoader path="/hotels" inline text="Finding hotels and live prices" />}
      {!all && busy && !results && (
        <div className="wh-skel" aria-label="Finding hotels">{Array.from({ length: 4 }, (_, n) => <div key={n} />)}</div>
      )}

      {!all && results && (
        <div className="stay-results" data-testid="world-results">
          {error && <div className="form-error" role="alert">{error}</div>}
          {carAdd && (
            <div className="wh-bundle" data-testid="wh-car">
              <span className="wh-bundle-ico" aria-hidden="true"><img src="/images/icons/tab-cars.webp" alt="" width={40} height={40} /></span>
              <span className="wh-bundle-t"><b>Car added to your trip</b><small>Airport transfers or a car with driver in {results.stay.city}</small></span>
              <button type="button" className="wh-bundle-go" onClick={() => navigate(`/cabs?type=airport`)} data-testid="wh-car-go">See cars</button>
            </div>
          )}
          {fly && (() => {
            // "Add a flight" was ticked under Stays: the flight for the same trip is one tap away (real fares on /flights)
            const st = results.stay, n = Number(s.adults) || 1, toName = fly.toName || results.stay.city || '';
            const f = new URLSearchParams({ from: fly.from, fromName: fly.fromName, ...(fly.to ? { to: fly.to, toName } : {}), date: st.checkIn, ret: st.checkOut, a: String(n), c: '0', i: '0', cabin: 'ECONOMY' });
            return (
              <div className="wh-bundle" data-testid="wh-bundle">
                <span className="wh-bundle-ico" aria-hidden="true"><img src="/images/icons/tab-flights.webp" alt="" width={40} height={40} /></span>
                <span className="wh-bundle-t"><b>Flight added to your trip <em className="wh-bundle-save">Save ₹{PROMO.amount} on this stay with {PROMO.code}</em></b><small>{fly.fromName} → {toName} · {shortDay(st.checkIn)} – {shortDay(st.checkOut)} · {n} traveller{n === 1 ? '' : 's'}</small></span>
                {fly.to
                  ? <button type="button" className="wh-bundle-go" onClick={() => navigate(`/flights?${f}`)} data-testid="wh-bundle-flights">See flights</button>
                  : <button type="button" className="wh-bundle-go" onClick={() => navigate(`/enquiry?destination=${encodeURIComponent(toName)}`)}>Ask us for the flight</button>}
              </div>
            );
          })()}
          {results.hotels.length === 0 ? (
            <div className="cab-none"><p>We found no hotels in <strong>{results.stay.city}</strong> for these dates and guests{results.catalogue ? ` (we checked ${results.catalogue.toLocaleString('en-IN')} hotels listed there)` : ''}. Check the spelling, try a nearby city or other dates.</p></div>
          ) : (
            <>
              <WorldResults stay={results.stay} hotels={results.hotels} busy={busy} onOpen={(id) => void openHotel(id)}
                catalogue={results.catalogue} catalogueCapped={results.catalogueCapped} more={!!results.more} moreBusy={moreBusy} moreError={moreError} onMore={() => void loadMore()} indicative={!!opts.indicative && !opts.sandbox}
                compare={compare} onCompare={toggleCompare} childrenAges={s.ages.join(',')} />
            </>
          )}
        </div>
      )}
      <CompareBar list={compare} onRemove={(id) => setCompare((l) => l.filter((x) => x.id !== id))} onClear={() => setCompare([])} onOpen={(id) => void openHotel(id)} />
    </div>
  );
};

/** /hotels/world/booking?t=…: the customer's booking. Coming back from the payment box confirms it. */
export const WorldBookingPage: React.FC = () => {
  usePageTitle('Your hotel booking | TripGalileo');
  const { client } = useSite();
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
      <div className="site-content-white">
        <section className="section-wrapper">
          <div className="container stay-wrap">
            {busy && !b && <div className="enquiry-card"><p>Loading your booking… please keep this page open.</p></div>}
            {error && !b && <div className="enquiry-card"><div className="form-error" role="alert">{error}</div></div>}
            {b && ok && (
              <>
                <BookedReceipt b={b} money={money} signedIn={!!client} cancelLine={<CancelLine o={b} />}
                  actions={b.canCancel && !sure ? <button type="button" className="btn btn-link rc-cancel" onClick={() => setSure(true)}>Cancel booking</button> : null} />
                {error && <div className="form-error" role="alert">{error}</div>}
                {b.canCancel && sure && (
                  <div className="cab-none rc-sure" role="alert">
                    <p>{b.refundable && b.freeCancelUntil && new Date(b.freeCancelUntil) > new Date() ? 'You will get a full refund.' : b.refundable ? 'A cancellation charge may apply.' : 'This room is non-refundable: you will not get the money back.'} Cancel this booking?</p>
                    <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void cancel()}>{busy ? 'Cancelling…' : 'Yes, cancel it'}</button>{' '}
                    <button type="button" className="btn btn-link" onClick={() => setSure(false)}>Keep it</button>
                  </div>
                )}
              </>
            )}
            {b && !ok && (
              <div className="enquiry-card" data-testid="world-booking">
                {ok ? <CheckCircle2 size={44} className="enquiry-success-icon" /> : null}
                <h3 data-testid="booking-head">{ok ? (b.demo ? `Booking confirmed (TEST DEMO) · ${b.ref}` : `Booked! Your reference is ${b.ref}`) : b.status === 'requested' ? `Booking submitted · ${b.ref}` : `${b.statusText} · ${b.ref}`}</h3>
                {b.demo && <div className="world-test-note" data-testid="demo-note"><b>TEST DEMO.</b> This booking is confirmed on our hotel supplier's test system. No payment was taken and it is not a real hotel reservation.</div>}
                {(ok || b.status === 'requested') && <p className="ck-sent" data-testid="booking-sent"><MessageCircle size={15} /> We send these details to your WhatsApp and email. Keep this page link too: it always shows the latest status.</p>}
                {submitted && <StatusChips status={b.status} paymentText={b.payment?.text || 'Payment pending'} sandbox={b.sandbox} />}
                {b.sandbox && !b.demo && <div className="world-test-note">Test booking: no real reservation, no real money.</div>}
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
                {b.extras && (
                  <ul className="rb-noted" data-testid="booking-extras">
                    {b.extras.meal && <li><b>Food</b> {b.extras.meal}</li>}
                    {b.extras.allergies && <li><b>Allergies</b> {b.extras.allergies}</li>}
                    {b.extras.arrival && <li><b>Arriving</b> around {b.extras.arrival}</li>}
                    {b.extras.pickup && <li><b>Pick-up</b> {b.extras.pickup}</li>}
                    {b.extras.drop && <li><b>Drop</b> {b.extras.drop}</li>}
                    {b.extras.activities.length > 0 && <li><b>Sightseeing</b> {b.extras.activities.join(', ')}</li>}
                    {!!b.extras.guests?.length && <li><b>Other guests</b> {b.extras.guests.join(', ')}</li>}
                    {b.extras.insurance && <li><b>Insurance</b> plans to follow on WhatsApp</li>}
                    {b.extras.coupon && <li><b>Coupon</b> {b.extras.coupon}, applied when you pay</li>}
                    {b.extras.billing && <li><b>Billing</b> {[b.extras.billing.name, b.extras.billing.address, b.extras.billing.city, b.extras.billing.state, b.extras.billing.pincode].filter(Boolean).join(', ')}{b.extras.billing.gstin ? ` · GSTIN ${b.extras.billing.gstin}` : ''}</li>}
                    <li className="rb-muted">Our team arranges these and confirms any price with you before you pay.</li>
                  </ul>
                )}
                <table className="stay-price">
                  <tbody>
                    <tr><td>Main guest</td><td>{b.guest}</td></tr>
                    <tr className="stay-price-total"><td>{b.demo ? 'Total (not charged, TEST DEMO)' : paid || !b.payment ? 'Total paid' : submitted ? 'Total (price checked when you submitted)' : 'Total'}</td><td>{money(b.total, b.currency)}</td></tr>
                    {(submitted || b.demo) && b.payment && <tr><td>Payment</td><td data-testid="payment-row">{b.payment.text}</td></tr>}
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
            {b && b.hotel.lat && b.hotel.lng && (
              <div className="enquiry-card rb-after">
                <h3 className="cab-step-title">Where you are staying</h3>
                <HotelMap height={260} pins={[{ id: b.hotel.id, lat: Number(b.hotel.lat), lng: Number(b.hotel.lng), label: b.hotel.name.slice(0, 22), title: b.hotel.name, sub: place(b.hotel.address, b.hotel.city) }]} onOpen={() => window.open(`https://www.google.com/maps/dir/?api=1&destination=${b.hotel.lat},${b.hotel.lng}`, '_blank', 'noopener')} openText="Get directions" />
              </div>
            )}
            {b && !['cancelled', 'cancelled_with_charges', 'withdrawn', 'failed'].includes(b.status) && (b.hotel.city || b.hotel.lat) && (
              <div className="enquiry-card rb-after">
                <ThingsToDo city={b.hotel.city} country={b.hotel.country} lat={b.hotel.lat} lng={b.hotel.lng} title={`Make the most of ${b.hotel.city || 'your trip'}: sightseeing & activities`} />
              </div>
            )}
          </div>
        </section>
      </div>
    </>
  );
};
