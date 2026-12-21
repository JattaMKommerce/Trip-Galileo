import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronLeft, ChevronRight, ArrowRight, TrainFront, Bus, Stamp,
  Heart, MessageCircle, FileCheck2, Headphones, Plus, Minus, Clock, SlidersHorizontal, X,
  Sparkles, BadgePercent, ShieldCheck, Globe2, Quote, MapPin
} from 'lucide-react';
import { PROMO } from '../../data/promo';
import { SIGHTSEEING } from '../../data/sightseeing';
import { DEFAULT_PREFS, TravelPrefs, loadPrefs, savePrefs, viewedSlugs } from '../../data/history';
import { EnquiryForm } from '../site/EnquiryForm';
import { HolidayPackage } from '../../types/travel';
import { destinationsWithPackages, allUpcomingDepartures, findDestination } from '../../data/catalog';
import { img, ImageKey, destinationImage } from '../../data/images';
import { CrmDestinationPick, CrmTestimonial, CrmFaq } from '../../services/siteContent';
import { Link, navigate } from '../../router';
import { formatPrice } from '../../utils/currency';
import { priceLabel } from '../lux/util';
import { niceTitle } from '../voyage/travelMeta';
import { useTripBoard } from '../voyage/tripBoard';
import { useSite } from '../../context/SiteContext';
import { Tab, prefillSearch } from './SuperSearch';
import { byPrice, demoDestinationPrice, shownPrice } from '../../data/demoPrices';
import { DOMESTIC_DESTINATIONS, INTERNATIONAL_DESTINATIONS } from '../../data/navDestinations';

/* ───────── building blocks ───────── */
const Rail: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => {
  const ref = useRef<HTMLDivElement>(null);
  const go = (dir: number) => ref.current?.scrollBy({ left: dir * (ref.current.clientWidth * 0.8), behavior: 'smooth' });
  return (
    <div className="mx-rail-wrap">
      <button type="button" className="mx-arrow is-l" onClick={() => go(-1)} aria-label="Scroll left"><ChevronLeft size={18} /></button>
      <div ref={ref} className={`mx-rail ${className}`}>{children}</div>
      <button type="button" className="mx-arrow is-r" onClick={() => go(1)} aria-label="Scroll right"><ChevronRight size={18} /></button>
    </div>
  );
};

const Card: React.FC<{ eyebrow?: string; title: React.ReactNode; sub?: string; right?: React.ReactNode; children: React.ReactNode; id?: string }> = ({ eyebrow, title, sub, right, children, id }) => (
  <section className="mx-card" id={id}>
    <header className="mx-head">
      <div>{eyebrow && <span className="mx-eyebrow">{eyebrow}</span>}<h2>{title}</h2>{sub && <p>{sub}</p>}</div>
      {right && <div className="mx-head-r">{right}</div>}
    </header>
    {children}
  </section>
);

const Chips: React.FC<{ value: string; options: Array<[string, string]>; onChange: (v: string) => void }> = ({ value, options, onChange }) => (
  <div className="mx-chips">
    {options.map(([k, l]) => <button key={k} type="button" className={value === k ? 'is-on' : ''} onClick={() => onChange(k)}>{l}</button>)}
  </div>
);

const ViewAll: React.FC<{ to: string; label?: string }> = ({ to, label = 'View all' }) => (
  <Link to={to} className="mx-viewall">{label} <ArrowRight size={15} /></Link>
);

/** Compact package card (travel-portal style) */
const PkgCard: React.FC<{ pkg: HolidayPackage; onOpen: (p: HolidayPackage) => void; tester?: boolean }> = ({ pkg, onOpen, tester = false }) => {
  const board = useTripBoard();
  const price = shownPrice(pkg, tester);
  const { client } = useSite();
  const saved = board.has(pkg.slug);
  return (
    <article className="mx-pkg" onClick={() => onOpen(pkg)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onOpen(pkg)}>
      <div className="mx-pkg-img">
        <img src={pkg.imageUrl} alt="" loading="lazy" />
        <span className="mx-pkg-dur"><Clock size={12} /> {pkg.durationNights}N/{pkg.durationDays}D</span>
        {pkg.sample && <span className="tg-sample-tag">Sample</span>}
        <button
          type="button" className={`mx-pkg-heart ${saved ? 'is-on' : ''}`} aria-label={saved ? 'Remove from wishlist' : 'Add to wishlist'}
          onClick={(e) => { e.stopPropagation(); const first = !saved && board.ids.length === 0; board.toggle(pkg.slug); if (first && !client) window.dispatchEvent(new CustomEvent('tg:signup-nudge')); }}
        ><Heart size={15} fill={saved ? 'currentColor' : 'none'} /></button>
      </div>
      <div className="mx-pkg-body">
        <b>{niceTitle(pkg.title)}</b>
        <small>{pkg.destinationName}</small>
        <span className="mx-pkg-price">{pkg.startingPrice > 0 ? <>from <em>{priceLabel(pkg)}</em><i>/person</i></> : price.demo ? <>from <em>{formatPrice(price.amount)}</em><i>/person</i> <span className="mx-demo">Sample price</span></> : <em className="is-muted">Price on request</em>}</span>
      </div>
    </article>
  );
};

