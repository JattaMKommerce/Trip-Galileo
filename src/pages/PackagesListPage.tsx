import React, { useEffect, useMemo, useState } from 'react';
import { SlidersHorizontal, X, Sparkles, ChevronRight, Globe2 } from 'lucide-react';
import { EnquiryForm } from '../components/site/EnquiryForm';
import { Link, navigate, usePageTitle } from '../router';
import { useSite } from '../context/SiteContext';
import { ALL_PACKAGES, THEMES, findDestination, packagesForDestination } from '../data/catalog';
import { HolidayPackage } from '../types/travel';
import { HolidaySearchBar } from '../components/holidays/HolidaySearchBar';
import { HolidayCard } from '../components/holidays/HolidayCard';
import {
  BUDGETS, CATEGORIES, DURATIONS, SORTS, factsFor, inCategory, placesOf, priceOf, readGuests, routeOf, tripParams, useHolidayFacts, usePopularity
} from '../components/holidays/holidayData';
import { NotFoundPage } from './NotFoundPage';
import '../styles/holidays.css';

interface Props {
  region?: 'domestic' | 'international';
  destinationSlug?: string;
  query: URLSearchParams;
}

const list = (q: URLSearchParams, k: string) => (q.get(k) || '').split(',').filter(Boolean);
type Group = 'dur' | 'bud' | 'fl' | 'hot' | 'dest' | 'multi' | 'cat' | 'theme';
type Chip = [string, () => void];

/**
 * Holiday results (/packages, /domestic, /international and a destination's page): a compact search, trip
 * categories, filters with counts and a sort, all kept in the address so a search can be shared or reopened.
 * Every package, price, hotel category and inclusion comes from the CRM.
 */
