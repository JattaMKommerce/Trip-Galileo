import React, { useEffect, useRef, useState } from 'react';
import { BedDouble, CheckCircle2, ChevronLeft, ChevronRight, Clock, Luggage, MapPin, Search, Send, Users, X } from 'lucide-react';
import { PageHero } from '../components/site/PageHero';
import { navigate, usePageTitle } from '../router';
import { useSite } from '../context/SiteContext';
import { stayApi, CabApiError as ApiError, type Fields } from '../services/cabApi';
import { marketplaceUrl } from '../services/marketplace';
import { holidayCart, useHolidayCart } from '../services/holidayCart';
import { WorldHotels, type WorldOptions } from './WorldHotels';

/**
 * Hotels and homestays: the customer searches a city and dates, sees each property's rooms with the full
 * price (GST included), and books. Choosing a room holds it for a few minutes while they enter their
 * details, so nobody else can take it meanwhile. Pay later until the payment gateway is live.
 * Everything (rooms left, prices, holds) comes from TripGalileo_Platform (/stay-api), never from here.
 */

interface Options { cities: string[]; holdMinutes: number; maxRooms: number; maxNights: number }
interface Room { id: number; name: string; meal: string; beds: string; sleeps: string; left: number; total: string; perNight: string; gstPct: number; photos?: number[] }
interface Photo { id: number; caption: string | null }
interface Property { id: number; name: string; type: string; city: string; locality: string | null; description: string; amenities: string[]; houseRules: string | null; checkInTime: string; checkOutTime: string; fromTotal: string; rooms: Room[]; photos?: Photo[]; cancelPolicy?: string; cancelUntil?: string; sample?: boolean }
interface Results { stay: { nights: number; rooms: number; adults: number; children: number; city: string }; properties: Property[] }
interface HoldView {
  state: 'active' | 'expired' | 'booked' | 'released';
  secondsLeft: number;
  property: { name: string; city: string; address: string; checkInTime: string; checkOutTime: string };
  room: { name: string; meal: string; beds: string };
  stay: { checkIn: string; checkOut: string; nights: number; rooms: number; adults: number; children: number };
  price: { roomCharges: string; gstPct: number; gst: string; total: string };
  cancel?: { policy: string; until: string };
}

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const inDays = (n: number) => ymd(new Date(Date.now() + n * 86400_000));
const plusDays = (day: string, n: number) => {
  const d = new Date(`${day}T12:00:00`);
  d.setDate(d.getDate() + n);
  return ymd(d);
};
const nice = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

const FieldError: React.FC<{ f: Fields; k: string }> = ({ f, k }) => (f[k] ? <div className="cab-field-error">{f[k]}</div> : null);

const photoUrl = (id: number) => marketplaceUrl(`/stay-api/photo/${id}`);

/** the photos partners added (TripGalileo checks each one first): the cover, a few more, and the rest in a viewer */
const StayPhotos: React.FC<{ name: string; photos: Photo[]; onOpen: (n: number) => void }> = ({ name, photos, onOpen }) => {
  if (!photos.length) return null;
  const shown = photos.slice(0, 4);
  return (
    <div className={`stay-gallery stay-gallery-${shown.length}`} data-testid="stay-gallery">
      {shown.map((ph, n) => (
        <button type="button" key={ph.id} className="stay-gallery-item" onClick={() => onOpen(n)} aria-label={`Photo ${n + 1} of ${photos.length}: ${ph.caption || name}`}>
          <img src={photoUrl(ph.id)} alt={ph.caption || name} loading="lazy" />
          {n === shown.length - 1 && photos.length > shown.length && <span className="stay-gallery-more">+{photos.length - shown.length}</span>}
        </button>
      ))}
    </div>
  );
};