/* ───────── data that is not inventory (just common routes and places) ───────── */
const FLIGHT_ROUTES: Array<[string, string, string, string, ImageKey]> = [
  ['BLR', 'DEL', 'Bengaluru', 'New Delhi', 'delhi'], ['BOM', 'GOI', 'Mumbai', 'Goa', 'goa'], ['DEL', 'SXR', 'New Delhi', 'Srinagar', 'kashmir'],
  ['BLR', 'GOI', 'Bengaluru', 'Goa', 'goa2'], ['DEL', 'BOM', 'New Delhi', 'Mumbai', 'rajasthan'], ['MAA', 'DEL', 'Chennai', 'New Delhi', 'agra'],
  ['BOM', 'DXB', 'Mumbai', 'Dubai', 'dubai'], ['DEL', 'BKK', 'New Delhi', 'Bangkok', 'bangkok'], ['BLR', 'SIN', 'Bengaluru', 'Singapore', 'singapore'],
  ['DEL', 'DPS', 'New Delhi', 'Bali', 'bali'], ['BOM', 'MLE', 'Mumbai', 'Maldives', 'maldives']
];
const HOTEL_CITIES: Array<[string, string, ImageKey]> = [
  ['Goa', 'Beach resorts & villas', 'goa'], ['Dubai', 'City & desert stays', 'dubai'], ['Jaipur', 'Heritage palaces', 'jaipur'],
  ['Manali', 'Mountain retreats', 'manali'], ['Bali', 'Pool villas', 'bali'], ['Kerala', 'Houseboats & spa resorts', 'keralaHouseboat'],
  ['Singapore', 'City hotels', 'singapore'], ['Srinagar', 'Houseboats on Dal Lake', 'kashmir'], ['Maldives', 'Overwater villas', 'maldives2']
];
const CAB_KINDS: Array<[string, string, ImageKey, string]> = [
  ['Airport transfers', 'Pickup when you land, drop for your flight', 'planeTakeoff', 'airport'],
  ['City rides', 'Point to point anywhere in town', 'delhi', 'point'],
  ['Outstation trips', 'One way or round trip, with a driver', 'himalaya', 'outstation'],
  ['Car with driver', 'Sightseeing by the hour (8 or 12 hours)', 'jaipur', 'local']
];
const GROUP_KINDS: Array<[string, string, ImageKey, string]> = [
  ['Friends & college trips', 'One plan, one price, everyone sorted', 'friends', '/enquiry?who=group'],
  ['Family get-togethers', 'Rooms, transfers and days that suit all ages', 'family', '/enquiry?who=group'],
  ['Corporate & MICE', 'Offsites, conferences and incentive trips', 'mice', '/corporate-mice'],
  ['Fixed-date group tours', 'Join a group on set dates', 'conference', '/group-tours']
];
const TRAIN_ROUTES: Array<[string, string]> = [['New Delhi', 'Mumbai'], ['Bengaluru', 'Chennai'], ['Mumbai', 'Goa'], ['New Delhi', 'Jaipur'], ['Kolkata', 'New Delhi'], ['Hyderabad', 'Bengaluru'], ['New Delhi', 'Varanasi'], ['Pune', 'Mumbai']];
const BUS_ROUTES: Array<[string, string]> = [['Bengaluru', 'Goa'], ['Mumbai', 'Pune'], ['Bengaluru', 'Hyderabad'], ['New Delhi', 'Manali'], ['Chennai', 'Bengaluru'], ['New Delhi', 'Jaipur'], ['Bengaluru', 'Coorg'], ['Mumbai', 'Goa']];

type Segment = 'all' | 'popular' | 'luxury' | 'honeymoon' | 'new';
const SEGMENTS: Array<[Segment, string]> = [['all', 'All packages'], ['popular', 'Most popular'], ['luxury', 'Luxury'], ['honeymoon', 'Honeymoon'], ['new', 'New']];
const initials = (n: string) => n.replace(/[^\p{L}\s.]/gu, ' ').split(/[\s.]+/).filter(Boolean).slice(0, 2).map((x) => x[0].toUpperCase()).join('');

