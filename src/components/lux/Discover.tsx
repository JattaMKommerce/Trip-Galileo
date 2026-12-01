import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Heart, Plane, Clock } from 'lucide-react';
import { HolidayPackage } from '../../types/travel';
import { Link, navigate } from '../../router';
import { ALL_PACKAGES, THEMES, themeImage, destinationsWithPackages, packagesForDestination, packageSlugs, allUpcomingDepartures } from '../../data/catalog';
import { BEST_MONTHS, MONTH_NOTES } from '../../data/siteContent';
import { formatPrice } from '../../utils/currency';
import { priceLabel, routeOf, pad2 } from './util';

type Open = (p: HolidayPackage) => void;

/* ───────────────────────── 01 · The Collection ───────────────────────── */

export const JourneyCard: React.FC<{ pkg: HolidayPackage; onOpen: Open }> = ({ pkg, onOpen }) => {
  const [saved, setSaved] = useState(false);
  return (
    <article
      className="journey-card"
      tabIndex={0}
      role="button"
      aria-label={`Preview ${pkg.title}`}
      onClick={() => onOpen(pkg)}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onOpen(pkg))}
    >
      <img src={pkg.imageUrl} alt="" loading="lazy" />
      <div className="journey-card-shade" />
      <div className="journey-card-top">
        <span className="glass-pill">{pkg.durationNights}N · {pkg.durationDays}D</span>
        <button
          type="button"
          className="glass-icon"
          aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
          onClick={(e) => {
            e.stopPropagation();
            setSaved(!saved);
          }}
        >
          <Heart size={16} fill={saved ? '#fff' : 'none'} />
        </button>
      </div>
      <div className="journey-card-body">
        <span className="journey-card-place">{pkg.destinationName}</span>
        <h3 className="journey-card-title">{pkg.title.split(':')[0]}</h3>
        <p className="journey-card-route">{routeOf(pkg)}</p>
        <div className="journey-card-more">
          <div>
            {pkg.highlights && pkg.highlights.length > 0 && (
              <ul>{pkg.highlights.slice(0, 3).map((h) => <li key={h}>{h}</li>)}</ul>
            )}
            <div className="journey-card-foot">
              <div className="journey-price">
                <span>{pkg.startingPrice > 0 ? 'From / person' : 'Price'}</span>
                <strong>{priceLabel(pkg)}</strong>
              </div>
              <div className="journey-actions">
                <button
                  type="button"
                  className="glass-icon"
                  aria-label="Open full journey"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(`/package/${pkg.slug}`);
                  }}
                >
                  <ArrowUpRight size={18} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
};

