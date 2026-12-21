import React, { useEffect, useMemo, useState } from 'react';
import { Search, SlidersHorizontal, X, Sparkles } from 'lucide-react';
import { PageHero } from '../components/site/PageHero';
import { PackageGrid, SectionHeader } from '../components/site/ui';
import { EnquiryForm } from '../components/site/EnquiryForm';
import { Link, navigate, usePageTitle } from '../router';
import { useSite } from '../context/SiteContext';
import { ALL_PACKAGES, THEMES, findDestination, packagesForDestination, upcomingSlots } from '../data/catalog';
import { DOMESTIC_DESTINATIONS, INTERNATIONAL_DESTINATIONS } from '../data/navDestinations';
import { img } from '../data/images';
import { NotFoundPage } from './NotFoundPage';

const DURATIONS = [
  { key: 'short', label: 'Up to 4 nights', test: (n: number) => n <= 4 },
  { key: 'mid', label: '5–6 nights', test: (n: number) => n >= 5 && n <= 6 },
  { key: 'long', label: '7+ nights', test: (n: number) => n >= 7 }
];

const BUDGETS = [
  { key: 'b1', label: 'Under ₹20,000', test: (p: number) => p < 20000 },
  { key: 'b2', label: '₹20,000 – ₹40,000', test: (p: number) => p >= 20000 && p < 40000 },
  { key: 'b3', label: '₹40,000 – ₹75,000', test: (p: number) => p >= 40000 && p < 75000 },
  { key: 'b4', label: '₹75,000+', test: (p: number) => p >= 75000 }
];

const SORTS = [
  { key: 'popular', label: 'Recommended' },
  { key: 'price-asc', label: 'Price: low to high' },
  { key: 'price-desc', label: 'Price: high to low' },
  { key: 'duration', label: 'Duration: short to long' }
];

interface Props {
  region?: 'domestic' | 'international';
  destinationSlug?: string;
  query: URLSearchParams;
}

