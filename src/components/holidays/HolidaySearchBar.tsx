import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MapPin, Navigation, CalendarDays, Users, Search, Minus, Plus } from 'lucide-react';
import { navigate } from '../../router';
import { ALL_PACKAGES } from '../../data/catalog';
import { DOMESTIC_DESTINATIONS, INTERNATIONAL_DESTINATIONS } from '../../data/navDestinations';
import { Guests, guestLabel } from './holidayData';

/** cities people usually start a holiday from (only a suggestion list: any city can be typed) */
const FROM_CITIES = [
  'New Delhi', 'Mumbai', 'Bengaluru', 'Chennai', 'Kolkata', 'Hyderabad', 'Pune', 'Ahmedabad', 'Kochi', 'Jaipur', 'Lucknow',
  'Chandigarh', 'Goa', 'Indore', 'Bhubaneswar', 'Guwahati', 'Coimbatore', 'Nagpur', 'Dubai', 'Singapore', 'London', 'New York', 'Toronto', 'Sydney'
];

interface Props {
  region?: 'domestic' | 'international';
  initial: { from: string; to: string; date: string; guests: Guests };
  /** extra query kept on the results link (theme, category) */
  keep?: Record<string, string>;
}

const Step: React.FC<{ label: string; hint?: string; value: number; min: number; max: number; set: (n: number) => void }> = ({ label, hint, value, min, max, set }) => (
  <div className="hs-step">
    <span>{label}{hint && <small>{hint}</small>}</span>
    <div>
      <button type="button" aria-label={`Fewer ${label.toLowerCase()}`} disabled={value <= min} onClick={() => set(Math.max(min, value - 1))}><Minus size={14} /></button>
      <b aria-live="polite">{value}</b>
      <button type="button" aria-label={`More ${label.toLowerCase()}`} disabled={value >= max} onClick={() => set(Math.min(max, value + 1))}><Plus size={14} /></button>
    </div>
  </div>
);

/** Compact holiday search: from where, to where, when, and who. Destinations come from the CRM catalogue. */
export const HolidaySearchBar: React.FC<Props> = ({ region, initial, keep = {} }) => {
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [date, setDate] = useState(initial.date);
  const [g, setG] = useState<Guests>(initial.guests);
  const [open, setOpen] = useState(false);
  const pop = useRef<HTMLDivElement>(null);

  useEffect(() => { setFrom(initial.from); setTo(initial.to); setDate(initial.date); setG(initial.guests); }, [initial.from, initial.to, initial.date, initial.guests.adults, initial.guests.children, initial.guests.rooms]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (pop.current && !pop.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);

  // destinations: states and countries, then every place a CRM package visits
  const places = useMemo(() => {
    const dom = DOMESTIC_DESTINATIONS.map((d) => ({ name: d.state, slug: d.slug, region: 'domestic' as const }));
    const intl = INTERNATIONAL_DESTINATIONS.map((d) => ({ name: d.country, slug: d.slug, region: 'international' as const }));
    const list = region === 'domestic' ? dom : region === 'international' ? intl : [...dom, ...intl];
    const cities = new Set<string>();
    ALL_PACKAGES.filter((p) => !region || p.region === region).forEach((p) => p.destinationName.split(/\s*,\s*/).forEach((c) => c && cities.add(c)));
    return { list, cities: [...cities].filter((c) => !list.some((d) => d.name.toLowerCase() === c.toLowerCase())).sort() };
  }, [region]);

  const go = (e: React.FormEvent) => {
    e.preventDefault();
    const q = new URLSearchParams();
    if (from.trim()) q.set('from', from.trim());
    if (date) q.set('date', date);
    if (g.adults !== 2) q.set('adults', String(g.adults));
    if (g.children) q.set('children', String(g.children));
    if (g.rooms !== 1) q.set('rooms', String(g.rooms));
    Object.entries(keep).forEach(([k, v]) => v && q.set(k, v));
    const t = to.trim();
    // a state or country goes to its own page; anything else is a text search
    const exact = places.list.find((d) => d.name.toLowerCase() === t.toLowerCase());
    if (exact) return navigate(`/${exact.region}/${exact.slug}${q.toString() ? `?${q}` : ''}`);
    if (t) q.set('q', t);
    navigate(`${region ? `/${region}` : '/packages'}${q.toString() ? `?${q}` : ''}`);
  };

  const today = new Date().toISOString().slice(0, 10);
  return (
    <form className="hs" onSubmit={go} role="search" aria-label="Search holidays">
      <label className="hs-f">
        <span><Navigation size={13} /> From</span>
        <input list="hs-from-list" value={from} onChange={(e) => setFrom(e.target.value)} placeholder="Departure city" autoComplete="off" />
        <datalist id="hs-from-list">{FROM_CITIES.map((c) => <option key={c} value={c} />)}</datalist>
      </label>
      <label className="hs-f is-wide">
        <span><MapPin size={13} /> To</span>
        <input list="hs-to-list" value={to} onChange={(e) => setTo(e.target.value)} placeholder={region === 'international' ? 'Country or city' : region === 'domestic' ? 'State or city in India' : 'Destination'} autoComplete="off" />
        <datalist id="hs-to-list">
          {places.list.map((d) => <option key={d.slug} value={d.name} />)}
          {places.cities.map((c) => <option key={c} value={c} />)}
        </datalist>
      </label>
      <label className="hs-f">
        <span><CalendarDays size={13} /> Travel date</span>
        <input type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} />
      </label>
      <div className="hs-f hs-guests" ref={pop}>
        <span><Users size={13} /> Rooms & guests</span>
        <button type="button" className="hs-gbtn" aria-expanded={open} onClick={() => setOpen(!open)}>{guestLabel(g)}</button>
        {open && (
          <div className="hs-pop" role="dialog" aria-label="Rooms and guests">
            <Step label="Rooms" value={g.rooms} min={1} max={10} set={(rooms) => setG({ ...g, rooms, adults: Math.max(g.adults, rooms) })} />
            <Step label="Adults" hint="12+ yrs" value={g.adults} min={Math.max(1, g.rooms)} max={20} set={(adults) => setG({ ...g, adults })} />
            <Step label="Children" hint="2–11 yrs" value={g.children} min={0} max={10} set={(children) => setG({ ...g, children })} />
            <button type="button" className="hs-done" onClick={() => setOpen(false)}>Done</button>
          </div>
        )}
      </div>
      <button type="submit" className="hs-go" data-guide="holiday-search"><Search size={16} /> Search</button>
    </form>
  );
};