export const PackagesListPage: React.FC<Props> = ({ region: routeRegion, destinationSlug, query }) => {
  const { tenant, catalogStatus } = useSite();
  const destination = destinationSlug ? findDestination(destinationSlug) : undefined;
  const region = destination ? destination.region : routeRegion;
  const { facts, failed: factsFailed } = useHolidayFacts();
  const views = usePopularity();
  const [drawer, setDrawer] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('hl-filters-open', drawer);
    return () => document.documentElement.classList.remove('hl-filters-open');
  }, [drawer]);

  // ── what the visitor asked for (all in the URL) ──
  const themeParam = query.get('theme') || '';
  const themeIsCat = CATEGORIES.some((c) => c.key === themeParam);
  const cat = query.get('cat') || (themeIsCat ? themeParam : 'all');
  const theme = themeIsCat ? '' : themeParam;
  const text = (query.get('q') || query.get('city') || '').trim();
  const sel = { dur: list(query, 'dur'), bud: list(query, 'bud'), hot: list(query, 'hot'), dest: list(query, 'dest') };
  const fl = query.get('fl') || '';
  const multi = query.get('multi') === '1';
  const sort = SORTS.some((s) => s.key === query.get('sort')) ? (query.get('sort') as string) : 'popular';
  const guests = readGuests(query);
  // opened by Lexi: just the packages asked for, no request form
  const viaLexi = query.get('via') === 'lexi';

  const setParams = (changes: Record<string, string | null>) => {
    const q = new URLSearchParams(query);
    Object.entries(changes).forEach(([k, v]) => (v ? q.set(k, v) : q.delete(k)));
    const s = q.toString();
    navigate(`${window.location.pathname}${s ? `?${s}` : ''}`, { replace: true, keepScroll: true });
  };
  const toggleIn = (k: 'dur' | 'bud' | 'hot' | 'dest', v: string) => {
    const cur = sel[k];
    setParams({ [k]: (cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]).join(',') || null });
  };
  const clearAll = () => setParams({ dur: null, bud: null, hot: null, dest: null, fl: null, multi: null, q: null, city: null, theme: null, cat: null });

  // ── the packages (nothing is shown until the CRM catalogue is in) ──
  const ready = catalogStatus === 'crm' || catalogStatus === 'local';
  const base = useMemo(() => {
    if (!ready) return [] as HolidayPackage[];
    if (destinationSlug) return packagesForDestination(destinationSlug);
    if (region) return ALL_PACKAGES.filter((p) => p.region === region);
    return ALL_PACKAGES;
  }, [ready, region, destinationSlug]);

  const order = useMemo(() => new Map(base.map((p, i) => [p.id, i])), [base]);
  /** the price we show: the cheapest of the hotel categories picked, else the package's lowest price */
  const priceFor = (p: HolidayPackage) => {
    const f = factsFor(p, facts);
    if (sel.hot.length && f) {
      const xs = f.hotels.filter((h) => sel.hot.includes(h.name)).map((h) => h.price);
      if (xs.length) return Math.min(...xs);
    }
    return priceOf(p, facts);
  };

  const pass = (p: HolidayPackage, skip?: Group) => {
    const f = factsFor(p, facts);
    if (skip !== 'cat' && !inCategory(cat, p, f)) return false;
    if (skip !== 'theme' && theme && !(p.themes || []).includes(theme)) return false;
    if (text) {
      const hay = [p.title, p.destinationName, p.overview, ...(p.themes || []), ...routeOf(p, f).map((r) => r.city), ...placesOf(p).map((x) => x.name)].join(' ').toLowerCase();
      if (!text.toLowerCase().split(/\s+/).every((w) => hay.includes(w))) return false;
    }
    if (skip !== 'dur' && sel.dur.length && !DURATIONS.some((d) => sel.dur.includes(d.key) && d.test(p.durationNights))) return false;
    if (skip !== 'bud' && sel.bud.length && !BUDGETS.some((b) => sel.bud.includes(b.key) && b.test(priceFor(p)))) return false;
    if (skip !== 'fl' && fl && f && (fl === 'with') !== f.includes.flights) return false;
    if (skip !== 'hot' && sel.hot.length && !(f?.hotels || []).some((h) => sel.hot.includes(h.name))) return false;
    if (skip !== 'dest' && sel.dest.length && !placesOf(p).some((x) => sel.dest.includes(x.slug))) return false;
    if (skip !== 'multi' && multi && placesOf(p).length < 2) return false;
    return true;
  };

  const qs = query.toString();
  const results = useMemo(() => {
    const out = base.filter((p) => pass(p));
    const pr = new Map(out.map((p) => [p.id, priceFor(p)]));
    const priced = (a: HolidayPackage, b: HolidayPackage) => Number(pr.get(a.id)! <= 0) - Number(pr.get(b.id)! <= 0);
    const crm = (a: HolidayPackage, b: HolidayPackage) => order.get(a.id)! - order.get(b.id)!;
    const by: Record<string, (a: HolidayPackage, b: HolidayPackage) => number> = {
      popular: (a, b) => (views?.get(b.slug) || 0) - (views?.get(a.slug) || 0) || priced(a, b) || crm(a, b),
      'price-asc': (a, b) => priced(a, b) || pr.get(a.id)! - pr.get(b.id)! || crm(a, b),
      'price-desc': (a, b) => priced(a, b) || pr.get(b.id)! - pr.get(a.id)! || crm(a, b),
      'dur-asc': (a, b) => a.durationNights - b.durationNights || crm(a, b),
      'dur-desc': (a, b) => b.durationNights - a.durationNights || crm(a, b)
    };
    return out.sort(by[sort]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, facts, views, qs]);

  // Lexi may open this page before the catalogue is in: a place always shows its packages, so filters that leave
  // nothing are dropped, and a place with no package at all goes to its stays
  useEffect(() => {
    if (!viaLexi || !ready || results.length) return;
    if (destination && !base.length) navigate(`/hotels?city=${encodeURIComponent(destination.name)}`, { replace: true });
    else if (sel.dur.length || sel.bud.length || cat !== 'all' || theme) setParams({ dur: null, bud: null, cat: null, theme: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viaLexi, ready, results.length, base.length, qs]);

  const count = (skip: Group, test: (p: HolidayPackage) => boolean) => base.filter((p) => pass(p, skip) && test(p)).length;

  // filter options that exist in the data
  const hotelNames = useMemo(() => {
    const m = new Map<string, number>();
    base.forEach((p) => (factsFor(p, facts)?.hotels || []).forEach((h) => m.set(h.name, Math.min(m.get(h.name) ?? Infinity, h.price))));
    return [...m.entries()].sort((a, b) => a[1] - b[1]).map(([n]) => n);
  }, [base, facts]);
  const destOptions = useMemo(() => {
    const m = new Map<string, string>();
    base.forEach((p) => placesOf(p).forEach((x) => m.set(x.slug, x.name)));
    return [...m.entries()].map(([slug, name]) => ({ slug, name })).sort((a, b) => a.name.localeCompare(b.name));
  }, [base]);

  const activeCount = sel.dur.length + sel.bud.length + sel.hot.length + sel.dest.length + (fl ? 1 : 0) + (multi ? 1 : 0) + (text ? 1 : 0) + (theme ? 1 : 0);

  // ── copy ──
  const title = destination ? `${destination.name} holiday packages` : region === 'domestic' ? 'India holiday packages' : region === 'international' ? 'International holiday packages' : 'Holiday packages';
  usePageTitle(
    `${title} | ${tenant.agencyName}`,
    `${destination ? `${destination.name} tour packages` : 'Domestic and international holiday packages'} with prices, hotel categories and day-wise itineraries. Lock the price now, pay later.`
  );
  if (destinationSlug && !destination) return <NotFoundPage />;

  const tripQ = (extra?: Record<string, string>) => tripParams(query, extra);
  const tab = (key: 'all' | 'domestic' | 'international', label: string) => {
    const to = key === 'all' ? '/packages' : `/${key}`;
    const on = (region || 'all') === key && !destination;
    return <Link key={key} to={`${to}${tripQ()}`} className={on ? 'is-on' : ''}>{label}</Link>;
  };

  const chk = (k: 'dur' | 'bud' | 'hot' | 'dest', v: string, label: string, n: number) => {
    const on = sel[k].includes(v);
    return (
      <label key={v} className={`hl-chk ${n === 0 && !on ? 'is-zero' : ''}`}>
        <input type="checkbox" checked={on} onChange={() => toggleIn(k, v)} disabled={n === 0 && !on} />
        <span>{label}</span><em>{n}</em>
      </label>
    );
  };

  const filters = (
    <aside className={`hl-filters ${drawer ? 'is-open' : ''}`} aria-label="Filters">
      <div className="hl-fhead">
        <strong><SlidersHorizontal size={15} /> Filters</strong>
        {activeCount > 0 && <button type="button" className="hl-link" onClick={clearAll}>Clear all</button>}
        <button type="button" className="hl-fclose" onClick={() => setDrawer(false)} aria-label="Close filters"><X size={18} /></button>
      </div>

      <div className="hl-fblock">
        <h4>Duration</h4>
        {DURATIONS.map((d) => chk('dur', d.key, d.label, count('dur', (p) => d.test(p.durationNights))))}
      </div>
      <div className="hl-fblock">
        <h4>Budget <small>per adult</small></h4>
        {BUDGETS.map((b) => chk('bud', b.key, b.label, count('bud', (p) => b.test(priceFor(p)))))}
      </div>
      {facts && (
        <div className="hl-fblock">
          <h4>Flights</h4>
          {([['', 'Any'], ['with', 'With flights'], ['without', 'Without flights']] as const).map(([k, l]) => {
            const n = k ? count('fl', (p) => (k === 'with') === !!factsFor(p, facts)?.includes.flights) : count('fl', () => true);
            return (
              <label key={k || 'any'} className={`hl-chk ${n === 0 && fl !== k ? 'is-zero' : ''}`}>
                <input type="radio" name="hl-fl" checked={fl === k} onChange={() => setParams({ fl: k || null })} disabled={n === 0 && fl !== k} />
                <span>{l}</span><em>{n}</em>
              </label>
            );
          })}
        </div>
      )}
      {hotelNames.length > 0 && (
        <div className="hl-fblock">
          <h4>Hotel category</h4>
          {hotelNames.map((h) => chk('hot', h, h, count('hot', (p) => (factsFor(p, facts)?.hotels || []).some((x) => x.name === h))))}
        </div>
      )}
      {!destination && destOptions.length > 1 && (
        <div className="hl-fblock">
          <h4>{region === 'domestic' ? 'States' : region === 'international' ? 'Countries' : 'Destinations'}</h4>
          <div className="hl-fscroll">{destOptions.map((d) => chk('dest', d.slug, d.name, count('dest', (p) => placesOf(p).some((x) => x.slug === d.slug))))}</div>
        </div>
      )}
      {region !== 'domestic' && (
        <div className="hl-fblock">
          <label className="hl-chk">
            <input type="checkbox" checked={multi} onChange={() => setParams({ multi: multi ? null : '1' })} />
            <span><Globe2 size={13} /> Multi-country trips</span><em>{count('multi', (p) => placesOf(p).length > 1)}</em>
          </label>
        </div>
      )}
      {factsFailed && <p className="hl-fnote">Hotel and flight details could not load just now, so those filters are hidden.</p>}
      <button type="button" className="hl-fapply" onClick={() => setDrawer(false)}>Show {results.length} holidays</button>
    </aside>
  );

  const chips: Chip[] = [
    ...(text ? [[`"${text}"`, () => setParams({ q: null, city: null })] as Chip] : []),
    ...(theme ? [[THEMES.find((t) => t.key === theme)?.label || theme, () => setParams({ theme: null })] as Chip] : []),
    ...sel.dur.map((k) => [DURATIONS.find((d) => d.key === k)?.label || k, () => toggleIn('dur', k)] as Chip),
    ...sel.bud.map((k) => [BUDGETS.find((b) => b.key === k)?.label || k, () => toggleIn('bud', k)] as Chip),
    ...(fl ? [[fl === 'with' ? 'With flights' : 'Without flights', () => setParams({ fl: null })] as Chip] : []),
    ...sel.hot.map((k) => [k, () => toggleIn('hot', k)] as Chip),
    ...sel.dest.map((k) => [destOptions.find((d) => d.slug === k)?.name || k, () => toggleIn('dest', k)] as Chip),
    ...(multi ? [['Multi-country', () => setParams({ multi: null })] as Chip] : [])
  ];

  const noneForPlace = ready && !!destination && base.length === 0;

  return (
    <div className="hl">
      <section className="hl-top">
        <div className="container">
          <nav className="hl-crumbs" aria-label="Breadcrumb">
            <Link to="/">Home</Link><ChevronRight size={12} />
            {destination
              ? <><Link to={`/${destination.region}`}>{destination.region === 'domestic' ? 'India' : 'International'}</Link><ChevronRight size={12} /><span>{destination.name}</span></>
              : <span>Holidays</span>}
          </nav>
          <div className="hl-headrow">
            <h1>{title}</h1>
            <div className="hl-tabs" aria-label="Region">
              {tab('all', 'All')}{tab('domestic', 'India')}{tab('international', 'International')}
            </div>
          </div>
          <HolidaySearchBar
            region={region}
            initial={{ from: query.get('from') || '', to: text || destination?.name || '', date: query.get('date') || '', guests }}
            keep={{ cat: cat !== 'all' ? cat : '', theme }}
          />
        </div>
      </section>

      <div className="container">
        <div className="hl-cats" role="tablist" aria-label="Trip type">
          {CATEGORIES.map((c) => {
            const n = ready ? count('cat', (p) => inCategory(c.key, p, factsFor(p, facts))) : 0;
            return (
              <button key={c.key} type="button" role="tab" aria-selected={cat === c.key} className={cat === c.key ? 'is-on' : ''}
                onClick={() => setParams({ cat: c.key === 'all' ? null : c.key, theme: theme || null })}>
                {c.label}{ready && <em>{n}</em>}
              </button>
            );
          })}
        </div>

        {catalogStatus === 'error' ? (
          <div className="hl-empty">
            <h3>Holidays could not load just now</h3>
            <p>Please refresh in a moment, or tell us where you want to go and our team sends you options with prices.</p>
            <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>Try again</button>
          </div>
        ) : noneForPlace ? (
          <div className="hl-none">
            <div>
              <h2><Sparkles size={18} /> No ready {destination!.name} package yet</h2>
              {!viaLexi && <p>Tell us your dates and budget: our team builds a {destination!.name} itinerary with prices, usually the same day.</p>}
              <Link to={`/${destination!.region}${tripQ()}`} className="btn btn-outline">See all {destination!.region === 'domestic' ? 'India' : 'international'} holidays</Link>
            </div>
            {viaLexi ? <Link to={`/hotels?city=${encodeURIComponent(destination!.name)}`} className="btn btn-primary">See stays in {destination!.name}</Link> : <EnquiryForm source="destination" idPrefix="dest" title={`Plan my ${destination!.name} trip`} defaults={{ destination: destination!.name }} fields={['email', 'date', 'travellers', 'budget', 'notes']} />}
          </div>
        ) : (
          <div className="hl-layout">
            {filters}
            <div className="hl-results">
              <div className="hl-bar">
                <span className="hl-count" aria-live="polite">{ready ? <><b>{results.length}</b> {results.length === 1 ? 'holiday' : 'holidays'}</> : 'Loading holidays…'}</span>
                <label className="hl-sort-dd"><span>Sort by</span>
                  <select aria-label="Sort by" value={sort} onChange={(e) => setParams({ sort: e.target.value === 'popular' ? null : e.target.value })} data-testid="hl-sort">
                    {SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                  </select>
                </label>
                <button type="button" className="hl-ftoggle" onClick={() => setDrawer(true)}><SlidersHorizontal size={15} /> Filters{activeCount ? ` (${activeCount})` : ''}</button>
              </div>
              {chips.length > 0 && (
                <div className="hl-chips">
                  {chips.map(([l, off]) => <button key={l} type="button" onClick={off}>{l} <X size={12} /></button>)}
                  <button type="button" className="hl-link" onClick={clearAll}>Clear all</button>
                </div>
              )}
              <p className="hl-note">
                Prices per adult, twin sharing{query.get('from') ? `; flights from ${query.get('from')} are quoted separately unless a package includes them` : ''}. Lock a price free for 48 hours and pay later.
              </p>

              {!ready ? (
                <div className="hl-list" aria-busy="true">{[0, 1, 2, 3].map((i) => <div key={i} className="hc hc-skel" />)}</div>
              ) : results.length > 0 ? (
                <div className="hl-list">
                  {results.map((p) => (
                    <HolidayCard key={p.id} pkg={p} facts={factsFor(p, facts)} price={priceFor(p)} guests={guests} views={views?.get(p.slug)} trip={tripQ} />
                  ))}
                </div>
              ) : (
                <div className="hl-empty">
                  <h3>{cat === 'lastminute' ? 'No last-minute departures right now' : 'No holidays match these filters'}</h3>
                  <p>{cat === 'lastminute'
                    ? 'Last-minute deals are fixed group departures in the next 45 days with seats left. None are open now: try another trip type, or ask us.'
                    : 'Try removing a filter, or tell us what you are looking for and we will build it.'}</p>
                  <div className="hl-empty-btns">
                    {activeCount > 0 && <button type="button" className="btn btn-primary" onClick={clearAll}>Clear filters</button>}
                    {cat !== 'all' && <button type="button" className="btn btn-outline" onClick={() => setParams({ cat: null })}>All packages</button>}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {!noneForPlace && !viaLexi && (
        <section className="hl-custom">
          <div className="container hl-none">
            <div>
              <h2>{destination ? `Want a different ${destination.name} plan?` : "Didn't find the right trip?"}</h2>
              <p>Change the hotels, add days, travel on your own dates or add flights. Tell us and we send a custom itinerary with prices.</p>
              <ul className="tick-list">
                <li>Reply within 2 working hours</li>
                <li>No booking fee, free changes before you confirm</li>
              </ul>
            </div>
            <EnquiryForm
              source={destination ? 'destination' : 'general'}
              idPrefix="list"
              title="Request a custom itinerary"
              defaults={{ destination: destination?.name }}
              fields={destination ? ['email', 'date', 'travellers', 'notes'] : ['email', 'destination', 'date', 'travellers', 'notes']}
            />
          </div>
        </section>
      )}
    </div>
  );
};
