import React, { useEffect, useRef, useState } from 'react';
import { BedDouble, CheckCircle2, ChevronLeft, ChevronRight, Lock, MapPin, Printer, Search, Star, Users, X, XCircle } from 'lucide-react';
import { PageHero } from '../components/site/PageHero';
import { navigate, usePageTitle } from '../router';
import { useSite } from '../context/SiteContext';
import { stayApi, CabApiError as ApiError, type Fields } from '../services/cabApi';
import { WorldResults, type WorldHotelCard } from '../components/hotels/WorldResults';
import { BookingProgress, IndicativeNote, PayLaterNote, StatusChips } from '../components/booking/PayPending';

/**
 * Hotels worldwide (Nuitee, through TripGalileo_Platform /stay-api/world): search a city anywhere, see a
 * hotel's rooms, fill in the guest, pay in Nuitee's secure payment box, and the booking is confirmed.
 * Prices, the hold and the booking are all decided on the server; this page only shows them.
 */

/** canBook: false while only looking is open (NUITEE_SHOWCASE): the visitor asks us to book instead */
export interface WorldOptions { on: boolean; canBook?: boolean; sandbox: boolean; /** every visitor, sandbox prices: our team confirms the price */ indicative?: boolean; currency: string; /** false: no payment gateway yet, the booking is submitted with payment pending */ payNow?: boolean }
interface Offer { offerId: string; name: string; board: string; sleeps: number; rooms: number; total: number; currency: string; payAtHotel: number; refundable: boolean; freeCancelUntil: string | null }
type HotelCard = WorldHotelCard;
interface StayInfo { checkIn: string; checkOut: string; nights: number; rooms: number; adults: number; children: number; city?: string; country?: string }
/** /world/search: one page of priced hotels; catalogue = hotels listed in the city (read up to a cap) */
interface SearchResult { stay: StayInfo; hotels: HotelCard[]; notShown?: number; page?: number; more?: boolean; catalogue?: number; catalogueCapped?: boolean; lastAdded?: number }
interface Hotel { id: string; name: string; address: string; city: string; country: string; stars: number; rating: number; reviewCount: number; description: string; important: string; images: string[]; facilities: string[]; checkIn: string; checkOut: string }
/** real guest reviews from the hotel supplier, with its summary by topic (0-10) */
interface Reviews { total: number; topics: { name: string; rating: number; text: string }[]; reviews: { name: string; country: string; type: string; date: string; score: number; headline: string; pros: string; cons: string }[] }
type HotelView = { hotel: Hotel; offers: Offer[]; reviews?: Reviews | null; stay: StayInfo };
const scoreWord = (n: number) => (n >= 9 ? 'Exceptional' : n >= 8.5 ? 'Excellent' : n >= 8 ? 'Very good' : n >= 7 ? 'Good' : n >= 6 ? 'Pleasant' : 'Fair');
const reviewDay = (d: string) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(`${d}T12:00:00Z`).toLocaleDateString('en-IN', { month: 'short', year: 'numeric', timeZone: 'UTC' }) : '');

