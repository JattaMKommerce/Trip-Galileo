import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronRight, Clock, SlidersHorizontal } from 'lucide-react';
import { navigate } from '../../router';
import { formatPrice } from '../../utils/currency';
import { ActivityCard, CRUISE_GUIDE_NOTE, CruiseFilters, CruiseTours as Res, countryOfSub, noCruiseFilters, searchCruiseTours, tourUrl } from '../../services/activities';
import { CruiseQuery, cruiseUrl, monthName } from '../../services/cruises';
import '../../styles/activities.css';

/**
 * /cruises results, laid out like Stays and Flights: filters on the left, type tabs and sort on top,
 * wide cards with the price and "See times" on the right. Real Viator day, river and dinner cruises;
 * each opens its page with live times and the price for the group, then "Reserve now, pay later".
 */
const LENGTHS: [string, string][] = [['', 'Any length'], ['short', 'Up to 1 hour'], ['mid', '1 to 3 hours'], ['long', 'More than 3 hours']];
const RATINGS: [number, string][] = [[0, 'Any'], [4, '4+ Very good'], [4.5, '4.5+ Excellent']];
const FLAGS: [string, string][] = [['FREE_CANCELLATION', 'Free cancellation'], ['PRIVATE_TOUR', 'Private cruise']];
const SORTS: [string, string][] = [['rating', 'Recommended'], ['price', 'Price: low to high'], ['price-desc', 'Price: high to low'], ['duration', 'Shortest first']];
const word = (r: number) => (r >= 4.5 ? 'Excellent' : r >= 4 ? 'Very good' : r >= 3.5 ? 'Good' : '');

/** filters live in the address (replaced, not pushed), so coming back from a cruise keeps them */
function readFilters(): CruiseFilters {
  const q = new URLSearchParams(window.location.search), f = noCruiseFilters();
  f.type = (q.get('type') || '').replace(/[^a-z]/g, '').slice(0, 20);
  if (SORTS.some(([k]) => k === q.get('sort'))) f.sort = q.get('sort')!;
  if (LENGTHS.some(([k]) => k && k === q.get('len'))) f.length = q.get('len')!;
  if (RATINGS.some(([k]) => k && String(k) === q.get('rate'))) f.rating = Number(q.get('rate'));
  f.flags = (q.get('opt') || '').split(',').filter((x) => FLAGS.some(([k]) => k === x));
  return f;
}
function writeFilters(f: CruiseFilters, page: number) {
  const q = new URLSearchParams(window.location.search);
  const put = (k: string, v: string) => (v ? q.set(k, v) : q.delete(k));
  put('type', f.type); put('sort', f.sort === 'rating' ? '' : f.sort); put('len', f.length); put('rate', f.rating ? String(f.rating) : ''); put('opt', f.flags.join(',')); put('pg', page > 1 ? String(page) : '');
  const s = q.toString();
  window.history.replaceState(window.history.state, '', `${window.location.pathname}${s ? `?${s}` : ''}`);
}

const Row: React.FC<{ a: ActivityCard; place: string; pax: { a: number; c: number }; date: string }> = ({ a, place, pax, date }) => {
  const to = tourUrl(a.code, date, pax, 'cruises');
  return (
    <a className="crx-card" href={to} onClick={(e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); navigate(to); }} data-testid="crx-card">
      <div className="crx-img">{a.image ? <img src={a.image} alt="" loading="lazy" decoding="async" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} /> : <span />}</div>
      <div className="crx-mid">
        <small className="crx-kind">{place}</small>
        <h3>{a.title}</h3>
        {a.reviews > 0 && <div className="crx-rate"><b>{a.rating.toFixed(1)}</b>{word(a.rating) && <span className="crx-word">{word(a.rating)}</span>}<small>{a.reviews.toLocaleString('en-IN')} reviews</small></div>}
        {a.blurb && <p className="crx-blurb">{a.blurb}</p>}
        <div className="crx-tags">
          {a.duration && <span><Clock size={13} /> {a.duration}</span>}
          {a.flags.map((f) => <span key={f} className={f === 'Free cancellation' ? 'is-good' : ''}>{f === 'Free cancellation' && <Check size={13} />}{f}</span>)}
        </div>
      </div>
      <div className="crx-buy">
        {a.from > 0 ? <><small>from</small>{a.was > a.from && <s>{formatPrice(a.was)}</s>}<b>{formatPrice(a.from)}</b><small>live price for your group on the next step</small></> : <small>See the price for your date</small>}
        <span className="crx-go">See times <ChevronRight size={16} /></span>
      </div>
    </a>
  );
};

