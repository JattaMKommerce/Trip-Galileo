import React, { useEffect, useRef, useState } from 'react';
import { Car, CheckCircle2, Clock, LocateFixed, Phone, Route as RouteIcon, Search, X } from 'lucide-react';
import { cabApi, CabApiError, type Fields } from '../../services/cabApi';
import { loadMaps, mapsKey, roadRoute, type Point, type Route } from '../../services/googleMaps';
import { navigate } from '../../router';
import { PlaceSearch } from './PlaceSearch';
import { TripMap } from './TripMap';

/**
 * Ride now: a car in minutes. The customer sets the pickup (their location or a place) and the drop,
 * sees each kind of car free nearby with its price and how soon it can come, and asks for one.
 * The request goes to the nearest free drivers on the TripGalileo Driver app; the first to accept gets it.
 * Prices and drivers come from TripGalileo_Platform (/cab-api/ride/…), never from here.
 * Shown only while /cab-api/ride/enabled says on (testers, until the owner turns it on for everyone).
 */

interface RideOption { vehicle_category: string; label: string; total: string; eta_minutes: number; cars: number }
interface Quote { km: number; minutes: number; options: RideOption[] }
interface Spot { address: string; point: Point | null }
interface Trip { ref: string; status: string; otp: string | null; driver: string; driverMobile: string; car: string; registration: string; manage: string; driverAt: (Point & { ageSeconds: number }) | null }
interface Status { status: 'searching' | 'accepted' | 'expired' | 'cancelled'; pickup: Point & { address: string }; drop: Point & { address: string }; vehicle: string; km: number; total: string; secondsLeft: number; trip?: Trip }

