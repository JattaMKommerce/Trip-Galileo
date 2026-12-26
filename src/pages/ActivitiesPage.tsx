import React, { useEffect, useState } from 'react';
import { ArrowRight, Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { CruisesIcon } from '../components/layout/NavIcons';
import { navigate, usePageTitle } from '../router';
import { ActivitySearchBar } from '../components/activities/ActivitySearchBar';
import { PageHero } from '../components/site/PageHero';
import { TourCard as Card } from '../components/activities/TourCard';
import {
  ActivityQuery, ActivityResults, FILTERS, SORTS, activityPlaces, activityUrl, lastSearch, readActivityQuery,
  rememberSearch, searchActivities
} from '../services/activities';
import { cruiseUrl, emptyCruise } from '../services/cruises';
import '../styles/activities.css';

const POPULAR = ['Goa', 'Dubai', 'Singapore', 'Bali', 'Paris', 'London', 'Bangkok', 'Kerala', 'Jaipur', 'New York'];

/** a place name typed or tapped: becomes Viator's destination when it knows one, else a word search */
async function placeQuery(name: string, base: ActivityQuery): Promise<ActivityQuery> {
  const list = await activityPlaces(name);
  const hit = list.find((p) => p.name.toLowerCase() === name.toLowerCase()) || list[0];
  return hit ? { ...base, dest: hit.id, where: hit.name, q: '', pg: 1 } : { ...base, dest: '', where: name, q: name, pg: 1 };
}

/** /sightseeing with Viator on: search a place, filter and sort real tours, open one to check dates and prices */
export const ActivitiesPage: React.FC<{ query: URLSearchParams; sandbox: boolean }> = ({ query, sandbox }) => {
  usePageTitle('Things to do: tours, tickets and activities', 'Tours, tickets and activities worldwide, with real reviews and live prices. Pick a date and send a request: our team books it.');
  const a = readActivityQuery(query);
  const key = activityUrl(a);
  const [res, setRes] = useState<ActivityResults | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // nothing asked yet: the last search, else Goa
  useEffect(() => {
    if (a.dest || a.q) return;
    const last = lastSearch();
    if (last) navigate(activityUrl({ ...a, ...last }), { replace: true });
    else placeQuery('Goa', a).then((n) => navigate(activityUrl(n), { replace: true }));
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!a.dest && !a.q) return;
    let live = true;
    setBusy(true); setError('');
    rememberSearch(a);
    searchActivities(a)
      .then((r) => { if (live) setRes(r); })
      .catch((e: Error) => { if (live) { setRes(null); setError(e.message || 'Could not load tours. Please try again.'); } })
      .finally(() => { if (live) setBusy(false); });
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = (n: Partial<ActivityQuery>) => { navigate(activityUrl({ ...a, ...n })); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const toggle = (f: string) => go({ flags: a.flags.includes(f) ? a.flags.filter((x) => x !== f) : [...a.flags, f], pg: 1 });
  const where = a.where || a.q;
  const pages = res ? Math.min(50, Math.ceil(res.total / res.per)) : 0;

  return (
    <>
    <PageHero title="Things to do" />
    <div className="site-content-white act-page">
      <section className="section-wrapper">
        <div className="container stay-wrap act-wrap">
          <ActivitySearchBar value={a} busy={busy} onSearch={(n) => (n.dest || !n.q ? go(n) : placeQuery(n.q, n).then(go))} />
          {sandbox && <p className="act-test" data-testid="act-test">Test connection: tours, times and prices come from Viator's test system. Customers do not see this yet.</p>}

          <div className="act-pop" aria-label="Popular places">
            {POPULAR.map((p) => <button key={p} type="button" className={where.toLowerCase() === p.toLowerCase() ? 'is-on' : ''} onClick={() => placeQuery(p, a).then(go)}>{p}</button>)}
          </div>

          <div className="act-head">
            <h2 data-testid="act-title">{where ? `Things to do in ${where}` : 'Things to do'}</h2>
            <p>{busy && !res ? 'Finding tours…' : res ? `${res.total.toLocaleString('en-IN')} ${res.total === 1 ? 'activity' : 'activities'}${a.date ? ` on ${new Date(a.date + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` : ''}` : ''}</p>
          </div>

          {res?.cruises && res.cruises.count > 0 && (
            // boat trips live under Cruises: one clear way there instead of mixing them into tours
            <a className="act-cruises" href={cruiseUrl({ ...emptyCruise(), port: res.cruises.place, where })} onClick={(e) => { e.preventDefault(); navigate(cruiseUrl({ ...emptyCruise(), port: res.cruises!.place, where })); }} data-testid="act-cruises">
              <span className="act-cruises-i"><CruisesIcon /></span>
              <span className="act-cruises-t"><b>Cruises in {where}</b><small>{res.cruises.count.toLocaleString('en-IN')} boat {res.cruises.count === 1 ? 'trip' : 'trips'}: day, sunset, dinner and river cruises</small></span>
              <span className="act-cruises-go">See cruises <ArrowRight size={14} /></span>
            </a>
          )}

          <div className="act-bar">
            <div className="act-chips" role="group" aria-label="Filters">
              {FILTERS.map(([k, l]) => (
                <button key={k} type="button" className={a.flags.includes(k) ? 'is-on' : ''} aria-pressed={a.flags.includes(k)} onClick={() => toggle(k)} data-testid={`act-f-${k}`}>{a.flags.includes(k) && <Check size={14} />}{l}</button>
              ))}
            </div>
            <label className="act-sort"><span>Sort by</span>
              <select value={a.sort} onChange={(e) => go({ sort: e.target.value, pg: 1 })} data-testid="act-sort">{SORTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
            </label>
          </div>

          {error && <div className="act-empty" role="alert"><b>{error}</b><span>Or tell us what you'd like to do and our team will find it for you.</span><button type="button" onClick={() => navigate('/enquiry')}>Send a request</button></div>}
          {!error && res && res.products.length === 0 && !busy && (
            <div className="act-empty"><b>No tours match these filters.</b><span>Try fewer filters or another date.</span>{a.flags.length > 0 && <button type="button" onClick={() => go({ flags: [], pg: 1 })}>Clear filters</button>}</div>
          )}
          <div className={`act-grid ${busy ? 'is-busy' : ''}`} data-testid="act-grid">
            {(res?.products || []).map((p) => <Card key={p.code} a={p} date={a.date} />)}
            {!res && busy && Array.from({ length: 8 }, (_, i) => <div key={i} className="act-card is-ghost"><div className="act-card-img" /><div className="act-card-b"><i /><i /><i /></div></div>)}
          </div>

          {pages > 1 && (
            <nav className="act-pages" aria-label="Pages">
              <button type="button" disabled={a.pg <= 1} onClick={() => go({ pg: a.pg - 1 })} aria-label="Previous page"><ChevronLeft size={16} /></button>
              <span>Page {a.pg} of {pages}</span>
              <button type="button" disabled={a.pg >= pages} onClick={() => go({ pg: a.pg + 1 })} aria-label="Next page" data-testid="act-next"><ChevronRight size={16} /></button>
            </nav>
          )}
          <p className="act-credit">Tours, reviews and prices from Viator. Nothing is charged online: you reserve, and our team confirms it with you. Cruises are under Cruises.</p>
        </div>
      </section>
    </div>
    </>
  );
};

export default ActivitiesPage;
