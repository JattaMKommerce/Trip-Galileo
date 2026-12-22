import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plane, BedDouble, Palmtree, TrainFront, Bus, Stamp, Users, ArrowLeftRight, Search, Minus, Plus,
  CheckCircle2, MessageCircle, X, CalendarDays, MapPin, ArrowRight, LocateFixed
} from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { navigate } from '../../router';
import { ALL_AIRPORTS, AirportLocation, searchAirports } from '../../data/airportsData';
import { DOMESTIC_DESTINATIONS, INTERNATIONAL_DESTINATIONS } from '../../data/navDestinations';
import { VISA_COUNTRIES } from '../../data/visaCountries';
import { allUpcomingDepartures, packagesForDestination } from '../../data/catalog';
import { submitLead, validateLead, leadWhatsAppText, Lead } from '../../services/leads';
import { generateWhatsAppLink } from '../../utils/whatsapp';
import { formatPrice } from '../../utils/currency';
import { clientDisplayName } from '../../services/clientAuth';
import { MARKETPLACE_LIVE } from '../../services/marketplace';
import { flightOptions } from '../../services/flights';
import { locate, locateIfAllowed, onNearMe, nearestAirport, nearestIndianCity, awayLabel, Spot } from '../../services/nearMe';

/**
 * Explore page search (section 2), modelled on the big travel portals:
 * Flights · Hotels · Holidays · Trains · Buses · Visa · Group Tours.
 *
 * TripGalileo holds no inventory and live supplier search is switched off, so:
 *  - Holidays, Visa and Group Tours open real pages with real data.
 *  - Flights, Hotels, Trains and Buses send a fare request to the CRM (a lead) and
 *    tell the customer honestly that the team will share options — no invented prices or tickets.
 */
export type Tab = 'flights' | 'hotels' | 'holidays' | 'trains' | 'buses' | 'visa' | 'groups';

/** Other parts of the page can fill the search box: window.dispatchEvent(new CustomEvent('tg:search-set', { detail })) */
export interface SearchPrefill { tab: Tab; from?: string; to?: string; city?: string; toName?: string; toSub?: string }
/** fill the search without moving the page (e.g. a place chosen on the globe) */
export const setSearch = (detail: SearchPrefill) => { window.dispatchEvent(new CustomEvent('tg:search-set', { detail })); };
/** fill the search and bring it into view */
export const prefillSearch = (detail: SearchPrefill) => {
  setSearch(detail);
  document.getElementById('live-transit-engine')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
};
const TABS: Array<{ k: Tab; l: string; icon: React.ElementType }> = [
  { k: 'flights', l: 'Flights', icon: Plane },
  { k: 'hotels', l: 'Hotels', icon: BedDouble },
  { k: 'holidays', l: 'Holidays', icon: Palmtree },
  { k: 'trains', l: 'Trains', icon: TrainFront },
  { k: 'buses', l: 'Buses', icon: Bus },
  { k: 'visa', l: 'Visa', icon: Stamp },
  { k: 'groups', l: 'Group Tours', icon: Users }
];

const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
const dayLabel = (v: string) => {
  if (!v) return { main: 'Add date', sub: '' };
  const d = new Date(v + 'T00:00:00');
  return {
    main: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit' }).replace(/ (\d{2})$/, "'$1"),
    sub: d.toLocaleDateString('en-IN', { weekday: 'long' })
  };
};
const cityOnly = (c: string) => c.replace(/\s*\(.*\)\s*/, '');

/* All places for hotels / holidays / trains / buses */
const PLACES = (() => {
  const seen = new Set<string>();
  const out: Array<{ name: string; sub: string; slug?: string; region?: 'domestic' | 'international' }> = [];
  DOMESTIC_DESTINATIONS.forEach((d) => { const k = d.state.toLowerCase(); if (!seen.has(k)) { seen.add(k); out.push({ name: d.state, sub: d.name + ' · India', slug: d.slug, region: 'domestic' }); } });
  INTERNATIONAL_DESTINATIONS.forEach((d) => { const k = d.country.toLowerCase(); if (!seen.has(k)) { seen.add(k); out.push({ name: d.country, sub: d.name, slug: d.slug, region: 'international' }); } });
  ALL_AIRPORTS.forEach((a) => { const c = cityOnly(a.city); const k = c.toLowerCase(); if (!seen.has(k)) { seen.add(k); out.push({ name: c, sub: `${a.state ? a.state + ', ' : ''}${a.country}` }); } });
  return out;
})();
const INDIAN_CITIES = (() => {
  const seen = new Set<string>();
  return ALL_AIRPORTS.filter((a) => a.country === 'India').map((a) => ({ name: cityOnly(a.city), sub: a.state || 'India' })).filter((c) => (seen.has(c.name) ? false : (seen.add(c.name), true)));
})();
const findPlaces = (list: typeof PLACES, q: string) => {
  const s = q.trim().toLowerCase();
  if (!s) return list.slice(0, 8);
  return list.filter((p) => p.name.toLowerCase().includes(s) || p.sub.toLowerCase().includes(s)).slice(0, 8);
};

