import React, { useEffect, useMemo, useState } from 'react';
import { Globe2, Map as MapIcon, MapPin, Search } from 'lucide-react';
import { stayApi } from '../../services/cabApi';
import { HotelMap } from './HotelMap';

/**
 * Where our hotels are. Worldwide: every country with how many hotels our partner lists there. In a country:
 * every city with its count (read from the country's whole list on the server; a big country takes a minute
 * the first time and fills in as it goes), as chips and on a map. Tapping one lists its hotels.
 */

interface City { name: string; n: number; lat: number | null; lng: number | null }
interface Counts { country: string; total: number; read: number; done: boolean; cities: City[]; queued: number }

const inr = (n: number) => n.toLocaleString('en-IN');
const flag = (cc: string) => (/^[A-Z]{2}$/.test(cc) ? String.fromCodePoint(...[...cc].map((c) => 0x1f1a5 + c.charCodeAt(0))) : '');

export const CountryGrid: React.FC<{ countries: { code: string; name: string }[]; byCountry: Record<string, number>; total: number; onPick: (cc: string) => void }> = ({ countries, byCountry, total, onPick }) => {
  const [q, setQ] = useState('');
  const [all, setAll] = useState(false);
  const list = useMemo(() => countries
    .filter((c) => (byCountry[c.code] || 0) > 0)
    .filter((c) => !q.trim() || c.name.toLowerCase().includes(q.trim().toLowerCase()) || c.code === q.trim().toUpperCase())
    .sort((a, b) => (byCountry[b.code] || 0) - (byCountry[a.code] || 0)), [countries, byCountry, q]);
  const shown = all || q ? list : list.slice(0, 24);
  return (
    <section className="wx" data-testid="wx-countries">
      <div className="wx-head">
        <h3><Globe2 size={18} /> Where our {inr(total)} hotels are</h3>
        <label className="wx-search"><Search size={14} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Find a country (${list.length || 234})`} aria-label="Find a country" data-testid="wx-country-q" /></label>
      </div>
      <div className="wx-grid">
        {shown.map((c) => (
          <button key={c.code} type="button" onClick={() => onPick(c.code)} data-testid="wx-country">
            <span className="wx-flag" aria-hidden="true">{flag(c.code)}</span>
            <span className="wx-name">{c.name}</span>
            <b>{inr(byCountry[c.code] || 0)}</b>
          </button>
        ))}
      </div>
      {!q && list.length > 24 && <button type="button" className="hl-link wx-all" onClick={() => setAll(!all)}>{all ? 'Show fewer countries' : `Show all ${list.length} countries`}</button>}
    </section>
  );
};

export const CityPanel: React.FC<{ country: string; countryName: string; onPick: (city: string) => void }> = ({ country, countryName, onPick }) => {
  const [c, setC] = useState<Counts | null>(null);
  const [q, setQ] = useState('');
  const [all, setAll] = useState(false);
  const [map, setMap] = useState(false);
  useEffect(() => {
    let live = true;
    let t: ReturnType<typeof setTimeout>;
    setC(null);
    const load = () => stayApi<Counts>(`/world/city-counts?country=${country}`)
      .then((r) => { if (!live) return; setC(r); if (!r.done) t = setTimeout(load, 4000); })
      .catch(() => { if (live) t = setTimeout(load, 8000); });
    void load();
    return () => { live = false; clearTimeout(t); };
  }, [country]);
  const list = useMemo(() => (c?.cities || []).filter((x) => !q.trim() || x.name.toLowerCase().includes(q.trim().toLowerCase())), [c, q]);
  const shown = all || q ? list.slice(0, 600) : list.slice(0, 40);
  const pins = useMemo(() => (c?.cities || []).filter((x) => x.lat && x.lng).slice(0, 400).map((x) => ({ id: x.name, lat: x.lat as number, lng: x.lng as number, label: `${inr(x.n)} hotels`, title: x.name, sub: `${inr(x.n)} hotels` })), [c]);
  const counts = useMemo(() => Object.fromEntries((c?.cities || []).map((x) => [x.name, x.n])), [c]);
  const pct = c && c.total ? Math.min(100, Math.round((c.read / c.total) * 100)) : 0;
  return (
    <section className="wx wx-cities" data-testid="wx-cities">
      <div className="wx-head">
        <h3><MapPin size={18} /> {c?.cities.length ? `${inr(c.cities.length)} places` : 'Places'} with hotels in {countryName}</h3>
        <label className="wx-search"><Search size={14} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a city or town" aria-label="Find a city or town" data-testid="wx-city-q" /></label>
        {pins.length > 1 && <button type="button" className={`wx-maptog${map ? ' on' : ''}`} onClick={() => setMap(!map)}><MapIcon size={14} /> {map ? 'Hide map' : 'Map'}</button>}
      </div>
      {c && !c.done && (
        <div className="wx-progress" aria-live="polite"><span style={{ width: `${Math.max(pct, 3)}%` }} /><small>{c.queued > 0 ? 'Starting soon…' : `Counting hotels in every place: ${inr(c.read)} of ${inr(c.total)} read`}</small></div>
      )}
      {map && pins.length > 1 && <div className="wx-map"><HotelMap height={380} pins={pins} counts={counts} onOpen={onPick} openText="See the hotels" /></div>}
      <div className="wx-chips">
        {shown.map((x) => <button key={x.name} type="button" onClick={() => onPick(x.name)} data-testid="wx-city">{x.name} <b>{inr(x.n)}</b></button>)}
        {!c && <span className="wx-wait">Loading places…</span>}
      </div>
      {!q && list.length > 40 && <button type="button" className="hl-link wx-all" onClick={() => setAll(!all)}>{all ? 'Show fewer places' : `Show all ${inr(list.length)} places`}</button>}
    </section>
  );
};
