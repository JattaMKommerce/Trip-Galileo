import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CalendarClock, Check, ChevronDown, Clock, Dog, Pencil, Phone, Plus, Search, Shield, Star, User, Users, X } from 'lucide-react';
import { cabApi, CabApiError, type Fields } from '../../services/cabApi';
import { placeName, roadRoute, crowKm, type LatLng, type RoadRoute } from '../../services/openMap';
import { formatPrice, useCurrency } from '../../utils/currency';
import { navigate } from '../../router';
import { PlaceField, type Spot } from './PlaceField';
import { RideMap, type MapCar } from './RideMap';
import { VehicleArt } from './VehicleArt';
import '../../styles/ride.css';

/**
 * TripGalileo Ride: a car, auto or bike now, like a taxi app, or one booked for later.
 *
 * - Pickup (your location, a place, or a tap on the map), up to 3 stops, the drop; now or a time;
 *   for you or someone else; with a pet (pet-friendly cars only).
 * - The road route and the free cars nearby on the map (open map data, no key); each kind of vehicle
 *   with its price and how soon it can come. Prices come from the partners' fares on TripGalileo_Platform
 *   (/cab-api/ride/…), never from here.
 * - Now: the request goes to the nearest drivers on the TripGalileo Driver app; the first to accept gets
 *   it. Then: the driver and car (with its photos), the OTP to start, the driver coming on the map,
 *   change the drop or add a stop on the way, the ride ends, stars for the driver.
 * - Later: the trip goes to a cab partner (pay later), as the other cab bookings.
 * - Tester mode: demo drivers who drive by themselves, so a whole ride can be seen on one screen (TEST DEMO).
 */

/** a car near the pickup, as onboarded by its partner: model, colour and an approved side photo (never the plate or papers) */
interface NearCar { model: string; colour: string; seats: number; ac: boolean; fuel: string; pet: boolean; year: number; photo: string | null }
interface RideOption { vehicle_category: string; label: string; total_paise: number; total: string; eta_minutes: number; cars: number; seats: number; wheels: number; pet_fare?: string | null; near?: NearCar[] }
interface RideQuote { km: number; minutes: number; pet: boolean; demo: boolean; options: RideOption[] }
interface LaterOffer { vehicle_category: string; label: string; total_paise: number; total: string; pet_fare?: string | null }
interface Photo { side: string; url: string; credit: string | null }
interface Trip {
  ref: string; status: string; otp: string | null; driver: string; driverMobile: string; car: string; colour: string | null; registration: string; manage: string;
  fuel: string; seats: number; ac: boolean; rating: number | null; autopilot: boolean; photos: Photo[];
  events: { action: string; note: string | null; at: string }[];
  driverAt: (LatLng & { ageSeconds: number }) | null;
}
interface Status {
  status: 'searching' | 'accepted' | 'expired' | 'cancelled';
  pickup: LatLng & { address: string }; drop: LatLng & { address: string }; stops: (LatLng & { address: string })[];
  withPet: boolean; rider: string; bookedBy: string | null; category: string; vehicle: string; km: number; minutes: number; total: string; demo: boolean; secondsLeft: number; note?: string | null; trip?: Trip;
}