/* ───────── small building blocks ───────── */
function useOutside(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const on = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) close(); };
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.addEventListener('mousedown', on);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', on); document.removeEventListener('keydown', key); };
  }, [open, close]);
  return ref;
}

const Field: React.FC<{ label: string; main: React.ReactNode; sub?: React.ReactNode; onClick?: () => void; className?: string; children?: React.ReactNode; open?: boolean; onClose?: () => void }> = ({ label, main, sub, onClick, className = '', children, open = false, onClose = () => undefined }) => {
  const ref = useOutside(open, onClose);
  return (
    <div ref={ref} className={`ss-field ${open ? 'is-open' : ''} ${className}`}>
      <button type="button" className="ss-field-btn" onClick={onClick}>
        <span className="ss-label">{label}</span>
        <span className="ss-main">{main}</span>
        {sub !== undefined && <span className="ss-sub">{sub || ' '}</span>}
      </button>
      {open && <div className="ss-pop">{children}</div>}
    </div>
  );
};

const Counter: React.FC<{ label: string; hint?: string; value: number; min: number; max: number; onChange: (n: number) => void }> = ({ label, hint, value, min, max, onChange }) => (
  <div className="ss-count">
    <span>{label}{hint && <small>{hint}</small>}</span>
    <div>
      <button type="button" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label={`Fewer ${label}`}><Minus size={15} /></button>
      <b>{value}</b>
      <button type="button" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label={`More ${label}`}><Plus size={15} /></button>
    </div>
  </div>
);

const DateField: React.FC<{ label: string; value: string; min: string; onChange: (v: string) => void; optional?: string }> = ({ label, value, min, onChange, optional }) => {
  const input = useRef<HTMLInputElement>(null);
  const d = dayLabel(value);
  const openPicker = () => { const el = input.current; if (!el) return; try { (el as HTMLInputElement & { showPicker?: () => void }).showPicker?.(); } catch { el.focus(); } el.focus(); };
  return (
    <div className="ss-field ss-date">
      <button type="button" className="ss-field-btn" onClick={openPicker}>
        <span className="ss-label">{label} <CalendarDays size={13} /></span>
        <span className="ss-main">{value ? d.main : <em>{optional || 'Add date'}</em>}</span>
        <span className="ss-sub">{d.sub || ' '}</span>
      </button>
      <input ref={input} type="date" value={value} min={min} onChange={(e) => onChange(e.target.value)} aria-label={label} tabIndex={-1} />
    </div>
  );
};

/** Autocomplete place field */
const PlaceField: React.FC<{
  label: string; value: { name: string; sub: string }; options: (q: string) => Array<{ name: string; sub: string; code?: string }>;
  onPick: (v: { name: string; sub: string; code?: string }) => void; placeholder: string;
  /** offer "Use my current location": resolves to an error to show, or null once the field is filled */
  nearMe?: () => Promise<string | null>;
}> = ({ label, value, options, onPick, placeholder, nearMe }) => {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [finding, setFinding] = useState(false);
  const [note, setNote] = useState('');
  const list = useMemo(() => options(q), [q, options]);
  const useHere = async () => {
    if (!nearMe) return;
    setFinding(true); setNote('');
    const err = await nearMe();
    setFinding(false);
    if (err) setNote(err); else setOpen(false);
  };
  return (
    <Field label={label} main={value.name || <em>{placeholder}</em>} sub={value.sub} open={open} onClick={() => { setQ(''); setNote(''); setOpen(true); }} onClose={() => setOpen(false)}>
      <div className="ss-search">
        <Search size={15} />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} />
      </div>
      {nearMe && !q.trim() && (
        <button type="button" className="ss-near" onClick={useHere} disabled={finding}>
          <LocateFixed size={15} />
          <span><b>{finding ? 'Finding you…' : 'Use my current location'}</b><small>{note || 'Fills in the airport or city nearest to you'}</small></span>
        </button>
      )}
      <ul className="ss-list">
        {list.length === 0 && q.trim() && (
          <li><button type="button" onClick={() => { onPick({ name: q.trim(), sub: 'Your entry' }); setOpen(false); }}><MapPin size={15} /><span><b>Use “{q.trim()}”</b><small>We'll find it for you</small></span></button></li>
        )}
        {list.map((o) => (
          <li key={`${o.code || ''}${o.name}${o.sub}`}>
            <button type="button" onClick={() => { onPick(o); setOpen(false); }}>
              {o.code ? <i className="ss-code">{o.code}</i> : <MapPin size={15} />}
              <span><b>{o.name}</b><small>{o.sub}</small></span>
            </button>
          </li>
        ))}
      </ul>
    </Field>
  );
};