/** full-screen photo viewer: arrows, swipe-free buttons, Esc to close */
const PhotoViewer: React.FC<{ name: string; photos: Photo[]; start: number; onClose: () => void }> = ({ name, photos, start, onClose }) => {
  const [n, setN] = useState(start);
  const go = (d: number) => setN((x) => (x + d + photos.length) % photos.length);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', key);
    const was = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', key);
      document.body.style.overflow = was;
    };
  });
  const ph = photos[n];
  if (!ph) return null;
  return (
    <div className="stay-viewer" role="dialog" aria-modal="true" aria-label={`${name} photos`} onClick={onClose} data-testid="stay-viewer">
      <button type="button" className="stay-viewer-close" onClick={onClose} aria-label="Close"><X size={22} /></button>
      <figure onClick={(e) => e.stopPropagation()}>
        <img src={photoUrl(ph.id)} alt={ph.caption || name} />
        <figcaption>{ph.caption || name} · {n + 1} of {photos.length}</figcaption>
      </figure>
      {photos.length > 1 && (
        <>
          <button type="button" className="stay-viewer-nav prev" onClick={(e) => { e.stopPropagation(); go(-1); }} aria-label="Previous photo"><ChevronLeft size={28} /></button>
          <button type="button" className="stay-viewer-nav next" onClick={(e) => { e.stopPropagation(); go(1); }} aria-label="Next photo"><ChevronRight size={28} /></button>
        </>
      )}
    </div>
  );
};

