import React, { useEffect, useState } from 'react';
import { Bike, Bus, BusFront, Car, CarFront, CheckCircle2, Clock, Dog, Gem, Luggage, MapPin, Route as RouteIcon, Search, Send, BadgeCheck, Users } from 'lucide-react';
import { PageLoader } from '../components/common/PageLoader';
import { CabsSoon } from '../components/cabs/CabsSoon';
import { usePageTitle } from '../router';
import { useSite } from '../context/SiteContext';
import { cabApi, CabApiError as ApiError, type Fields } from '../services/cabApi';
import { testerNow } from '../services/tester';
import { navigate } from '../router';
import { holidayCart, useHolidayCart } from '../services/holidayCart';
import { mapsKey, roadRoute, loadMaps, type Point, type Route } from '../services/googleMaps';
import { PlaceSearch } from '../components/maps/PlaceSearch';
import { TripMap } from '../components/maps/TripMap';
import { RideApp } from '../components/ride/RideApp';
import '../styles/cabs-look.css';

/**
 * Cabs: the customer picks a city and a trip, sees a price for each vehicle type, and books.
 * Pay later for now: the vendor gets the trip on WhatsApp and the customer gets a confirmation.
 * With no cab in that city a request goes to the TripGalileo team instead.
 * The prices come from TripGalileo_Platform (/cab-api), worked out there, never here.
 * Holiday package pages open this with ?city=…&type=…&pkg=<package title>.
 * With a Google Maps key (from /cab-api/options): pickup and drop are searched on Google, shown on a map
 * with the road route, and the route's distance is used for the price. Without one: typed addresses.
 * "Ride" (components/ride/RideApp): the taxi-app way, now or scheduled, on the open map, while the
 * platform says rides are on (testers, until the owner turns them on for everyone).
 */

