import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plane, BedDouble, Palmtree, Stamp, Users, ArrowLeftRight, Search, Minus, Plus,
  CheckCircle2, MessageCircle, X, CalendarDays, MapPin, ArrowRight, LocateFixed, ChevronLeft, ChevronRight,
  Check, ChevronDown, PlaneTakeoff, PlaneLanding, User, Armchair, Repeat, Car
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
import { IS_APP } from '../../services/apiBase';
import { CarsIcon, CruisesIcon, FlightsIcon, PackagesIcon, StaysIcon, ThingsIcon } from '../layout/NavIcons';
import { CruiseFields } from '../cruises/CruiseFields';
import { CruisePortFields } from '../cruises/CruisePortFields';
import { activityOptions, cruisesOpen } from '../../services/activities';
import { CruiseQuery, cruiseUrl, emptyCruise } from '../../services/cruises';
import { useCruises } from '../../services/tester';
import { locate, locateIfAllowed, onNearMe, nearestAirport, awayLabel, Spot } from '../../services/nearMe';
import { PROMO } from '../../data/promo';

/**
 * Explore page search (section 2), modelled on the big travel portals:
 * Flights · Hotels · Holidays · Visa · Group Tours.
 *
 * TripGalileo holds no inventory and live supplier search is switched off, so:
 *  - Holidays, Visa and Group Tours open real pages with real data.
 *  - Flights and Hotels send a fare request to the CRM (a lead) and
 *    tell the customer honestly that the team will share options — no invented prices or tickets.
 */
export type Tab = 'flights' | 'hotels' | 'holidays' | 'visa' | 'groups' | 'cruises';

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
  { k: 'visa', l: 'Visa', icon: Stamp },
  { k: 'groups', l: 'Group Tours', icon: Users }
];
/**
 * The website's tabs (Expedia-style, illustrated icons): three switch the search below, three open their page.
 * Visa and group tours stay reachable (Shop travel, the footer and Lexi still open their search here).
 * The app keeps TABS (its screens pick the tab).
 */
