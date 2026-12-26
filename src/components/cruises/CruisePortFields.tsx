import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, MapPin, Search, Users } from 'lucide-react';
import { Counter, Field, RangeField } from '../explore/SuperSearch';
import { CruisePortItem, CruisePorts, cruisePorts } from '../../services/activities';
import { CruiseQuery, travellersName } from '../../services/cruises';
import { CruiseFields } from './CruiseFields';

/**
 * The Viator cruise search: Port (only ports that have cruises, from the server's daily list: popular
 * ones first, then every country; typing filters it), Date (optional: the cruise's page shows that day's
 * times) and Guests. Used in the home search panel's Cruises tab and at the top of /cruises.
 */
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export const CruisePortFields: React.FC<{ value: CruiseQuery; onChange: (c: CruiseQuery) => void; idPrefix?: string }> = ({ value: c, onChange, idPrefix = 'cr' }) => {
  const [open, setOpen] = useState(false);
  const [paxOpen, setPaxOpen] = useState(false);
  const [q, setQ] = useState('');
  const [land, setLand] = useState('');
  const [ports, setPorts] = useState<CruisePorts | null>(null);
  const [err, setErr] = useState('');
  const latest = useRef(c);
  latest.current = c;
  const set = (p: Partial<CruiseQuery>) => { latest.current = { ...latest.current, ...p }; onChange(latest.current); };
  useEffect(() => {
    let live = true;
    cruisePorts().then((p) => { if (live) setPorts(p); }).catch((e: Error) => { if (live) setErr(e.message || 'The port list could not load.'); });
    return () => { live = false; };
  }, []);
  // a port named in an old link (where=Dubai) is matched to the list
  useEffect(() => {
    if (!ports || c.port || !c.where) return;
    const w = plain(c.where);
    const hit = ports.list.find((p) => plain(p.name) === w && (!c.whereSub || plain(c.whereSub).includes(plain(p.country || p.name))));
    if (hit) set({ port: hit.id, where: hit.name, whereSub: hit.country });
  }, [ports]); // eslint-disable-line react-hooks/exhaustive-deps

  const byCountry = useMemo(() => {
    const m = new Map<string, CruisePortItem[]>();
    for (const p of ports?.list || []) { const k = p.country || p.name; m.set(k, [...(m.get(k) || []), p]); }
    return [...m.entries()].map(([country, list]) => ({ country, list, count: list.reduce((n, p) => n + p.count, 0) }));
  }, [ports]);
  const found = useMemo(() => {
    const t = plain(q.trim());
    if (!t || !ports) return [];
    return ports.list.filter((p) => plain(p.name).includes(t) || plain(p.country).includes(t))
      .sort((a, b) => Number(plain(b.name).startsWith(t)) - Number(plain(a.name).startsWith(t)) || b.count - a.count).slice(0, 80);
  }, [q, ports]);
  const popular = useMemo(() => (ports ? ports.popular.map((id) => ports.list.find((p) => p.id === id)).filter((p): p is CruisePortItem => !!p) : []), [ports]);
  const pick = (p: CruisePortItem) => { set({ port: p.id, where: p.name, whereSub: p.country }); setOpen(false); };
  const Item = ({ p, showCountry }: { p: CruisePortItem; showCountry?: boolean }) => (
    <li><button type="button" className={c.port === p.id ? 'is-on' : ''} onClick={() => pick(p)} data-testid="crp-item">
      <MapPin size={15} /><span><b>{p.name}</b>{showCountry && p.country && <small>{p.country}</small>}</span><em>{p.count.toLocaleString('en-IN')}</em>
    </button></li>
  );

  // the port list is not ready (the server is building it): the place search still finds cruises by name
  if (err) return <CruiseFields value={c} onChange={onChange} idPrefix={idPrefix} />;

  return (
    <>
      <Field label="Port" main={c.where || <em>Choose a port</em>} sub={c.whereSub} open={open}
        onClick={() => { setQ(''); setLand(''); setOpen(true); }} onClose={() => setOpen(false)} icon={<MapPin size={20} />} popClass="crp-pop" testId={`${idPrefix}-port`}>
        <div className="ss-search">
          <Search size={15} />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type a port or country" aria-label="Find a port" />
        </div>
        {!ports && <p className="crp-note">Loading the ports…</p>}
        {ports && (
          <div className="crp-list" data-testid={`${idPrefix}-port-list`}>
            {q.trim() ? (
              found.length ? <ul>{found.map((p) => <Item key={p.id} p={p} showCountry />)}</ul> : <p className="crp-note">No cruises leave from a place called “{q.trim()}”. Try a city or country.</p>
            ) : (
              <>
                <p className="crp-sum">{ports.total.toLocaleString('en-IN')} cruises from {ports.ports.toLocaleString('en-IN')} ports in {ports.countries} countries</p>
                {popular.length > 0 && <><p className="crp-h">Popular ports</p><ul>{popular.map((p) => <Item key={p.id} p={p} showCountry />)}</ul></>}
                <p className="crp-h">All countries</p>
                <ul className="crp-lands">
                  {byCountry.map((g) => (
                    <li key={g.country}>
                      <button type="button" className="crp-land" onClick={() => setLand(land === g.country ? '' : g.country)} aria-expanded={land === g.country} data-testid="crp-land">
                        {land === g.country ? <ChevronDown size={15} /> : <ChevronRight size={15} />}<span><b>{g.country}</b><small>{g.list.length} {g.list.length === 1 ? 'port' : 'ports'}</small></span><em>{g.count.toLocaleString('en-IN')}</em>
                      </button>
                      {land === g.country && <ul className="crp-sub">{g.list.map((p) => <Item key={p.id} p={p} />)}</ul>}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
      </Field>
      <RangeField single label="Date" placeholder="Any date" start={c.date} end="" min={ymd(new Date(Date.now() + 86400000))} max={ymd(new Date(Date.now() + 365 * 86400000))}
        onChange={(s) => set({ date: s })} testId={`${idPrefix}-date`} className="crp-date" oneMonth />
      <Field label="Guests" main={travellersName(c)} open={paxOpen} onClick={() => setPaxOpen(!paxOpen)} onClose={() => setPaxOpen(false)} className="is-right" icon={<Users size={20} />} testId={`${idPrefix}-guests`}>
        <Counter label="Adults" hint="12+ yrs" value={c.a} min={1} max={20} onChange={(n) => set({ a: n })} />
        <Counter label="Children" hint="0–11 yrs" value={c.c} min={0} max={10} onChange={(n) => set({ c: n })} />
        <button type="button" className="bz-btn is-primary ss-apply" onClick={() => setPaxOpen(false)}>Done</button>
      </Field>
    </>
  );
};