/* ───────── personalised: budget, interests, who's going and travel history ───────── */
const LIKES: Array<[string, string]> = [['beach', 'Beaches'], ['hills', 'Mountains'], ['honeymoon', 'Romance'], ['family', 'Family fun'], ['adventure', 'Adventure'], ['spiritual', 'Culture & temples'], ['luxury', 'Luxury']];
const WHO: Array<[TravelPrefs['who'], string]> = [['any', 'Anyone'], ['solo', 'Solo'], ['couple', 'Couple'], ['family', 'Family'], ['group', 'Friends / group']];
const BUDGET: Array<[TravelPrefs['budget'], string]> = [['any', 'Any budget'], ['u25', 'Under ₹25k'], ['25to75', '₹25k–75k'], ['o75', '₹75k+']];

const ForYou: React.FC<{ packages: HolidayPackage[]; onOpen: (p: HolidayPackage) => void }> = ({ packages, onOpen }) => {
  const [prefs, setPrefsState] = useState<TravelPrefs>(() => (typeof window === 'undefined' ? DEFAULT_PREFS : loadPrefs()));
  const board = useTripBoard();
  const setPrefs = (p: TravelPrefs) => { setPrefsState(p); savePrefs(p); };
  const history = useMemo(() => {
    const slugs = [...viewedSlugs(), ...board.ids];
    const seen = packages.filter((p) => slugs.includes(p.slug));
    return { slugs, dests: new Set(seen.flatMap((p) => p.destinationSlugs || [p.destinationId])), regions: seen.map((p) => p.region), last: seen[0] };
  }, [packages, board.ids]);
  const picks = useMemo(() => {
    const domestic = history.regions.filter((r) => r === 'domestic').length;
    const likesRegion = history.regions.length ? (domestic * 2 >= history.regions.length ? 'domestic' : 'international') : '';
    return packages.map((p, i) => {
      const price = shownPrice(p, true).amount;
      const themes = p.themes || [];
      let score = 0;
      if (prefs.budget === 'u25') score += price > 0 && price <= 25000 ? 4 : price <= 40000 ? 1 : -4;
      if (prefs.budget === '25to75') score += price > 25000 && price <= 75000 ? 4 : -2;
      if (prefs.budget === 'o75') score += price > 75000 ? 4 : -1;
      prefs.likes.forEach((l) => { if (themes.includes(l)) score += 3; });
      if (prefs.who === 'couple' && themes.includes('honeymoon')) score += 3;
      if (prefs.who === 'family' && (themes.includes('family') || p.durationDays <= 7)) score += 2;
      if (prefs.who === 'group' && (p.gitSlots || []).length) score += 3;
      if (prefs.who === 'solo' && (themes.includes('adventure') || price <= 30000)) score += 2;
      if ((p.destinationSlugs || [p.destinationId]).some((d) => history.dests.has(d))) score += 3;
      if (likesRegion && p.region === likesRegion) score += 1;
      if (history.slugs.includes(p.slug)) score -= 6; // already seen: show something new
      return { p, score, i };
    }).sort((a, b) => b.score - a.score || a.i - b.i).slice(0, 10).map((x) => x.p);
  }, [packages, prefs, history]);
  const toggleLike = (k: string) => setPrefs({ ...prefs, likes: prefs.likes.includes(k) ? prefs.likes.filter((x) => x !== k) : [...prefs.likes, k] });
  const summary = [BUDGET.find((b) => b[0] === prefs.budget)?.[1], WHO.find((w) => w[0] === prefs.who)?.[1], ...prefs.likes.map((l) => LIKES.find((x) => x[0] === l)?.[1])].filter(Boolean).join(', ');

  return (
    <section className="mx-card mx-foryou" id="for-you">
      <div className="mx-foryou-main">
        <header className="mx-head">
          <div><span className="mx-eyebrow">Personalised</span><h2>Recommended for you</h2><p>{history.last ? `Based on your choices and trips like ${niceTitle(history.last.title)}.` : 'Tell us what you like: picks change as you choose.'}</p></div>
        </header>
        <div className="mx-prefs">
          <div><span>Budget / person</span><Chips value={prefs.budget} onChange={(v) => setPrefs({ ...prefs, budget: v as TravelPrefs['budget'] })} options={BUDGET} /></div>
          <div><span>Who's going</span><Chips value={prefs.who} onChange={(v) => setPrefs({ ...prefs, who: v as TravelPrefs['who'] })} options={WHO} /></div>
          <div><span>You love</span><div className="mx-likes">{LIKES.map(([k, l]) => <button key={k} type="button" className={prefs.likes.includes(k) ? 'is-on' : ''} aria-pressed={prefs.likes.includes(k)} onClick={() => toggleLike(k)}>{l}</button>)}</div></div>
        </div>
        <Rail>{picks.map((p) => <PkgCard key={p.id} pkg={p} onOpen={onOpen} tester />)}</Rail>
      </div>
      <div className="mx-foryou-form">
        <EnquiryForm
          source="general"
          idPrefix="fy"
          title="Get a personal plan"
          subtitle="A travel expert builds a trip around you, usually the same day."
          fields={['destination', 'date', 'travellers', 'notes']}
          appendNotes={summary ? `Preferences: ${summary}` : ''}
          submitLabel="Get my plan"
        />
      </div>
    </section>
  );
};