function Radio<T extends string | number>({ name, value, opts, on }: { name: string; value: T; opts: [T, string, number?][]; on: (v: T) => void }) {
  return (
    <div className="crx-opts" role="radiogroup">
      {opts.map(([k, l, n]) => (
        <label key={String(k)} className="crx-opt"><input type="radio" name={name} checked={value === k} onChange={() => on(k)} /><span>{l}</span>{n !== undefined && <small>{n.toLocaleString('en-IN')}</small>}</label>
      ))}
    </div>
  );
}

export const CruiseTours: React.FC<{ sent: CruiseQuery; sandbox: boolean }> = ({ sent, sandbox }) => {
  const [f, setF] = useState<CruiseFilters>(readFilters);
  const [page, setPage] = useState(() => Math.max(1, Math.min(500, Number(new URLSearchParams(window.location.search).get('pg')) || 1)));
  const [res, setRes] = useState<Res | null>(null);
  const [resFor, setResFor] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [tries, setTries] = useState(0);
  const [open, setOpen] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const where = sent.where.trim();
  const port = sent.port;
  const to = sent.to;
  const search = `${port}|${where}|${to}|${sent.month}`;
  const seen = useRef(search);

  // a new port or month starts again from the top, with no filters
  useEffect(() => { if (seen.current === search) return; seen.current = search; setF(noCruiseFilters()); setPage(1); }, [search]);
  useEffect(() => { writeFilters(f, page); }, [f, page]);
  useEffect(() => {
    let live = true;
    setBusy(true); setErr('');
    searchCruiseTours({ all: !port && !where, to, port, where, country: port ? sent.whereSub : countryOfSub(sent.whereSub), month: sent.month, page, ...f })
      .then((r) => { if (live) { setRes(r); setResFor(search); } })
      .catch((e: Error) => { if (live) { setRes(null); setErr(e.message || 'Cruises could not load.'); } })
      .finally(() => { if (live) setBusy(false); });
    return () => { live = false; };
  }, [port, where, to, sent.whereSub, sent.month, f, page, tries]);

  const change = (p: Partial<CruiseFilters>) => { setF((x) => ({ ...x, ...p })); setPage(1); };
  const reset = () => { setF(noCruiseFilters()); setPage(1); };
  const go = (p: number) => { setPage(p); top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  const pax = { a: sent.a, c: sent.c };
  const pickPort = (p: { id: string; name: string; country: string }) => navigate(cruiseUrl({ ...sent, port: p.id, where: p.name, whereSub: p.country }));
  const pages = res ? Math.ceil(res.total / res.per) : 0;
  const everywhere = !where && !port;
  const placeName = (resFor === search && res?.place?.name) || where || 'All ports';
  const route = to ? `to ${to}${everywhere ? '' : ` from ${placeName}`}` : everywhere ? 'around the world' : `in ${placeName}`;
  const others = to ? (res?.fromPorts || []).filter((p) => p.id !== port) : [];
  const active = (f.type ? 1 : 0) + (f.length ? 1 : 0) + (f.rating ? 1 : 0) + f.flags.length;
  const typesAll = res?.types || [];

  if (res && !busy && !res.place) {
    return (
      <div className="act-empty crx-empty" data-testid="crt-empty"><b>No cruises found for “{where}”.</b><span>Cruises are listed by port city. Try a port like Venice, Dubai, Goa, Kochi or Singapore.</span></div>
    );
  }

  return (
    <div className="crx" ref={top} data-testid="crt">
      <aside className={`crx-side${open ? ' is-open' : ''}`} data-testid="crx-filters">
        <div className="crx-side-h"><h3>Filters</h3>{active > 0 && <button type="button" onClick={reset} data-testid="crx-reset">Reset</button>}</div>
        <h4>Cruise type</h4>
        <Radio name="crx-type" value={f.type} opts={[['', 'All cruises'], ...typesAll.map((t) => [t.key, t.label, t.count] as [string, string, number])]} on={(v) => change({ type: v })} />
        <h4>Duration</h4>
        <Radio name="crx-len" value={f.length} opts={LENGTHS} on={(v) => change({ length: v })} />
        <h4>Traveller rating</h4>
        <Radio name="crx-rate" value={f.rating} opts={RATINGS} on={(v) => change({ rating: v })} />
        <h4>Popular</h4>
        <div className="crx-opts">
          {FLAGS.map(([k, l]) => (
            <label key={k} className="crx-opt"><input type="checkbox" checked={f.flags.includes(k)} onChange={(e) => change({ flags: e.target.checked ? [...f.flags, k] : f.flags.filter((x) => x !== k) })} data-testid={`crx-f-${k}`} /><span>{l}</span></label>
          ))}
        </div>
        <button type="button" className="crx-done" onClick={() => setOpen(false)}>Show cruises</button>
      </aside>

      <div className="crx-main">
        {sandbox && <p className="act-test" data-testid="crt-test">{CRUISE_GUIDE_NOTE}</p>}
        <div className="crx-head">
          <h2 data-testid="crt-title">{res && resFor === search ? `${res.total.toLocaleString('en-IN')} ${res.total === 1 ? 'cruise' : 'cruises'} ${route}` : `Cruises ${route}`}{sent.month && !port ? ` · ${monthName(sent.month)}` : ''}</h2>
          <button type="button" className="crx-filter-btn" onClick={() => setOpen(true)} data-testid="crx-filter-btn"><SlidersHorizontal size={15} /> Filters{active ? ` (${active})` : ''}</button>
          <label className="crx-sort">Sort by
            <select value={f.sort} onChange={(e) => change({ sort: e.target.value })} data-testid="crx-sort">{SORTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          </label>
        </div>
        {to && res && !busy && others.length > 0 && (everywhere || res.total === 0) && (
          <div className="crx-from" data-testid="crx-from">
            <b>{everywhere ? `Ports with cruises to ${to}` : `No cruise from ${placeName} names ${to}. These ports go there:`}</b>
            <span>{others.map((p) => <button key={p.id} type="button" onClick={() => pickPort(p)}>{p.name}<small>{p.count.toLocaleString('en-IN')}</small></button>)}</span>
          </div>
        )}
        {to && res && !busy && res.total > 0 && <p className="crx-note">These cruises name {to} in their title or description. Most return to the port they leave from; open a cruise to see its full route.</p>}
        {typesAll.length > 1 && (
          <div className="crx-tabs" role="tablist" data-testid="crt-types">
            <button type="button" role="tab" aria-selected={!f.type} className={!f.type ? 'is-on' : ''} onClick={() => change({ type: '' })}>All</button>
            {typesAll.map((t) => (
              <button key={t.key} type="button" role="tab" aria-selected={f.type === t.key} className={f.type === t.key ? 'is-on' : ''} onClick={() => change({ type: t.key })} data-testid={`crt-t-${t.key}`}>{t.label.replace(/ cruises$/, '')}<small>{t.count.toLocaleString('en-IN')}</small></button>
            ))}
          </div>
        )}
        {!f.type && active > 0 && res && <p className="crx-note">Filtering the top-rated cruises of every type. Pick a type to filter all of them.</p>}
        {res && !busy && res.partial && (
          <p className="crt-partial" data-testid="crt-partial">Some cruise types were slow to answer, so this list may be short. <button type="button" onClick={() => setTries((n) => n + 1)}>Load again</button></p>
        )}
        {err && !busy && (
          <div className="act-empty" data-testid="crt-error"><b>Cruises could not load right now.</b><span>{err}</span><button type="button" onClick={() => setTries((n) => n + 1)}>Try again</button></div>
        )}
        {res && !busy && res.products.length === 0 && (
          <div className="act-empty" data-testid="crt-none"><b>No cruises{active ? ' match these filters' : ''}{to ? ` to ${to}` : ''}{everywhere ? '' : ` from ${placeName}`}{sent.month ? ` in ${monthName(sent.month)}` : ''}.</b><span>{active ? 'Remove a filter to see more.' : to ? (others.length ? 'Pick one of the ports above to see its cruises.' : 'Try a bigger place nearby, like an island, bay or city.') : 'Try another month or a nearby port.'}</span>{active > 0 && <button type="button" onClick={reset}>Reset filters</button>}</div>
        )}
        <div className={`crx-list${busy && res ? ' is-busy' : ''}`} data-testid="crt-grid">
          {res?.products.map((a) => <Row key={a.code} a={a} place={(everywhere && a.place) || placeName} pax={pax} date={sent.date} />)}
          {!res && busy && Array.from({ length: 4 }, (_, i) => <div key={i} className="crx-card is-ghost"><div className="crx-img" /><div className="crx-mid"><i /><i /><i /></div></div>)}
        </div>
        {res && pages > 1 && (
          <div className="crt-pages crx-pages">
            <button type="button" disabled={page <= 1 || busy} onClick={() => go(page - 1)}>Previous</button>
            <b>Page {page} of {pages}</b>
            <button type="button" disabled={page >= pages || busy} onClick={() => go(page + 1)} data-testid="crt-next">Next</button>
          </div>
        )}
        <p className="act-credit">Cruises, reviews and prices from Viator. Reserve now, pay later: nothing is charged online.</p>
      </div>
    </div>
  );
};