/** what guests say: the score, the topics and the latest reviews */
const GuestReviews: React.FC<{ r: Reviews; rating: number; count: number }> = ({ r, rating, count }) => {
  const [all, setAll] = useState(false);
  const list = all ? r.reviews : r.reviews.slice(0, 4);
  return (
    <section className="world-reviews" aria-label="Guest reviews" data-testid="world-reviews">
      <h3 className="stay-results-title">What guests say</h3>
      {rating > 0 && (
        <div className="world-review-score">
          <b>{rating.toFixed(1)}</b>
          <div><strong>{scoreWord(rating)}</strong><small>{(count || r.total).toLocaleString('en-IN')} verified reviews</small></div>
        </div>
      )}
      {r.topics.length > 0 && (
        <ul className="world-review-topics">
          {r.topics.map((t) => (
            <li key={t.name} title={t.text}>
              <span>{t.name}</span>
              <span className="world-review-bar" aria-hidden="true"><i style={{ width: `${t.rating * 10}%` }} /></span>
              <b>{t.rating.toFixed(1)}</b>
            </li>
          ))}
        </ul>
      )}
      <div className="world-review-list">
        {list.map((v, i) => (
          <article className="world-review" key={`${v.name}-${i}`}>
            <header><b>{v.name || 'Guest'}</b><small>{[v.type, v.country, reviewDay(v.date)].filter(Boolean).join(' · ')}</small><span className="world-review-mark">{v.score.toFixed(0)}/10</span></header>
            {v.headline && <p className="world-review-head">“{v.headline}”</p>}
            {v.pros && <p className="world-review-pro"><CheckCircle2 size={14} /> {v.pros}</p>}
            {v.cons && <p className="world-review-con"><XCircle size={14} /> {v.cons}</p>}
          </article>
        ))}
      </div>
      {r.reviews.length > 4 && <button type="button" className="btn btn-outline btn-sm" onClick={() => setAll((x) => !x)}>{all ? 'Show fewer reviews' : `Show ${r.reviews.length - 4} more reviews`}</button>}
    </section>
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

const Stars: React.FC<{ n: number }> = ({ n }) => (n > 0 ? <span className="world-stars" aria-label={`${n} stars`}>{Array.from({ length: Math.min(5, Math.round(n)) }, (_, i) => <Star key={i} size={13} fill="currentColor" />)}</span> : null);
const Rating: React.FC<{ r: number; c: number }> = ({ r, c }) => (r > 0 ? <span className="world-rating"><b>{r.toFixed(1)}</b>{c > 0 && <small> · {c.toLocaleString('en-IN')} reviews</small>}</span> : null);

const CancelLine: React.FC<{ o: { refundable: boolean; freeCancelUntil: string | null } }> = ({ o }) =>
  o.refundable ? (
    <span className="world-cancel ok"><CheckCircle2 size={14} /> Free cancellation{o.freeCancelUntil ? ` until ${when(o.freeCancelUntil)}` : ''}</span>
  ) : (
    <span className="world-cancel no"><XCircle size={14} /> Non-refundable</span>
  );

/** the photo strip and full-screen viewer for a hotel's photos */
const Gallery: React.FC<{ name: string; images: string[] }> = ({ name, images }) => {
  const [open, setOpen] = useState<number | null>(null);
  useEffect(() => {
    if (open === null) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(null);
      if (e.key === 'ArrowRight') setOpen((x) => ((x ?? 0) + 1) % images.length);
      if (e.key === 'ArrowLeft') setOpen((x) => ((x ?? 0) - 1 + images.length) % images.length);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [open, images.length]);
  if (!images.length) return null;
  const shown = images.slice(0, 5);
  return (
    <>
      <div className={`stay-gallery stay-gallery-${Math.min(4, shown.length)}`}>
        {shown.slice(0, 4).map((src, n) => (
          <button type="button" key={src} className="stay-gallery-item" onClick={() => setOpen(n)} aria-label={`Photo ${n + 1} of ${images.length}`}>
            <img src={src} alt={name} loading="lazy" referrerPolicy="no-referrer" />
            {n === 3 && images.length > 4 && <span className="stay-gallery-more">+{images.length - 4}</span>}
          </button>
        ))}
      </div>
      {open !== null && (
        <div className="stay-viewer" role="dialog" aria-modal="true" aria-label={`${name} photos`} onClick={() => setOpen(null)}>
          <button type="button" className="stay-viewer-close" onClick={() => setOpen(null)} aria-label="Close"><X size={22} /></button>
          <figure onClick={(e) => e.stopPropagation()}>
            <img src={images[open]} alt={name} referrerPolicy="no-referrer" />
            <figcaption>{name} · {open + 1} of {images.length}</figcaption>
          </figure>
          {images.length > 1 && (
            <>
              <button type="button" className="stay-viewer-nav prev" onClick={(e) => { e.stopPropagation(); setOpen((open - 1 + images.length) % images.length); }} aria-label="Previous photo"><ChevronLeft size={28} /></button>
              <button type="button" className="stay-viewer-nav next" onClick={(e) => { e.stopPropagation(); setOpen((open + 1) % images.length); }} aria-label="Next photo"><ChevronRight size={28} /></button>
            </>
          )}
        </div>
      )}
    </>
  );
};

/** search, hotel, guest and payment, inside the hotels page */
export const WorldHotels: React.FC<{ opts: WorldOptions }> = ({ opts }) => {
  const { client } = useSite();
  const q = new URLSearchParams(window.location.search);
  const [countries, setCountries] = useState<{ code: string; name: string }[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [s, setS] = useState(() => {
    const checkIn = /^\d{4}-\d{2}-\d{2}$/.test(q.get('in') || '') ? (q.get('in') as string) : inDays(7);
    return { country: (q.get('country') || 'IN').toUpperCase().slice(0, 2), city: (q.get('city') || '').slice(0, 80), check_in: checkIn, check_out: plusDays(checkIn, 2), rooms: '1', adults: '2', ages: [] as string[] };
  });
  const [results, setResults] = useState<SearchResult | null>(null);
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

  useEffect(() => {
    stayApi<{ countries: { code: string; name: string }[] }>('/world/countries').then((r) => setCountries(r.countries)).catch(() => setCountries([]));
  }, []);
  useEffect(() => {
    setCities([]);
    if (!/^[A-Z]{2}$/.test(s.country)) return;
    stayApi<{ cities: string[] }>(`/world/cities?country=${s.country}`).then((r) => setCities(r.cities)).catch(() => setCities([]));
  }, [s.country]);

  const fail = (err: unknown) => {
    setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    setFields(err instanceof ApiError ? err.fields : {});
  };
  const stayBody = () => ({ check_in: s.check_in, check_out: s.check_out, rooms: s.rooms, adults: s.adults, children_ages: s.ages.join(',') });
  const set = (k: 'country' | 'city' | 'check_in' | 'check_out' | 'rooms' | 'adults') => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const v = e.target.value;
    setS((x) => {
      const n = { ...x, [k]: v };
      if (k === 'check_in' && v && n.check_out <= v) n.check_out = plusDays(v, 1);
      if (k === 'rooms' && Number(n.adults) < Number(v)) n.adults = v;
      if (k === 'country') n.city = '';
      return n;
    });
  };
  const setKids = (n: number) => setS((x) => ({ ...x, ages: Array.from({ length: n }, (_, i) => x.ages[i] ?? '8') }));

  const find = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setBusy(true);
    setError('');
    setFields({});
    setHotel(null);
    setOffer(null);
    try {
      const q = { country: s.country, city: s.city, ...stayBody() };
      setMoreError('');
      setResults(await stayApi<SearchResult>('/world/search', q));
      setAsked(q);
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
        const have = new Set(r.hotels.map((h) => h.id));
        return { ...r, hotels: [...r.hotels, ...next.hotels.filter((h) => !have.has(h.id))], page: next.page, more: next.more, lastAdded: next.hotels.filter((h) => !have.has(h.id)).length };
      });
    } catch (err) {
      setMoreError(err instanceof Error ? err.message : 'Could not load more hotels. Please try again.');
    } finally {
      setMoreBusy(false);
    }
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
      <div className="world-hotel" ref={top} data-testid="world-hotel">
        <button type="button" className="btn btn-link cab-back" onClick={() => { setHotel(null); setError(''); }}>&larr; Back to hotels</button>
        <article className="stay-card">
          <Gallery name={h.name} images={h.images} />
          <header className="stay-card-head">
            <div>
              <h2>{h.name} <Stars n={h.stars} /></h2>
              <div className="stay-card-meta"><MapPin size={13} /> {place(h.address, h.city)} <Rating r={h.rating} c={h.reviewCount} /></div>
            </div>
          </header>
          {h.description && <p className="stay-desc world-desc">{h.description}</p>}
          {h.facilities.length > 0 && <ul className="stay-amen">{h.facilities.slice(0, 18).map((a) => <li key={a}>{a}</li>)}</ul>}
          <h3 className="stay-results-title">Rooms for {plural(hotel.stay.nights, 'night')}, {guests(hotel.stay)}{hotel.stay.rooms > 1 ? ` in ${plural(hotel.stay.rooms, 'room')}` : ''}</h3>
          {hotel.offers.length === 0 ? (
            <div className="cab-none"><p>No room is free at this hotel for these dates. Try other dates or another hotel.</p></div>
          ) : (
            <div className="stay-rooms">
              {hotel.offers.map((o) => (
                <div className="stay-room" key={o.offerId}>
                  <div className="stay-room-info">
                    <b><BedDouble size={15} /> {o.name}</b>
                    <span>{o.board || 'Room only'}{o.sleeps ? <> · <Users size={13} /> Sleeps {o.sleeps}</> : null}</span>
                    <CancelLine o={o} />
                  </div>
                  <div className="stay-room-buy">
                    <b>{money(o.total, o.currency)}</b>
                    <small>total for {plural(hotel.stay.nights, 'night')}{o.payAtHotel > 0 ? ` + ${money(o.payAtHotel, o.currency)} local tax at the hotel` : ''}</small>
                    {canBook
                      ? <button type="button" className="btn btn-primary btn-sm" onClick={() => { setOffer(o); setError(''); setFields({}); scrollUp(); }}>Choose</button>
                      : <button type="button" className="btn btn-primary btn-sm" onClick={() => askUs(h.name, h.city, hotel.stay.nights)}>Ask us to book</button>}
                  </div>
                </div>
              ))}
            </div>
          )}
          {(h.checkIn || h.checkOut) && <div className="cab-note">{h.checkIn ? `Check-in from ${h.checkIn}` : ''}{h.checkIn && h.checkOut ? ' · ' : ''}{h.checkOut ? `check-out by ${h.checkOut}` : ''}</div>}
          {h.important && <details className="world-important"><summary>Important information from the hotel</summary><p>{h.important}</p></details>}
          {hotel.reviews && (hotel.reviews.reviews.length > 0 || hotel.reviews.topics.length > 0) && <GuestReviews r={hotel.reviews} rating={h.rating} count={h.reviewCount} />}
        </article>
        {error && <div className="form-error" role="alert">{error}</div>}
      </div>
    );
  }

  // ---- 1. search
  return (
    <div ref={top}>
      <form className="enquiry-card wh-form" onSubmit={find} noValidate data-testid="world-search">
        <h2 className="enquiry-title wh-title">Find a hotel anywhere in the world</h2>
        {opts.sandbox && <div className="world-test-note">Test mode, shown only to testers: bookings made here are tests and no real money is taken.</div>}
        {opts.indicative && !opts.sandbox && <IndicativeNote what="hotel" />}
        {!canBook && <div className="world-test-note world-showcase-note">Look through hotels in every country and city, from 5-star to 2-star. Online booking opens soon: choose a room and tap <b>Ask us to book</b>, and our team books it for you.</div>}
        <div className="stay-search world-search">
          <div className="form-group">
            <label className="form-label" htmlFor="wh-country">Country *</label>
            <select id="wh-country" className="form-control" value={s.country} onChange={set('country')}>
              {!countries.some((c) => c.code === s.country) && <option value={s.country}>{s.country === 'IN' ? 'India' : s.country}</option>}
              {countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
            </select>
            <FieldError f={fields} k="country" />
          </div>
          <div className="form-group stay-city">
            <label className="form-label" htmlFor="wh-city">City *</label>
            <input id="wh-city" className="form-control" list="wh-city-list" value={s.city} onChange={set('city')} placeholder="e.g. Dubai, Paris, Bali" maxLength={80} autoComplete="off" />
            <datalist id="wh-city-list">{cities.slice(0, 400).map((c) => <option key={c} value={c} />)}</datalist>
            <FieldError f={fields} k="city" />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="wh-in">Check-in *</label>
            <input id="wh-in" type="date" min={inDays(0)} className="form-control" value={s.check_in} onChange={set('check_in')} />
            <FieldError f={fields} k="check_in" />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="wh-out">Check-out *</label>
            <input id="wh-out" type="date" min={s.check_in ? plusDays(s.check_in, 1) : inDays(1)} className="form-control" value={s.check_out} onChange={set('check_out')} />
            <FieldError f={fields} k="check_out" />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="wh-rooms">Rooms</label>
            <select id="wh-rooms" className="form-control" value={s.rooms} onChange={set('rooms')}>
              {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
            <FieldError f={fields} k="rooms" />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="wh-adults">Adults</label>
            <select id="wh-adults" className="form-control" value={s.adults} onChange={set('adults')}>
              {Array.from({ length: 30 }, (_, i) => i + 1).filter((n) => n >= Number(s.rooms) && n <= Number(s.rooms) * 6).map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
            <FieldError f={fields} k="adults" />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="wh-kids">Children</label>
            <select id="wh-kids" className="form-control" value={s.ages.length} onChange={(e) => setKids(Number(e.target.value))}>
              {Array.from({ length: 9 }, (_, i) => i).map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
        </div>
        {s.ages.length > 0 && (
          <div className="world-ages">
            <span className="form-label">Age of each child on check-in day</span>
            <div>
              {s.ages.map((a, i) => (
                <select key={i} className="form-control" aria-label={`Age of child ${i + 1}`} value={a} onChange={(e) => setS((x) => ({ ...x, ages: x.ages.map((v, j) => (j === i ? e.target.value : v)) }))}>
                  {Array.from({ length: 18 }, (_, n) => n).map((n) => <option key={n} value={n}>{n === 0 ? 'under 1' : `${n} yr`}</option>)}
                </select>
              ))}
            </div>
            <FieldError f={fields} k="children_ages" />
          </div>
        )}
        {error && !results && <div className="form-error" role="alert">{error}</div>}
        <button type="submit" className="btn btn-primary cab-wide" disabled={busy}><Search size={16} /> {busy && !results ? 'Searching hotels…' : nights ? `Search ${plural(nights, 'night')}` : 'Search'}</button>
      </form>

      {results && (
        <div className="stay-results" data-testid="world-results">
          {error && <div className="form-error" role="alert">{error}</div>}
          {results.hotels.length === 0 ? (
            <div className="cab-none"><p>No hotel in <strong>{results.stay.city}</strong> has a room free for these dates and guests{results.catalogue ? ` (we checked ${results.catalogue.toLocaleString('en-IN')}${results.catalogueCapped ? '+' : ''} hotels listed there)` : ''}. Try other dates or a nearby city.</p></div>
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