/* ───────── main ───────── */
interface Props {
  tab: Tab;
  packages: HolidayPackage[];
  onOpen: (p: HolidayPackage) => void;
  picks: CrmDestinationPick[];
  testimonials: CrmTestimonial[];
  faqs: CrmFaq[];
}

export const ExploreBelow: React.FC<Props> = ({ tab, packages, onOpen, picks, testimonials, faqs }) => {
  const [pkgRegion, setPkgRegion] = useState('all');
  const [seg, setSeg] = useState<Segment>('all');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [fDur, setFDur] = useState('any');
  const [fBudget, setFBudget] = useState('any');
  const [destRegion, setDestRegion] = useState<'international' | 'domestic'>('international');
  const [faqOpen, setFaqOpen] = useState(0);

  // every visitor: sample prices on unpriced trips (labelled), every destination, cheapest first (owner's choice 2026-12-22)
  const tester = true;
  const pkgList = useMemo(() => {
    const perDest = new Map<string, number>();
    packages.forEach((p) => perDest.set(p.destinationId, (perDest.get(p.destinationId) || 0) + 1));
    const list = packages.filter((p) => {
      if (pkgRegion !== 'all' && p.region !== pkgRegion) return false;
      const n = p.durationDays;
      if (fDur === 'short' && n > 4) return false;
      if (fDur === 'week' && (n < 5 || n > 7)) return false;
      if (fDur === 'long' && n < 8) return false;
      const price = shownPrice(p, tester).amount;
      if (fBudget === 'u25' && !(price > 0 && price <= 25000)) return false;
      if (fBudget === '25to75' && !(price > 25000 && price <= 75000)) return false;
      if (fBudget === 'o75' && !(price > 75000)) return false;
      if (seg === 'honeymoon') return (p.themes || []).includes('honeymoon');
      if (seg === 'luxury') return (p.themes || []).includes('luxury') || price >= 90000;
      return true;
    }).map((p, i) => ({ p, i, price: shownPrice(p, tester).amount, id: Number(String(p.id).replace(/\D/g, '')) || 0 }));
    if (seg === 'new') list.sort((a, b) => b.id - a.id);
    else if (seg === 'popular') list.sort((a, b) => (Number(!!a.p.sample) - Number(!!b.p.sample)) || ((perDest.get(b.p.destinationId) || 0) - (perDest.get(a.p.destinationId) || 0)) || byPrice(a.price, b.price));
    else list.sort((a, b) => byPrice(a.price, b.price) || a.i - b.i);
    return list.map((x) => x.p).slice(0, 16);
  }, [packages, pkgRegion, tester, seg, fDur, fBudget]);
  const activeFilters = (fDur !== 'any' ? 1 : 0) + (fBudget !== 'any' ? 1 : 0) + (pkgRegion !== 'all' ? 1 : 0);
  const honeymoon = useMemo(() => packages.filter((p) => (p.themes || []).includes('honeymoon'))
    .map((p, i) => ({ p, i, price: shownPrice(p, tester).amount }))
    .sort((a, b) => byPrice(a.price, b.price) || a.i - b.i).map((x) => x.p).slice(0, 12), [packages, tester]);
  const departures = useMemo(() => allUpcomingDepartures().slice(0, 10), []);
  const dests = useMemo(() => {
    const stats = new Map(destinationsWithPackages(destRegion).map((d) => [d.slug, d]));
    const out: Array<{ slug: string; name: string; image: string; count: number; from: number; demo?: boolean }> = [];
    const seen = new Set<string>();
    [...picks].sort((a, b) => a.order - b.order).forEach((p) => {
      const info = findDestination(p.slug);
      if (!info || info.region !== destRegion || seen.has(p.slug)) return;
      seen.add(p.slug);
      const st = stats.get(p.slug);
      out.push({ slug: p.slug, name: p.title || info.name, image: p.image || destinationImage(p.slug, 600), count: st?.count || 0, from: st?.from ?? Infinity });
    });
    stats.forEach((d) => { if (!seen.has(d.slug)) out.push({ slug: d.slug, name: d.name, image: destinationImage(d.slug, 600), count: d.count, from: d.from }); });
    if (tester) {
      // every destination we cover, priced (demo price where the CRM has none)
      const all = destRegion === 'domestic' ? DOMESTIC_DESTINATIONS.map((d) => ({ slug: d.slug, name: d.state })) : INTERNATIONAL_DESTINATIONS.map((d) => ({ slug: d.slug, name: d.country }));
      all.forEach((d) => { if (!seen.has(d.slug) && !stats.has(d.slug)) out.push({ slug: d.slug, name: d.name, image: destinationImage(d.slug, 600), count: 0, from: Infinity }); });
      out.forEach((d) => { if (!isFinite(d.from) || !(d.from > 0)) { d.from = demoDestinationPrice(d.slug, destRegion); d.demo = true; } });
    }
    const sorted = out.map((d, i) => ({ d, i })).sort((a, b) => byPrice(isFinite(a.d.from) ? a.d.from : 0, isFinite(b.d.from) ? b.d.from : 0) || a.i - b.i).map((x) => x.d);
    return tester ? sorted : sorted.slice(0, 14);
  }, [destRegion, picks, tester]);

  /* the block that follows the selected search tab */
  const tabBlock = (() => {
    if (tab === 'flights') return (
      <Card eyebrow="Flights" title="Popular flight routes" sub="Tap a route to fill the search. Our team shares the best options for your dates.">
        <Rail>
          {FLIGHT_ROUTES.map(([f, t, fc, tc, im]) => (
            <button key={f + t} type="button" className="mx-route" onClick={() => prefillSearch({ tab: 'flights', from: f, to: t })}>
              <img src={img(im, 300)} alt="" loading="lazy" />
              <span><b>{fc} → {tc}</b><small>{f} – {t}</small></span>
            </button>
          ))}
        </Rail>
      </Card>
    );
    if (tab === 'hotels') return (
      <Card eyebrow="Hotels" title="Popular hotel destinations" sub="Choose a city to start your hotel request.">
        <Rail>
          {HOTEL_CITIES.map(([c, d, im]) => (
            <button key={c} type="button" className="mx-tile" onClick={() => prefillSearch({ tab: 'hotels', city: c })}>
              <img src={img(im, 500)} alt="" loading="lazy" />
              <span><b>{c}</b><small>{d}</small></span>
            </button>
          ))}
        </Rail>
      </Card>
    );
    if (tab === 'trains' || tab === 'buses') {
      const list = tab === 'trains' ? TRAIN_ROUTES : BUS_ROUTES;
      const Icon = tab === 'trains' ? TrainFront : Bus;
      return (
        <Card eyebrow={tab === 'trains' ? 'Trains' : 'Buses'} title={`Popular ${tab === 'trains' ? 'train' : 'bus'} routes`} sub="Tap a route to fill the search.">
          <div className="mx-routes">
            {list.map(([f, t]) => (
              <button key={f + t} type="button" onClick={() => prefillSearch({ tab, from: f, to: t })}>
                <Icon size={16} /><span>{f}</span><ArrowRight size={14} /><span>{t}</span>
              </button>
            ))}
          </div>
        </Card>
      );
    }
    if (tab === 'visa') return (
      <Card eyebrow="Visa" title="Visa help" sub="Tell us the country and your dates. Our visa team calls you back and helps you apply.">
        <div className="mx-empty">
          <button type="button" className="bz-btn is-primary" onClick={() => navigate('/visa')}>Get visa help <ArrowRight size={16} /></button>
        </div>
      </Card>
    );
    if (tab === 'groups') return (
      <Card eyebrow="Fixed dates" title="Group departures" sub="Fixed-date trips with live seat counts." right={<ViewAll to="/group-tours" />}>
        {departures.length ? (
          <Rail>
            {departures.map(({ pkg, slot }) => {
              const d = new Date(slot.startDate + 'T00:00:00');
              return (
                <Link key={slot.id} to={`/package/${pkg.slug}#departures`} className="mx-dep">
                  <img src={pkg.imageUrl} alt="" loading="lazy" />
                  <span className="mx-dep-date"><b>{d.getDate()}</b>{d.toLocaleDateString('en-IN', { month: 'short' })}</span>
                  <span className="mx-dep-b"><b>{niceTitle(pkg.title)}</b><small>{slot.remainingSeats} of {slot.totalSeats} seats left</small><em>{slot.prices[0] ? formatPrice(slot.prices[0].amount) : 'On request'}</em></span>
                </Link>
              );
            })}
          </Rail>
        ) : (
          <div className="mx-empty">
            <p>No fixed-date departures are open right now. We plan private group trips for families, friends and teams.</p>
            <button type="button" className="bz-btn is-primary" onClick={() => navigate('/enquiry?who=group')}>Get a group quote <ArrowRight size={16} /></button>
          </div>
        )}
      </Card>
    );
    return null; // holidays: the packages card below becomes the main block
  })();

  const why = [
    { icon: Headphones, t: 'Real travel experts', d: 'A real person plans, checks and looks after every trip, before and during travel.' },
    { icon: Globe2, t: 'India and the world', d: 'Holidays, hotels, cabs, flights and sightseeing across India and abroad, in one place.' },
    { icon: Sparkles, t: 'Your trip, your way', d: 'Pick a ready package or make your own with our AI trip designer.' },
    { icon: MessageCircle, t: 'Quotes on WhatsApp', d: 'Get your quote on WhatsApp and approve or change it with one reply.' },
    { icon: BadgePercent, t: `${PROMO.short}`, d: `New here? Use code ${PROMO.code} on your first holiday, hotel or cab.` },
    { icon: Stamp, t: 'Visa help', d: 'Our visa team guides your documents and application.' },
    { icon: FileCheck2, t: 'Everything in My Account', d: 'Enquiries, quotes, vouchers, tickets and receipts, always with you.' },
    { icon: ShieldCheck, t: 'Clear before you pay', d: 'Day-by-day plan, inclusions and policies written down before you confirm.' }
  ];

  return (
    <div className="mx">
      <div className="container mx-stack">
        {tabBlock}

        <Card
          id="packages-section"
          eyebrow="Holidays"
          title="Holiday packages"
          sub="Handpicked trips, planned day by day."
          right={<ViewAll to={seg === 'honeymoon' ? '/packages?theme=honeymoon' : seg === 'luxury' ? '/packages?theme=luxury' : pkgRegion === 'all' ? '/packages' : `/${pkgRegion}`} />}
        >
          <div className="mx-segbar">
            <div className="mx-segs" role="tablist" aria-label="Package type">
              {SEGMENTS.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={seg === k} className={seg === k ? 'is-on' : ''} onClick={() => setSeg(k)}>{l}</button>)}
            </div>
            <button type="button" className={`mx-filter-btn ${filtersOpen || activeFilters ? 'is-on' : ''}`} onClick={() => setFiltersOpen(!filtersOpen)} aria-expanded={filtersOpen}>
              <SlidersHorizontal size={15} /> Filters{activeFilters ? ` (${activeFilters})` : ''}
            </button>
          </div>
          {filtersOpen && (
            <div className="mx-filters">
              <div><span>Where</span><Chips value={pkgRegion} onChange={setPkgRegion} options={[['all', 'Everywhere'], ['domestic', 'India'], ['international', 'International']]} /></div>
              <div><span>Length</span><Chips value={fDur} onChange={setFDur} options={[['any', 'Any'], ['short', 'Up to 4 days'], ['week', '5–7 days'], ['long', '8+ days']]} /></div>
              <div><span>Budget / person</span><Chips value={fBudget} onChange={setFBudget} options={[['any', 'Any'], ['u25', 'Under ₹25k'], ['25to75', '₹25k–75k'], ['o75', '₹75k+']]} /></div>
              {activeFilters > 0 && <button type="button" className="mx-filter-clear" onClick={() => { setPkgRegion('all'); setFDur('any'); setFBudget('any'); }}><X size={14} /> Clear filters</button>}
            </div>
          )}
          {pkgList.length ? <Rail>{pkgList.map((p) => <PkgCard key={p.id} pkg={p} onOpen={onOpen} tester={tester} />)}</Rail> : <div className="mx-empty"><p>No packages match these filters.</p><button type="button" className="bz-btn is-primary" onClick={() => navigate('/make-your-own-package')}><Sparkles size={16} /> Make your own package</button></div>}
        </Card>

        <section className="mx-ai">
          <div className="mx-ai-copy">
            <span className="mx-eyebrow is-light"><Sparkles size={13} /> New · AI trip designer</span>
            <h2>Make your own package</h2>
            <p>Any place in the world, your days, your budget. Type it or just speak in your own language: our AI builds a day-by-day package, fits it to your budget, and our experts make it real.</p>
            <button type="button" className="bz-btn is-primary" onClick={() => navigate('/make-your-own-package')}>Create my package <ArrowRight size={16} /></button>
          </div>
          <ol className="mx-ai-steps">
            <li><b>1</b><span>Tell us where, when and who</span></li>
            <li><b>2</b><span>AI designs it day by day</span></li>
            <li><b>3</b><span>Experts confirm hotels and price</span></li>
          </ol>
        </section>

        {packages.length > 0 && <ForYou packages={packages} onOpen={onOpen} />}

        {honeymoon.length > 0 && (
          <Card
            id="honeymoon-section"
            eyebrow="Honeymoon"
            title="Honeymoon packages"
            sub="Water villas, houseboats, cave suites and candlelight dinners for two."
            right={<ViewAll to="/packages?theme=honeymoon" />}
          >
            <Rail>{honeymoon.map((p) => <PkgCard key={p.id} pkg={p} onOpen={onOpen} tester={tester} />)}</Rail>
          </Card>
        )}

        <Card
          eyebrow="Places"
          title="Top destinations"
          right={<><Chips value={destRegion} onChange={(v) => setDestRegion(v as typeof destRegion)} options={[['international', 'International'], ['domestic', 'India']]} /><ViewAll to={`/${destRegion}`} /></>}
        >
          <Rail>
            {dests.map((d) => (
              <Link key={d.slug} to={`/${destRegion}/${d.slug}`} className="mx-dest">
                <img src={d.image} alt="" loading="lazy" onError={(e) => { const fb = destinationImage(d.slug, 600); if (e.currentTarget.src !== fb) e.currentTarget.src = fb; }} />
                <span><b>{d.name}</b><small>{d.demo ? `${d.count > 0 ? `${d.count} ${d.count === 1 ? 'package' : 'packages'} · ` : ''}from ${formatPrice(d.from)} · sample price` : d.count > 0 ? `${d.count} ${d.count === 1 ? 'package' : 'packages'}${isFinite(d.from) && d.from > 0 ? ` · from ${formatPrice(d.from)}` : ''}` : 'Plan a trip'}</small></span>
              </Link>
            ))}
          </Rail>
        </Card>

        {/* every other way to book, always on the page (the selected tab's own block is at the top) */}
        {tab !== 'hotels' && (
          <Card eyebrow="Stays" title="Hotels & stays" sub="Beach resorts, houseboats, heritage palaces and city hotels." right={<ViewAll to="/hotels" />}>
            <Rail>
              {HOTEL_CITIES.map(([c, d, im]) => (
                <Link key={c} to={`/hotels?city=${encodeURIComponent(c)}`} className="mx-tile">
                  <img src={img(im, 500)} alt="" loading="lazy" />
                  <span><b>{c}</b><small>{d}</small></span>
                </Link>
              ))}
            </Rail>
          </Card>
        )}

        <Card eyebrow="Cabs" title="Cabs & transfers" sub="Airport pickups, city rides, outstation trips and a car with driver." right={<ViewAll to="/cabs" />}>
          <Rail>
            {CAB_KINDS.map(([t, d, im, type]) => (
              <Link key={t} to={`/cabs?type=${type}`} className="mx-tile">
                <img src={img(im, 500)} alt="" loading="lazy" />
                <span><b>{t}</b><small>{d}</small></span>
              </Link>
            ))}
          </Rail>
        </Card>

        <Card eyebrow="Things to do" title="Sightseeing & activities" sub="Tours, tickets and experiences: add them to any trip or book on their own." right={<ViewAll to="/sightseeing" />}>
          <Rail>
            {SIGHTSEEING.slice(0, 12).map((a) => (
              <Link key={a.id} to={`/sightseeing?city=${encodeURIComponent(a.city)}#${a.id}`} className="mx-act">
                <div className="mx-act-img"><img src={img(a.image, 500)} alt="" loading="lazy" /><span className="mx-pkg-dur"><Clock size={12} /> {a.duration}</span></div>
                <span className="mx-act-b"><b>{a.title}</b><small><MapPin size={12} /> {a.city}</small><em>from {formatPrice(a.from)} <i>· sample price</i></em></span>
              </Link>
            ))}
          </Rail>
        </Card>

        {tab !== 'groups' && departures.length === 0 && (
          <Card eyebrow="Travel together" title="Group tours" sub="Friends, families and teams: we plan the whole group trip." right={<ViewAll to="/group-tours" />}>
            <Rail>
              {GROUP_KINDS.map(([t, d, im, to]) => (
                <Link key={t} to={to} className="mx-tile">
                  <img src={img(im, 500)} alt="" loading="lazy" />
                  <span><b>{t}</b><small>{d}</small></span>
                </Link>
              ))}
            </Rail>
          </Card>
        )}

        {tab !== 'flights' && (
          <Card eyebrow="Flights" title="Popular flight routes" sub="Tap a route to fill the search. Our team shares the best options for your dates.">
            <Rail>
              {FLIGHT_ROUTES.map(([f, t, fc, tc, im]) => (
                <button key={f + t} type="button" className="mx-route" onClick={() => prefillSearch({ tab: 'flights', from: f, to: t })}>
                  <img src={img(im, 300)} alt="" loading="lazy" />
                  <span><b>{fc} → {tc}</b><small>{f} – {t}</small></span>
                </button>
              ))}
            </Rail>
          </Card>
        )}

        {tab !== 'groups' && departures.length > 0 && (
          <Card eyebrow="Travel together" title="Upcoming group departures" right={<ViewAll to="/group-tours" />}>
            <Rail>
              {departures.map(({ pkg, slot }) => {
                const d = new Date(slot.startDate + 'T00:00:00');
                return (
                  <Link key={slot.id} to={`/package/${pkg.slug}#departures`} className="mx-dep">
                    <img src={pkg.imageUrl} alt="" loading="lazy" />
                    <span className="mx-dep-date"><b>{d.getDate()}</b>{d.toLocaleDateString('en-IN', { month: 'short' })}</span>
                    <span className="mx-dep-b"><b>{niceTitle(pkg.title)}</b><small>{slot.remainingSeats} of {slot.totalSeats} seats left</small><em>{slot.prices[0] ? formatPrice(slot.prices[0].amount) : 'On request'}</em></span>
                  </Link>
                );
              })}
            </Rail>
          </Card>
        )}

        <section className="mx-whyx" aria-labelledby="why-title">
          <header>
            <span className="mx-eyebrow">Why TripGalileo</span>
            <h2 id="why-title">One team for your whole trip, from first idea to flying home</h2>
          </header>
          <div className="mx-whyx-grid">
            {why.map(({ icon: I, t, d }) => (
              <div key={t} className="mx-whyx-item"><span className="mx-whyx-ic"><I size={24} /></span><b>{t}</b><p>{d}</p></div>
            ))}
          </div>
        </section>

        {testimonials.length > 0 && (
          <section className="mx-reviews" aria-labelledby="reviews-title">
            <div className="mx-reviews-lead">
              <span className="mx-eyebrow is-light">Traveller stories</span>
              <h2 id="reviews-title">Trips people remember.<br />Plans they never had to worry about.</h2>
              <p>Real words from travellers who went with us, to {[...new Set(testimonials.map((t) => t.trip).filter(Boolean))].slice(0, 4).join(', ')} and beyond.</p>
            </div>
            <figure className="mx-review-hero">
              <Quote size={40} className="mx-review-q" />
              <blockquote>{testimonials[0].quote}</blockquote>
              <figcaption><span className="mx-avatar">{initials(testimonials[0].name)}</span><span><b>{testimonials[0].name}</b>{testimonials[0].trip && <small>Travelled to {testimonials[0].trip}</small>}</span></figcaption>
            </figure>
            {testimonials.length > 1 && (
              <div className="mx-review-list">
                {testimonials.slice(1, 7).map((t) => (
                  <figure key={t.id} className="mx-review">
                    <blockquote>“{t.quote}”</blockquote>
                    <figcaption><span className="mx-avatar is-sm">{initials(t.name)}</span><span><b>{t.name}</b>{t.trip && <small>{t.trip}</small>}</span></figcaption>
                  </figure>
                ))}
              </div>
            )}
          </section>
        )}

        {faqs.length > 0 && (
          <Card eyebrow="Good to know" title="Frequently asked questions" right={<ViewAll to="/contact" label="Ask us" />}>
            <ul className="mx-faq">
              {faqs.slice(0, 8).map((q, i) => (
                <li key={i} className={faqOpen === i ? 'is-open' : ''}>
                  <button type="button" onClick={() => setFaqOpen(faqOpen === i ? -1 : i)} aria-expanded={faqOpen === i}><span>{q.q}</span>{faqOpen === i ? <Minus size={16} /> : <Plus size={16} />}</button>
                  <div className="mx-faq-a"><div><p>{q.a}</p></div></div>
                </li>
              ))}
            </ul>
          </Card>
        )}

        <section className="mx-cta">
          <div><b>Can’t find what you’re looking for?</b><small>Tell us your idea. Our team plans it and sends you a clear quote.</small></div>
          <button type="button" className="bz-btn is-primary" onClick={() => navigate('/make-your-own-package')}><Sparkles size={16} /> Make your own package</button>
        </section>
      </div>
    </div>
  );
};