const SITE_TABS: Array<{ k: string; l: string; short?: string; icon: React.FC<{ className?: string }>; tab?: Tab; to?: string; guide: string }> = [
  { k: 'stays', l: 'Stays', icon: StaysIcon, tab: 'hotels', guide: 'search-hotels' },
  { k: 'flights', l: 'Flights', icon: FlightsIcon, tab: 'flights', guide: 'search-flights' },
  { k: 'cars', l: 'Cars', icon: CarsIcon, to: '/cabs', guide: 'search-cars' },
  { k: 'packages', l: 'Packages', icon: PackagesIcon, tab: 'holidays', guide: 'search-holidays' },
  { k: 'things', l: 'Things to Do', icon: ThingsIcon, to: '/sightseeing', guide: 'search-things' },
  // cruises: the owner's cruise partner API is being connected; until then a search is a request to the team (testers only for now)
  { k: 'cruises', l: 'Cruises', icon: CruisesIcon, tab: 'cruises', guide: 'search-cruises' }
  // Plan with AI has its own card under Your recent activity (owner 2026-12-23)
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
export const cityOnly = (c: string) => c.replace(/\s*\(.*\)\s*/, '');

/* All places for hotels and holidays */
export const PLACES = (() => {
  const seen = new Set<string>();
  const out: Array<{ name: string; sub: string; slug?: string; region?: 'domestic' | 'international' }> = [];
  DOMESTIC_DESTINATIONS.forEach((d) => { const k = d.state.toLowerCase(); if (!seen.has(k)) { seen.add(k); out.push({ name: d.state, sub: d.name + ' · India', slug: d.slug, region: 'domestic' }); } });
  INTERNATIONAL_DESTINATIONS.forEach((d) => { const k = d.country.toLowerCase(); if (!seen.has(k)) { seen.add(k); out.push({ name: d.country, sub: d.name, slug: d.slug, region: 'international' }); } });
  ALL_AIRPORTS.forEach((a) => { const c = cityOnly(a.city); const k = c.toLowerCase(); if (!seen.has(k)) { seen.add(k); out.push({ name: c, sub: `${a.state ? a.state + ', ' : ''}${a.country}` }); } });
  return out;
})();
export const findPlaces = (list: typeof PLACES, q: string) => {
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

export const Field: React.FC<{ label: string; main: React.ReactNode; sub?: React.ReactNode; onClick?: () => void; className?: string; children?: React.ReactNode; open?: boolean; onClose?: () => void; icon?: React.ReactNode; popClass?: string; testId?: string }> = ({ label, main, sub, onClick, className = '', children, open = false, onClose = () => undefined, icon, popClass = '', testId }) => {
  const ref = useOutside(open, onClose);
  return (
    <div ref={ref} className={`ss-field ${open ? 'is-open' : ''} ${icon ? 'has-ico' : ''} ${className}`} data-testid={testId}>
      <button type="button" className="ss-field-btn" onClick={onClick}>
        {icon && <span className="ss-ico" aria-hidden="true">{icon}</span>}
        <span className="ss-label">{label}</span>
        <span className="ss-main">{main}</span>
        {sub !== undefined && <span className="ss-sub">{sub || ' '}</span>}
      </button>
      {open && <div className={`ss-pop ${popClass}`}>{children}</div>}
    </div>
  );
};

export const Counter: React.FC<{ label: string; hint?: string; value: number; min: number; max: number; onChange: (n: number) => void }> = ({ label, hint, value, min, max, onChange }) => (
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

/* ───────── Expedia-style dates: one field, a two-month calendar (one month on a phone) ───────── */
const WEEK = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const monthStart = (v: string) => { const d = new Date(v + 'T00:00:00'); d.setDate(1); return d; };
const ymdLocal = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const shortD = (v: string) => (v ? new Date(v + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '');
const nightsBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

/** a price under a day: text to show ("…" while it loads); no entry = no price for that day */
export type DayPrices = Record<string, string>;

const Month: React.FC<{ first: Date; start: string; end: string; min: string; max?: string; hover: string; onPick: (v: string) => void; onHover: (v: string) => void; prices?: DayPrices; low?: string[]; only?: string[] }> = ({ first, start, end, min, max, hover, onPick, onHover, prices, low, only }) => {
  const y = first.getFullYear(), m = first.getMonth();
  const days = new Date(y, m + 1, 0).getDate();
  const cells: Array<string | null> = [...Array(first.getDay()).fill(null), ...Array.from({ length: days }, (_, i) => ymdLocal(y, m, i + 1))];
  const last = end || (start && hover > start ? hover : '');
  return (
    <div className="ss-cal-m">
      <h4>{first.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</h4>
      <div className="ss-cal-g">
        {WEEK.map((w, i) => <span key={`w${i}`} className="ss-cal-w">{w}</span>)}
        {cells.map((v, i) => {
          if (!v) return <span key={`e${i}`} />;
          const isS = v === start, isE = !!last && v === last;
          const inR = !!start && !!last && v > start && v < last;
          return (
            <button key={v} type="button" disabled={v < min || (!!max && v > max) || (!!only && !only.includes(v))}
              className={`ss-cal-d${isS ? ' is-s' : ''}${isE ? ' is-e' : ''}${inR ? ' is-in' : ''}${isS && last > start ? ' has-r' : ''}${low?.includes(v) ? ' is-low' : ''}`}
              onClick={() => onPick(v)} onMouseEnter={() => onHover(v)} aria-label={new Date(v + 'T00:00:00').toDateString()} aria-pressed={isS || isE} data-day={v}>
              <span>{Number(v.slice(8))}</span>
              {prices && prices[v] !== undefined && <small className={`ss-cal-p${prices[v] === '…' ? ' is-wait' : ''}`}>{prices[v]}</small>}
            </button>
          );
        })}
      </div>
    </div>
  );
};

/** start–end in one field; oneWayOk: the end (return) may stay empty; single: one date only.
 *  prices: shown under each day, inside the calendar (no strip of dates outside it); onView: the days on show, to load their prices */
export const RangeField: React.FC<{
  start: string; end: string; min: string; onChange: (s: string, e: string) => void; oneWayOk?: boolean; testId?: string;
  single?: boolean; prices?: DayPrices; low?: string[]; priceNote?: string; onView?: (from: string, to: string) => void;
  only?: string[]; max?: string; label?: string; placeholder?: string; oneMonth?: boolean; className?: string; display?: string;
}> = ({ start, end, min, onChange, oneWayOk, testId, single, prices, low, priceNote, onView, only, max, label: fieldLabel = 'Dates', placeholder, oneMonth, className = '', display }) => {
  const [open, setOpen] = useState(false);
  const [a, setA] = useState(start);
  const [b, setB] = useState(end);
  const [hover, setHover] = useState('');
  // like Expedia: each time it opens, the first tap is the start date, the next tap the end
  const [phase, setPhase] = useState<'start' | 'end'>('start');
  const [view, setView] = useState(() => monthStart(start || min));
  const two = !oneMonth;
  const showRange = (v: Date) => {
    if (!onView) return;
    const lastM = new Date(v); lastM.setMonth(lastM.getMonth() + (two ? 2 : 1)); lastM.setDate(0);
    onView(ymdLocal(v.getFullYear(), v.getMonth(), 1), ymdLocal(lastM.getFullYear(), lastM.getMonth(), lastM.getDate()));
  };
  const goView = (v: Date) => { setView(v); showRange(v); };
  // with no date chosen yet, open on the first day that has a price (a group departure next month, say)
  const firstPriced = () => (prices ? Object.keys(prices).filter((d) => d >= min && prices[d] !== '…').sort()[0] || '' : '');
  const openIt = () => { setA(start); setB(end); setPhase('start'); const v = monthStart(start || firstPriced() || min); setView(v); showRange(v); setOpen(true); };
  const pick = (v: string) => {
    if (single) { setA(v); onChange(v, ''); setOpen(false); return; }
    if (phase === 'start' || !a || v <= a) { setA(v); setB(''); setPhase('end'); return; }
    setB(v); setPhase('start');
  };
  const done = () => {
    const s0 = a || start;
    let e0 = b;
    if (!oneWayOk && (!e0 || e0 <= s0)) { const d = new Date(s0 + 'T00:00:00'); d.setDate(d.getDate() + 1); e0 = ymdLocal(d.getFullYear(), d.getMonth(), d.getDate()); }
    onChange(s0, e0);
    setOpen(false);
  };
  const next = new Date(view); next.setMonth(next.getMonth() + 1);
  const prev = new Date(view); prev.setMonth(prev.getMonth() - 1);
  const canPrev = ymdLocal(view.getFullYear(), view.getMonth(), 1) > min;
  const label = display ? display : single
    ? (start ? new Date(start + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }) : (placeholder || 'Add date'))
    : start ? `${shortD(start)}${end ? ` – ${shortD(end)}` : oneWayOk ? ' · One way' : ''}` : (placeholder || 'Add dates');
  const n = a && b ? nightsBetween(a, b) : 0;
  const hasP = !!prices && Object.keys(prices).length > 0;
  return (
    <Field label={fieldLabel} main={label} open={open} onClick={() => (open ? setOpen(false) : openIt())} onClose={() => setOpen(false)} icon={<CalendarDays size={20} />} popClass={`is-cal${two ? '' : ' is-one'}`} className={`ss-dates ${className}`} testId={testId}>
      <div className={`ss-cal${hasP ? ' has-p' : ''}`} onMouseLeave={() => setHover('')}>
        <div className="ss-cal-top">
          <button type="button" className="ss-cal-nav" onClick={() => goView(prev)} disabled={!canPrev} aria-label="Previous month"><ChevronLeft size={18} /></button>
          {single
            ? <span className="ss-cal-sel"><b className={a ? '' : 'is-empty'}>{a ? shortD(a) : (placeholder || 'Pick a date')}</b></span>
            : <span className="ss-cal-sel"><b>{a ? shortD(a) : oneWayOk ? 'Departure' : 'Check-in'}</b><i>–</i><b className={b ? '' : 'is-empty'}>{b ? shortD(b) : oneWayOk ? 'Return (optional)' : 'Check-out'}</b></span>}
          <button type="button" className="ss-cal-nav" onClick={() => goView(next)} disabled={!!max && ymdLocal(next.getFullYear(), next.getMonth(), 1) > max} aria-label="Next month"><ChevronRight size={18} /></button>
        </div>
        <div className={`ss-cal-ms${two ? '' : ' is-one'}`}>
          <Month first={view} start={a} end={b} min={min} max={max} only={only} hover={phase === 'end' && !single ? hover : ''} onPick={pick} onHover={setHover} prices={prices} low={low} />
          {two && <Month first={next} start={a} end={b} min={min} max={max} only={only} hover={phase === 'end' && !single ? hover : ''} onPick={pick} onHover={setHover} prices={prices} low={low} />}
        </div>
        <div className="ss-cal-foot">
          <small>{priceNote ? <>{priceNote}{low && low.length > 0 && <em className="ss-cal-lowkey"> Green is the lowest.</em>}</> : single ? '' : oneWayOk ? (b ? 'Round trip' : 'One way: pick a return date to add one') : n > 0 ? `${n} night${n === 1 ? '' : 's'}` : 'Pick check-out'}</small>
          {!single && oneWayOk && b && <button type="button" className="ss-cal-clear" onClick={() => setB('')}>One way</button>}
          {!single && <button type="button" className="ss-cal-done" onClick={done} data-testid="ss-cal-done">Done</button>}
        </div>
      </div>
    </Field>
  );
};

/** Autocomplete place field */
export const PlaceField: React.FC<{
  label: string; value: { name: string; sub: string }; options: (q: string) => Array<{ name: string; sub: string; code?: string }>;
  onPick: (v: { name: string; sub: string; code?: string }) => void; placeholder: string;
  /** offer "Use my current location": resolves to an error to show, or null once the field is filled */
  nearMe?: () => Promise<string | null>;
  icon?: React.ReactNode; testId?: string;
}> = ({ label, value, options, onPick, placeholder, nearMe, icon, testId }) => {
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
    <Field label={label} main={value.name || <em>{placeholder}</em>} sub={value.sub} open={open} onClick={() => { setQ(''); setNote(''); setOpen(true); }} onClose={() => setOpen(false)} icon={icon} testId={testId}>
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

export const airportOptions = (q: string) => searchAirports(q).slice(0, 8).map((a: AirportLocation) => ({ name: cityOnly(a.city), sub: `${a.airportName}`, code: a.code }));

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
  const picked = useRef({ from: false });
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
  // "Add a flight" under Stays: the stay and a flight there, searched together
  const [addFlight, setAddFlight] = useState(false);
  // "Add a stay" under Flights: hotels where they land, for the same dates
  const [addStay, setAddStay] = useState(false);

  /* holidays */
  const [hol, setHol] = useState<{ name: string; sub: string; slug?: string; region?: 'domestic' | 'international' }>({ name: '', sub: '' });
  const [holMonth, setHolMonth] = useState('');

  /* Packages tab on the website (owner's Expedia screenshot, 2026-12-24): build a trip from a stay, a flight and a car */
  const [pk, setPk] = useState({ stay: true, flight: true, car: false });
  const [pkTrip, setPkTrip] = useState<'round' | 'oneway'>('round');
  const [pkDep, setPkDep] = useState(addDays(14));
  const [pkRet, setPkRet] = useState(addDays(17));
  const [pkIn, setPkIn] = useState(addDays(14));
  const [pkOut, setPkOut] = useState(addDays(17));
  const [pkCity, setPkCity] = useState<{ name: string; sub: string } | null>(null); // null: the flight's "going to"
  // until they pick the flight's "going to" themselves, it follows the stay's city (one trip, one place)
  const pkToPicked = useRef(false);
  const pickPkCity = (v: { name: string; sub: string }) => {
    setPkCity({ name: v.name, sub: v.sub });
    if (!pkToPicked.current) { const a = searchAirports(v.name)[0]; if (a) setTo({ name: cityOnly(a.city), sub: a.airportName, code: a.code }); }
  };
  const pkPlace = pkCity || (to.name ? { name: to.name, sub: to.sub } : { name: '', sub: '' });
  const togglePk = (k: 'stay' | 'flight' | 'car') => setPk((x) => {
    const n = { ...x, [k]: !x[k] };
    return n.stay || n.flight ? n : x; // a package keeps a stay or a flight
  });
  const pkSearch = () => {
    const ppl = { adults: String(rooms.a), rooms: String(rooms.r) };
    const city = pkPlace.name.trim();
    if (pk.stay && city) {
      const u = new URLSearchParams({ city, in: pkIn, out: pkOut, ...ppl, ...(rooms.c ? { ages: Array(rooms.c).fill('8').join(',') } : {}) });
      if (pk.flight && from.code) {
        u.set('fly', from.code); u.set('flyName', from.name);
        const dest = to.code ? { code: to.code, city: to.name } : (() => { const a = searchAirports(city)[0]; return a ? { code: a.code, city: cityOnly(a.city) } : null; })();
        if (dest && dest.code !== from.code) { u.set('flyTo', dest.code); u.set('flyToName', dest.city); }
      }
      if (pk.car) u.set('car', '1');
      navigate(`/hotels?${u}`);
      return;
    }
    if (pk.flight && from.code && to.code) {
      const u = new URLSearchParams({ from: from.code, fromName: from.name, to: to.code, toName: to.name, date: pkDep, ...(pkTrip === 'round' && pkRet ? { ret: pkRet } : {}), a: String(rooms.a), c: String(rooms.c), i: '0', cabin: ({ Economy: 'ECONOMY', 'Premium Economy': 'PREMIUM_ECONOMY', Business: 'BUSINESS', First: 'FIRST' } as Record<string, string>)[cls] || 'ECONOMY' });
      if (pk.stay) { u.set('stay', '1'); u.set('stayCity', to.name); }
      navigate(`/flights?${u}`);
      return;
    }
    navigate('/packages');
  };


  /* cruises */
  const cruisesOn = useCruises();
  const [cruise, setCruise] = useState<CruiseQuery>(emptyCruise);
  // with Viator cruises open to this visitor, the Cruises tab is a port list (only ports that have cruises)
  const [cruiseTours, setCruiseTours] = useState(false);
  useEffect(() => { let live = true; if (cruisesOn) activityOptions().then((o) => { if (live) setCruiseTours(cruisesOpen(o)); }); return () => { live = false; }; }, [cruisesOn]);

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
      else if (d.tab === 'visa' && d.city) { const v = VISA_COUNTRIES.find((x) => x.slug === d.city || x.country === d.city); if (v) setVisa(v); }
    };
    window.addEventListener('tg:search-set', on);
    return () => window.removeEventListener('tg:search-set', on);
  });

  // the traveller's location fills every "From" they haven't chosen themselves
  const fillFromSpot = (at: Spot) => {
    const ap = nearestAirport(at);
    if (ap && !picked.current.from) setFrom({ name: cityOnly(ap.airport.city), sub: `${ap.airport.airportName} · ${awayLabel(ap.km)}`, code: ap.airport.code });
    return { ap };
  };
  useEffect(() => {
    const off = onNearMe(fillFromSpot);
    locateIfAllowed();
    return off;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /** "Use my current location" in a From field */
  const hereFor = (field: 'from') => async (): Promise<string | null> => {
    const r = await locate();
    if (!r.ok) return r.reason === 'denied' ? 'Location is turned off for this site. Choose a city instead.' : 'We couldn’t find your location. Choose a city instead.';
    picked.current[field] = false;
    const { ap } = fillFromSpot(r.spot);
    if (!ap) return 'No airport found near you. Choose a city instead.';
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
      const SF: Record<string, string> = { Student: 'student', 'Senior citizen': 'senior', 'Armed forces': 'forces', 'Doctors & nurses': 'medical' };
      if (from.code && to.code && flightsLive) {
        const u = new URLSearchParams({ from: from.code, fromName: from.name, to: to.code, toName: to.name, date: depart, ...(trip === 'round' && ret ? { ret } : {}), a: String(pax.a), c: String(pax.c), i: String(pax.i), cabin: CABIN[cls] || 'ECONOMY' });
        if (!IS_APP && addStay && to.name) { u.set('stay', '1'); u.set('stayCity', to.name); }
        const sf = SF[fare];
        if (sf) u.set('sf', sf);
        navigate(`/flights?${u}`);
        return;
      }
      setRequest({
        kind: 'Flight request', title: `${from.name} → ${to.name}`,
        lines: [`${trip === 'round' ? 'Round trip' : 'One way'} · ${dayLabel(depart).main}${trip === 'round' && ret ? ` – ${dayLabel(ret).main}` : ''}`, `${totalPax} traveller${totalPax > 1 ? 's' : ''} · ${cls}${fare !== 'Regular' ? ` · ${fare} fare` : ''}`],
        lead: { source: 'transit', fromDestination: from.code ? `${from.name} (${from.code})` : from.name, destination: to.code ? `${to.name} (${to.code})` : to.name, travelDate: depart, adults: pax.a, children: pax.c, packageTitle: `Flight: ${from.code || from.name} → ${to.code || to.name}`, notes: `Flight request | ${trip === 'round' ? `Round trip, return ${ret || 'not set'}` : 'One way'} | Adults ${pax.a}, Children ${pax.c}, Infants ${pax.i} | Class: ${cls} | Fare type: ${fare}` }
      });
    } else if (tab === 'hotels') {
      // real hotels for the place and dates, straight away: no form, no sign-in
      if (MARKETPLACE_LIVE && hCity.name.trim()) {
        const u = new URLSearchParams({ city: hCity.name.trim(), in: hIn, out: hOut, rooms: String(rooms.r), adults: String(rooms.a), ...(rooms.c ? { ages: Array(rooms.c).fill('8').join(',') } : {}) });
        if (!IS_APP && addFlight && from.code) {
          const dest = searchAirports(hCity.name.trim())[0];
          u.set('fly', from.code); u.set('flyName', from.name);
          if (dest && dest.code !== from.code) { u.set('flyTo', dest.code); u.set('flyToName', cityOnly(dest.city)); }
        }
        navigate(`/hotels?${u}`);
        return;
      }
      setRequest({
        kind: 'Hotel request', title: `Hotels in ${hCity.name}`,
        lines: [`${dayLabel(hIn).main} – ${dayLabel(hOut).main} · ${nights} night${nights > 1 ? 's' : ''}`, `${rooms.r} room${rooms.r > 1 ? 's' : ''} · ${rooms.a} adult${rooms.a > 1 ? 's' : ''}${rooms.c ? `, ${rooms.c} child${rooms.c > 1 ? 'ren' : ''}` : ''}`, budget !== 'Any' ? `Budget per night: ${budget}` : ''],
        lead: { source: 'transit', destination: hCity.name, travelDate: hIn, adults: rooms.a, children: rooms.c, packageTitle: `Hotel: ${hCity.name}`, notes: `Hotel request | Check-in ${hIn}, check-out ${hOut} (${nights} nights) | Rooms ${rooms.r}, Adults ${rooms.a}, Children ${rooms.c} | Budget/night: ${budget}`, extra: { budget: budget !== 'Any' ? budget : undefined } }
      });
    } else if (tab === 'holidays') {
      if (hol.slug && hol.region && packagesForDestination(hol.slug).length) navigate(`/${hol.region}/${hol.slug}`);
      else if (hol.name) navigate(`/packages?q=${encodeURIComponent(hol.name)}`);
      else navigate('/packages');
    } else if (tab === 'visa') {
      navigate(`/visa?country=${encodeURIComponent(visa.country)}`);
    } else if (tab === 'groups') {
      navigate('/group-tours');
    } else if (tab === 'cruises') {
      navigate(cruiseUrl(cruise));
    }
  };

  const cta = { flights: 'Search flights', hotels: 'Search hotels', holidays: 'Search holidays', visa: 'Get visa help', groups: 'See all departures', cruises: 'Search cruises' }[tab];
  const placeOpts = (list: typeof PLACES) => (q: string) => findPlaces(list, q);

  return (
    <section className="ss-wrap" id="live-transit-engine">
      <div className="container">
        <div className="ss">
          {IS_APP ? (
            <nav className="ss-tabs" role="tablist" aria-label="What would you like to book?">
              {TABS.map(({ k, l, icon: I }) => (
                <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'is-on' : ''} onClick={() => setTab(k)} data-guide={`search-${k}`}>
                  <I size={22} strokeWidth={1.7} /><span>{l}</span>
                </button>
              ))}
            </nav>
          ) : (
            <nav className="ss-tabs ss-tabs-art" role="tablist" aria-label="What would you like to book?" data-testid="ss-tabs">
              {SITE_TABS.filter((x) => x.k !== 'cruises' || cruisesOn).map(({ k, l, short, icon: I, tab: t, to, guide }) => (
                <button key={k} type="button" role={t ? 'tab' : 'link'} aria-selected={t ? tab === t : undefined} className={t && tab === t ? 'is-on' : ''}
                  onClick={(e) => { e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' }); if (t) setTab(t); else navigate(to!); }} data-guide={guide} data-testid={`ss-tab-${k}`}>
                  <I className="ss-art" />{short ? <><span className="ss-l-long">{l}</span><span className="ss-l-short" aria-hidden="true">{short}</span></> : <span>{l}</span>}
                </button>
              ))}
            </nav>
          )}

          <div className={`ss-body is-${tab}`} key={tab}>
            {!IS_APP && tab === 'flights' && (
              <div className="ss-row ss-row-ex is-flights" data-testid="ss-row-flights">
                <PlaceField label="Leaving from" value={{ name: from.name, sub: from.code ? `${from.code}, ${from.sub}` : from.sub }} options={airportOptions} onPick={(v) => { picked.current.from = true; setFrom({ name: v.name, sub: v.sub, code: v.code || '' }); }} placeholder="City or airport" nearMe={hereFor('from')} icon={<MapPin size={20} />} testId="ss-from" />
                <button type="button" className="ss-swap" onClick={() => { picked.current.from = true; swap(from, to, setFrom, setTo); }} aria-label="Swap"><ArrowLeftRight size={16} /></button>
                <PlaceField label="Going to" value={{ name: to.name, sub: to.code ? `${to.code}, ${to.sub}` : to.sub }} options={airportOptions} onPick={(v) => setTo({ name: v.name, sub: v.sub, code: v.code || '' })} placeholder="City or airport" icon={<MapPin size={20} />} testId="ss-to" />
                <RangeField start={depart} end={trip === 'round' ? ret : ''} min={iso(new Date())} oneWayOk testId="ss-dates" onChange={(a, b) => { setDepart(a); setRet(b); setTrip(b ? 'round' : 'oneway'); }} />
                <Field label="Travellers" main={<span title={`${totalPax} traveller${totalPax > 1 ? 's' : ''}, ${cls}`}>{totalPax} traveller{totalPax > 1 ? 's' : ''}, {cls}</span>} open={paxOpen} onClick={() => setPaxOpen(!paxOpen)} onClose={() => setPaxOpen(false)} className="is-right" icon={<Users size={20} />} testId="ss-pax">
                  <Counter label="Adults" hint="12+ yrs" value={pax.a} min={1} max={9} onChange={(a) => setPax({ ...pax, a })} />
                  <Counter label="Children" hint="2–12 yrs" value={pax.c} min={0} max={6} onChange={(c) => setPax({ ...pax, c })} />
                  <Counter label="Infants" hint="Under 2" value={pax.i} min={0} max={pax.a} onChange={(i) => setPax({ ...pax, i })} />
                  <div className="ss-chips">{['Economy', 'Premium Economy', 'Business', 'First'].map((c) => <button key={c} type="button" className={cls === c ? 'is-on' : ''} onClick={() => setCls(c)}>{c}</button>)}</div>
                  <button type="button" className="bz-btn is-primary ss-apply" onClick={() => setPaxOpen(false)}>Done</button>
                </Field>
              </div>
            )}
            {IS_APP && tab === 'flights' && (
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

            {!IS_APP && tab === 'hotels' && (
              <div className="ss-row ss-row-ex is-hotels" data-testid="ss-row-hotels">
                {addFlight && <PlaceField label="Leaving from" value={{ name: from.name, sub: from.code ? `${from.code}, ${from.sub}` : from.sub }} options={airportOptions} onPick={(v) => { picked.current.from = true; setFrom({ name: v.name, sub: v.sub, code: v.code || '' }); }} placeholder="City or airport" nearMe={hereFor('from')} icon={<Plane size={20} />} testId="ss-fly-from" />}
                <PlaceField label="Where to?" value={hCity} options={placeOpts(PLACES)} onPick={(v) => setHCity({ name: v.name, sub: v.sub })} placeholder="Going to" icon={<MapPin size={20} />} testId="ss-where" />
                <RangeField start={hIn} end={hOut} min={iso(new Date())} testId="ss-dates" onChange={(a, b) => { setHIn(a); setHOut(b); }} />
                <Field label="Travellers" main={`${rooms.a + rooms.c} traveller${rooms.a + rooms.c > 1 ? 's' : ''}, ${rooms.r} room${rooms.r > 1 ? 's' : ''}`} open={roomsOpen} onClick={() => setRoomsOpen(!roomsOpen)} onClose={() => setRoomsOpen(false)} className="is-right" icon={<Users size={20} />} testId="ss-guests">
                  <Counter label="Rooms" value={rooms.r} min={1} max={8} onChange={(r) => setRooms({ ...rooms, r, a: Math.max(rooms.a, r) })} />
                  <Counter label="Adults" hint="12+ yrs" value={rooms.a} min={rooms.r} max={rooms.r * 4} onChange={(a) => setRooms({ ...rooms, a })} />
                  <Counter label="Children" hint="0–12 yrs" value={rooms.c} min={0} max={rooms.r * 3} onChange={(c) => setRooms({ ...rooms, c })} />
                  <button type="button" className="bz-btn is-primary ss-apply" onClick={() => setRoomsOpen(false)}>Done</button>
                </Field>
              </div>
            )}
            {IS_APP && tab === 'hotels' && (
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

            {!IS_APP && tab === 'holidays' && (
              <div className="pk-build" data-testid="pk-build">
                <div className="pk-adds" role="group" aria-label="What to add">
                  {([['stay', 'Stay'], ['flight', 'Flight'], ['car', 'Car']] as const).map(([k, l]) => (
                    <button key={k} type="button" className={`pk-add${pk[k] ? ' is-on' : ''}`} aria-pressed={pk[k]} onClick={() => togglePk(k)} data-testid={`pk-add-${k}`}>
                      {pk[k] ? <Check size={16} strokeWidth={2.4} /> : <Plus size={16} />} {pk[k] ? `${l} added` : l}
                    </button>
                  ))}
                </div>
                {pk.flight && (
                  <>
                    <div className="pk-head">
                      <b>Flight</b>
                      <label className="pk-pill"><Repeat size={15} /><select value={pkTrip} onChange={(e) => setPkTrip(e.target.value as 'round' | 'oneway')} aria-label="Trip type"><option value="round">Roundtrip</option><option value="oneway">One-way</option></select><ChevronDown size={15} /></label>
                      <label className="pk-pill"><Armchair size={15} /><select value={cls} onChange={(e) => setCls(e.target.value)} aria-label="Cabin class">{['Economy', 'Premium Economy', 'Business', 'First'].map((c) => <option key={c}>{c}</option>)}</select><ChevronDown size={15} /></label>
                    </div>
                    <div className="ss-row ss-row-ex pk-row is-flights">
                      <PlaceField label="Leaving from" value={{ name: from.name, sub: from.code ? `${from.code}, ${from.sub}` : from.sub }} options={airportOptions} onPick={(v) => { picked.current.from = true; setFrom({ name: v.name, sub: v.sub, code: v.code || '' }); }} placeholder="Leaving from" nearMe={hereFor('from')} icon={<PlaneTakeoff size={20} />} testId="pk-from" />
                      <button type="button" className="ss-swap" onClick={() => { picked.current.from = true; swap(from, to, setFrom, setTo); }} aria-label="Swap"><ArrowLeftRight size={16} /></button>
                      <PlaceField label="Going to" value={{ name: to.name, sub: to.code ? `${to.code}, ${to.sub}` : to.sub }} options={airportOptions} onPick={(v) => { pkToPicked.current = true; setTo({ name: v.name, sub: v.sub, code: v.code || '' }); setPkCity(null); }} placeholder="Going to" icon={<PlaneLanding size={20} />} testId="pk-to" />
                      <RangeField start={pkDep} end={pkTrip === 'round' ? pkRet : ''} min={iso(new Date())} oneWayOk={pkTrip === 'oneway'} testId="pk-fdates" onChange={(a, b) => { setPkDep(a); setPkRet(b); if (b) setPkTrip('round'); setPkIn(a); if (b) setPkOut(b); }} />
                    </div>
                  </>
                )}
                {pk.stay && (
                  <>
                    <div className="pk-head"><b>Stay</b></div>
                    <div className="ss-row ss-row-ex pk-row is-hotels">
                      <PlaceField label="Stay in" value={pkPlace} options={placeOpts(PLACES)} onPick={pickPkCity} placeholder="Search by city or airport" icon={<MapPin size={20} />} testId="pk-city" />
                      <RangeField start={pkIn} end={pkOut} min={iso(new Date())} testId="pk-sdates" onChange={(a, b) => { setPkIn(a); setPkOut(b); }} />
                    </div>
                  </>
                )}
                {pk.car && <p className="pk-car"><Car size={16} /> A car for this trip: our team adds airport transfers or a car with driver to your plan.</p>}
                <div className="pk-head"><b>Travellers</b></div>
                <div className="pk-last">
                  <div className="ss-row ss-row-ex pk-row is-pax">
                    <Field label="Travellers" main={`${rooms.a + rooms.c} traveller${rooms.a + rooms.c > 1 ? 's' : ''}, ${rooms.r} room${rooms.r > 1 ? 's' : ''}`} open={roomsOpen} onClick={() => setRoomsOpen(!roomsOpen)} onClose={() => setRoomsOpen(false)} icon={<User size={20} />} testId="pk-pax">
                      <Counter label="Rooms" value={rooms.r} min={1} max={8} onChange={(r) => setRooms({ ...rooms, r, a: Math.max(rooms.a, r) })} />
                      <Counter label="Adults" hint="12+ yrs" value={rooms.a} min={rooms.r} max={rooms.r * 4} onChange={(a) => setRooms({ ...rooms, a })} />
                      <Counter label="Children" hint="0–12 yrs" value={rooms.c} min={0} max={rooms.r * 3} onChange={(c) => setRooms({ ...rooms, c })} />
                      <button type="button" className="bz-btn is-primary ss-apply" onClick={() => setRoomsOpen(false)}>Done</button>
                    </Field>
                  </div>
                  <button type="button" className="ss-go pk-go" onClick={pkSearch} data-testid="ss-go">Search</button>
                </div>
                <button type="button" className="pk-browse" onClick={() => navigate('/packages')}>Or see ready-made holiday packages</button>
              </div>
            )}
            {IS_APP && tab === 'holidays' && (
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

            {!IS_APP && tab === 'cruises' && (
              <div className="ss-row ss-row-ex is-cruises" data-testid="ss-row-cruises">
                {cruiseTours ? <CruisePortFields value={cruise} onChange={setCruise} idPrefix="ss-cr" /> : <CruiseFields value={cruise} onChange={setCruise} idPrefix="ss-cr" />}
              </div>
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
            {!IS_APP && tab !== 'holidays' && <button type="button" className="ss-go" onClick={search} data-guide="search-go" data-testid="ss-go">Search</button>}
          </div>

          {!IS_APP && tab === 'flights' && (
            <div className="ss-addon">
              <label className={`ss-check${addStay ? ' is-on' : ''}`} data-testid="ss-add-stay">
                <input type="checkbox" checked={addStay} onChange={(e) => setAddStay(e.target.checked)} />
                <span className="ss-box" aria-hidden="true" />
                <span>Add a stay to Smart Bundle &amp; Save* <small className="ss-save">*{PROMO.amount === 500 ? '₹500' : `₹${PROMO.amount}`} off your first stay with code {PROMO.code}</small></span>
              </label>
            </div>
          )}
          {!IS_APP && tab === 'hotels' && (
            <div className="ss-addon">
              <label className={`ss-check${addFlight ? ' is-on' : ''}`} data-testid="ss-add-flight">
                <input type="checkbox" checked={addFlight} onChange={(e) => setAddFlight(e.target.checked)} />
                <span className="ss-box" aria-hidden="true" />
                <span>Add a flight to Smart Bundle &amp; Save* <small className="ss-save">*{PROMO.amount === 500 ? '₹500' : `₹${PROMO.amount}`} off your first stay with code {PROMO.code}</small></span>
              </label>
            </div>
          )}
          {IS_APP && <button type="button" className="ss-go" onClick={search} data-guide="search-go">{cta} <Search size={18} /></button>}
        </div>
      </div>
      {request && <RequestSheet info={request} onClose={() => setRequest(null)} />}
    </section>
  );
};