export const PackagesListPage: React.FC<Props> = ({ region: routeRegion, destinationSlug, query }) => {
  const { tenant } = useSite();
  const destination = destinationSlug ? findDestination(destinationSlug) : undefined;
  // A destination always belongs to its own region, whatever URL prefix was used.
  const region = destination ? destination.region : routeRegion;

  const [q, setQ] = useState(query.get('q') || '');
  const [themes, setThemes] = useState<string[]>(query.get('theme') ? [query.get('theme') as string] : []);
  const [durations, setDurations] = useState<string[]>([]);
  const [budgets, setBudgets] = useState<string[]>([]);
  const [regionFilter, setRegionFilter] = useState<string>(query.get('region') || 'all');
  const [groupOnly, setGroupOnly] = useState(query.get('group') === '1');
  const [sort, setSort] = useState('popular');
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Reset filters when moving between listing pages.
  const routeKey = `${region}|${destinationSlug}|${query.toString()}`;
  useEffect(() => {
    setQ(query.get('q') || '');
    setThemes(query.get('theme') ? [query.get('theme') as string] : []);
    setDurations([]);
    setBudgets([]);
    setRegionFilter(query.get('region') || 'all');
    setGroupOnly(query.get('group') === '1');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeKey]);

  const base = useMemo(() => {
    if (destinationSlug) return packagesForDestination(destinationSlug);
    if (region) return ALL_PACKAGES.filter((p) => p.region === region);
    return ALL_PACKAGES;
  }, [region, destinationSlug]);

  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    const list = base.filter((p) => {
      if (!region && !destinationSlug && regionFilter !== 'all' && p.region !== regionFilter) return false;
      if (term) {
        const hay = [p.title, p.destinationName, p.overview, ...(p.badges || []), ...(p.themes || []), ...p.dayItinerary.map((d) => d.location)]
          .join(' ')
          .toLowerCase();
        if (!term.split(/\s+/).every((w) => hay.includes(w))) return false;
      }
      if (themes.length && !themes.some((t) => p.themes?.includes(t))) return false;
      if (durations.length && !DURATIONS.filter((d) => durations.includes(d.key)).some((d) => d.test(p.durationNights))) return false;
      if (budgets.length && !BUDGETS.filter((b) => budgets.includes(b.key)).some((b) => b.test(p.startingPrice))) return false;
      if (groupOnly && upcomingSlots(p).length === 0) return false;
      return true;
    });
    const sorted = [...list];
    if (sort === 'price-asc') sorted.sort((a, b) => a.startingPrice - b.startingPrice);
    if (sort === 'price-desc') sorted.sort((a, b) => b.startingPrice - a.startingPrice);
    if (sort === 'duration') sorted.sort((a, b) => a.durationNights - b.durationNights);
    return sorted;
  }, [base, q, themes, durations, budgets, regionFilter, groupOnly, sort, region, destinationSlug]);

  const activeCount = themes.length + durations.length + budgets.length + (groupOnly ? 1 : 0) + (q ? 1 : 0) + (regionFilter !== 'all' ? 1 : 0);
  const clearAll = () => {
    setQ('');
    setThemes([]);
    setDurations([]);
    setBudgets([]);
    setGroupOnly(false);
    setRegionFilter('all');
  };
  const toggle = (list: string[], set: (v: string[]) => void, key: string) =>
    set(list.includes(key) ? list.filter((k) => k !== key) : [...list, key]);

  // ── Page copy ──
  const regionLabel = region === 'domestic' ? 'India' : region === 'international' ? 'International' : 'All';
  const title = destination
    ? `${destination.name} Tour Packages`
    : region === 'domestic'
    ? 'India Holiday Packages'
    : region === 'international'
    ? 'International Holiday Packages'
    : 'All Holiday Packages';
  const subtitle = destination
    ? `${destination.place} and beyond — ready itineraries or a trip built around your dates and budget.`
    : region === 'domestic'
    ? 'Mountains, beaches, backwaters and pilgrimages across 28 states and 8 union territories.'
    : region === 'international'
    ? 'Beach islands, city breaks and once-in-a-lifetime trips across 36 countries.'
    : 'Every itinerary we run, with hotels, transfers and sightseeing included.';
  const heroImage = destination
    ? destination.image
    : region === 'domestic'
    ? img('kashmir', 1800)
    : region === 'international'
    ? img('greece', 1800)
    : img('maldives2', 1800);

  usePageTitle(`${title} | ${tenant.agencyName}`, subtitle);

  if (destinationSlug && !destination) return <NotFoundPage />;

  const crumbs = [
    { label: 'Home', to: '/' },
    ...(region ? [{ label: regionLabel === 'India' ? 'Domestic' : regionLabel, to: destination ? `/${region}` : undefined }] : [{ label: 'Packages' }]),
    ...(destination ? [{ label: destination.name }] : [])
  ];

  const allDestList =
    region === 'domestic'
      ? DOMESTIC_DESTINATIONS.map((d) => ({ slug: d.slug, name: d.state, region: 'domestic' as const }))
      : region === 'international'
      ? INTERNATIONAL_DESTINATIONS.map((d) => ({ slug: d.slug, name: d.country, region: 'international' as const }))
      : [
          ...DOMESTIC_DESTINATIONS.map((d) => ({ slug: d.slug, name: `${d.state} (India)`, region: 'domestic' as const })),
          ...INTERNATIONAL_DESTINATIONS.map((d) => ({ slug: d.slug, name: d.country, region: 'international' as const }))
        ];

  const filterPanel = (
    <aside className={`filter-panel ${filtersOpen ? 'is-open' : ''}`} aria-label="Filters">
      <div className="filter-panel-head">
        <strong><SlidersHorizontal size={16} /> Filters</strong>
        {activeCount > 0 && <button type="button" className="link-btn" onClick={clearAll}>Clear all</button>}
        <button type="button" className="filter-close" onClick={() => setFiltersOpen(false)} aria-label="Close filters"><X size={18} /></button>
      </div>

      <div className="filter-block">
        <label className="filter-label" htmlFor="pkg-search">Search</label>
        <div className="search-input">
          <Search size={16} />
          <input id="pkg-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Place, temple, beach…" />
        </div>
      </div>

      {!region && !destinationSlug && (
        <div className="filter-block">
          <span className="filter-label">Region</span>
          {[['all', 'All'], ['domestic', 'India'], ['international', 'International']].map(([k, l]) => (
            <label key={k} className="check-row">
              <input type="radio" name="region" checked={regionFilter === k} onChange={() => setRegionFilter(k)} /> {l}
            </label>
          ))}
        </div>
      )}

      {allDestList.length > 0 && (
        <div className="filter-block">
          <label className="filter-label" htmlFor="pkg-dest">Destination</label>
          <select
            id="pkg-dest"
            className="form-control"
            value={destinationSlug || ''}
            onChange={(e) => {
              const picked = allDestList.find((d) => d.slug === e.target.value);
              navigate(picked ? `/${picked.region}/${picked.slug}` : region ? `/${region}` : '/packages');
            }}
          >
            <option value="">All {region === 'domestic' ? 'India' : region === 'international' ? 'International' : ''} destinations</option>
            {allDestList.map((d) => {
              const n = packagesForDestination(d.slug).length;
              return (
                <option key={d.slug} value={d.slug}>
                  {d.name}{n > 0 ? ` (${n})` : ''}
                </option>
              );
            })}
          </select>
        </div>
      )}

      <div className="filter-block">
        <span className="filter-label">Trip style</span>
        {THEMES.map((t) => (
          <label key={t.key} className="check-row">
            <input type="checkbox" checked={themes.includes(t.key)} onChange={() => toggle(themes, setThemes, t.key)} /> {t.label}
          </label>
        ))}
      </div>

      <div className="filter-block">
        <span className="filter-label">Duration</span>
        {DURATIONS.map((d) => (
          <label key={d.key} className="check-row">
            <input type="checkbox" checked={durations.includes(d.key)} onChange={() => toggle(durations, setDurations, d.key)} /> {d.label}
          </label>
        ))}
      </div>

      <div className="filter-block">
        <span className="filter-label">Budget (per person)</span>
        {BUDGETS.map((b) => (
          <label key={b.key} className="check-row">
            <input type="checkbox" checked={budgets.includes(b.key)} onChange={() => toggle(budgets, setBudgets, b.key)} /> {b.label}
          </label>
        ))}
      </div>

      <div className="filter-block">
        <label className="check-row">
          <input type="checkbox" checked={groupOnly} onChange={() => setGroupOnly(!groupOnly)} /> Has fixed group departures
        </label>
      </div>

      <button type="button" className="btn btn-primary filter-apply" onClick={() => setFiltersOpen(false)}>
        Show {results.length} packages
      </button>
    </aside>
  );

  return (
    <>
      <PageHero title={title} subtitle={subtitle} image={heroImage} crumbs={crumbs} eyebrow={destination ? destination.place : undefined} />

      <div className="site-content-white">
        <section className="section-wrapper listing-section">
          <div className="container">
            {base.length === 0 && destination ? (
              /* No package for this place yet: ready-to-book trips first, then a custom quote */
              <div>
                <SectionHeader
                  align="left"
                  eyebrow="Ready to book"
                  title={`Popular ${destination.region === 'domestic' ? 'India' : 'international'} holidays`}
                  subtitle={`No fixed ${destination.name} package yet. These are ready with prices, or ask us for a ${destination.name} plan below.`}
                  action={<Link to={`/${destination.region}`} className="btn btn-outline">View all</Link>}
                />
                <PackageGrid packages={[...ALL_PACKAGES].filter((p) => p.region === destination.region).sort((x, y) => (x.startingPrice || Infinity) - (y.startingPrice || Infinity)).slice(0, 6)} />
                <div className="listing-empty-dest" style={{ marginTop: 72 }}>
                  <div>
                    <div className="section-eyebrow"><Sparkles size={14} /> Custom trip</div>
                    <h2 className="section-title" style={{ fontSize: '2rem' }}>We'll build your {destination.name} itinerary</h2>
                    <p className="section-subtitle" style={{ marginBottom: 20 }}>
                      Share your dates and budget and you'll get a day-by-day plan with prices, usually the same day.
                    </p>
                    <ul className="tick-list">
                      <li>Hand-picked hotels in your budget</li>
                      <li>Private car with driver and all sightseeing</li>
                      <li>Flights / trains added on request</li>
                      <li>Free changes until you confirm</li>
                    </ul>
                  </div>
                  <EnquiryForm source="destination" idPrefix="dest" title={`Plan my ${destination.name} trip`} defaults={{ destination: destination.name }} fields={['email', 'date', 'travellers', 'budget', 'notes']} />
                </div>
              </div>
            ) : (
              <div className="listing-layout">
                {filterPanel}
                <div className="listing-results">
                  <div className="listing-toolbar">
                    <div>
                      <strong>{results.length}</strong> {results.length === 1 ? 'package' : 'packages'} found
                    </div>
                    <div className="listing-toolbar-actions">
                      <button type="button" className="btn btn-outline filter-toggle" onClick={() => setFiltersOpen(true)}>
                        <SlidersHorizontal size={15} /> Filters{activeCount ? ` (${activeCount})` : ''}
                      </button>
                      <label className="sort-select">
                        <span>Sort</span>
                        <select value={sort} onChange={(e) => setSort(e.target.value)} className="form-control">
                          {SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                        </select>
                      </label>
                    </div>
                  </div>

                  {results.length > 0 ? (
                    <PackageGrid packages={results} />
                  ) : (
                    <div className="empty-state">
                      <h3>No packages match these filters</h3>
                      <p>Try removing a filter — or tell us what you're looking for and we'll create it for you.</p>
                      <div className="btn-row" style={{ justifyContent: 'center' }}>
                        <button type="button" className="btn btn-primary" onClick={clearAll}>Clear filters</button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Custom quote block under listings */}
        {(base.length > 0 || !destination) && (
          <section className="section-wrapper section-wrapper-alt">
            <div className="container listing-empty-dest">
              <div>
                <SectionHeader
                  align="left"
                  eyebrow="Tailor-made"
                  title={destination ? `Want a different ${destination.name} plan?` : "Didn't find the right trip?"}
                  subtitle="Change the hotels, add days, travel on your own dates or add flights — tell us and we'll send a custom itinerary with prices."
                />
                <ul className="tick-list">
                  <li>Response within 2 working hours</li>
                  <li>No booking fee, free changes before confirmation</li>
                  <li>25% advance to confirm, balance before travel</li>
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
    </>
  );
};