const SAVED = 'tg:ride';
const HERE = 'Your current location';
const MAX_STOPS = 3;
const empty: Spot = { text: '', point: null };
const PET_OK = new Set(['hatchback', 'sedan', 'suv', 'muv', 'luxury', 'tempo_traveller']);
const RIDE_KINDS = ['bike', 'auto', 'hatchback', 'sedan', 'suv', 'muv', 'luxury'];
const NAMES: Record<string, string> = { bike: 'Bike', auto: 'Auto', hatchback: 'Mini', sedan: 'Sedan', suv: 'SUV', muv: 'XL (6–7 seats)', luxury: 'Luxury', tempo_traveller: 'Tempo Traveller' };
const BLURB: Record<string, string> = { bike: 'Beat the traffic, 1 rider', auto: 'Everyday rides, no AC', hatchback: 'Comfy, affordable hatchbacks', sedan: 'More legroom and boot space', suv: 'Room for 6, higher seats', muv: 'Groups and luggage', luxury: 'Top-end cars, pro chauffeurs' };
const SIDES: Record<string, string> = { front: 'Front', back: 'Back', left: 'Left side', right: 'Right side', side: 'Side', inside: 'Inside', photo: 'Photo' };
const addressOf = (s: Spot) => (s.text === HERE ? '' : s.text);
const mins = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`);
const clock = (at: string) => at.slice(11, 16);
const atText = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
const soonest = () => { const d = new Date(Date.now() + 2 * 3600_000 + 5 * 60_000); d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15, 0, 0); return atText(d); };
const FieldError: React.FC<{ f: Fields; k: string }> = ({ f, k }) => (f[k] ? <div className="rd-error-line">{f[k]}</div> : null);

/** a little menu like "Pickup now ▾" / "For me ▾" */
const Menu: React.FC<{ icon: React.ReactNode; text: string; children: (close: () => void) => React.ReactNode; testid?: string }> = ({ icon, text, children, testid }) => {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const off = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', off);
    return () => document.removeEventListener('mousedown', off);
  }, []);
  return (
    <div className="rd-menu" ref={box}>
      <button type="button" className="rd-chip" aria-expanded={open} onClick={() => setOpen(!open)} data-testid={testid}>{icon} {text} <ChevronDown size={14} /></button>
      {open && <div className="rd-menu-list">{children(() => setOpen(false))}</div>}
    </div>
  );
};

export const RideApp: React.FC<{ name: string; mobile: string; onMoreWays: () => void }> = ({ name, mobile, onMoreWays }) => {
  useCurrency();
  const [pickup, setPickup] = useState<Spot>(empty);
  const [drop, setDrop] = useState<Spot>(empty);
  const [stops, setStops] = useState<Spot[]>([]);
  const [when, setWhen] = useState<'now' | 'later'>('now');
  const [at, setAt] = useState(soonest);
  const [forOther, setForOther] = useState(false);
  const [rider, setRider] = useState({ name: '', mobile: '' });
  const [pet, setPet] = useState(() => new URLSearchParams(window.location.search).get('pet') === '1');
  const [who, setWho] = useState({ customer_name: name, customer_mobile: mobile });
  const [route, setRoute] = useState<RoadRoute | null>(null);
  const [centre, setCentre] = useState<LatLng | null>(null);
  const [cars, setCars] = useState<MapCar[]>([]);
  const [quote, setQuote] = useState<RideQuote | null>(null);
  const [later, setLater] = useState<{ city: string; offers: LaterOffer[] } | null>(null);
  const [pick, setPick] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fields, setFields] = useState<Fields>({});
  const [picking, setPicking] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [locAsk, setLocAsk] = useState<'ask' | 'denied' | null>(null);
  const [token, setToken] = useState(() => sessionStorage.getItem(SAVED) || '');
  const [status, setStatus] = useState<Status | null>(null);
  const [booked, setBooked] = useState<{ kind: 'booking' | 'request'; ref: string; total?: string; manage?: string; what: string } | null>(null);
  const [toast, setToast] = useState('');
  const [editing, setEditing] = useState(false);
  const [edit, setEdit] = useState<{ pickup: Spot | null; stops: Spot[]; drop: Spot }>({ pickup: null, stops: [], drop: empty });
  const [stars, setStars] = useState(0);
  const [note, setNote] = useState('');
  const [rated, setRated] = useState(false);
  const [photo, setPhoto] = useState(0);
  const lastStatus = useRef('');
  const searched = useRef(false);

  const points = useMemo(() => ({ pickup: pickup.point, stops: stops.map((s) => s.point).filter(Boolean) as LatLng[], drop: drop.point }), [pickup.point, stops, drop.point]);
  const ready = !!points.pickup && !!points.drop;
  const failed = (err: unknown) => { setError((err as Error).message); setFields(err instanceof CabApiError ? err.fields : {}); };

  // ---------------------------------------------------------------- location (asked politely first)
  const locate = useCallback((setAsPickup: boolean) => {
    if (!navigator.geolocation) { setError('This browser cannot share your location. Type the pickup instead.'); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLocating(false);
        setLocAsk(null);
        const pt = { lat: Math.round(p.coords.latitude * 1e6) / 1e6, lng: Math.round(p.coords.longitude * 1e6) / 1e6 };
        setCentre(pt);
        if (setAsPickup) {
          setPickup({ text: HERE, point: pt });
          void placeName(pt).then((n) => { if (n.name) setPickup((cur) => (cur.point === pt ? { text: [n.name, n.address].filter(Boolean).join(', '), point: pt } : cur)); });
        }
      },
      (e) => {
        setLocating(false);
        if (e.code === 1) setLocAsk('denied');
        else setError('Could not find your location. Type the pickup, or choose it on the map.');
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 }
    );
  }, []);
  useEffect(() => {
    if (token) return;
    const perms = (navigator as Navigator & { permissions?: { query: (d: { name: string }) => Promise<{ state: string }> } }).permissions;
    if (!perms) { setLocAsk('ask'); return; }
    void perms.query({ name: 'geolocation' }).then((r) => {
      if (r.state === 'granted') locate(true);
      else setLocAsk(r.state === 'denied' ? 'denied' : 'ask');
    }).catch(() => setLocAsk('ask'));
  }, [locate, token]);

  // ---------------------------------------------------------------- the route, then prices
  useEffect(() => {
    setQuote(null);
    setLater(null);
    setRoute(null);
    if (!points.pickup || !points.drop) return;
    let gone = false;
    void roadRoute([points.pickup, ...points.stops, points.drop]).then((r) => { if (!gone) setRoute(r); });
    return () => { gone = true; };
  }, [points]);

  const tripBody = () => ({
    pickup_lat: points.pickup!.lat, pickup_lng: points.pickup!.lng, drop_lat: points.drop!.lat, drop_lng: points.drop!.lng,
    pickup_address: addressOf(pickup), drop_address: addressOf(drop),
    stops: stops.filter((s) => s.point).map((s) => ({ lat: s.point!.lat, lng: s.point!.lng, address: s.text })),
    with_pet: pet ? '1' : '0',
    ...(route?.byRoad ? { road_km: route.km, road_minutes: route.minutes } : {})
  });

  const search = async () => {
    if (!ready) { setError(!points.pickup ? 'Choose the pickup from the list, your location, or the map.' : 'Choose where you are going from the list, or the map.'); return; }
    searched.current = true;
    setBusy(true); setError(''); setFields({});
    try {
      if (when === 'now') {
        const q = await cabApi<RideQuote>('/ride/quote', tripBody());
        setQuote(q);
        setPick((cur) => (q.options.some((o) => o.vehicle_category === cur) ? cur : (q.options.find((o) => o.vehicle_category === 'hatchback') || q.options.find((o) => o.wheels >= 4) || q.options[0])?.vehicle_category || ''));
      } else {
        const place = await placeName(points.pickup!);
        const city = place.city || place.name || 'City';
        const km = Math.max(1, Math.ceil(route?.km || crowKm(points.pickup!, points.drop!) * 1.3));
        const r = await cabApi<{ offers: LaterOffer[] }>('/quote', {
          city, trip_type: 'point', pickup_at: at, pickup_address: addressOf(pickup) || `Pinned on the map: ${points.pickup!.lat}, ${points.pickup!.lng}`, drop_address: addressOf(drop),
          est_km: String(km), passengers: '1', pickup_lat: points.pickup!.lat, pickup_lng: points.pickup!.lng, drop_lat: points.drop!.lat, drop_lng: points.drop!.lng,
          ...(pet ? { with_pet: '1' } : {})
        });
        const offers = r.offers.filter((o) => !pet || PET_OK.has(o.vehicle_category));
        setLater({ city, offers });
        setPick(offers[0]?.vehicle_category || 'sedan');
      }
    } catch (err) {
      failed(err);
    } finally {
      setBusy(false);
    }
  };
  // the price follows the trip: once looked up, a change looks again
  useEffect(() => {
    if (searched.current && ready && route) void search();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route, pet, when]);

  // the free cars near the pickup (or near you), on the map
  useEffect(() => {
    const p = points.pickup || centre;
    if (!p || token) return;
    let gone = false;
    let timer = 0;
    const look = async () => {
      try {
        const r = await cabApi<{ cars: MapCar[] }>(`/ride/nearby?lat=${p.lat}&lng=${p.lng}`);
        if (!gone) setCars(r.cars);
      } catch { /* the map simply shows no cars */ }
      if (!gone) timer = window.setTimeout(look, 8000);
    };
    void look();
    return () => { gone = true; clearTimeout(timer); };
  }, [points.pickup, centre, token]);

  // ---------------------------------------------------------------- ask for the ride
  const request = async () => {
    setBusy(true); setError(''); setFields({});
    try {
      if (when === 'now') {
        const r = await cabApi<{ token: string }>('/ride/request', {
          ...tripBody(), vehicle_category: pick, ...who, ...(forOther ? { for_other: '1', rider_name: rider.name, rider_mobile: rider.mobile } : {})
        });
        sessionStorage.setItem(SAVED, r.token);
        setStatus(null);
        setToken(r.token);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        const notes = [
          stops.filter((s) => s.point).length ? `Stops: ${stops.filter((s) => s.point).map((s, i) => `${i + 1}. ${s.text}`).join('; ')}` : '',
          pet ? 'Travelling with a pet: please send a pet-friendly car.' : '',
          forOther ? `Ride for ${rider.name} (${rider.mobile}), booked by ${who.customer_name}.` : ''
        ].filter(Boolean).join(' ');
        const km = Math.max(1, Math.ceil(route?.km || 1));
        const r = await cabApi<{ kind: 'booking' | 'request'; ref: string; total?: string; manage?: string }>('/book', {
          city: later?.city || '', trip_type: 'point', pickup_at: at, pickup_address: addressOf(pickup) || `Pinned on the map: ${points.pickup!.lat}, ${points.pickup!.lng}`, drop_address: addressOf(drop),
          est_km: String(km), passengers: '1', pickup_lat: points.pickup!.lat, pickup_lng: points.pickup!.lng, drop_lat: points.drop!.lat, drop_lng: points.drop!.lng,
          vehicle_category: pick, notes,
          customer_name: forOther ? rider.name : who.customer_name, customer_mobile: forOther ? rider.mobile : who.customer_mobile
        });
        window.scrollTo({ top: 0, behavior: 'smooth' });
        setBooked({ ...r, what: `${NAMES[pick] || 'Cab'}, ${new Date(at).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` });
      }
    } catch (err) {
      failed(err);
    } finally {
      setBusy(false);
    }
  };

  // ---------------------------------------------------------------- follow the ride
  useEffect(() => {
    if (!token) return;
    let gone = false;
    let timer = 0;
    const tick = async () => {
      try {
        const s = await cabApi<Status>(`/ride/${token}`);
        if (gone) return;
        setStatus(s);
        const key = `${s.status}:${s.trip?.status || ''}`;
        if (lastStatus.current && key !== lastStatus.current) {
          const say = s.status === 'accepted' && s.trip?.status === 'assigned' ? `${s.trip.driver} accepted your ride` : s.trip?.status === 'arrived' ? 'Your driver has arrived' : s.trip?.status === 'started' ? 'Ride started. Have a good trip!' : s.trip?.status === 'completed' ? 'You have arrived' : '';
          if (say) { setToast(say); navigator.vibrate?.(120); window.setTimeout(() => setToast(''), 4500); }
        }
        lastStatus.current = key;
        const onRoad = s.status === 'accepted' && s.trip && ['assigned', 'arrived', 'started'].includes(s.trip.status);
        if (s.status === 'searching' || onRoad) timer = window.setTimeout(tick, s.status === 'searching' ? 2000 : s.trip?.autopilot ? 2000 : 4000);
        else if (s.status !== 'accepted') sessionStorage.removeItem(SAVED);
      } catch (err) {
        if (gone) return;
        if (err instanceof CabApiError && err.status === 404) { sessionStorage.removeItem(SAVED); setToken(''); setStatus(null); }
        else timer = window.setTimeout(tick, 5000);
      }
    };
    void tick();
    return () => { gone = true; clearTimeout(timer); };
  }, [token]);

  const stopLooking = async () => {
    await cabApi(`/ride/${token}/cancel`, {}).catch(() => undefined);
    reset();
  };
  const reset = () => {
    sessionStorage.removeItem(SAVED);
    searched.current = false;
    setToken(''); setStatus(null); setQuote(null); setLater(null); setBooked(null); setEditing(false); setStars(0); setNote(''); setRated(false); lastStatus.current = '';
    setDrop(empty); setStops([]);
  };
  const startEdit = () => {
    if (!status) return;
    setEdit({
      pickup: status.trip?.status === 'assigned' ? { text: status.pickup.address, point: status.pickup } : null,
      stops: status.stops.map((s) => ({ text: s.address, point: s })),
      drop: { text: status.drop.address, point: status.drop }
    });
    setEditing(true);
    setError('');
  };
  const saveEdit = async () => {
    if (!status || !edit.drop.point) { setError('Choose the drop from the list or the map.'); return; }
    setBusy(true); setError('');
    try {
      const from = edit.pickup?.point || status.pickup;
      const st = edit.stops.filter((s) => s.point).map((s) => ({ lat: s.point!.lat, lng: s.point!.lng, address: s.text }));
      const r = await roadRoute([from, ...st, edit.drop.point]);
      const pickupMoved = edit.pickup?.point && (edit.pickup.point.lat !== status.pickup.lat || edit.pickup.point.lng !== status.pickup.lng);
      const dropMoved = edit.drop.point.lat !== status.drop.lat || edit.drop.point.lng !== status.drop.lng;
      const s = await cabApi<Status>(`/ride/${token}/route`, {
        stops: st, ...(r.byRoad ? { road_km: r.km } : {}),
        ...(dropMoved ? { drop_lat: edit.drop.point.lat, drop_lng: edit.drop.point.lng, drop_address: edit.drop.text } : {}),
        ...(pickupMoved ? { pickup_lat: edit.pickup!.point!.lat, pickup_lng: edit.pickup!.point!.lng, pickup_address: edit.pickup!.text } : {})
      });
      setStatus(s);
      setEditing(false);
      setToast('Route updated. Your driver has been told.');
      window.setTimeout(() => setToast(''), 4500);
    } catch (err) {
      failed(err);
    } finally {
      setBusy(false);
    }
  };
  const rate = async () => {
    if (!stars) return;
    setBusy(true);
    try { await cabApi(`/ride/${token}/rate`, { stars: String(stars), note }); setRated(true); } catch (err) { failed(err); } finally { setBusy(false); }
  };

  // ---------------------------------------------------------------- map taps
  const onMapPick = (p: LatLng) => {
    const set = (s: Spot) => {
      if (picking === 'pickup') setPickup(s);
      else if (picking === 'drop') setDrop(s);
      else if (picking?.startsWith('stop-')) { const i = Number(picking.slice(5)); setStops((cur) => cur.map((x, j) => (j === i ? s : x))); }
      else if (picking === 'edit-drop') setEdit((cur) => ({ ...cur, drop: s }));
      else if (picking === 'edit-pickup') setEdit((cur) => ({ ...cur, pickup: s }));
      else if (picking?.startsWith('edit-stop-')) { const i = Number(picking.slice(10)); setEdit((cur) => ({ ...cur, stops: cur.stops.map((x, j) => (j === i ? s : x)) })); }
    };
    const pinned = { text: `Pinned: ${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`, point: p };
    set(pinned);
    setPicking(null);
    void placeName(p).then((n) => { if (n.name) set({ text: [n.name, n.address].filter(Boolean).join(', '), point: p }); });
  };

  // ---------------------------------------------------------------- what the map shows
  const live = token && status;
  const t = status?.trip;
  const mapPickup = live ? status!.pickup : editing ? edit.pickup?.point || status?.pickup || null : points.pickup;
  const mapStops = live ? (editing ? (edit.stops.map((s) => s.point).filter(Boolean) as LatLng[]) : status!.stops) : points.stops;
  const mapDrop = live ? (editing ? edit.drop.point : status!.drop) : points.drop;
  const [livePath, setLivePath] = useState<LatLng[] | undefined>();
  useEffect(() => {
    if (!live) { setLivePath(undefined); return; }
    const pts = [mapPickup, ...mapStops, mapDrop].filter(Boolean) as LatLng[];
    if (pts.length < 2) return;
    let gone = false;
    void roadRoute(pts).then((r) => { if (!gone) setLivePath(r.path); });
    return () => { gone = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live ? JSON.stringify([mapPickup, mapStops, mapDrop]) : '']);
  const wheelsOf = (c: string) => (c === 'bike' ? 2 : c === 'auto' ? 3 : 4);
  const driverPin = t?.driverAt && ['assigned', 'arrived', 'started'].includes(t.status) ? { ...t.driverAt, wheels: wheelsOf(status!.category) } : null;

  const map = (
    <div className="rd-map-wrap">
      <RideMap pickup={mapPickup} stops={mapStops} drop={mapDrop} path={live ? livePath : route?.path} cars={live ? [] : cars} driver={driverPin}
        searching={status?.status === 'searching'} pickOn={picking} onPick={onMapPick} centre={centre} />
      {picking && <div className="rd-map-hint" role="status">Tap the map to set the {picking.includes('pickup') ? 'pickup' : picking.includes('stop') ? 'stop' : 'drop'} <button type="button" onClick={() => setPicking(null)}>Cancel</button></div>}
      {!live && cars.length > 0 && <div className="rd-map-badge">{cars.length} {cars.length === 1 ? 'vehicle' : 'vehicles'} near you{quote?.demo || status?.demo ? ' · demo' : ''}</div>}
    </div>
  );

  // ================================================================ a ride on its way
  if (token) {
    const steps = [
      { k: 'requested', label: 'Ride requested', done: true, at: '' },
      { k: 'assigned', label: 'Driver accepted', done: !!t, at: t?.events.find((e) => e.action === 'assigned')?.at || '' },
      { k: 'arrived', label: 'Driver at pickup', done: !!t && ['arrived', 'started', 'completed'].includes(t.status), at: t?.events.find((e) => e.action === 'arrived')?.at || '' },
      { k: 'started', label: 'OTP verified, ride started', done: !!t && ['started', 'completed'].includes(t.status), at: t?.events.find((e) => e.action === 'started')?.at || '' },
      { k: 'completed', label: 'Dropped at destination', done: t?.status === 'completed', at: t?.events.find((e) => e.action === 'completed')?.at || '' }
    ];
    const etaMin = t?.driverAt && t.status === 'assigned' ? Math.max(1, Math.round((crowKm(t.driverAt, status!.pickup) / 22) * 60)) : null;
    const changes = t?.events.filter((e) => e.action === 'route_changed') || [];
    return (
      <div className="rd-app">
        {toast && <div className="rd-toast" role="status" data-testid="rd-toast"><Check size={16} /> {toast}</div>}
        <aside className="rd-panel" aria-live="polite">
          {status?.demo && <div className="rd-demo"><Shield size={14} /> TEST DEMO: a demo driver drives this ride by themselves. Nothing is real or charged.</div>}
          {!status ? (
            <div className="rd-card"><p className="rd-muted">Loading your ride…</p></div>
          ) : status.status === 'searching' ? (
            <div className="rd-card rd-searching" data-testid="ride-searching">
              <div className="rd-search-anim" aria-hidden="true"><span /><span /><span /></div>
              <h2>Connecting you to a driver</h2>
              {status.note && <p className="rd-redispatch" role="status" data-testid="ride-redispatch">{status.note}</p>}
              <p className="rd-muted">Your {NAMES[status.category] || status.vehicle} request went to the drivers nearest you. The first one to accept gets it.</p>
              <div className="rd-bar"><i style={{ width: `${Math.max(4, 100 - (status.secondsLeft / 60) * 100)}%` }} /></div>
              <TripSummary s={status} />
              <button type="button" className="rd-btn is-ghost" onClick={() => void stopLooking()}><X size={16} /> Cancel request</button>
            </div>
          ) : status.status === 'accepted' && t ? (
            <div className="rd-card" data-testid="ride-found">
              <h2 className="rd-live-title">
                {t.status === 'assigned' ? (etaMin ? `Driver arriving in ${etaMin} min` : 'Your driver is on the way') : t.status === 'arrived' ? 'Your driver is here' : t.status === 'started' ? `Heading to ${status.drop.address.split(',')[0]}` : t.status === 'completed' ? 'You have arrived' : 'This ride was cancelled'}
              </h2>
              {(t.status === 'assigned' || t.status === 'arrived') && t.otp && (
                <div className="rd-otp" data-testid="ride-otp-box">
                  <span>Share this OTP with your driver to start the ride</span>
                  <b data-testid="ride-otp">{t.otp.split('').map((d, i) => <i key={i}>{d}</i>)}</b>
                </div>
              )}
              <div className="rd-driver">
                <div className="rd-avatar"><User size={22} /></div>
                <div className="rd-driver-main">
                  <b>{t.driver}</b>
                  <span data-testid="ride-car">{t.colour ? `${t.colour} ` : ''}{t.car}</span>
                </div>
                <div className="rd-plate">{t.registration}</div>
              </div>
              <div className="rd-car-photos">
                {t.photos.length ? (
                  <>
                    <img src={t.photos[photo % t.photos.length]!.url} alt={`${t.car}: ${SIDES[t.photos[photo % t.photos.length]!.side] || ''}`} />
                    <div className="rd-photo-tabs">
                      {t.photos.map((p, i) => <button type="button" key={p.url} className={i === photo % t.photos.length ? 'is-on' : ''} onClick={() => setPhoto(i)}>{SIDES[p.side] || 'Photo'}</button>)}
                    </div>
                    {t.photos[photo % t.photos.length]!.credit && <small className="rd-credit">{t.photos[photo % t.photos.length]!.credit}</small>}
                  </>
                ) : (
                  <div className="rd-photo-none"><VehicleArt category={status.category} className="rd-art-lg" /><small>The partner has not added photos of this car yet. Check the number plate: {t.registration}.</small></div>
                )}
              </div>
              <div className="rd-facts">
                <span><Users size={13} /> {t.seats} {t.seats === 1 ? 'rider' : 'seats'}</span>
                <span>{t.ac ? 'AC' : 'No AC'}</span>
                {t.fuel && <span>{t.fuel.toUpperCase() === 'CNG' ? 'CNG' : t.fuel[0]!.toUpperCase() + t.fuel.slice(1)}</span>}
                {status.withPet && <span className="is-pet"><Dog size={13} /> Pet ride</span>}
                {status.bookedBy && <span><User size={13} /> For {status.rider}</span>}
              </div>
              {['assigned', 'arrived', 'started'].includes(t.status) && (
                <div className="rd-actions">
                  <a className="rd-btn is-soft" href={`tel:${t.driverMobile.startsWith('+') ? t.driverMobile : `+91${t.driverMobile}`}`}><Phone size={16} /> Call driver</a>
                  <button type="button" className="rd-btn is-soft" onClick={startEdit} data-testid="ride-edit"><Pencil size={16} /> {t.status === 'assigned' ? 'Change route' : 'Add stop / change drop'}</button>
                </div>
              )}
              {editing && (
                <div className="rd-edit" data-testid="ride-edit-box">
                  <h3>Change the route</h3>
                  {edit.pickup && <PlaceField id="edit-pickup" dot="pickup" label="Pickup" placeholder="New pickup" value={edit.pickup} near={status.pickup} onChange={(s) => setEdit({ ...edit, pickup: s })} onMap={() => setPicking('edit-pickup')} />}
                  {edit.stops.map((s, i) => (
                    <PlaceField key={i} id={`edit-stop-${i}`} dot="stop" label={`Stop ${i + 1}`} placeholder={`Stop ${i + 1}`} value={s} near={status.pickup}
                      onChange={(v) => setEdit({ ...edit, stops: edit.stops.map((x, j) => (j === i ? v : x)) })} onMap={() => setPicking(`edit-stop-${i}`)}
                      onRemove={() => setEdit({ ...edit, stops: edit.stops.filter((_, j) => j !== i) })} />
                  ))}
                  {edit.stops.length < MAX_STOPS && <button type="button" className="rd-add-stop" onClick={() => setEdit({ ...edit, stops: [...edit.stops, empty] })} data-testid="edit-add-stop"><Plus size={14} /> Add a stop</button>}
                  <PlaceField id="edit-drop" dot="drop" label="Drop" placeholder="New drop" value={edit.drop} near={status.pickup} onChange={(s) => setEdit({ ...edit, drop: s })} onMap={() => setPicking('edit-drop')} />
                  {error && <div className="rd-error" role="alert">{error}</div>}
                  <div className="rd-actions">
                    <button type="button" className="rd-btn" disabled={busy} onClick={() => void saveEdit()} data-testid="edit-save">{busy ? 'Updating…' : 'Update route'}</button>
                    <button type="button" className="rd-btn is-ghost" onClick={() => { setEditing(false); setError(''); }}>Keep it</button>
                  </div>
                  <p className="rd-fine">The fare is worked out again for the new route, from the partner's same rates.</p>
                </div>
              )}
              <TripSummary s={status} />
              <ol className="rd-steps">
                {steps.map((s) => <li key={s.k} className={s.done ? 'is-done' : ''}><i />{s.label}{s.at && <small>{clock(s.at)}</small>}</li>)}
                {changes.map((c, i) => <li key={`c${i}`} className="is-done is-change"><i />Route changed<small>{clock(c.at)}</small></li>)}
              </ol>
              {t.status === 'completed' && (
                <div className="rd-rate" data-testid="ride-rate">
                  <h3>{rated || t.rating ? 'Thanks for rating!' : `How was your ride with ${t.driver.split(' ')[0]}?`}</h3>
                  <div className="rd-stars" role="radiogroup" aria-label="Stars">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button type="button" key={n} role="radio" aria-checked={(t.rating || stars) === n} disabled={rated || !!t.rating} onClick={() => setStars(n)} data-testid={`star-${n}`}>
                        <Star size={28} fill={(t.rating || stars) >= n ? '#F5B83D' : 'none'} color={(t.rating || stars) >= n ? '#F5B83D' : '#B9BCC7'} />
                      </button>
                    ))}
                  </div>
                  {!rated && !t.rating && stars > 0 && (
                    <>
                      <textarea className="rd-note" placeholder="Anything to tell us? (optional)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />
                      <button type="button" className="rd-btn" disabled={busy} onClick={() => void rate()} data-testid="rate-send">Send rating</button>
                    </>
                  )}
                  <p className="rd-fine">Pay {status.total} to the driver by cash or UPI. Tolls and parking, if any, are extra.</p>
                </div>
              )}
              <div className="rd-actions">
                <a className="rd-btn is-ghost" href={t.manage} onClick={(e) => { e.preventDefault(); navigate(t.manage); }}>Ride details{['assigned', 'arrived'].includes(t.status) ? ' · cancel' : ''}</a>
                {['completed', 'cancelled', 'rejected'].includes(t.status) && <button type="button" className="rd-btn" onClick={reset} data-testid="ride-again">Book another ride</button>}
              </div>
            </div>
          ) : (
            <div className="rd-card" data-testid="ride-none">
              <h2>{status.status === 'expired' ? 'No driver accepted' : 'Request cancelled'}</h2>
              <p className="rd-muted">{status.status === 'expired' ? 'All drivers near you are busy right now. Try again in a minute, choose another vehicle, or book for later.' : 'Nothing was booked and nothing is charged.'}</p>
              <div className="rd-actions"><button type="button" className="rd-btn" onClick={reset}>Try again</button></div>
            </div>
          )}
        </aside>
        {map}
      </div>
    );
  }

  // ================================================================ booked for later
  if (booked)
    return (
      <div className="rd-app">
        <aside className="rd-panel">
          <div className="rd-card rd-booked" data-testid="cab-done">
            <div className="rd-tick"><Check size={30} /></div>
            <h2>{booked.kind === 'booking' ? 'Ride scheduled' : 'Request received'}</h2>
            <p className="rd-muted">{booked.what}{booked.total ? ` · about ${booked.total}` : ''}</p>
            <p>Reference <b>{booked.ref}</b>. {booked.kind === 'booking' ? `The driver's name, car number and your OTP come to WhatsApp on ${forOther ? rider.mobile : who.customer_mobile} before the ride.` : 'No partner has listed this trip here yet: our team will find a vehicle and call you with the price.'}</p>
            <div className="rd-actions">
              {booked.manage && <a className="rd-btn" href={`/booking/${booked.manage}`} onClick={(e) => { e.preventDefault(); navigate(`/booking/${booked.manage}`); }} data-testid="cab-manage">See or cancel</a>}
              <button type="button" className="rd-btn is-ghost" onClick={reset}>Book another</button>
            </div>
          </div>
        </aside>
        {map}
      </div>
    );

  // ================================================================ plan the ride
  const options: RideOption[] | null = when === 'now' ? quote?.options || null : later ? (later.offers.length ? later.offers.map((o) => ({ ...o, eta_minutes: 0, cars: 0, seats: 0, wheels: wheelsOf(o.vehicle_category) })) : null) : null;
  const chosen = options?.find((o) => o.vehicle_category === pick);
  const groups = options ? [
    { title: '2-wheelers', list: options.filter((o) => o.wheels === 2) },
    { title: '3-wheelers', list: options.filter((o) => o.wheels === 3) },
    { title: 'Cars', list: options.filter((o) => o.wheels >= 4) }
  ].filter((g) => g.list.length) : [];
  const atLabel = when === 'now' ? 'Pickup now' : new Date(at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  return (
    <div className="rd-app">
      <aside className="rd-panel">
        {locAsk === 'ask' && !pickup.point && (
          <div className="rd-loc" data-testid="rd-loc-ask">
            <div><b>Turn on location</b><span>To set your pickup and show the vehicles near you. Your browser asks once; we never share it.</span></div>
            <div className="rd-loc-btns">
              <button type="button" className="rd-btn is-sm" onClick={() => locate(true)} disabled={locating} data-testid="rd-loc-allow">{locating ? 'Finding you…' : 'Allow'}</button>
              <button type="button" className="rd-btn is-sm is-ghost" onClick={() => setLocAsk(null)}>Not now</button>
            </div>
          </div>
        )}
        {locAsk === 'denied' && !pickup.point && <div className="rd-loc is-off"><span>Location is off for this site. Type your pickup, or turn location on in the browser's site settings.</span></div>}
        <div className="rd-card">
          <h1 className="rd-title">Get a ride</h1>
          <div className="rd-chips">
            <Menu icon={when === 'now' ? <Clock size={15} /> : <CalendarClock size={15} />} text={atLabel} testid="rd-when">
              {(close) => (
                <>
                  <button type="button" className={`rd-menu-item${when === 'now' ? ' is-on' : ''}`} onClick={() => { setWhen('now'); close(); }}><Clock size={16} /> <span><b>Pickup now</b><small>A driver in minutes</small></span></button>
                  <button type="button" className={`rd-menu-item${when === 'later' ? ' is-on' : ''}`} onClick={() => { setWhen('later'); close(); }} data-testid="rd-when-later"><CalendarClock size={16} /> <span><b>Schedule</b><small>From 2 hours ahead</small></span></button>
                </>
              )}
            </Menu>
            <Menu icon={<User size={15} />} text={forOther ? 'For someone else' : 'For me'} testid="rd-for">
              {(close) => (
                <>
                  <button type="button" className={`rd-menu-item${!forOther ? ' is-on' : ''}`} onClick={() => { setForOther(false); close(); }}><User size={16} /> <span><b>For me</b></span></button>
                  <button type="button" className={`rd-menu-item${forOther ? ' is-on' : ''}`} onClick={() => { setForOther(true); close(); }} data-testid="rd-for-other"><Users size={16} /> <span><b>Someone else</b><small>The driver calls them; they get the OTP</small></span></button>
                </>
              )}
            </Menu>
            <button type="button" className={`rd-chip${pet ? ' is-on' : ''}`} aria-pressed={pet} onClick={() => setPet(!pet)} data-testid="rd-pet"><Dog size={15} /> {pet ? 'With a pet' : 'Pet?'}</button>
          </div>
          {when === 'later' && (
            <div className="rd-when-box">
              <label htmlFor="rd-at">Pickup date and time</label>
              <input id="rd-at" type="datetime-local" className="rd-input-plain" value={at} min={soonest()} onChange={(e) => setAt(e.target.value)} />
            </div>
          )}
          <div className="rd-stack">
            <PlaceField id="pickup" dot="pickup" label="Pickup" placeholder="Pickup location" value={pickup} near={centre} onChange={setPickup} onHere={() => locate(true)} locating={locating} onMap={() => setPicking('pickup')} />
            {stops.map((s, i) => (
              <PlaceField key={i} id={`stop-${i}`} dot="stop" label={`Stop ${i + 1}`} placeholder={`Add stop ${i + 1}`} value={s} near={points.pickup || centre}
                onChange={(v) => setStops(stops.map((x, j) => (j === i ? v : x)))} onMap={() => setPicking(`stop-${i}`)} onRemove={() => setStops(stops.filter((_, j) => j !== i))} autoFocus />
            ))}
            <PlaceField id="drop" dot="drop" label="Drop" placeholder="Where to?" value={drop} near={points.pickup || centre} onChange={setDrop} onMap={() => setPicking('drop')} />
            {stops.length < MAX_STOPS && <button type="button" className="rd-plus" aria-label="Add a stop" title="Add a stop" onClick={() => setStops([...stops, empty])} data-testid="rd-add-stop"><Plus size={18} /></button>}
          </div>
          <FieldError f={fields} k="pickup" />
          <FieldError f={fields} k="drop" />
          {forOther && (
            <div className="rd-grid2">
              <div><label htmlFor="rd-rname">Rider's name</label><input id="rd-rname" className="rd-input-plain" value={rider.name} onChange={(e) => setRider({ ...rider, name: e.target.value })} autoComplete="off" /><FieldError f={fields} k="rider_name" /></div>
              <div><label htmlFor="rd-rmob">Rider's mobile</label><input id="rd-rmob" type="tel" inputMode="tel" className="rd-input-plain" value={rider.mobile} onChange={(e) => setRider({ ...rider, mobile: e.target.value })} placeholder="98765 43210" /><FieldError f={fields} k="rider_mobile" /></div>
            </div>
          )}
          {pet && <p className="rd-pet-note"><Dog size={14} /> Pet-friendly cars only (no bikes or autos). Pets have their own fare per car{chosen?.pet_fare ? ` (${chosen.pet_fare} for this ${NAMES[pick] || 'car'})` : ''}, already in the price. Small pets in a carrier or on a lead.</p>}
          {route && <p className="rd-route-line">{route.byRoad ? 'By road' : 'About'} {Math.round(route.km * 10) / 10} km · {mins(route.minutes)}{stops.filter((s) => s.point).length ? ` · ${stops.filter((s) => s.point).length} stop${stops.filter((s) => s.point).length > 1 ? 's' : ''}` : ''}</p>}
          {!options && !(later && !later.offers.length) && (
            <button type="button" className="rd-btn is-wide" disabled={busy} onClick={() => void search()} data-testid="rd-search"><Search size={17} /> {busy ? 'Finding vehicles…' : 'Search'}</button>
          )}
          {error && <div className="rd-error" role="alert">{error}</div>}
        </div>

        {when === 'now' && quote && quote.options.length === 0 && (
          <div className="rd-card" data-testid="ride-no-cars">
            <h3>No vehicle is free near this pickup right now</h3>
            <p className="rd-muted">{pet ? 'No pet-friendly car is online nearby. ' : ''}Try again in a few minutes, or schedule a ride for later.</p>
            <div className="rd-actions"><button type="button" className="rd-btn is-soft" onClick={() => setWhen('later')}><CalendarClock size={16} /> Schedule instead</button></div>
          </div>
        )}
        {when === 'later' && later && later.offers.length === 0 && (
          <div className="rd-card">
            <h3>No partner has listed rides here yet</h3>
            <p className="rd-muted">Send a request: our team finds a vehicle and calls you with the price before anything is booked.</p>
            <div className="rd-opts">
              {RIDE_KINDS.filter((k) => !pet || PET_OK.has(k)).map((k) => (
                <button type="button" key={k} className={`rd-opt is-compact${pick === k ? ' is-on' : ''}`} onClick={() => setPick(k)}><VehicleArt category={k} className="rd-art" /><span className="rd-opt-main"><b>{NAMES[k]}</b><small>{BLURB[k]}</small></span></button>
              ))}
            </div>
          </div>
        )}

        {groups.length > 0 && (
          <div className="rd-card" data-testid="rd-options">
            <h2 className="rd-sub">Choose a ride{quote?.demo ? <span className="rd-tag">Sample prices · TEST DEMO</span> : null}</h2>
            {groups.map((g) => (
              <div key={g.title} className="rd-group">
                <div className="rd-group-title">{g.title}</div>
                <div className="rd-opts" role="radiogroup" aria-label={g.title}>
                  {g.list.map((o) => {
                    const off = pet && !PET_OK.has(o.vehicle_category);
                    return (
                      <button type="button" key={o.vehicle_category} role="radio" aria-checked={pick === o.vehicle_category} disabled={off} className={`rd-opt${pick === o.vehicle_category ? ' is-on' : ''}`} onClick={() => setPick(o.vehicle_category)} data-testid={`rd-opt-${o.vehicle_category}`}>
                        <VehicleArt category={o.vehicle_category} className="rd-art" />
                        <span className="rd-opt-main">
                          <b>{NAMES[o.vehicle_category] || o.label} {o.seats > 0 && <em><User size={11} />{o.seats}</em>}</b>
                          <small>{when === 'now' ? `${o.eta_minutes} min away · ${BLURB[o.vehicle_category] || o.label}` : BLURB[o.vehicle_category] || o.label}</small>
                        </span>
                        <span className="rd-opt-price">{formatPrice(o.total_paise / 100)}{o.pet_fare ? <small className="rd-opt-pet"><Dog size={10} /> incl. {o.pet_fare}</small> : null}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        {(chosen || (when === 'later' && later && !later.offers.length && pick)) && (
          <div className="rd-card rd-confirm">
            {chosen?.near && chosen.near.length > 0 && (
              <div className="rd-near" data-testid="rd-near">
                <div className="rd-group-title">{chosen.cars > 1 ? `${chosen.cars} ${NAMES[pick] || 'cars'} near you` : `${NAMES[pick] || 'Car'} near you`}{quote?.demo ? ' · TEST DEMO' : ''}</div>
                <div className="rd-near-list">
                  {chosen.near.map((c, i) => (
                    <figure key={i} className="rd-near-car" data-testid="rd-near-car">
                      {c.photo ? <img src={c.photo} alt={`${c.colour} ${c.model}`} loading="lazy" /> : <VehicleArt category={pick} className="rd-art" />}
                      <figcaption><b>{c.model}</b><span>{c.colour} · {c.year} · {c.seats} {c.seats === 1 ? 'rider' : 'seats'}{c.ac ? ' · AC' : ''}{c.pet ? ' · pet-friendly' : ''}</span></figcaption>
                    </figure>
                  ))}
                </div>
                <small className="rd-fine">The nearest of these cars that accepts comes to you. You see its number plate and driver as soon as it does.</small>
              </div>
            )}
            <div className="rd-grid2">
              <div><label htmlFor="rd-name">Your name</label><input id="rd-name" className="rd-input-plain" value={who.customer_name} onChange={(e) => setWho({ ...who, customer_name: e.target.value })} autoComplete="name" /><FieldError f={fields} k="customer_name" /></div>
              <div><label htmlFor="rd-mob">Mobile / WhatsApp</label><input id="rd-mob" type="tel" inputMode="tel" className="rd-input-plain" value={who.customer_mobile} onChange={(e) => setWho({ ...who, customer_mobile: e.target.value })} placeholder="98765 43210" autoComplete="tel" /><FieldError f={fields} k="customer_mobile" /></div>
            </div>
            <FieldError f={fields} k="vehicle_category" />
            {error && <div className="rd-error" role="alert">{error}</div>}
            <button type="button" className="rd-btn is-wide is-go" disabled={busy} onClick={() => void request()} data-testid="ride-go">
              {busy ? 'Sending…' : when === 'now' ? `Request ${NAMES[pick] || 'ride'} · ${chosen ? formatPrice(chosen.total_paise / 100) : ''}` : chosen ? `Schedule ${NAMES[pick]} · ${formatPrice(chosen.total_paise / 100)}` : `Send request for a ${NAMES[pick]}`}
            </button>
            <p className="rd-fine">{when === 'now' ? 'Includes GST. Pay the driver by cash or UPI at the end; tolls and parking are extra. Free to cancel until the driver arrives.' : 'Pay later. Free cancellation until 2 hours before pickup.'}</p>
          </div>
        )}
        <button type="button" className="rd-more" onClick={onMoreWays}>Airport transfer, hourly rental or outstation? <b>Other cab bookings →</b></button>
      </aside>
      {map}
    </div>
  );
};

const TripSummary: React.FC<{ s: Status }> = ({ s }) => (
  <div className="rd-summary">
    <div className="rd-sum-row is-pickup"><i /><span>{s.pickup.address}</span></div>
    {s.stops.map((x, i) => <div key={i} className="rd-sum-row is-stop"><i>{i + 1}</i><span>{x.address}</span></div>)}
    <div className="rd-sum-row is-drop"><i /><span>{s.drop.address}</span></div>
    <div className="rd-sum-foot"><span>{NAMES[s.category] || s.vehicle} · {s.km} km</span><b data-testid="ride-total">{s.total}</b></div>
  </div>
);