const airportOptions = (q: string) => searchAirports(q).slice(0, 8).map((a: AirportLocation) => ({ name: cityOnly(a.city), sub: `${a.airportName}`, code: a.code }));

/* ───────── fare request sheet (Flights / Hotels / Trains / Buses) ───────── */
interface RequestInfo { kind: string; title: string; lines: string[]; lead: Omit<Lead, 'name' | 'mobile' | 'email'> }

const RequestSheet: React.FC<{ info: RequestInfo; onClose: () => void }> = ({ info, onClose }) => {
  const { tenant, client, openSignIn } = useSite();
  const [f, setF] = useState({ name: client ? clientDisplayName(client) : '', mobile: String(client?.mobile || ''), email: String(client?.email || '') });
  const [err, setErr] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle');
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', key);
    return () => { document.body.style.overflow = ''; document.removeEventListener('keydown', key); };
  }, [onClose]);

  const lead: Lead = { ...info.lead, name: f.name, mobile: f.mobile, email: f.email || undefined } as Lead;
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validateLead(lead);
    if (v) return setErr(v);
    setErr('');
    setState('sending');
    try {
      await submitLead(lead, tenant.subdomain);
      setState('done');
    } catch (ex) {
      setErr((ex as Error).message);
      setState('idle');
    }
  };

  return (
    <div className="ss-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label={info.title}>
      <div className="ss-sheet" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="ss-x" onClick={onClose} aria-label="Close"><X size={18} /></button>
        {state === 'done' ? (
          <div className="ss-done">
            <CheckCircle2 size={46} />
            <h3>Request received</h3>
            <p>Our team will share the available options and fares for your {info.kind.toLowerCase()} on <b>{f.mobile}</b>.</p>
            <div className="ss-done-btns">
              <a className="bz-btn is-glass" href={generateWhatsAppLink(tenant.whatsappNumber, leadWhatsAppText(tenant.agencyName, lead))} target="_blank" rel="noopener noreferrer"><MessageCircle size={16} /> Also send on WhatsApp</a>
              {client ? <button type="button" className="bz-btn is-primary" onClick={() => { onClose(); navigate('/account'); }}>Track in My Account <ArrowRight size={16} /></button>
                : <button type="button" className="bz-btn is-primary" onClick={() => { onClose(); openSignIn(); }}>Sign in to track it <ArrowRight size={16} /></button>}
            </div>
          </div>
        ) : (
          <form onSubmit={send} noValidate>
            <span className="ss-kicker">{info.kind}</span>
            <h3>{info.title}</h3>
            <ul className="ss-summary">{info.lines.filter(Boolean).map((l) => <li key={l}>{l}</li>)}</ul>
            <p className="ss-note">Fares and availability change often, so our travel team checks them for your dates and shares the options with you. No payment needed to ask.</p>
            <div className="ss-form">
              <label><span>Your name</span><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="name" /></label>
              <label><span>Mobile (WhatsApp)</span><input value={f.mobile} onChange={(e) => setF({ ...f, mobile: e.target.value })} inputMode="tel" autoComplete="tel" /></label>
              <label className="is-wide"><span>Email <small>(optional)</small></span><input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="email" /></label>
            </div>
            {err && <div className="ss-err" role="alert">{err}</div>}
            <button type="submit" className="bz-btn is-primary ss-send" disabled={state === 'sending'}>{state === 'sending' ? 'Sending…' : <>Get options <ArrowRight size={16} /></>}</button>
          </form>
        )}
      </div>
    </div>
  );
};