const SAVED = 'tg:ride';
const MY_LOCATION = 'My current location';
/** the address sent: none for the customer's own location (the server writes the pin for the driver) */
const addressOf = (s: Spot) => (s.address === MY_LOCATION ? '' : s.address);
const mins = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`);
const FieldError: React.FC<{ f: Fields; k: string }> = ({ f, k }) => (f[k] ? <div className="cab-field-error">{f[k]}</div> : null);

export const RideNow: React.FC<{ name: string; mobile: string; onLater: () => void }> = ({ name, mobile, onLater }) => {
  const [mapsOn, setMapsOn] = useState<boolean | null>(null);
  const [from, setFrom] = useState<Spot>({ address: '', point: null });
  const [to, setTo] = useState<Spot>({ address: '', point: null });
  const [route, setRoute] = useState<Route | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [pick, setPick] = useState('');
  const [who, setWho] = useState({ customer_name: name, customer_mobile: mobile });
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');
  const [fields, setFields] = useState<Fields>({});
  const [token, setToken] = useState<string>(() => sessionStorage.getItem(SAVED) || '');
  const [status, setStatus] = useState<Status | null>(null);
  const quoted = useRef('');

  useEffect(() => {
    void mapsKey().then((k) => setMapsOn(!!k));
  }, []);

  // the road route, then the cars near the pickup and their prices
  useEffect(() => {
    const a = from.point;
    const b = to.point;
    setQuote(null);
    setRoute(null);
    if (!a || !b) return;
    let gone = false;
    void (async () => {
      const g = await loadMaps();
      const r = g ? await roadRoute(g, a, b) : null;
      if (gone) return;
      setRoute(r);
      await ask(a, b, r);
    })();
    return () => {
      gone = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [from.point, to.point]);

  const ask = async (a: Point, b: Point, r: Route | null) => {
    const key = JSON.stringify([a, b]);
    quoted.current = key;
    setBusy(true);
    setError('');
    setFields({});
    try {
      const q = await cabApi<Quote>('/ride/quote', {
        pickup_lat: a.lat, pickup_lng: a.lng, drop_lat: b.lat, drop_lng: b.lng, pickup_address: addressOf(from), drop_address: addressOf(to),
        ...(r?.byRoad ? { road_km: r.km, road_minutes: r.minutes } : {})
      });
      if (quoted.current !== key) return;
      setQuote(q);
      setPick((cur) => (q.options.some((o) => o.vehicle_category === cur) ? cur : q.options[0]?.vehicle_category || ''));
    } catch (err) {
      setError((err as Error).message);
      setFields(err instanceof CabApiError ? err.fields : {});
    } finally {
      setBusy(false);
    }
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) return setError('This browser cannot share your location. Search for the pickup instead.');
    setLocating(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLocating(false);
        setFrom({ address: MY_LOCATION, point: { lat: Math.round(p.coords.latitude * 1e6) / 1e6, lng: Math.round(p.coords.longitude * 1e6) / 1e6 } });
      },
      (e) => {
        setLocating(false);
        setError(e.code === 1 ? 'Location is blocked in your browser. Allow it, or search for the pickup.' : 'Could not find your location. Search for the pickup instead.');
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 }
    );
  };

  // follow the request: searching, then the driver on the way
  useEffect(() => {
    if (!token) return;
    let gone = false;
    let timer = 0;
    const tick = async () => {
      try {
        const s = await cabApi<Status>(`/ride/${token}`);
        if (gone) return;
        setStatus(s);
        const onRoad = s.status === 'accepted' && s.trip && ['assigned', 'arrived', 'started'].includes(s.trip.status);
        if (s.status === 'searching' || onRoad) timer = window.setTimeout(tick, s.status === 'searching' ? 2500 : 5000);
        else if (s.status !== 'accepted') sessionStorage.removeItem(SAVED);
      } catch (err) {
        if (gone) return;
        if (err instanceof CabApiError && err.status === 404) {
          sessionStorage.removeItem(SAVED);
          setToken('');
          setStatus(null);
        } else timer = window.setTimeout(tick, 5000);
      }
    };
    void tick();
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, [token]);

  const request = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!from.point || !to.point) return;
    setBusy(true);
    setError('');
    setFields({});
    try {
      const r = await cabApi<{ token: string }>('/ride/request', {
        pickup_lat: from.point.lat, pickup_lng: from.point.lng, drop_lat: to.point.lat, drop_lng: to.point.lng,
        pickup_address: addressOf(from), drop_address: addressOf(to), vehicle_category: pick, ...who,
        ...(route?.byRoad ? { road_km: route.km, road_minutes: route.minutes } : {})
      });
      sessionStorage.setItem(SAVED, r.token);
      setStatus(null);
      setToken(r.token);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError((err as Error).message);
      setFields(err instanceof CabApiError ? err.fields : {});
    } finally {
      setBusy(false);
    }
  };

  const stopLooking = async () => {
    await cabApi(`/ride/${token}/cancel`, {}).catch(() => undefined);
    sessionStorage.removeItem(SAVED);
    setToken('');
    setStatus(null);
  };
  const again = () => {
    sessionStorage.removeItem(SAVED);
    setToken('');
    setStatus(null);
  };

  // ---------------------------------------------------------------- a request on its way
  if (token) {
    if (!status) return <div className="ride-box"><p className="ride-wait">Loading your ride…</p></div>;
    if (status.status === 'searching')
      return (
        <div className="ride-box" data-testid="ride-searching">
          <div className="ride-pulse" aria-hidden="true"><Car size={30} /></div>
          <h3>Finding your driver…</h3>
          <p>We sent your ride to the {status.vehicle} drivers near you. The first one to accept gets it.</p>
          <p className="ride-meta">{status.pickup.address} → {status.drop.address} · about {status.km} km · <b>{status.total}</b></p>
          <p className="ride-count"><Clock size={14} /> {status.secondsLeft} seconds</p>
          <button type="button" className="btn btn-outline" onClick={() => void stopLooking()}><X size={16} /> Stop looking</button>
        </div>
      );
    if (status.status === 'accepted' && status.trip) {
      const t = status.trip;
      const done = t.status === 'completed';
      const off = t.status === 'cancelled' || t.status === 'rejected';
      return (
        <div className="ride-box ride-found" data-testid="ride-found">
          <CheckCircle2 size={38} className="enquiry-success-icon" />
          <h3>{done ? 'Trip finished. Thank you!' : off ? 'This ride was cancelled.' : t.status === 'started' ? 'On the way to your drop' : t.status === 'arrived' ? 'Your driver is here' : 'Your driver is coming'}</h3>
          {!done && !off && (
            <>
              <div className="ride-driver">
                <div>
                  <div className="ride-driver-name">{t.driver}</div>
                  <div className="ride-driver-car">{t.car} · <b>{t.registration}</b></div>
                </div>
                <a className="btn btn-outline btn-sm" href={`tel:+91${t.driverMobile}`}><Phone size={14} /> Call</a>
              </div>
              {t.otp && <p className="ride-otp">Trip OTP: <b data-testid="ride-otp">{t.otp}</b> <span>Tell it to the driver when you get in.</span></p>}
              <TripMap pickup={status.pickup} drop={status.drop} driver={t.driverAt} label="Your driver on the map" />
              {t.driverAt === null && <p className="cab-note">The driver's place on the map shows when their phone shares it.</p>}
            </>
          )}
          <p className="ride-meta">Ref {t.ref} · {status.total} · pay the driver by cash or UPI at the end.</p>
          <p>
            <a className="btn btn-primary" href={t.manage} onClick={(e) => { e.preventDefault(); navigate(t.manage); }}>See or cancel this ride</a>{' '}
            {(done || off) && <button type="button" className="btn btn-outline" onClick={again}>Book another ride</button>}
          </p>
        </div>
      );
    }
    return (
      <div className="ride-box" data-testid="ride-none">
        <h3>{status.status === 'expired' ? 'No driver took the ride' : 'You stopped looking'}</h3>
        <p>{status.status === 'expired' ? 'The drivers near you are busy right now. Try again in a minute, or book a cab for later.' : 'Nothing was booked.'}</p>
        <button type="button" className="btn btn-primary" onClick={again}>Try again</button>{' '}
        <button type="button" className="btn btn-outline" onClick={onLater}>Book for later</button>
      </div>
    );
  }

  // ---------------------------------------------------------------- the form
  if (mapsOn === false)
    return (
      <div className="ride-box" data-testid="ride-no-map">
        <h3>Ride now needs the map</h3>
        <p>Ride now finds cars near the pickup on Google Maps. It works as soon as the Google Maps key is added to TripGalileo.</p>
        <button type="button" className="btn btn-outline" onClick={onLater}>Book for later</button>
      </div>
    );

  const chosen = quote?.options.find((o) => o.vehicle_category === pick);
  return (
    <form className="ride-form" onSubmit={request} noValidate data-testid="ride-form">
      <div className="form-grid-2">
        <div className="form-group">
          <label className="form-label" htmlFor="ride-from">Pickup *</label>
          <PlaceSearch id="ride-from" value={from.address} placeholder="Search a place" onType={(text) => setFrom({ address: text, point: null })} onPick={(text, p) => setFrom({ address: text, point: p })} />
          <button type="button" className="btn btn-link btn-sm ride-here" onClick={useMyLocation} disabled={locating}><LocateFixed size={13} /> {locating ? 'Finding you…' : 'Use my location'}</button>
          <FieldError f={fields} k="pickup" />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="ride-to">Drop *</label>
          <PlaceSearch id="ride-to" value={to.address} placeholder="Where to?" onType={(text) => setTo({ address: text, point: null })} onPick={(text, p) => setTo({ address: text, point: p })} />
          <FieldError f={fields} k="drop" />
        </div>
      </div>
      {(from.point || to.point) && (
        <div className="cab-map">
          <TripMap pickup={from.point} drop={to.point} path={route?.path} />
          {quote && (
            <p className="cab-route"><RouteIcon size={14} /> <span>About <b>{quote.km} km</b>, {mins(quote.minutes)} by car.</span></p>
          )}
        </div>
      )}
      {busy && !quote && <p className="ride-wait"><Search size={14} /> Looking for cars near you…</p>}
      {quote && (quote.options.length ? (
        <div className="cab-offers ride-options" role="radiogroup" aria-label="Car">
          {quote.options.map((o) => (
            <button type="button" key={o.vehicle_category} role="radio" aria-checked={pick === o.vehicle_category} className={`cab-offer${pick === o.vehicle_category ? ' is-on' : ''}`} onClick={() => setPick(o.vehicle_category)}>
              <Car size={22} />
              <span className="cab-offer-name">{o.label}</span>
              <span className="cab-offer-price">{o.total}</span>
              <span className="cab-offer-gst">{o.eta_minutes} min away · {o.cars} {o.cars === 1 ? 'car' : 'cars'}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="cab-none" data-testid="ride-no-cars">
          <p>No car is free near this pickup right now. Try again in a few minutes, or book a cab for later.</p>
          <button type="button" className="btn btn-outline" onClick={onLater}>Book for later</button>
        </div>
      ))}
      {quote && chosen && (
        <div className="cab-step">
          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="ride-name">Full name *</label>
              <input id="ride-name" className="form-control" value={who.customer_name} onChange={(e) => setWho({ ...who, customer_name: e.target.value })} autoComplete="name" />
              <FieldError f={fields} k="customer_name" />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="ride-mobile">Mobile *</label>
              <input id="ride-mobile" type="tel" inputMode="tel" className="form-control" value={who.customer_mobile} onChange={(e) => setWho({ ...who, customer_mobile: e.target.value })} placeholder="98765 43210" autoComplete="tel" />
              <FieldError f={fields} k="customer_mobile" />
            </div>
          </div>
        </div>
      )}
      {error && <div className="form-error" role="alert">{error}</div>}
      {quote && chosen && (
        <>
          <button type="submit" className="btn btn-primary cab-wide" disabled={busy} data-testid="ride-go"><Car size={16} /> {busy ? 'Sending…' : `Ride now · ${chosen.total}`}</button>
          <p className="cab-note">Includes GST. Pay the driver by cash or UPI at the end; tolls and parking are extra. The driver's name, car and your trip OTP show here as soon as a driver accepts.</p>
        </>
      )}
    </form>
  );
};