export const HotelsPage: React.FC = () => {
  const { tenant, client } = useSite();
  usePageTitle(`Hotels & Homestays – Book Verified Stays | ${tenant.agencyName}`, 'Book verified hotels and homestays. See the full price with GST, rooms held for you while you book, pay later.');
  const q = new URLSearchParams(window.location.search);

  const [opts, setOpts] = useState<Options | null>(null);
  const [viewer, setViewer] = useState<{ name: string; photos: Photo[]; start: number } | null>(null);
  const [s, setS] = useState(() => {
    const checkIn = /^\d{4}-\d{2}-\d{2}$/.test(q.get('in') || '') ? (q.get('in') as string) : inDays(1);
    return {
      city: (q.get('city') || '').slice(0, 80),
      check_in: checkIn,
      check_out: /^\d{4}-\d{2}-\d{2}$/.test(q.get('out') || '') ? (q.get('out') as string) : plusDays(checkIn, 2),
      rooms: '1',
      adults: '2',
      children: '0'
    };
  });
  const [results, setResults] = useState<Results | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fields, setFields] = useState<Fields>({});
  // the room being booked: its hold and what the customer enters
  const [token, setToken] = useState('');
  const [hold, setHold] = useState<HoldView | null>(null);
  const [left, setLeft] = useState(0);
  const [who, setWho] = useState({ customer_name: client ? String(client.display_name || client.name || '') : '', customer_mobile: String(client?.mobile || ''), customer_email: String(client?.email || ''), special_requests: '' });
  const [done, setDone] = useState<{ ref: string; total: string; manage?: string } | null>(null);
  const top = useRef<HTMLDivElement>(null);
  const cart = useHolidayCart();
  const [added, setAdded] = useState('');

  // hotels worldwide (Nuitee): shown first when switched on on the server
  const [world, setWorld] = useState<WorldOptions | null>(null);
  const [tab, setTab] = useState<'world' | 'partners'>(() => (q.get('tab') === 'partners' ? 'partners' : 'world'));
  useEffect(() => {
    stayApi<WorldOptions>('/world/options').then(setWorld).catch(() => setWorld(null));
  }, []);
  const pick = (t: 'world' | 'partners') => {
    setTab(t);
    const u = new URL(window.location.href);
    if (t === 'partners') u.searchParams.set('tab', 'partners');
    else u.searchParams.delete('tab');
    window.history.replaceState(window.history.state, '', u.pathname + u.search);
  };
  const showWorld = !!world?.on && tab === 'world';

  useEffect(() => {
    stayApi<Options>('/options').then(setOpts).catch(() => setOpts({ cities: [], holdMinutes: 15, maxRooms: 10, maxNights: 30 }));
  }, []);

  // the hold's countdown; at zero the rooms are let go
  useEffect(() => {
    if (!hold || hold.state !== 'active') return;
    const end = Date.now() + hold.secondsLeft * 1000;
    setLeft(hold.secondsLeft);
    const t = setInterval(() => {
      const n = Math.max(0, Math.round((end - Date.now()) / 1000));
      setLeft(n);
      if (n === 0) clearInterval(t);
    }, 1000);
    return () => clearInterval(t);
  }, [hold]);

  // leaving the page lets the held room go at once (else it is freed when the hold runs out)
  useEffect(() => {
    if (!token || done) return;
    const free = () => navigator.sendBeacon?.(marketplaceUrl(`/stay-api/hold/${token}/release`), new Blob([''], { type: 'text/plain' }));
    window.addEventListener('pagehide', free);
    return () => window.removeEventListener('pagehide', free);
  }, [token, done]);

  const set = (k: keyof typeof s) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const v = e.target.value;
    setS((cur) => {
      const next = { ...cur, [k]: v };
      // check-out follows check-in
      if (k === 'check_in' && v && next.check_out <= v) next.check_out = plusDays(v, 1);
      if (k === 'rooms' && Number(next.adults) < Number(v)) next.adults = v;
      return next;
    });
    setResults(null);
    setAdded('');
  };
  const setW = (k: keyof typeof who) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setWho({ ...who, [k]: e.target.value });
  const fail = (err: unknown) => {
    setError((err as Error).message);
    setFields(err instanceof ApiError ? err.fields : {});
  };
  const scrollUp = () => top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const find = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setBusy(true);
    setError('');
    setFields({});
    try {
      setResults(await stayApi<Results>('/search', s));
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  // the holiday cart: this room goes with cabs and tours into one booking (checked by the server first; nothing is held yet)
  const addToCart = async (room: Room) => {
    setBusy(true);
    setError('');
    setFields({});
    try {
      const item = await holidayCart.add({ kind: 'stay', room_type_id: room.id, check_in: s.check_in, check_out: s.check_out, rooms: s.rooms, adults: s.adults, children: s.children });
      setAdded(item.title);
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  const choose = async (room: Room) => {
    setBusy(true);
    setError('');
    setFields({});
    try {
      const h = await stayApi<{ token: string }>('/hold', { ...s, room_type_id: room.id });
      setToken(h.token);
      setHold(await stayApi<HoldView>(`/hold/${h.token}`));
      scrollUp();
    } catch (err) {
      fail(err);
      // the room may just have been taken: show what is left now
      void stayApi<Results>('/search', s).then(setResults).catch(() => undefined);
    } finally {
      setBusy(false);
    }
  };

  const back = () => {
    if (token) void stayApi(`/hold/${token}/release`, {}).catch(() => undefined);
    setToken('');
    setHold(null);
    setError('');
    setFields({});
    void find();
  };

  const book = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setFields({});
    try {
      setDone(await stayApi<{ ref: string; total: string; manage?: string }>(`/hold/${token}/book`, who));
      scrollUp();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  const nights = s.check_in && s.check_out && s.check_out > s.check_in ? Math.round((Date.parse(s.check_out) - Date.parse(s.check_in)) / 86400_000) : 0;
  const expired = !!hold && (hold.state !== 'active' || left === 0);
  const guests = (n: { adults: number; children: number }) => `${plural(n.adults, 'adult')}${n.children ? `, ${plural(n.children, 'child', 'children')}` : ''}`;

  return (
    <>
      <PageHero
        title="Hotels & Homestays"
        subtitle="Hotels anywhere in the world, and homestays from local partners. The full price before you book, and free cancellation on many rooms."
        crumbs={[{ label: 'Home', to: '/' }, { label: 'Hotels' }]}
      />
      <div className="site-content-white">
        <section className="section-wrapper">
          <div className="container stay-wrap" ref={top}>
            {world?.on && !hold && !done && (
              <div className="world-tabs" role="tablist" aria-label="Kind of stay">
                <button type="button" role="tab" aria-selected={tab === 'world'} className={tab === 'world' ? 'on' : ''} onClick={() => pick('world')}>Hotels worldwide</button>
                <button type="button" role="tab" aria-selected={tab === 'partners'} className={tab === 'partners' ? 'on' : ''} onClick={() => pick('partners')}>Homestays &amp; local stays</button>
              </div>
            )}
            {showWorld && world ? (
              <WorldHotels opts={world} />
            ) : done && hold ? (
              <div className="enquiry-card enquiry-success" data-testid="stay-done">
                <CheckCircle2 size={44} className="enquiry-success-icon" />
                <h3>Booked! Your reference is {done.ref}</h3>
                <p>
                  <strong>{hold.property.name}</strong>, {hold.room.name}: {nice(hold.stay.checkIn)} to {nice(hold.stay.checkOut)} ({plural(hold.stay.nights, 'night')}), <strong>{done.total}</strong> including GST.
                  The hotel has your booking. The confirmation is on its way to your WhatsApp on <strong>{who.customer_mobile}</strong>.
                </p>
                <p className="cab-note">Check-in from {hold.property.checkInTime}. Please carry a photo ID for every guest. Pay later: we will send you a payment link.</p>
                {hold.cancel && <p className="cart-cancel">Free cancellation until {hold.cancel.until}.</p>}
                {done.manage && (
                  <p><a className="btn btn-primary" href={`/booking/${done.manage}`} onClick={(e) => { e.preventDefault(); navigate(`/booking/${done.manage}`); }} data-testid="stay-manage">See or cancel your booking</a></p>
                )}
                <button className="btn btn-outline" onClick={() => { setDone(null); setHold(null); setToken(''); setResults(null); }}>Book another stay</button>
              </div>
            ) : hold ? (
              <form className="enquiry-card" onSubmit={book} noValidate data-testid="stay-hold">
                <button type="button" className="btn btn-link cab-back" onClick={back}>&larr; Back to rooms</button>
                <h2 className="enquiry-title">{hold.property.name}</h2>
                <p className="enquiry-subtitle"><MapPin size={14} /> {hold.property.address}</p>
                <div className="stay-summary">
                  <div><span>Room</span><b>{hold.room.name}</b><small>{hold.room.meal} · {hold.room.beds}</small></div>
                  <div><span>Dates</span><b>{nice(hold.stay.checkIn)} → {nice(hold.stay.checkOut)}</b><small>{plural(hold.stay.nights, 'night')} · check-in {hold.property.checkInTime}, check-out {hold.property.checkOutTime}</small></div>
                  <div><span>Guests</span><b>{plural(hold.stay.rooms, 'room')}</b><small>{guests(hold.stay)}</small></div>
                </div>
                <table className="stay-price">
                  <tbody>
                    <tr><td>Room charges</td><td>{hold.price.roomCharges}</td></tr>
                    <tr><td>GST ({hold.price.gstPct}%)</td><td>{hold.price.gst}</td></tr>
                    <tr className="stay-price-total"><td>Total</td><td>{hold.price.total}</td></tr>
                  </tbody>
                </table>
                {hold.cancel && <p className="stay-cancel" data-testid="stay-cancel"><CheckCircle2 size={15} /> {hold.cancel.policy}: you can cancel free of charge until <b>{hold.cancel.until}</b>.</p>}
                {expired ? (
                  <div className="cab-none" role="alert">
                    <p>Your hold ran out, so the room was let go. It may still be free: go back and choose it again.</p>
                    <button type="button" className="btn btn-primary" onClick={back}>See rooms again</button>
                  </div>
                ) : (
                  <>
                    <div className={`stay-timer${left < 120 ? ' is-low' : ''}`} role="timer" aria-live="off"><Clock size={16} /> <span>Room held for you: <strong>{clock(left)}</strong></span></div>
                    <div className="cab-step">
                      <h3 className="cab-step-title">Main guest</h3>
                      <div className="form-grid-2">
                        <div className="form-group">
                          <label className="form-label" htmlFor="st-name">Full name *</label>
                          <input id="st-name" className="form-control" value={who.customer_name} onChange={setW('customer_name')} autoComplete="name" />
                          <FieldError f={fields} k="customer_name" />
                        </div>
                        <div className="form-group">
                          <label className="form-label" htmlFor="st-mobile">Mobile / WhatsApp *</label>
                          <input id="st-mobile" type="tel" inputMode="tel" className="form-control" value={who.customer_mobile} onChange={setW('customer_mobile')} placeholder="98765 43210" autoComplete="tel" />
                          <FieldError f={fields} k="customer_mobile" />
                        </div>
                      </div>
                      <div className="form-grid-2">
                        <div className="form-group">
                          <label className="form-label" htmlFor="st-email">Email</label>
                          <input id="st-email" type="email" className="form-control" value={who.customer_email} onChange={setW('customer_email')} autoComplete="email" />
                          <FieldError f={fields} k="customer_email" />
                        </div>
                        <div className="form-group">
                          <label className="form-label" htmlFor="st-req">Requests for the hotel</label>
                          <input id="st-req" className="form-control" value={who.special_requests} onChange={setW('special_requests')} placeholder="e.g. arriving late, ground floor" maxLength={500} />
                        </div>
                      </div>
                      {error && <div className="form-error" role="alert">{error}</div>}
                      <button type="submit" className="btn btn-primary cab-wide" disabled={busy}><Send size={16} /> {busy ? 'Booking…' : `Book now, pay later · ${hold.price.total}`}</button>
                      <p className="cab-note">No payment now. The booking is confirmed straight away from the hotel's own calendar.</p>
                    </div>
                  </>
                )}
              </form>
            ) : (
              <>
                <form className="enquiry-card" onSubmit={find} noValidate>
                  <h2 className="enquiry-title">Find a stay</h2>
                  <div className="stay-search">
                    <div className="form-group stay-city">
                      <label className="form-label" htmlFor="st-city">City *</label>
                      <input id="st-city" className="form-control" list="st-city-list" value={s.city} onChange={set('city')} placeholder="e.g. Goa" maxLength={80} autoComplete="off" />
                      <datalist id="st-city-list">{opts?.cities.map((c) => <option key={c} value={c} />)}</datalist>
                      <FieldError f={fields} k="city" />
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="st-in">Check-in *</label>
                      <input id="st-in" type="date" min={inDays(0)} className="form-control" value={s.check_in} onChange={set('check_in')} />
                      <FieldError f={fields} k="check_in" />
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="st-out">Check-out *</label>
                      <input id="st-out" type="date" min={s.check_in ? plusDays(s.check_in, 1) : inDays(1)} className="form-control" value={s.check_out} onChange={set('check_out')} />
                      <FieldError f={fields} k="check_out" />
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="st-rooms">Rooms</label>
                      <select id="st-rooms" className="form-control" value={s.rooms} onChange={set('rooms')}>
                        {Array.from({ length: opts?.maxRooms || 10 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
                      </select>
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="st-adults">Adults</label>
                      <select id="st-adults" className="form-control" value={s.adults} onChange={set('adults')}>
                        {Array.from({ length: 20 }, (_, i) => i + 1).filter((n) => n >= Number(s.rooms)).map((n) => <option key={n} value={n}>{n}</option>)}
                      </select>
                      <FieldError f={fields} k="adults" />
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="st-kids">Children</label>
                      <select id="st-kids" className="form-control" value={s.children} onChange={set('children')}>
                        {Array.from({ length: 9 }, (_, i) => i).map((n) => <option key={n} value={n}>{n}</option>)}
                      </select>
                      <FieldError f={fields} k="children" />
                    </div>
                  </div>
                  {error && !results && <div className="form-error" role="alert">{error}</div>}
                  <button type="submit" className="btn btn-primary cab-wide" disabled={busy}><Search size={16} /> {busy && !results ? 'Searching…' : nights ? `Search ${plural(nights, 'night')}` : 'Search'}</button>
                </form>

                {results && (
                  <div className="stay-results" data-testid="stay-results">
                    {error && <div className="form-error" role="alert">{error}</div>}
                    {added && (
                      <div className="cart-added" role="status">
                        <CheckCircle2 size={16} /> Added to your holiday cart: {added}.{' '}
                        <a href="/trip" onClick={(e) => { e.preventDefault(); navigate('/trip'); }}>See the cart ({cart.length})</a> or add a cab for your arrival.
                      </div>
                    )}
                    {results.properties.length === 0 ? (
                      <div className="cab-none">
                        <p>
                          No stay in <strong>{results.stay.city}</strong> has a room free for {plural(results.stay.nights, 'night')} with {guests(results.stay)} in {plural(results.stay.rooms, 'room')}.
                          Try other dates, more rooms, or <button type="button" className="link-btn" onClick={() => navigate(`/enquiry?destination=${encodeURIComponent(results.stay.city)}`)}>ask our team</button> to find one for you.
                        </p>
                      </div>
                    ) : (
                      <>
                        <h2 className="stay-results-title">{plural(results.properties.length, 'stay')} in {results.properties[0].city} · {plural(results.stay.nights, 'night')}, {guests(results.stay)}</h2>
                        {results.properties.map((p) => (
                          <article className="stay-card" key={p.id}>
                            <StayPhotos name={p.name} photos={p.photos ?? []} onOpen={(n) => setViewer({ name: p.name, photos: p.photos ?? [], start: n })} />
                            <header className="stay-card-head">
                              <div>
                                <h3>{p.name.replace(/\s*\(Sample\)\s*$/i, '')}{(p.sample || /\(Sample\)\s*$/i.test(p.name)) && <span className="tg-sample-tag is-inline" style={{ marginLeft: 8, verticalAlign: 'middle' }}>Sample</span>}</h3>
                                <div className="stay-card-meta"><span className="stay-type">{p.type}</span> <MapPin size={13} /> {[p.locality, p.city].filter(Boolean).join(', ')}</div>
                              </div>
                              <div className="stay-from"><span>from</span><b>{p.fromTotal}</b><small>total, GST incl.</small></div>
                            </header>
                            <p className="stay-desc">{p.description}</p>
                            {p.amenities.length > 0 && <ul className="stay-amen">{p.amenities.map((a) => <li key={a}>{a}</li>)}</ul>}
                            <div className="stay-rooms">
                              {p.rooms.map((r) => (
                                <div className="stay-room" key={r.id}>
                                  {(r.photos ?? []).length > 0 && (() => {
                                    const all = p.photos ?? [];
                                    const at = Math.max(0, all.findIndex((x) => x.id === r.photos![0]));
                                    return (
                                      <button type="button" className="stay-room-photo" onClick={() => setViewer({ name: `${p.name} · ${r.name}`, photos: all, start: at })} aria-label={`Photos of ${r.name}`}>
                                        <img src={photoUrl(r.photos![0]!)} alt={r.name} loading="lazy" />
                                      </button>
                                    );
                                  })()}
                                  <div className="stay-room-info">
                                    <b><BedDouble size={15} /> {r.name}</b>
                                    <span>{r.meal} · {r.beds}</span>
                                    <span><Users size={13} /> Sleeps {r.sleeps}{r.left <= 2 && <em className="stay-left"> · only {plural(r.left, 'room')} left</em>}</span>
                                  </div>
                                  <div className="stay-room-buy">
                                    <b>{r.total}</b>
                                    <small>{r.perNight} a night · GST {r.gstPct}% incl.</small>
                                    {p.sample ? (
                                      <div className="stay-room-btns">
                                        <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate(`/enquiry?destination=${encodeURIComponent(p.city)}&notes=${encodeURIComponent(`Hotel like ${p.name.replace(/\s*\(Sample\)\s*$/i, '')} (${r.name}), ${results.stay.nights} night(s), ${guests(results.stay)}`)}`)}>Enquire</button>
                                      </div>
                                    ) : (
                                    <div className="stay-room-btns">
                                      <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => void choose(r)}>Book</button>
                                      <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => void addToCart(r)} title="Add to holiday cart" data-testid="add-to-cart"><Luggage size={14} /> Add to cart</button>
                                    </div>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                            <div className="cab-note">Check-in from {p.checkInTime} · check-out by {p.checkOutTime}{p.houseRules ? ` · ${p.houseRules}` : ''}</div>
                            {p.sample && <div className="cab-note">Sample hotel: shown so you can see how hotel booking works. Enquire and our team finds you a real hotel like it, at today's price.</div>}
                            {p.cancelUntil && !p.sample && <div className="stay-cancel"><CheckCircle2 size={14} /> Free cancellation until {p.cancelUntil}</div>}
                          </article>
                        ))}
                      </>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </section>
      </div>
      {viewer && <PhotoViewer {...viewer} onClose={() => setViewer(null)} />}
    </>
  );
};