interface Options { cities: string[]; vehicles: Record<string, string>; tripTypes: Record<string, string> }
interface Offer { vehicle_category: string; label: string; total: string; pet_fare?: string | null }
interface TourPackage { id: number; title: string; city: string; vehicle: string; duration: string; includes: string; total: string }
interface Done { kind: 'booking' | 'request'; ref: string; total?: string; what: string; manage?: string }
const NEEDS_DROP = (t: string) => t !== 'local';
/** a pictogram per kind of vehicle, for the vehicle cards */
const VEHICLE_ICON: Record<string, React.ElementType> = { bike: Bike, hatchback: Car, sedan: Car, suv: CarFront, muv: CarFront, luxury: Gem, tempo_traveller: BusFront, mini_bus: BusFront, bus: Bus };
/** "SUV (6–7 seats)" → ["SUV", "6–7 seats"] */
const splitLabel = (label: string): [string, string] => { const m = /^(.*?)\s*\(([^)]*)\)\s*$/.exec(label); return m ? [m[1]!, m[2]!] : [label, '']; };
/** tomorrow 09:00, as the date-time picker wants it */
const tomorrow = () => {
  const d = new Date(Date.now() + 86400_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T09:00`;
};

const FieldError: React.FC<{ f: Fields; k: string }> = ({ f, k }) => (f[k] ? <div className="cab-field-error">{f[k]}</div> : null);

export const CabsPage: React.FC = () => {
  const { tenant, client } = useSite();
  usePageTitle(`Cabs – Airport Transfers, Local & Outstation | ${tenant.agencyName}`, 'Book a verified cab for your airport transfer, sightseeing day or outstation trip. See the price first, pay later.');
  const q = new URLSearchParams(window.location.search);
  const forPackage = (q.get('pkg') || '').slice(0, 150);

  /** cabs are open to testers only for now: everyone else sees "launching soon" */
  const [tester, setTester] = useState<boolean | null>(null);
  useEffect(() => { void testerNow().then(setTester); }, []);
  const [opts, setOpts] = useState<Options | null>(null);
  const [trip, setTrip] = useState({
    city: (q.get('city') || '').slice(0, 80),
    trip_type: ['airport', 'point', 'local', 'outstation'].includes(q.get('type') || '') ? (q.get('type') as string) : 'airport',
    pickup_at: tomorrow(),
    pickup_address: '',
    drop_address: '',
    est_km: '',
    est_hours: '',
    days: '1',
    passengers: '2',
    with_pet: ''
  });
  const [who, setWho] = useState({ customer_name: client ? String(client.display_name || client.name || '') : '', customer_mobile: String(client?.mobile || ''), flight_number: '' });
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [pick, setPick] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fields, setFields] = useState<Fields>({});
  const [done, setDone] = useState<Done | null>(null);
  const [packages, setPackages] = useState<TourPackage[]>([]);
  const [pkg, setPkg] = useState<TourPackage | null>(null);
  const cart = useHolidayCart();
  const [added, setAdded] = useState('');
  const [mapsOn, setMapsOn] = useState(false);
  const [points, setPoints] = useState<{ pickup: Point | null; drop: Point | null }>({ pickup: null, drop: null });
  const [route, setRoute] = useState<Route | null>(null);
  // Ride now (a car in minutes) next to booking for later: only while the platform says it is on
  const [rideOn, setRideOn] = useState(false);
  const [mode, setMode] = useState<'now' | 'later'>(() => (sessionStorage.getItem('tg:ride') ? 'now' : 'later'));
  useEffect(() => {
    if (q.get('pkg') || q.get('type')) return;
    cabApi<{ on: boolean }>('/ride/enabled').then((r) => {
      setRideOn(!!r.on);
      if (r.on && !sessionStorage.getItem('tg:ride-seen')) setMode('now');
    }).catch(() => setRideOn(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const later = () => {
    sessionStorage.setItem('tg:ride-seen', '1');
    setMode('later');
    setTrip((cur) => ({ ...cur, trip_type: 'point' }));
  };

  useEffect(() => {
    void mapsKey().then((k) => setMapsOn(!!k));
  }, []);
  // the road route between the two places chosen on the map: its km are used for the price
  useEffect(() => {
    const { pickup, drop } = points;
    if (!pickup || !drop || !NEEDS_DROP(trip.trip_type) || pkg) return setRoute(null);
    let gone = false;
    void loadMaps().then(async (g) => {
      if (!g || gone) return;
      const r = await roadRoute(g, pickup, drop);
      if (gone) return;
      setRoute(r);
      setTrip((cur) => ({ ...cur, est_km: String(Math.max(1, Math.ceil(r.km))) }));
      setOffers(null);
    });
    return () => {
      gone = true;
    };
  }, [points, trip.trip_type, pkg]);
  useEffect(() => {
    cabApi<Options>('/options').then(setOpts).catch(() => setOpts({ cities: [], vehicles: {}, tripTypes: { airport: 'Airport transfer', point: 'City point to point', local: 'Local package (hours + km)', outstation: 'Outstation (per km)' } }));
  }, []);
  // tour packages for the chosen city
  useEffect(() => {
    const city = trip.city.trim();
    if (city.length < 2) return setPackages([]);
    const t = setTimeout(() => cabApi<{ packages: TourPackage[] }>(`/packages?city=${encodeURIComponent(city)}`).then((r) => setPackages(r.packages)).catch(() => setPackages([])), 300);
    return () => clearTimeout(t);
  }, [trip.city]);

  const setT = (k: keyof typeof trip) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setTrip({ ...trip, [k]: e.target.value });
    setOffers(null);
    setPick('');
    setAdded('');
  };
  const setW = (k: keyof typeof who) => (e: React.ChangeEvent<HTMLInputElement>) => setWho({ ...who, [k]: e.target.value });
  const fail = (err: unknown) => {
    setError((err as Error).message);
    setFields(err instanceof ApiError ? err.fields : {});
  };
  const dropPoint = NEEDS_DROP(trip.trip_type) ? points.drop : points.pickup;
  const tripBody = () => ({
    ...trip,
    drop_address: NEEDS_DROP(trip.trip_type) ? trip.drop_address : trip.pickup_address,
    ...(points.pickup ? { pickup_lat: points.pickup.lat, pickup_lng: points.pickup.lng } : {}),
    ...(dropPoint ? { drop_lat: dropPoint.lat, drop_lng: dropPoint.lng } : {})
  });
  /** an address typed by hand (no point on the map), or a place chosen in Google's search */
  const typed = (k: 'pickup' | 'drop') => (text: string) => {
    setTrip((cur) => ({ ...cur, [`${k}_address`]: text }));
    setPoints((cur) => ({ ...cur, [k]: null }));
    setOffers(null);
    setPick('');
  };
  const picked = (k: 'pickup' | 'drop') => (text: string, p: Point) => {
    setTrip((cur) => ({ ...cur, [`${k}_address`]: text }));
    setPoints((cur) => ({ ...cur, [k]: p }));
    setOffers(null);
    setPick('');
    setAdded('');
  };

  const seePrices = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setFields({});
    try {
      const r = await cabApi<{ offers: Offer[] }>('/quote', tripBody());
      setOffers(r.offers);
      setPick(r.offers[0]?.vehicle_category || '');
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  const book = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setFields({});
    try {
      if (pkg) {
        const r = await cabApi<{ ref: string; total: string; manage?: string }>('/book-package', { package_id: pkg.id, pickup_at: trip.pickup_at, pickup_address: trip.pickup_address, passengers: trip.passengers, ...who });
        setDone({ kind: 'booking', ref: r.ref, total: r.total, what: pkg.title, manage: r.manage });
      } else {
        const r = await cabApi<{ kind: 'booking' | 'request'; ref: string; total?: string; manage?: string }>('/book', { ...tripBody(), ...who, vehicle_category: pick, package_title: forPackage });
        setDone({ ...r, what: `${opts?.vehicles[pick] || 'Cab'}, ${opts?.tripTypes[trip.trip_type] || ''}`.replace(/, $/, '') });
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  // the holiday cart: this cab or tour goes with a stay and other cabs into one booking (checked by the server first)
  const addToCart = async () => {
    setBusy(true);
    setError('');
    setFields({});
    try {
      const item = pkg
        ? await holidayCart.add({ kind: 'tour', package_id: pkg.id, pickup_at: trip.pickup_at, pickup_address: trip.pickup_address, passengers: trip.passengers })
        : await holidayCart.add({ kind: 'cab', ...tripBody(), vehicle_category: pick, flight_number: who.flight_number, package_title: forPackage });
      setAdded(item.title);
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  const atText = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const min = new Date(Date.now() + 2 * 3600_000 + 60_000);
  const minAt = atText(min);
  /** the earliest pickup: 2 hours from now (the partner accepts and sends a driver), on the next quarter hour */
  const soonest = () => {
    const d = new Date(Date.now() + 2 * 3600_000 + 5 * 60_000);
    d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15, 0, 0);
    setTrip((cur) => ({ ...cur, pickup_at: atText(d) }));
    setOffers(null);
  };
  const whenButtons = (
    <button type="button" className="btn btn-link btn-sm cab-soonest" onClick={soonest}><Clock size={13} /> Soonest (in about 2 hours)</button>
  );
  const types = opts?.tripTypes || {};
  const t = trip.trip_type;
  const choosing = offers !== null || !!pkg;

  const contact = (
    <div className="cab-step">
      <h3 className="cab-step-title">Your details</h3>
      <div className="form-grid-2">
        <div className="form-group">
          <label className="form-label" htmlFor="cab-name">Full name *</label>
          <input id="cab-name" className="form-control" value={who.customer_name} onChange={setW('customer_name')} autoComplete="name" />
          <FieldError f={fields} k="customer_name" />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="cab-mobile">Mobile / WhatsApp *</label>
          <input id="cab-mobile" type="tel" inputMode="tel" className="form-control" value={who.customer_mobile} onChange={setW('customer_mobile')} placeholder="98765 43210" autoComplete="tel" />
          <FieldError f={fields} k="customer_mobile" />
        </div>
      </div>
      {!pkg && t === 'airport' && (
        <div className="form-group">
          <label className="form-label" htmlFor="cab-flight">Flight number</label>
          <input id="cab-flight" className="form-control" value={who.flight_number} onChange={setW('flight_number')} placeholder="e.g. 6E 241" maxLength={20} />
        </div>
      )}
      {error && <div className="form-error" role="alert">{error}</div>}
      {added && (
        <div className="cart-added" role="status">
          <CheckCircle2 size={16} /> Added to your holiday cart: {added}.{' '}
          <a href="/trip" onClick={(e) => { e.preventDefault(); navigate('/trip'); }}>See the cart ({cart.length})</a>
        </div>
      )}
      <div className="cart-choice">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          <Send size={16} /> {busy ? 'Booking…' : offers && offers.length === 0 && !pkg ? 'Send request' : 'Book now, pay later'}
        </button>
        {(pkg || (offers && offers.length > 0)) && (
          <button type="button" className="btn btn-outline" disabled={busy} onClick={() => void addToCart()} data-testid="add-to-cart">
            <Luggage size={16} /> Add to holiday cart
          </button>
        )}
      </div>
      <p className="cab-note">No payment now. Free cancellation until {pkg ? '24 hours before the start' : '2 hours before pickup'}. The driver's name and car number come to your WhatsApp before the trip, and you can watch the driver coming on the map from your booking page.</p>
    </div>
  );

  if (tester === null) return <PageLoader path="/cabs" />;
  if (!tester) return <div className="site-content-white"><CabsSoon /></div>;
  return (
    <>
      <div className="site-content-white">
        <section className="section-wrapper">
          <div className="container cab-wrap">
            <a className="drive-with-us" href="/drive" data-testid="cabs-drive-link"><BadgeCheck size={16} /> <span><b>Drive with TripGalileo</b> · sign up as a chauffeur and earn</span></a>
            {rideOn && !done && !pkg && (
              <div className="ride-modes" role="tablist" aria-label="Kind of cab">
                <button type="button" role="tab" aria-selected={mode === 'now'} className={`ride-mode${mode === 'now' ? ' is-on' : ''}`} onClick={() => setMode('now')} data-testid="mode-now">
                  <Car size={18} /> <span><b>Ride</b><small>Bike, auto or car · now or scheduled</small></span>
                </button>
                <button type="button" role="tab" aria-selected={mode === 'later'} className={`ride-mode${mode === 'later' ? ' is-on' : ''}`} onClick={() => { sessionStorage.setItem('tg:ride-seen', '1'); setMode('later'); }} data-testid="mode-later">
                  <Clock size={18} /> <span><b>Airport, rental, outstation</b><small>Transfers, hourly packages, trips</small></span>
                </button>
              </div>
            )}
            {rideOn && mode === 'now' && !done && !pkg ? (
              <RideApp name={who.customer_name} mobile={who.customer_mobile} onMoreWays={later} />
            ) : done ? (
              <div className="enquiry-card enquiry-success" data-testid="cab-done">
                <CheckCircle2 size={44} className="enquiry-success-icon" />
                {done.kind === 'booking' ? (
                  <>
                    <h3>Booked! Your reference is {done.ref}</h3>
                    <p>
                      <strong>{done.what}</strong>, about <strong>{done.total}</strong> including GST. We have sent the trip to the cab partner. You will get a WhatsApp on{' '}
                      <strong>{who.customer_mobile}</strong> with the driver's name, car number and your trip OTP.
                    </p>
                    <p className="cart-cancel">Free cancellation until {pkg ? '24 hours before the start' : '2 hours before pickup'}.</p>
                    {done.manage && (
                      <p><a className="btn btn-primary" href={`/booking/${done.manage}`} onClick={(e) => { e.preventDefault(); navigate(`/booking/${done.manage}`); }} data-testid="cab-manage">See or cancel your booking</a></p>
                    )}
                  </>
                ) : (
                  <>
                    <h3>Request sent: {done.ref}</h3>
                    <p>
                      We do not have that cab listed in {trip.city} yet. Our team will find one and call you on <strong>{who.customer_mobile}</strong> with the price.
                    </p>
                  </>
                )}
                <button className="btn btn-outline" onClick={() => { setDone(null); setOffers(null); setPkg(null); }}>Book another cab</button>
              </div>
            ) : (
              <form className="enquiry-card" onSubmit={choosing ? book : seePrices} noValidate>
                {forPackage && <div className="cab-for-pkg"><MapPin size={14} /> For your holiday: <strong>{forPackage}</strong></div>}
                {pkg ? (
                  <div className="cab-step">
                    <h2 className="enquiry-title">{pkg.title}</h2>
                    <p className="enquiry-subtitle">{pkg.city} · {pkg.vehicle} · {pkg.duration} · <strong>{pkg.total}</strong> including GST</p>
                    <div className="form-grid-2">
                      <div className="form-group">
                        <label className="form-label" htmlFor="pkg-at">Pickup date and time *</label>
                        <input id="pkg-at" type="datetime-local" min={minAt} className="form-control" value={trip.pickup_at} onChange={setT('pickup_at')} />
                        {whenButtons}
                        <FieldError f={fields} k="pickup_at" />
                      </div>
                      <div className="form-group">
                        <label className="form-label" htmlFor="pkg-from">Pickup from *</label>
                        <PlaceSearch id="pkg-from" value={trip.pickup_address} placeholder="Hotel or address" onType={typed('pickup')} onPick={picked('pickup')} />
                        <FieldError f={fields} k="pickup_address" />
                      </div>
                    </div>
                    <button type="button" className="btn btn-link cab-back" onClick={() => setPkg(null)}>&larr; Back to cabs</button>
                  </div>
                ) : (
                  <div className="cab-step">
                    <h2 className="enquiry-title">Book a cab</h2>
                    <div className="cab-types" role="radiogroup" aria-label="Trip type">
                      {Object.entries(types).map(([k, label]) => (
                        <button type="button" key={k} role="radio" aria-checked={t === k} className={`cab-type${t === k ? ' is-on' : ''}`} onClick={() => { setTrip({ ...trip, trip_type: k }); setOffers(null); }}>
                          {label.replace(/ \(.*\)$/, '')}
                        </button>
                      ))}
                    </div>
                    <div className="form-grid-2">
                      <div className="form-group">
                        <label className="form-label" htmlFor="cab-city">City *</label>
                        <input id="cab-city" className="form-control" list="cab-city-list" value={trip.city} onChange={setT('city')} placeholder="e.g. Goa" maxLength={80} autoComplete="off" />
                        <datalist id="cab-city-list">{opts?.cities.map((c) => <option key={c} value={c} />)}</datalist>
                        <FieldError f={fields} k="city" />
                      </div>
                      <div className="form-group">
                        <label className="form-label" htmlFor="cab-at">Pickup date and time *</label>
                        <input id="cab-at" type="datetime-local" min={minAt} className="form-control" value={trip.pickup_at} onChange={setT('pickup_at')} />
                        {whenButtons}
                        <FieldError f={fields} k="pickup_at" />
                      </div>
                    </div>
                    <div className="form-grid-2">
                      <div className="form-group">
                        <label className="form-label" htmlFor="cab-from">{t === 'airport' ? 'Pickup (airport or address) *' : 'Pickup from *'}</label>
                        <PlaceSearch id="cab-from" value={trip.pickup_address} placeholder={t === 'airport' ? 'e.g. Goa Airport (GOI)' : 'Hotel or address'} onType={typed('pickup')} onPick={picked('pickup')} />
                        <FieldError f={fields} k="pickup_address" />
                      </div>
                      {NEEDS_DROP(t) ? (
                        <div className="form-group">
                          <label className="form-label" htmlFor="cab-to">Drop at *</label>
                          <PlaceSearch id="cab-to" value={trip.drop_address} placeholder={t === 'outstation' ? 'Destination city' : 'Hotel or address'} onType={typed('drop')} onPick={picked('drop')} />
                          <FieldError f={fields} k="drop_address" />
                        </div>
                      ) : (
                        <div className="form-group">
                          <label className="form-label" htmlFor="cab-hours">How many hours?</label>
                          <select id="cab-hours" className="form-control" value={trip.est_hours} onChange={setT('est_hours')}>
                            <option value="">Choose</option>
                            {[4, 6, 8, 10, 12].map((h) => <option key={h} value={h}>{h} hours</option>)}
                          </select>
                        </div>
                      )}
                    </div>
                    {mapsOn && (points.pickup || points.drop) && (
                      <div className="cab-map">
                        <TripMap pickup={points.pickup} drop={NEEDS_DROP(t) ? points.drop : null} path={route?.path} />
                        {route && (
                          <p className="cab-route" data-testid="cab-route">
                            <RouteIcon size={14} /> {route.byRoad ? 'By road' : 'About'}: <b>{Math.ceil(route.km)} km</b>{route.minutes ? `, about ${route.minutes >= 60 ? `${Math.floor(route.minutes / 60)} h ${route.minutes % 60} min` : `${route.minutes} min`}` : ''}. The price uses this distance.
                          </p>
                        )}
                      </div>
                    )}
                    <div className="form-grid-2">
                      <div className="form-group">
                        <label className="form-label" htmlFor="cab-km">Approx. distance (km)</label>
                        <input id="cab-km" type="number" min={0} inputMode="numeric" className="form-control" value={trip.est_km} onChange={setT('est_km')} placeholder={t === 'local' ? 'e.g. 80' : 'e.g. 40'} />
                        <FieldError f={fields} k="est_km" />
                      </div>
                      {t === 'outstation' ? (
                        <div className="form-group">
                          <label className="form-label" htmlFor="cab-days">Days</label>
                          <select id="cab-days" className="form-control" value={trip.days} onChange={setT('days')}>
                            {[1, 2, 3, 4, 5, 6, 7, 10, 14].map((n) => <option key={n} value={n}>{n}</option>)}
                          </select>
                        </div>
                      ) : (
                        <div className="form-group">
                          <label className="form-label" htmlFor="cab-pax">Passengers</label>
                          <select id="cab-pax" className="form-control" value={trip.passengers} onChange={setT('passengers')}>
                            {[1, 2, 3, 4, 5, 6, 7, 9, 12, 17, 26, 40].map((n) => <option key={n} value={n}>{n}</option>)}
                          </select>
                        </div>
                      )}
                    </div>
                    <label className="cab-pet-row" data-testid="cab-pet">
                      <input type="checkbox" checked={trip.with_pet === '1'} onChange={(e) => { setTrip({ ...trip, with_pet: e.target.checked ? '1' : '' }); setOffers(null); setPick(''); }} />
                      <Dog size={16} /> <span><b>Travelling with a pet</b><small>Only pet-friendly cars, with each car's own pet fare in the price.</small></span>
                    </label>

                    {offers === null ? (
                      <>
                        {error && <div className="form-error" role="alert">{error}</div>}
                        <button type="submit" className="btn btn-primary cab-wide" disabled={busy}><Search size={16} /> {busy ? 'Checking…' : 'See prices'}</button>
                      </>
                    ) : offers.length ? (
                      <div className="cab-offers" role="radiogroup" aria-label="Vehicle">
                        {offers.map((o) => (
                          (() => {
                            const Icon = VEHICLE_ICON[o.vehicle_category] || Car;
                            const [name, seats] = splitLabel(o.label);
                            const on = pick === o.vehicle_category;
                            return (
                              <button type="button" key={o.vehicle_category} role="radio" aria-checked={on} className={`cab-offer${on ? ' is-on' : ''}`} onClick={() => setPick(o.vehicle_category)}>
                                <span className="cab-offer-pic" aria-hidden="true"><Icon size={34} strokeWidth={1.6} /></span>
                                <span className="cab-offer-info">
                                  <span className="cab-offer-name">{name}</span>
                                  {seats && <span className="cab-offer-seats"><Users size={13} /> {seats}</span>}
                                </span>
                                <span className="cab-offer-buy">
                                  <span className="cab-offer-price">{o.total}</span>
                                  <span className="cab-offer-gst">incl. GST{o.pet_fare ? ` · pet fare ${o.pet_fare}` : ''}</span>
                                  <span className="cab-offer-pick">{on ? <><CheckCircle2 size={14} /> Selected</> : 'Select'}</span>
                                </span>
                              </button>
                            );
                          })()
                        ))}
                        <p className="cab-note">An estimate for the distance you gave. Tolls and parking, and any extra km, are added at the end of the trip.</p>
                      </div>
                    ) : (
                      <div className="cab-none">
                        <p>No cab partner in <strong>{trip.city}</strong> has listed this trip yet. Send a request and our team will find you one.</p>
                        <div className="form-group">
                          <label className="form-label" htmlFor="cab-veh">Vehicle</label>
                          <select id="cab-veh" className="form-control" value={pick} onChange={(e) => setPick(e.target.value)}>
                            <option value="">Choose</option>
                            {Object.entries(opts?.vehicles || {}).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                          </select>
                          <FieldError f={fields} k="vehicle_category" />
                        </div>
                      </div>
                    )}
                  </div>
                )}
                {choosing && contact}
              </form>
            )}

            {!done && !pkg && !(rideOn && mode === 'now') && (
              <div className="cab-rfq-card">
                <div>
                  <h3>Planning something bigger?</h3>
                  <p>A few days with a driver, a wedding group, several transfers… Tell us once and up to 5 verified cab partners send you their price. Compare and pick.</p>
                </div>
                <button type="button" className="btn btn-outline" onClick={() => navigate(`/quotes/new?${new URLSearchParams({ city: trip.city, ...(forPackage ? { pkg: forPackage } : {}) })}`)}>
                  Get quotes
                </button>
              </div>
            )}

            {!done && !pkg && !(rideOn && mode === 'now') && packages.length > 0 && (
              <div className="cab-packages">
                <h2 className="cab-packages-title">Cab tour packages in {packages[0].city}</h2>
                <div className="cab-package-grid">
                  {packages.map((p) => (
                    <div className="cab-package" key={p.id}>
                      <h3>{p.title}</h3>
                      <div className="cab-package-meta">{p.vehicle} · {p.duration}</div>
                      <p>{p.includes}</p>
                      <div className="cab-package-foot">
                        <span><strong>{p.total}</strong> incl. GST</span>
                        <button className="btn btn-primary btn-sm" onClick={() => { setPkg(p); setOffers(null); setError(''); setFields({}); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Book</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </>
  );
};
