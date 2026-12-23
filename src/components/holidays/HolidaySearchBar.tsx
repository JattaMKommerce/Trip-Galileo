import React, { useEffect, useMemo, useState } from 'react';
import { MapPin, Navigation, Users } from 'lucide-react';
import { InnerSearch } from '../explore/InnerSearch';
import { Counter, Field, PlaceField, RangeField } from '../explore/SuperSearch';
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

/** Compact holiday search: from where, to where, when, and who. Destinations come from the CRM catalogue. */
export const HolidaySearchBar: React.FC<Props> = ({ region, initial, keep = {} }) => {
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [date, setDate] = useState(initial.date);
  const [g, setG] = useState<Guests>(initial.guests);
  const [open, setOpen] = useState(false);

  useEffect(() => { setFrom(initial.from); setTo(initial.to); setDate(initial.date); setG(initial.guests); }, [initial.from, initial.to, initial.date, initial.guests.adults, initial.guests.children, initial.guests.rooms]);

  // destinations: states and countries, then every place a CRM package visits
  const places = useMemo(() => {
    const dom = DOMESTIC_DESTINATIONS.map((d) => ({ name: d.state, slug: d.slug, region: 'domestic' as const }));
    const intl = INTERNATIONAL_DESTINATIONS.map((d) => ({ name: d.country, slug: d.slug, region: 'international' as const }));
    const list = region === 'domestic' ? dom : region === 'international' ? intl : [...dom, ...intl];
    const cities = new Set<string>();
    ALL_PACKAGES.filter((p) => !region || p.region === region).forEach((p) => p.destinationName.split(/\s*,\s*/).forEach((c) => c && cities.add(c)));
    return { list, cities: [...cities].filter((c) => !list.some((d) => d.name.toLowerCase() === c.toLowerCase())).sort() };
  }, [region]);

  const go = (e?: React.FormEvent) => {
    e?.preventDefault();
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
  const match = (list: string[], q: string) => { const t = q.trim().toLowerCase(); return (t ? list.filter((x) => x.toLowerCase().includes(t)) : list).slice(0, 8); };
  const fromOpts = (q: string) => match(FROM_CITIES, q).map((name) => ({ name, sub: 'Leaving from' }));
  const toOpts = (q: string) => {
    const t = q.trim().toLowerCase();
    const big = places.list.filter((d) => !t || d.name.toLowerCase().includes(t)).slice(0, 6).map((d) => ({ name: d.name, sub: d.region === 'domestic' ? 'India' : 'International' }));
    const small = places.cities.filter((c) => t && c.toLowerCase().includes(t)).slice(0, 4).map((c) => ({ name: c, sub: 'City' }));
    return [...big, ...small];
  };
  // the home page's search bar: leaving from, going to, a date (calendar), travellers, Search
  return (
    <form className="hs-pill" onSubmit={go} role="search" aria-label="Search holidays">
      <InnerSearch kind="trips" onSearch={() => go()} testId="holiday-search">
        <PlaceField label="Leaving from" value={{ name: from, sub: '' }} options={fromOpts} onPick={(v) => setFrom(v.name)} placeholder="Leaving from" icon={<Navigation size={20} />} testId="hs-from" />
        <PlaceField label="Going to" value={{ name: to, sub: '' }} options={toOpts} onPick={(v) => setTo(v.name)} placeholder={region === 'international' ? 'Country or city' : region === 'domestic' ? 'State or city in India' : 'Going to'} icon={<MapPin size={20} />} testId="hs-to" />
        <RangeField single start={date} end="" min={today} label="Travel date" placeholder="Any date" testId="hs-date" onChange={(d) => setDate(d)} />
        <Field label="Travellers" main={guestLabel(g)} open={open} onClick={() => setOpen(!open)} onClose={() => setOpen(false)} className="is-right" icon={<Users size={20} />} testId="hs-guests">
          <Counter label="Rooms" value={g.rooms} min={1} max={10} onChange={(rooms) => setG({ ...g, rooms, adults: Math.max(g.adults, rooms) })} />
          <Counter label="Adults" hint="12+ yrs" value={g.adults} min={Math.max(1, g.rooms)} max={20} onChange={(adults) => setG({ ...g, adults })} />
          <Counter label="Children" hint="2–11 yrs" value={g.children} min={0} max={10} onChange={(children) => setG({ ...g, children })} />
          <button type="button" className="bz-btn is-primary ss-apply" onClick={() => setOpen(false)}>Done</button>
        </Field>
      </InnerSearch>
    </form>
  );
};