/* ───────── main widget ───────── */
export const SuperSearch: React.FC<{ tab?: Tab; onTabChange?: (t: Tab) => void }> = ({ tab: tabProp, onTabChange }) => {
  const [innerTab, setInnerTab] = useState<Tab>('flights');
  const tab = tabProp ?? innerTab;
  const setTab = (t: Tab) => { setInnerTab(t); onTabChange?.(t); };
  const [request, setRequest] = useState<RequestInfo | null>(null);

  /* flights */
  const BLR = ALL_AIRPORTS.find((a) => a.code === 'BLR');
  const DEL = ALL_AIRPORTS.find((a) => a.code === 'DEL');
  const [trip, setTrip] = useState<'oneway' | 'round'>('oneway');
  const [from, setFrom] = useState({ name: BLR ? cityOnly(BLR.city) : 'Bengaluru', sub: BLR?.airportName || '', code: 'BLR' });
  // once the traveller picks a "From" themselves, their location no longer changes it
  const picked = useRef({ from: false, tFrom: false, bFrom: false });
  const [to, setTo] = useState({ name: DEL ? cityOnly(DEL.city) : 'New Delhi', sub: DEL?.airportName || '', code: 'DEL' });
  const [depart, setDepart] = useState(addDays(7));
  const [ret, setRet] = useState('');
  const [pax, setPax] = useState({ a: 1, c: 0, i: 0 });
  const [cls, setCls] = useState('Economy');
  const [fare, setFare] = useState('Regular');
  const [paxOpen, setPaxOpen] = useState(false);
  // testers (while flights are tested) search real fares on /flights
  const [flightsLive, setFlightsLive] = useState(false);
  useEffect(() => { if (MARKETPLACE_LIVE) void flightOptions().then((o) => setFlightsLive(o.on)); }, []);

  /* hotels */
  const [hCity, setHCity] = useState({ name: 'Goa', sub: 'India' });
  const [hIn, setHIn] = useState(addDays(14));
  const [hOut, setHOut] = useState(addDays(16));
  const [rooms, setRooms] = useState({ r: 1, a: 2, c: 0 });
  const [roomsOpen, setRoomsOpen] = useState(false);
  const [budget, setBudget] = useState('Any');

  /* holidays */
  const [hol, setHol] = useState<{ name: string; sub: string; slug?: string; region?: 'domestic' | 'international' }>({ name: '', sub: '' });
  const [holMonth, setHolMonth] = useState('');

  /* trains & buses */
  const [tFrom, setTFrom] = useState({ name: 'Bengaluru', sub: 'Karnataka' });
  const [tTo, setTTo] = useState({ name: 'Mumbai', sub: 'Maharashtra' });
  const [tDate, setTDate] = useState(addDays(5));
  const [tClass, setTClass] = useState('All classes');
  const [bFrom, setBFrom] = useState({ name: 'Bengaluru', sub: 'Karnataka' });
  const [bTo, setBTo] = useState({ name: 'Goa', sub: 'Goa' });
  const [bDate, setBDate] = useState(addDays(3));
  const [bType, setBType] = useState('Any');

  /* visa */
  const [visa, setVisa] = useState(VISA_COUNTRIES[0]);
  const [visaOpen, setVisaOpen] = useState(false);

  // fill the form from cards elsewhere on the page
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<SearchPrefill>).detail;
      if (!d) return;
      setTab(d.tab);
      const ap = (code?: string) => ALL_AIRPORTS.find((a) => a.code === code);
      if (d.tab === 'flights') {
        const f = ap(d.from), t = ap(d.to);
        if (f) { setFrom({ name: cityOnly(f.city), sub: f.airportName, code: f.code }); picked.current.from = true; }
        if (t) setTo({ name: cityOnly(t.city), sub: t.airportName, code: t.code });
        else if (d.toName) setTo({ name: d.toName, sub: d.toSub || '', code: '' });
      } else if (d.tab === 'hotels' && d.city) setHCity({ name: d.city, sub: PLACES.find((p) => p.name === d.city)?.sub || '' });
      else if (d.tab === 'trains') { if (d.from) { setTFrom({ name: d.from, sub: '' }); picked.current.tFrom = true; } if (d.to) setTTo({ name: d.to, sub: '' }); }
      else if (d.tab === 'buses') { if (d.from) { setBFrom({ name: d.from, sub: '' }); picked.current.bFrom = true; } if (d.to) setBTo({ name: d.to, sub: '' }); }
      else if (d.tab === 'visa' && d.city) { const v = VISA_COUNTRIES.find((x) => x.slug === d.city || x.country === d.city); if (v) setVisa(v); }
    };
    window.addEventListener('tg:search-set', on);
    return () => window.removeEventListener('tg:search-set', on);
  });

  // the traveller's location fills every "From" they haven't chosen themselves
  const fillFromSpot = (at: Spot) => {
    const ap = nearestAirport(at);
    if (ap && !picked.current.from) setFrom({ name: cityOnly(ap.airport.city), sub: `${ap.airport.airportName} · ${awayLabel(ap.km)}`, code: ap.airport.code });
    const city = nearestIndianCity(at);
    if (city && !picked.current.tFrom) setTFrom({ name: city.name, sub: `${city.sub} · ${awayLabel(city.km)}` });
    if (city && !picked.current.bFrom) setBFrom({ name: city.name, sub: `${city.sub} · ${awayLabel(city.km)}` });
    return { ap, city };
  };
  useEffect(() => {
    const off = onNearMe(fillFromSpot);
    locateIfAllowed();
    return off;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /** "Use my current location" in a From field */
  const hereFor = (field: 'from' | 'tFrom' | 'bFrom') => async (): Promise<string | null> => {
    const r = await locate();
    if (!r.ok) return r.reason === 'denied' ? 'Location is turned off for this site. Choose a city instead.' : 'We couldn’t find your location. Choose a city instead.';
    picked.current[field] = false;
    const { ap, city } = fillFromSpot(r.spot);
    if (field !== 'from' && !city) return 'Trains and buses are for cities in India. Choose a city instead.';
    if (field === 'from' && !ap) return 'No airport found near you. Choose a city instead.';
    picked.current[field] = true;
    return null;
  };

  const months = useMemo(() => Array.from({ length: 12 }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + i); return { v: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, l: d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) }; }), []);
  const departures = useMemo(() => allUpcomingDepartures().slice(0, 3), []);
  const nights = Math.max(1, Math.round((new Date(hOut).getTime() - new Date(hIn).getTime()) / 86400000) || 1);
  const totalPax = pax.a + pax.c + pax.i;

  const swap = <T,>(a: T, b: T, sa: (v: T) => void, sb: (v: T) => void) => { sa(b); sb(a); };

  const search = () => {
    if (tab === 'flights') {
      // testers book real fares on /flights; everyone else sends a fare request, as before
      const CABIN: Record<string, string> = { Economy: 'ECONOMY', 'Premium Economy': 'PREMIUM_ECONOMY', Business: 'BUSINESS', First: 'FIRST', 'First Class': 'FIRST' };
      if (from.code && to.code && flightsLive) {
        const u = new URLSearchParams({ from: from.code, fromName: from.name, to: to.code, toName: to.name, date: depart, ...(trip === 'round' && ret ? { ret } : {}), a: String(pax.a), c: String(pax.c), i: String(pax.i), cabin: CABIN[cls] || 'ECONOMY' });
        navigate(`/flights?${u}`);
        return;
      }
      setRequest({
        kind: 'Flight request', title: `${from.name} → ${to.name}`,
        lines: [`${trip === 'round' ? 'Round trip' : 'One way'} · ${dayLabel(depart).main}${trip === 'round' && ret ? ` – ${dayLabel(ret).main}` : ''}`, `${totalPax} traveller${totalPax > 1 ? 's' : ''} · ${cls}${fare !== 'Regular' ? ` · ${fare} fare` : ''}`],
        lead: { source: 'transit', fromDestination: from.code ? `${from.name} (${from.code})` : from.name, destination: to.code ? `${to.name} (${to.code})` : to.name, travelDate: depart, adults: pax.a, children: pax.c, packageTitle: `Flight: ${from.code || from.name} → ${to.code || to.name}`, notes: `Flight request | ${trip === 'round' ? `Round trip, return ${ret || 'not set'}` : 'One way'} | Adults ${pax.a}, Children ${pax.c}, Infants ${pax.i} | Class: ${cls} | Fare type: ${fare}` }
      });
    } else if (tab === 'hotels') {
      setRequest({
        kind: 'Hotel request', title: `Hotels in ${hCity.name}`,
        lines: [`${dayLabel(hIn).main} – ${dayLabel(hOut).main} · ${nights} night${nights > 1 ? 's' : ''}`, `${rooms.r} room${rooms.r > 1 ? 's' : ''} · ${rooms.a} adult${rooms.a > 1 ? 's' : ''}${rooms.c ? `, ${rooms.c} child${rooms.c > 1 ? 'ren' : ''}` : ''}`, budget !== 'Any' ? `Budget per night: ${budget}` : ''],
        lead: { source: 'transit', destination: hCity.name, travelDate: hIn, adults: rooms.a, children: rooms.c, packageTitle: `Hotel: ${hCity.name}`, notes: `Hotel request | Check-in ${hIn}, check-out ${hOut} (${nights} nights) | Rooms ${rooms.r}, Adults ${rooms.a}, Children ${rooms.c} | Budget/night: ${budget}`, extra: { budget: budget !== 'Any' ? budget : undefined } }
      });
    } else if (tab === 'trains') {
      setRequest({
        kind: 'Train request', title: `${tFrom.name} → ${tTo.name}`,
        lines: [dayLabel(tDate).main + ' · ' + dayLabel(tDate).sub, tClass],
        lead: { source: 'transit', fromDestination: tFrom.name, destination: tTo.name, travelDate: tDate, packageTitle: `Train: ${tFrom.name} → ${tTo.name}`, notes: `Train request | Date ${tDate} | Class: ${tClass}` }
      });
    } else if (tab === 'buses') {
      setRequest({
        kind: 'Bus request', title: `${bFrom.name} → ${bTo.name}`,
        lines: [dayLabel(bDate).main + ' · ' + dayLabel(bDate).sub, bType !== 'Any' ? bType : 'Any bus type'],
        lead: { source: 'transit', fromDestination: bFrom.name, destination: bTo.name, travelDate: bDate, packageTitle: `Bus: ${bFrom.name} → ${bTo.name}`, notes: `Bus request | Date ${bDate} | Type: ${bType}` }
      });
    } else if (tab === 'holidays') {
      if (hol.slug && hol.region && packagesForDestination(hol.slug).length) navigate(`/${hol.region}/${hol.slug}`);
      else if (hol.name) navigate(`/packages?q=${encodeURIComponent(hol.name)}`);
      else navigate('/packages');
    } else if (tab === 'visa') {
      navigate(`/visa?country=${encodeURIComponent(visa.country)}`);
    } else if (tab === 'groups') {
      navigate('/group-tours');
    }
  };

  const cta = { flights: 'Search flights', hotels: 'Search hotels', holidays: 'Search holidays', trains: 'Search trains', buses: 'Search buses', visa: 'Get visa help', groups: 'See all departures' }[tab];
  const placeOpts = (list: typeof PLACES) => (q: string) => findPlaces(list, q);

  return (
    <section className="ss-wrap" id="live-transit-engine">
      <div className="container">
        <div className="ss">
          <nav className="ss-tabs" role="tablist" aria-label="What would you like to book?">
            {TABS.map(({ k, l, icon: I }) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'is-on' : ''} onClick={() => setTab(k)}>
                <I size={22} strokeWidth={1.7} /><span>{l}</span>
              </button>
            ))}
          </nav>

          <div className="ss-body" key={tab}>
            {tab === 'flights' && (
              <>
                <div className="ss-opts">
                  {([['oneway', 'One way'], ['round', 'Round trip']] as const).map(([k, l]) => (
                    <label key={k} className={trip === k ? 'is-on' : ''}><input type="radio" name="trip" checked={trip === k} onChange={() => { setTrip(k); if (k === 'round' && !ret) setRet(addDays(10)); }} />{l}</label>
                  ))}
                </div>
                <div className="ss-row is-flights">
                  <PlaceField label="From" value={{ name: from.name, sub: from.code ? `${from.code}, ${from.sub}` : from.sub }} options={airportOptions} onPick={(v) => { picked.current.from = true; setFrom({ name: v.name, sub: v.sub, code: v.code || '' }); }} placeholder="City or airport" nearMe={hereFor('from')} />
                  <button type="button" className="ss-swap" onClick={() => { picked.current.from = true; swap(from, to, setFrom, setTo); }} aria-label="Swap"><ArrowLeftRight size={16} /></button>
                  <PlaceField label="To" value={{ name: to.name, sub: to.code ? `${to.code}, ${to.sub}` : to.sub }} options={airportOptions} onPick={(v) => setTo({ name: v.name, sub: v.sub, code: v.code || '' })} placeholder="City or airport" />
                  <DateField label="Departure" value={depart} min={iso(new Date())} onChange={(v) => { setDepart(v); if (ret && ret < v) setRet(v); }} />
                  {trip === 'round'
                    ? <DateField label="Return" value={ret} min={depart} onChange={setRet} />
                    : <div className="ss-field ss-ghost"><button type="button" className="ss-field-btn" onClick={() => { setTrip('round'); setRet(addDays(10)); }}><span className="ss-label">Return</span><span className="ss-main"><em>Add return</em></span><span className="ss-sub">for bigger savings</span></button></div>}
                  <Field label="Travellers & class" main={<>{totalPax} <small>Traveller{totalPax > 1 ? 's' : ''}</small></>} sub={cls} open={paxOpen} onClick={() => setPaxOpen(!paxOpen)} onClose={() => setPaxOpen(false)} className="is-right">
                    <Counter label="Adults" hint="12+ yrs" value={pax.a} min={1} max={9} onChange={(a) => setPax({ ...pax, a })} />
                    <Counter label="Children" hint="2–12 yrs" value={pax.c} min={0} max={6} onChange={(c) => setPax({ ...pax, c })} />
                    <Counter label="Infants" hint="Under 2" value={pax.i} min={0} max={pax.a} onChange={(i) => setPax({ ...pax, i })} />
                    <div className="ss-chips">{['Economy', 'Premium Economy', 'Business', 'First'].map((c) => <button key={c} type="button" className={cls === c ? 'is-on' : ''} onClick={() => setCls(c)}>{c}</button>)}</div>
                    <button type="button" className="bz-btn is-primary ss-apply" onClick={() => setPaxOpen(false)}>Done</button>
                  </Field>
                </div>
                <div className="ss-fares">
                  <span>Special fares</span>
                  {['Regular', 'Student', 'Senior citizen', 'Armed forces', 'Doctors & nurses'].map((x) => <button key={x} type="button" className={fare === x ? 'is-on' : ''} onClick={() => setFare(x)}>{x}</button>)}
                </div>
              </>
            )}

            {tab === 'hotels' && (
              <>
                <div className="ss-row is-hotels">
                  <PlaceField label="City or area" value={hCity} options={placeOpts(PLACES)} onPick={(v) => setHCity({ name: v.name, sub: v.sub })} placeholder="Where do you want to stay?" />
                  <DateField label="Check-in" value={hIn} min={iso(new Date())} onChange={(v) => { setHIn(v); if (hOut <= v) { const d = new Date(v + 'T00:00:00'); d.setDate(d.getDate() + 1); setHOut(iso(d)); } }} />
                  <DateField label="Check-out" value={hOut} min={hIn} onChange={setHOut} />
                  <Field label="Rooms & guests" main={<>{rooms.r} <small>Room{rooms.r > 1 ? 's' : ''}</small> {rooms.a + rooms.c} <small>Guest{rooms.a + rooms.c > 1 ? 's' : ''}</small></>} sub={`${nights} night${nights > 1 ? 's' : ''}`} open={roomsOpen} onClick={() => setRoomsOpen(!roomsOpen)} onClose={() => setRoomsOpen(false)} className="is-right">
                    <Counter label="Rooms" value={rooms.r} min={1} max={8} onChange={(r) => setRooms({ ...rooms, r, a: Math.max(rooms.a, r) })} />
                    <Counter label="Adults" hint="12+ yrs" value={rooms.a} min={rooms.r} max={rooms.r * 4} onChange={(a) => setRooms({ ...rooms, a })} />
                    <Counter label="Children" hint="0–12 yrs" value={rooms.c} min={0} max={rooms.r * 3} onChange={(c) => setRooms({ ...rooms, c })} />
                    <button type="button" className="bz-btn is-primary ss-apply" onClick={() => setRoomsOpen(false)}>Done</button>
                  </Field>
                </div>
                <div className="ss-fares">
                  <span>Price per night</span>
                  {['Any', 'Under ₹2,500', '₹2,500 – 5,000', '₹5,000 – 10,000', 'Above ₹10,000'].map((x) => <button key={x} type="button" className={budget === x ? 'is-on' : ''} onClick={() => setBudget(x)}>{x}</button>)}
                </div>
              </>
            )}

            {tab === 'holidays' && (
              <>
                <div className="ss-row is-holidays">
                  <PlaceField label="Where to?" value={hol} options={(q) => findPlaces(PLACES.filter((p) => p.slug), q).map((p) => ({ ...p, sub: `${p.sub}${p.slug && packagesForDestination(p.slug).length ? ` · ${packagesForDestination(p.slug).length} packages` : ''}` }))} onPick={(v) => setHol(PLACES.find((p) => p.name === v.name) || { name: v.name, sub: v.sub })} placeholder="Destination, state or country" />
                  <div className="ss-field">
                    <label className="ss-field-btn ss-select">
                      <span className="ss-label">Month of travel</span>
                      <select value={holMonth} onChange={(e) => setHolMonth(e.target.value)}>
                        <option value="">Any month</option>
                        {months.map((m) => <option key={m.v} value={m.v}>{m.l}</option>)}
                      </select>
                      <span className="ss-sub">{holMonth ? 'We’ll show what suits that time' : 'Flexible'}</span>
                    </label>
                  </div>
                </div>
                <div className="ss-fares">
                  <span>Popular</span>
                  {['Kashmir', 'Thailand', 'Dubai', 'Bali', 'Kerala', 'Maldives'].map((x) => (
                    <button key={x} type="button" className={hol.name.includes(x) ? 'is-on' : ''} onClick={() => { const p = PLACES.find((pl) => pl.slug && (pl.name.includes(x) || pl.sub.includes(x))); setHol(p || { name: x, sub: '' }); }}>{x}</button>
                  ))}
                  <button type="button" className="ss-link" onClick={() => navigate(`/enquiry${hol.name ? `?destination=${encodeURIComponent(hol.name)}` : ''}`)}>Need a custom plan? →</button>
                </div>
              </>
            )}

            {tab === 'trains' && (
              <>
                <div className="ss-row is-trains">
                  <PlaceField label="From" value={tFrom} options={placeOpts(INDIAN_CITIES)} onPick={(v) => { picked.current.tFrom = true; setTFrom({ name: v.name, sub: v.sub }); }} placeholder="Station or city" nearMe={hereFor('tFrom')} />
                  <button type="button" className="ss-swap" onClick={() => { picked.current.tFrom = true; swap(tFrom, tTo, setTFrom, setTTo); }} aria-label="Swap"><ArrowLeftRight size={16} /></button>
                  <PlaceField label="To" value={tTo} options={placeOpts(INDIAN_CITIES)} onPick={(v) => setTTo({ name: v.name, sub: v.sub })} placeholder="Station or city" />
                  <DateField label="Travel date" value={tDate} min={iso(new Date())} onChange={setTDate} />
                </div>
                <div className="ss-fares">
                  <span>Class</span>
                  {['All classes', 'Sleeper', 'AC 3 Tier', 'AC 2 Tier', 'AC First', 'Chair Car'].map((x) => <button key={x} type="button" className={tClass === x ? 'is-on' : ''} onClick={() => setTClass(x)}>{x}</button>)}
                </div>
              </>
            )}

            {tab === 'buses' && (
              <>
                <div className="ss-row is-trains">
                  <PlaceField label="From" value={bFrom} options={placeOpts(INDIAN_CITIES)} onPick={(v) => { picked.current.bFrom = true; setBFrom({ name: v.name, sub: v.sub }); }} placeholder="City" nearMe={hereFor('bFrom')} />
                  <button type="button" className="ss-swap" onClick={() => { picked.current.bFrom = true; swap(bFrom, bTo, setBFrom, setBTo); }} aria-label="Swap"><ArrowLeftRight size={16} /></button>
                  <PlaceField label="To" value={bTo} options={placeOpts(INDIAN_CITIES)} onPick={(v) => setBTo({ name: v.name, sub: v.sub })} placeholder="City" />
                  <DateField label="Travel date" value={bDate} min={iso(new Date())} onChange={setBDate} />
                </div>
                <div className="ss-fares">
                  <span>Bus type</span>
                  {['Any', 'AC Sleeper', 'AC Seater', 'Non-AC Sleeper', 'Volvo'].map((x) => <button key={x} type="button" className={bType === x ? 'is-on' : ''} onClick={() => setBType(x)}>{x}</button>)}
                </div>
              </>
            )}

            {tab === 'visa' && (
              <div className="ss-row is-visa">
                <Field label="Country" main={<>{visa.flag} {visa.country}</>} sub="Visa enquiry" open={visaOpen} onClick={() => setVisaOpen(!visaOpen)} onClose={() => setVisaOpen(false)}>
                  <ul className="ss-list">
                    {VISA_COUNTRIES.map((v) => (
                      <li key={v.slug}><button type="button" onClick={() => { setVisa(v); setVisaOpen(false); }}><i className="ss-flag">{v.flag}</i><span><b>{v.country}</b></span></button></li>
                    ))}
                  </ul>
                </Field>
              </div>
            )}

            {tab === 'groups' && (
              <div className="ss-groups">
                {departures.length ? departures.map(({ pkg, slot }) => {
                  const d = new Date(slot.startDate + 'T00:00:00');
                  return (
                    <button key={slot.id} type="button" className="ss-dep" onClick={() => navigate(`/package/${pkg.slug}#departures`)}>
                      <span className="ss-dep-date"><b>{d.getDate()}</b>{d.toLocaleDateString('en-IN', { month: 'short' })}</span>
                      <span className="ss-dep-t"><b>{pkg.title.split(':')[0]}</b><small>{pkg.durationNights}N / {pkg.durationDays}D · {slot.remainingSeats} seats left</small></span>
                      <span className="ss-dep-p">{slot.prices[0] ? formatPrice(slot.prices[0].amount) : 'On request'}</span>
                    </button>
                  );
                }) : (
                  <p className="ss-empty">No fixed-date group departures are open right now. <button type="button" className="ss-link" onClick={() => navigate('/enquiry?who=group')}>Ask us for a group quote →</button></p>
                )}
              </div>
            )}
          </div>

          <button type="button" className="ss-go" onClick={search}>{cta} <Search size={18} /></button>
        </div>
      </div>
      {request && <RequestSheet info={request} onClose={() => setRequest(null)} />}
    </section>
  );
};