export const CollectionSection: React.FC<{ packages: HolidayPackage[]; onOpen: Open }> = ({ packages, onOpen }) => {
  const [region, setRegion] = useState<'all' | 'domestic' | 'international'>('all');
  const list = useMemo(() => packages.filter((p) => region === 'all' || p.region === region).slice(0, 10), [packages, region]);
  const track = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const [index, setIndex] = useState(1);

  const update = () => {
    const el = track.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setProgress(max > 0 ? el.scrollLeft / max : 0);
    const card = el.querySelector<HTMLElement>('.journey-card');
    const w = card ? card.offsetWidth + 26 : 1;
    setIndex(Math.min(list.length, Math.round(el.scrollLeft / w) + 1));
  };
  useEffect(() => {
    track.current?.scrollTo({ left: 0 });
    update();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [region]);

  const step = (dir: number) => {
    const el = track.current;
    const card = el?.querySelector<HTMLElement>('.journey-card');
    if (el && card) el.scrollBy({ left: dir * (card.offsetWidth + 26), behavior: 'smooth' });
  };

  return (
    <section className="lux-section" style={{ paddingBottom: 90 }}>
      <div className="container lux-head reveal">
        <div>
          <span className="lux-eyebrow"><b>01</b> The Collection</span>
          <h2 className="lux-title">Journeys, <em>beautifully</em> composed</h2>
        </div>
        <div className="lux-head-side">
          <p className="lux-lead">Hand-built itineraries with handpicked stays, private transfers and every detail arranged. Tap a journey to preview its route.</p>
          <div className="collection-tabs" role="tablist" aria-label="Region">
            {([['all', 'All journeys'], ['domestic', 'India'], ['international', 'Abroad']] as const).map(([k, l]) => (
              <button key={k} type="button" role="tab" aria-selected={region === k} className={region === k ? 'is-active' : ''} onClick={() => setRegion(k)}>{l}</button>
            ))}
          </div>
        </div>
      </div>

      <div className="collection-track reveal reveal-d1" ref={track} onScroll={update}>
        {list.map((p) => <JourneyCard key={p.id} pkg={p} onOpen={onOpen} />)}
      </div>

      <div className="container carousel-bar">
        <span className="carousel-count">{pad2(index)} <span style={{ color: '#908F9C' }}>/ {pad2(list.length)}</span></span>
        <div className="carousel-progress"><div style={{ width: `${Math.max(8, progress * 100)}%` }} /></div>
        <button type="button" className="round-btn" onClick={() => step(-1)} disabled={progress <= 0.001} aria-label="Previous"><ArrowLeft size={18} /></button>
        <button type="button" className="round-btn" onClick={() => step(1)} disabled={progress >= 0.999} aria-label="Next"><ArrowRight size={18} /></button>
        <Link to={region === 'all' ? '/packages' : `/${region}`} className="lux-link">View all <ArrowRight size={15} /></Link>
      </div>
    </section>
  );
};

/* ───────────────────────── 02 · Journey Explorer ───────────────────────── */

export const ExplorerSection: React.FC<{ onOpen: Open }> = ({ onOpen }) => {
  const [region, setRegion] = useState<'domestic' | 'international'>('international');
  const dests = useMemo(() => destinationsWithPackages(region).slice(0, 8), [region]);
  const [active, setActive] = useState(0);
  useEffect(() => setActive(0), [region]);
  const d = dests[active] || dests[0];
  const pkgs = d ? packagesForDestination(d.slug).slice(0, 3) : [];

  return (
    <section className="lux-section lux-dark">
      <div className="container">
        <div className="lux-head reveal">
          <div>
            <span className="lux-eyebrow"><b>02</b> Destinations</span>
            <h2 className="lux-title">Where will you <em>wander</em> next?</h2>
          </div>
          <p className="lux-lead">Move through the list to explore each place and the journeys we run there.</p>
        </div>

        <div className="explorer reveal reveal-d1">
          <div>
            <div className="explorer-tabs" role="tablist">
              {([['international', 'Around the world'], ['domestic', 'Across India']] as const).map(([k, l]) => (
                <button key={k} type="button" role="tab" aria-selected={region === k} className={region === k ? 'is-active' : ''} onClick={() => setRegion(k)}>{l}</button>
              ))}
            </div>
            <ul className="explorer-list">
              {dests.map((x, i) => (
                <li key={x.slug}>
                  <button
                    type="button"
                    className={`explorer-item ${i === active ? 'is-active' : ''}`}
                    onMouseEnter={() => setActive(i)}
                    onFocus={() => setActive(i)}
                    onClick={() => setActive(i)}
                  >
                    <em>{pad2(i + 1)}</em>
                    <strong>{x.name}</strong>
                    <span>{x.count} {x.count === 1 ? 'journey' : 'journeys'}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="explorer-stage">
            {dests.map((x, i) => (
              <img key={x.slug} src={x.image.replace('w=700', 'w=1400')} alt="" className={i === active ? 'is-active' : ''} loading={i < 2 ? 'eager' : 'lazy'} />
            ))}
            <div className="explorer-stage-shade" />
            {d && (
              <div className="explorer-stage-body">
                <span className="explorer-stage-place">{d.place}</span>
                <h3 className="explorer-stage-name">{d.name}</h3>
                <div className="explorer-pkgs">
                  {pkgs.map((p) => (
                    <button key={p.id} type="button" className="explorer-pkg" onClick={() => onOpen(p)}>
                      <span>
                        <strong>{p.title.split(':')[0]}</strong>
                        <small>{p.durationNights} nights · {routeOf(p, 3)}</small>
                      </span>
                      <b>{priceLabel(p)}</b>
                      <ArrowUpRight size={18} />
                    </button>
                  ))}
                </div>
                <Link to={`/${region}/${d.slug}`} className="lux-btn lux-btn-glass">Explore {d.name} <ArrowRight size={16} /></Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

/* ───────────────────────── 03 · Travel by mood ───────────────────────── */

export const MoodSection: React.FC = () => {
  const [open, setOpen] = useState(0);
  return (
    <section className="lux-section lux-ivory">
      <div className="container">
        <div className="lux-head reveal">
          <div>
            <span className="lux-eyebrow"><b>03</b> Travel by mood</span>
            <h2 className="lux-title">Begin with a <em>feeling</em></h2>
          </div>
          <p className="lux-lead">Romance, family, adventure or quiet devotion — choose how you want to feel, we'll match the journey.</p>
        </div>
        <div className="mood-row reveal reveal-d1">
          {THEMES.map((t, i) => {
            const count = ALL_PACKAGES.filter((p) => p.themes?.includes(t.key)).length;
            return (
              <div
                key={t.key}
                className={`mood-panel ${open === i ? 'is-open' : ''}`}
                onMouseEnter={() => setOpen(i)}
                onClick={() => (open === i ? navigate(`/packages?theme=${t.key}`) : setOpen(i))}
                role="button"
                tabIndex={0}
                aria-expanded={open === i}
                onFocus={() => setOpen(i)}
                onKeyDown={(e) => e.key === 'Enter' && navigate(`/packages?theme=${t.key}`)}
              >
                <img src={themeImage(t.key, 1200)} alt="" loading="lazy" />
                <span className="mood-num">{pad2(i + 1)}</span>
                <span className="mood-vertical">{t.label}</span>
                <div className="mood-content">
                  <span>{count} journeys</span>
                  <h3>{t.label}</h3>
                  <p>{t.blurb}</p>
                  <span className="lux-btn lux-btn-glass" style={{ letterSpacing: 0, textTransform: 'none', fontSize: '0.92rem', color: '#fff' }}>
                    Discover <ArrowRight size={16} />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

/* ───────────────────────── 04 · Where to go in … ───────────────────────── */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export const SeasonSection: React.FC<{ onOpen: Open }> = ({ onOpen }) => {
  const thisMonth = new Date().getMonth() + 1;
  const [month, setMonth] = useState(thisMonth);

  const picks = useMemo(() => {
    const seen = new Set<string>();
    const out: HolidayPackage[] = [];
    for (const p of ALL_PACKAGES) {
      const slugs = packageSlugs(p);
      if (!slugs.some((s) => BEST_MONTHS[s]?.includes(month))) continue;
      const key = slugs[0];
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(p);
      if (out.length === 5) break;
    }
    return out;
  }, [month]);

  return (
    <section className="lux-section">
      <div className="container">
        <div className="lux-head reveal">
          <div>
            <span className="lux-eyebrow"><b>04</b> The travel calendar</span>
            <h2 className="lux-title">Where to go in <em>{MONTHS_LONG[month - 1]}</em></h2>
          </div>
          <p className="lux-lead">Every place has its perfect season. Pick your month and we'll show the journeys at their best.</p>
        </div>

        <div className="months reveal" role="tablist" aria-label="Travel month">
          {MONTHS.map((m, i) => (
            <button key={m} type="button" role="tab" aria-selected={month === i + 1} className={month === i + 1 ? 'is-active' : ''} onClick={() => setMonth(i + 1)}>
              {m}
              {thisMonth === i + 1 && <i aria-label="this month" />}
            </button>
          ))}
        </div>
        <p className="season-note reveal">{MONTH_NOTES[month - 1]}</p>

        <div className="season-grid" key={month}>
          {picks.length === 0 && <div className="season-empty">Tell us your dates — we'll suggest the perfect place.</div>}
          {picks.map((p, i) => (
            <article key={p.id} className="season-card" onClick={() => onOpen(p)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onOpen(p)} style={{ animation: `fadeIn 0.8s ${i * 0.08}s both` }}>
              <img src={p.imageUrl} alt="" loading="lazy" />
              <span className="glass-pill season-chip">Best in {MONTHS[month - 1]}</span>
              <div className="season-card-body">
                <span className="journey-card-place">{p.destinationName}</span>
                <strong>{p.title.split(':')[0]}</strong>
                <small>{p.durationNights} nights · {p.startingPrice > 0 ? `from ${priceLabel(p)}` : 'price on request'}</small>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};

/* ───────────────────────── 05 · Departures board ───────────────────────── */

const Flap: React.FC<{ text: string }> = ({ text }) => (
  <span className="flap" aria-label={text}>
    {text.split('').map((c, i) => <b key={i}>{c === ' ' ? ' ' : c}</b>)}
  </span>
);

export const DepartureBoard: React.FC = () => {
  const rows = useMemo(() => allUpcomingDepartures().slice(0, 6), []);
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(t);
  }, []);
  if (!rows.length) return null;

  return (
    <section className="lux-section lux-dark" style={{ background: 'var(--midnight)' }}>
      <div className="container">
        <div className="lux-head reveal">
          <div>
            <span className="lux-eyebrow"><b>05</b> Group journeys</span>
            <h2 className="lux-title">Now <em>boarding</em></h2>
          </div>
          <p className="lux-lead">Fixed-date small-group departures with a tour manager. Reserve your seat before the board fills up.</p>
        </div>

        <div className="board reveal reveal-d1">
          <div className="board-head">
            <span className="board-title"><Plane size={18} /> DEPARTURES</span>
            <span className="board-clock"><Clock size={13} style={{ verticalAlign: '-2px', marginRight: 6 }} />
              {now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false })} IST · {now.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }).toUpperCase()}
            </span>
          </div>
          <div className="board-cols">
            <span>Date</span><span>Journey</span><span>Length</span><span>Seats</span><span>From</span><span>Status</span>
          </div>
          {rows.map(({ pkg, slot }) => {
            const d = new Date(slot.startDate + 'T00:00:00');
            const date = `${pad2(d.getDate())} ${MONTHS[d.getMonth()].toUpperCase()}`;
            const hot = slot.remainingSeats <= 8;
            const filled = (slot.totalSeats - slot.remainingSeats) / slot.totalSeats;
            const price = slot.prices[0] ? formatPrice(slot.prices[0].amount) : 'On request';
            return (
              <button key={slot.id} type="button" className="board-row" onClick={() => navigate(`/package/${pkg.slug}#departures`)}>
                <Flap text={date} />
                <span className="board-journey">
                  <strong>{pkg.title.split(':')[0]}</strong>
                  <small>{routeOf(pkg, 3)}</small>
                </span>
                <span className="board-mono">{pkg.durationNights}N/{pkg.durationDays}D</span>
                <span className="board-seats">
                  <span className="board-mono">{pad2(slot.remainingSeats)} / {slot.totalSeats} left</span>
                  <i><span style={{ width: `${filled * 100}%` }} /></i>
                </span>
                <span className="board-mono">{price}</span>
                <span className={`board-status ${hot ? 'is-hot' : 'is-open'}`}>{hot ? 'Filling fast' : 'Open'}</span>
                <span className="board-meta-mobile board-mono" style={{ gap: 14, color: 'rgba(255,255,255,.6)', fontSize: '0.8rem' }}>
                  {pkg.durationNights}N · {pad2(slot.remainingSeats)} seats · {price}
                </span>
              </button>
            );
          })}
          <div className="board-foot">
            <p>Tap a departure to see the itinerary and reserve seats.</p>
            <Link to="/group-tours" className="lux-link">All departures <ArrowRight size={15} /></Link>
          </div>
        </div>
      </div>
    </section>
  );
};
