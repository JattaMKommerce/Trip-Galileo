import React, { useEffect, useMemo, useState } from 'react';
import { rememberViewed } from '../data/history';
import { recordRecent } from '../services/recent';
import { PROMO } from '../data/promo';
import {
  CalendarDays, MapPin, Hotel, Utensils, Check, X, MessageCircle, PhoneCall,
  ShieldCheck, Clock, Users, Minus, Plus, Star, ArrowRight, Heart, Car, Plane, Map as MapIcon, Tag
} from 'lucide-react';
import { useTripBoard, openTripBoard } from '../components/voyage/tripBoard';
import { PageHero } from '../components/site/PageHero';
import { PackageGrid, SectionHeader } from '../components/site/ui';
import { GitSlotCalculator, SoloDate, slotPrices } from '../components/packages/GitSlotCalculator';
import { RangeField } from '../components/explore/SuperSearch';
import { useSite } from '../context/SiteContext';
import { navigate, usePageTitle } from '../router';
import { ALL_PACKAGES, getPackage, packageSlugs, upcomingSlots, THEMES, findDestination, updatePackage } from '../data/catalog';
import { CrmPackage, fetchCrmPackageDetail } from '../services/crm';
import { MARKETPLACE_LIVE } from '../services/marketplace';
import { HolidayPackage } from '../types/travel';
import { formatPrice } from '../utils/currency';
import { useHolidayFacts, factsFor, placesOf, readGuests } from '../components/holidays/holidayData';
import { PriceLockForm, useLockHours } from '../components/holidays/PriceLock';
import { COUNTRY_FACTS } from '../components/holidays/travelInfo';
import { holidayPrice } from '../services/crm';
import { useRate } from '../utils/currency';
import { ChevronLeft, ChevronRight, Lock, Globe2, Stamp, BookUser, Coins, Images } from 'lucide-react';
import '../styles/holidays.css';
import { TripBuilder, type TripChanges } from '../components/holidays/TripBuilder';
import { generateWhatsAppLink, createPackageWhatsAppMessage } from '../utils/whatsapp';
import { NotFoundPage } from './NotFoundPage';
import { vibeOf } from '../utils/vibe';

const SECTIONS = [
  { id: 'overview', label: 'Overview' },
  { id: 'itinerary', label: 'Itinerary' },
  { id: 'inclusions', label: 'Inclusions' },
  { id: 'travel', label: 'Travel info' },
  { id: 'departures', label: 'Group Dates' },
  { id: 'policies', label: 'Policies' }
];

const Stepper: React.FC<{ label: string; hint: string; value: number; min: number; max: number; onChange: (n: number) => void }> = ({ label, hint, value, min, max, onChange }) => (
  <div className="stepper">
    <div>
      <strong>{label}</strong>
      <span>{hint}</span>
    </div>
    <div className="stepper-controls">
      <button type="button" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label={`Fewer ${label}`}><Minus size={14} /></button>
      <span aria-live="polite">{value}</span>
      <button type="button" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label={`More ${label}`}><Plus size={14} /></button>
    </div>
  </div>
);

export const PackageDetailPage: React.FC<{ slug: string }> = ({ slug }) => {
  const { tenant, openLead, catalogStatus, client } = useSite();
  const board = useTripBoard();
  const summary = getPackage(slug);
  const [detail, setDetail] = useState<HolidayPackage | null>(null);
  const [detailState, setDetailState] = useState<'idle' | 'loading' | 'error'>('idle');
  const pkg = detail || summary;
  // the visitor's trip from the results page (?date=&adults=&children=&rooms=&from=&lock=1)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const q0 = useMemo(() => new URLSearchParams(window.location.search), [slug]);
  const g0 = readGuests(q0);
  const { facts } = useHolidayFacts();
  const f = pkg ? factsFor(pkg, facts) : undefined;
  const [option, setOption] = useState(q0.get('opt') || '');
  const [lockOpen, setLockOpen] = useState(q0.get('lock') === '1');
  const [shot, setShot] = useState(-1);
  const lockHours = useLockHours();
  const countries = pkg && pkg.region === 'international' ? placesOf(pkg) : [];
  const localCur = COUNTRY_FACTS[countries[0]?.slug || '']?.currency || 'INR';
  const rate = useRate(localCur);

  // CRM packages arrive as summaries; load days, hotels, terms and group dates when the page opens.
  useEffect(() => {
    setDetail(null);
    const s = summary as CrmPackage | undefined;
    if (!s || !s.crmId || s.detailLoaded) return;
    let cancelled = false;
    setDetailState('loading');
    fetchCrmPackageDetail(s)
      .then((full) => {
        if (cancelled) return;
        updatePackage(full);
        setDetail(full);
        setDetailState('idle');
      })
      .catch(() => !cancelled && setDetailState('error'));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  const [travelDate, setTravelDate] = useState(q0.get('date') || '');
  const [adults, setAdults] = useState(g0.adults);
  const [children, setChildren] = useState(g0.children);
  const [activeSection, setActiveSection] = useState('overview');
  const [changes, setChanges] = useState<TripChanges>({ lines: [], addOns: 0, count: 0 });

  useEffect(() => {
    if (!pkg?.slug) return;
    rememberViewed(pkg.slug);
    recordRecent({ key: `package:${pkg.slug}`, kind: 'package', title: pkg.title.replace(/\s*\(Sample\)\s*$/i, ''), sub: `${pkg.durationNights}N/${pkg.durationDays}D${pkg.destinationName ? ` · ${pkg.destinationName}` : ''}`, to: `/package/${pkg.slug}`, image: pkg.imageUrl || undefined });
  }, [pkg?.slug]); // eslint-disable-line react-hooks/exhaustive-deps
  usePageTitle(pkg ? `${pkg.title} – ${pkg.durationNights}N/${pkg.durationDays}D${pkg.startingPrice > 0 ? ` from ${formatPrice(pkg.startingPrice)}` : ''} | ${tenant.agencyName}` : 'Package not found', pkg?.overview);

  useEffect(() => {
    setTravelDate(q0.get('date') || '');
    setAdults(g0.adults);
    setChildren(g0.children);
    setOption(q0.get('opt') || '');
    setLockOpen(q0.get('lock') === '1');
  }, [slug]);

  // Deep-link to #departures etc.
  useEffect(() => {
    if (!window.location.hash) return;
    const t = setTimeout(() => document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ behavior: 'smooth' }), 150);
    return () => clearTimeout(t);
  }, [slug]);

  // Highlight the sub-nav item for the section in view.
  useEffect(() => {
    const els = SECTIONS.map((s) => document.getElementById(s.id)).filter(Boolean) as HTMLElement[];
    if (!els.length) return;
    const obs = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActiveSection(e.target.id)),
      { rootMargin: '-140px 0px -60% 0px' }
    );
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, [slug]);

  const similar = useMemo(() => {
    if (!pkg) return [];
    const mySlugs = packageSlugs(pkg);
    return ALL_PACKAGES.filter((p) => p.id !== pkg.id)
      .map((p) => ({
        p,
        score:
          (p.region === pkg.region ? 1 : 0) +
          (p.themes || []).filter((t) => pkg.themes?.includes(t)).length +
          (packageSlugs(p).some((s) => mySlugs.includes(s)) ? 3 : 0)
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((x) => x.p);
  }, [pkg]);

  if (!pkg && catalogStatus === 'loading') {
    return (
      <div className="page-loading">
        <div className="spinner" aria-hidden />
        <p>Loading package…</p>
      </div>
    );
  }
  if (!pkg) return <NotFoundPage />;
  const cabCity = pkg.destinationName.split(/\s*(?:&|,|\/| and )\s*/)[0] || pkg.destinationName;

  const slots = upcomingSlots(pkg);
  const inclusions = pkg.inclusions.length ? pkg.inclusions : f?.inclusions || [];
  // the meals the CRM's inclusions name (not a guess)
  const mealsText = (() => {
    const has = (re: RegExp) => inclusions.some((l) => re.test(l) && !/\b(not included|excluded|excluding|extra|own cost|unless)\b/i.test(l));
    if (has(/all meals|all inclusive|full board/i)) return 'All meals';
    const m = [has(/breakfast|\bcp\b|\bmap\b|half board/i) && 'Breakfast', has(/lunch/i) && 'lunch', has(/dinner|\bmap\b|half board/i) && 'dinner'].filter(Boolean) as string[];
    return m.length ? m.join(m.length === 2 ? ' & ' : ', ').replace(/, (\w+)$/, ' & $1') : 'As per plan';
  })();
  const exclusions = pkg.exclusions.length ? pkg.exclusions : f?.exclusions || [];
  const sections = SECTIONS.filter((s) => {
    if (s.id === 'departures') return slots.length > 0;
    if (s.id === 'travel') return pkg.region === 'international';
    if (s.id === 'inclusions') return inclusions.length + exclusions.length > 0 || pkg.dayItinerary.some((d) => d.hotelRecommendation);
    if (s.id === 'policies') return pkg.policies.payment.length + pkg.policies.cancellation.length + pkg.policies.notes.length > 0;
    return true;
  });
  const dest = findDestination(packageSlugs(pkg)[0]);
  // prices only from the CRM: the hotel category picked, else the lowest price of the package (0 = on request)
  const hotelCats = f?.hotels || [];
  const chosen = hotelCats.find((h) => h.name === option);
  const price = chosen ? chosen.price : holidayPrice(pkg, f);
  const estimate = adults * price;
  const hasPrice = price > 0;
  const canLock = hasPrice && !!(pkg as CrmPackage).crmId;
  const photos = Array.from(new Set([pkg.imageUrl, ...(pkg.galleryImages || []), ...(f?.photos || [])].filter(Boolean)));
  const route = f?.route || [];
  const hotels = Array.from(new Set(pkg.dayItinerary.map((d) => d.hotelRecommendation).filter(Boolean))) as string[];
  const cities = Array.from(new Set(pkg.dayItinerary.map((d) => d.location.split(/[/,–-]/)[0].trim())));
  const themeLabels = (pkg.themes || []).map((t) => THEMES.find((x) => x.key === t)?.label).filter(Boolean);

  const waUrl = generateWhatsAppLink(
    tenant.whatsappNumber,
    createPackageWhatsAppMessage(
      tenant.agencyName,
      pkg.title,
      `${pkg.durationNights}N/${pkg.durationDays}D`,
      travelDate || undefined,
      hasPrice ? `${formatPrice(estimate)} for ${adults} adults${children ? ` + ${children} children (to be priced)` : ''}` : `${adults} adults${children ? ` + ${children} children` : ''}`
    )
  );

  const requestTrip = () => openLead({ pkg, travelDate, adults, children, notes: changes.lines.length ? ['Customised plan:', ...changes.lines].join('\n') : undefined });

  const savedHere = board.has(pkg.slug);
  const toggleSave = () => {
    const first = !savedHere && board.ids.length === 0;
    board.toggle(pkg.slug);
    if (first && !client) window.dispatchEvent(new CustomEvent('tg:signup-nudge'));
    else if (first) setTimeout(openTripBoard, 350);
  };

  return (
    <>
      <PageHero
        image={pkg.imageUrl.replace('w=1000', 'w=1800')}
        eyebrow={pkg.destinationName}
        title={pkg.title}
        crumbs={[
          { label: 'Home', to: '/' },
          { label: pkg.region === 'domestic' ? 'Domestic' : 'International', to: `/${pkg.region}` },
          ...(dest ? [{ label: dest.name, to: `/${dest.region}/${dest.slug}` }] : []),
          { label: `${pkg.durationNights}N/${pkg.durationDays}D` }
        ]}
      />

      <div className="site-content-white">
        <div className="container pd-head" data-testid="pd-head">
          {photos.length > 1 && (
            <div className={`pd-gal is-${Math.min(photos.length, 5)}`} data-testid="pd-gallery">
              {photos.slice(0, 5).map((src, i) => (
                <button key={src} type="button" onClick={() => setShot(i)} aria-label={`Open photo ${i + 1} of ${photos.length}`}>
                  <img src={src.replace('w=1000', i ? 'w=600' : 'w=1200')} alt="" loading={i ? 'lazy' : undefined} />
                  {i === Math.min(4, photos.length - 1) && photos.length > 1 && <em><Images size={13} /> {photos.length} photos</em>}
                </button>
              ))}
            </div>
          )}
          <div className="pd-title">
            <div className="pd-title-main">
            <p className="pd-kicker">{[pkg.destinationName, ...themeLabels.slice(0, 1)].filter(Boolean).join(' · ')}</p>
            <h2 className="pd-name">{pkg.title}</h2>
            <div className="hero-chips">
              <span><Clock size={14} /> {pkg.durationNights} Nights / {pkg.durationDays} Days</span>
              <span><MapPin size={14} /> {cities.slice(0, 4).join(' · ')}</span>
              {themeLabels.slice(0, 2).map((t) => <span key={t}><Star size={14} /> {t}</span>)}
            </div>
            </div>
            <div className="pd-title-buy" data-testid="pd-title-buy">
              <span>{hasPrice ? 'Starting from' : 'Price'}</span>
              <b>{hasPrice ? <>{formatPrice(price)} <small>/ adult</small></> : 'On request'}</b>
              <button type="button" className="btn btn-primary" onClick={() => { const card = document.querySelector<HTMLElement>('.booking-card'); if (card?.offsetParent) card.scrollIntoView({ behavior: 'smooth', block: 'start' }); else if (canLock) setLockOpen(true); else requestTrip(); }}>Choose date &amp; book</button>
            </div>
          </div>
        </div>
        {/* Sticky in-page navigation */}
        <nav className="detail-subnav" aria-label="Package sections">
          <div className="container">
            {sections.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className={activeSection === s.id ? 'is-active' : ''}
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById(s.id)?.scrollIntoView({ behavior: 'smooth' });
                }}
              >
                {s.label}
              </a>
            ))}
          </div>
        </nav>

        <div className="container detail-layout">
          <div className="detail-main">
            {/* Overview */}
            <section id="overview" className="detail-section">
              <h2>Trip overview</h2>
              <p className="detail-lead">{pkg.overview}</p>
              {route.length > 0 && (
                <ul className="pd-route" aria-label="Route">
                  {route.map((r, i) => <li key={`${r.city}-${i}`}><b>{r.nights}N</b>{r.city}</li>)}
                </ul>
              )}

              <div className="fact-grid">
                <div><Clock size={18} /><span>Duration</span><strong>{pkg.durationNights}N / {pkg.durationDays}D</strong></div>
                <div><MapPin size={18} /><span>Places</span><strong>{cities.length} {cities.length === 1 ? 'city' : 'stops'}</strong></div>
                <div><Hotel size={18} /><span>Stays</span><strong>{hotelCats.length ? `${hotelCats.length} hotel ${hotelCats.length === 1 ? 'category' : 'categories'}` : hotels.length ? `${hotels.length} ${hotels.length === 1 ? 'hotel' : 'hotels'}` : 'Hotel included'}</strong></div>
                <div><Utensils size={18} /><span>Meals</span><strong>{mealsText}</strong></div>
              </div>

              {pkg.highlights && pkg.highlights.length > 0 && (
                <>
                  <h3 className="detail-h3">Highlights</h3>
                  <ul className="highlight-grid">
                    {pkg.highlights.map((h) => <li key={h}><Check size={16} /> {h}</li>)}
                  </ul>
                </>
              )}

              {hotelCats.length > 0 ? (
                <>
                  <h3 className="detail-h3" id="hotels">Hotel categories</h3>
                  <table className="pd-cats" data-testid="pd-cats">
                    <thead><tr><th>Category</th><th>Price per adult</th><th /></tr></thead>
                    <tbody>
                      {hotelCats.map((h) => {
                        const on = (chosen?.name || '') === h.name;
                        return (
                          <tr key={h.name} className={on ? 'is-on' : ''}>
                            <td><Hotel size={14} /> {h.name}</td>
                            <td>{formatPrice(h.price)} <small className="detail-muted">twin sharing</small></td>
                            <td><button type="button" aria-pressed={on} onClick={() => setOption(on ? '' : h.name)}>{on ? 'Selected' : 'Select'}</button></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <p className="pd-small">Hotels per category are confirmed for your date when you lock or book.</p>
                </>
              ) : pkg.hotelOptions && pkg.hotelOptions.length > 0 && (
                <>
                  <h3 className="detail-h3">Hotel options</h3>
                  <ul className="highlight-grid">
                    {pkg.hotelOptions.map((h) => <li key={h}><Hotel size={16} /> {h}</li>)}
                  </ul>
                </>
              )}

            </section>

            {/* Itinerary */}
            <section id="itinerary" className="detail-section">
              <div className="detail-section-head">
                <h2>Day-by-day plan</h2>
                <span className="detail-muted">Remove a transfer, add a meal, a cab or an activity, change the hotel: make it yours.</span>
              </div>
              {pkg.dayItinerary.length === 0 && (
                <p className="detail-muted">
                  {detailState === 'loading'
                    ? 'Loading day-by-day plan…'
                    : detailState === 'error'
                    ? 'We could not load the itinerary right now. Ask us on WhatsApp and we will send it instantly.'
                    : 'Day-by-day plan shared on request.'}
                </p>
              )}
              <TripBuilder pkg={pkg} inclusions={inclusions} hotelCats={hotelCats} category={chosen?.name || ''} onCategory={setOption}
                travelDate={travelDate} travellers={adults + children} onChange={setChanges} />
            </section>

            {/* Inclusions */}
            {(inclusions.length > 0 || exclusions.length > 0 || hotels.length > 0) && (
            <section id="inclusions" className="detail-section">
              <h2>What's included</h2>
              <div className="incl-grid">
                {inclusions.length > 0 && <div className="incl-box is-yes">
                  <h3>Included</h3>
                  <ul>{inclusions.map((i) => <li key={i}><Check size={16} /> {i}</li>)}</ul>
                </div>}
                {exclusions.length > 0 && <div className="incl-box is-no">
                  <h3>Not included</h3>
                  <ul>{exclusions.map((i) => <li key={i}><X size={16} /> {i}</li>)}</ul>
                </div>}
              </div>
              {hotels.length > 0 && (
                <>
                  <h3 className="detail-h3">Hotels (or similar)</h3>
                  <ul className="hotel-list">{hotels.map((h) => <li key={h}><Hotel size={15} /> {h}</li>)}</ul>
                </>
              )}
            </section>
            )}

            {/* International: countries, route, money, visa and passport */}
            {pkg.region === 'international' && (
              <section id="travel" className="detail-section">
                <h2>Travel info</h2>
                <div className="pd-info" data-testid="pd-travel">
                  <div>
                    <h4><Globe2 size={15} /> {countries.length > 1 ? `${countries.length} countries` : 'Country'}</h4>
                    <p>{countries.length ? countries.map((c) => c.name).join(', ') : pkg.destinationName}{route.length > 1 ? ` · ${route.length} stops: ${route.map((r) => r.city).join(' → ')}` : ''}</p>
                  </div>
                  <div>
                    <h4><Coins size={15} /> Local currency</h4>
                    <p>
                      {countries.length ? countries.map((c) => COUNTRY_FACTS[c.slug]).filter(Boolean).map((c) => `${c!.currencyName} (${c!.currency})`).filter((v, i, a) => a.indexOf(v) === i).join(', ') || 'Ask our team' : 'Ask our team'}
                      {localCur !== 'INR' && rate > 0 ? ` · today ₹1,000 ≈ ${new Intl.NumberFormat(undefined, { style: 'currency', currency: localCur, maximumFractionDigits: 0 }).format(1000 * rate)}` : ''}
                    </p>
                  </div>
                  <div>
                    <h4><Stamp size={15} /> Visa assistance</h4>
                    <p>Visa rules depend on your passport. Our visa team checks them and handles the application. <a href={`/visa?country=${encodeURIComponent(COUNTRY_FACTS[countries[0]?.slug || '']?.visa || countries[0]?.name || '')}`} onClick={(e) => { e.preventDefault(); navigate(`/visa?country=${encodeURIComponent(COUNTRY_FACTS[countries[0]?.slug || '']?.visa || countries[0]?.name || '')}`); }}>Get visa help</a></p>
                  </div>
                  <div>
                    <h4><BookUser size={15} /> Passport</h4>
                    <p>Most countries ask for a passport valid at least 6 months after your return, with blank pages for stamps. We confirm the exact rule for your nationality before you pay.</p>
                  </div>
                </div>
              </section>
            )}

            {/* Cabs for this trip: opens the Cabs page with the city and the holiday filled in */}
            {/* ("Shimla & Manali" → Shimla, where the trip starts) */}
            {MARKETPLACE_LIVE && (
            <section id="cabs" className="detail-section pkg-cabs">
              <h2>Cabs for this trip</h2>
              <p className="detail-muted">Add a verified local cab in {cabCity}. See the price first, pay later.</p>
              <div className="pkg-cabs-list">
                {([
                  ['airport', 'Airport pickup', 'From the airport to your hotel', Plane],
                  ['local', 'Sightseeing day', '8 or 12 hours with a driver', MapIcon],
                  ['airport', 'Airport drop', 'From your hotel to the airport', Car]
                ] as const).map(([type, label, hint, Icon]) => (
                  <button
                    type="button"
                    key={label}
                    className="pkg-cab"
                    onClick={() => navigate(`/cabs?${new URLSearchParams({ city: cabCity, type, pkg: pkg.title })}`)}
                  >
                    <Icon size={20} />
                    <span>{label}<small>{hint}</small></span>
                  </button>
                ))}
              </div>
              <p className="detail-muted" style={{ marginTop: 12, marginBottom: 0 }}>
                Want a driver for the whole holiday?{' '}
                <button type="button" className="cab-back" onClick={() => navigate(`/quotes/new?${new URLSearchParams({ city: cabCity, pkg: pkg.title })}`)}>Get quotes from local cab partners</button>
              </p>
            </section>
            )}

            {/* Group departures */}
            {slots.length > 0 && (
              <section id="departures" className="detail-section">
                <h2>Fixed group departures</h2>
                <p className="detail-muted">Travel with a group on fixed dates. Choose a date and number of travellers to see the total.</p>
                <GitSlotCalculator
                  slots={slots}
                  onBookSlot={(slot, _q, totalAmount, summaryText) => openLead({ pkg, slotInfo: { slot, totalAmount, summaryText } })}
                />
              </section>
            )}

            {/* Policies */}
            {(pkg.policies.payment.length + pkg.policies.cancellation.length + pkg.policies.notes.length > 0) && (
            <section id="policies" className="detail-section">
              <h2>Payment & cancellation</h2>
              <div className="policy-grid">
                <div><h3>Payment</h3><ul>{pkg.policies.payment.map((p) => <li key={p}>{p}</li>)}</ul></div>
                <div><h3>Cancellation</h3><ul>{pkg.policies.cancellation.map((p) => <li key={p}>{p}</li>)}</ul></div>
                <div><h3>Good to know</h3><ul>{pkg.policies.notes.map((p) => <li key={p}>{p}</li>)}</ul></div>
              </div>
            </section>
            )}
          </div>

          {/* Booking sidebar */}
          <aside className="booking-card" aria-label="Price and enquiry">
            <span className="tg-vibe is-inline">{vibeOf(pkg)}</span>
            <span className="booking-from">{hasPrice ? (chosen ? `${chosen.name} hotels` : 'Starting from') : 'Price'}</span>
            <div className="booking-price" data-testid="pd-price">
              {hasPrice ? <>{formatPrice(price)} <small>/ adult</small></> : 'On request'}
            </div>
            <span className="booking-note">{hasPrice ? 'Twin sharing · taxes extra' : 'Our team sends the price for your dates'}</span>
            {hotelCats.length > 1 && (
              <div className="form-group" style={{ marginTop: 12, marginBottom: 0 }}>
                <label className="form-label" htmlFor="bk-opt"><Hotel size={14} /> Hotel category</label>
                <select id="bk-opt" className="form-control" value={chosen?.name || ''} onChange={(e) => setOption(e.target.value)}>
                  <option value="">Cheapest available</option>
                  {hotelCats.map((h) => <option key={h.name} value={h.name}>{h.name}: {formatPrice(h.price)}</option>)}
                </select>
              </div>
            )}
            <p className="tg-promo-line" style={{ marginTop: 12 }}><Tag size={14} /> <span>First booking? Code <b>{PROMO.code}</b>: {PROMO.short}</span></p>

            <div className="form-group" style={{ marginTop: 18 }}>
              <span className="form-label"><CalendarDays size={14} /> Travel date</span>
              {/* a calendar: the group departures show their price on their day, inside it */}
              <SoloDate>
                <RangeField single oneMonth start={travelDate} end="" min={new Date().toISOString().slice(0, 10)} label="Travel date" placeholder="Choose a date" testId="pd-date" className="is-right"
                  prices={slots.length ? slotPrices(slots).prices : undefined} low={slots.length ? slotPrices(slots).low : undefined}
                  priceNote={slots.length ? `Prices on our group departure days.${hasPrice ? ` Other days: from ${formatPrice(price)} a person.` : ''}` : undefined}
                  onChange={(d) => setTravelDate(d)} />
              </SoloDate>
            </div>
            <Stepper label="Adults" hint="12+ years" value={adults} min={1} max={20} onChange={setAdults} />
            <Stepper label="Children" hint="2–11 years" value={children} min={0} max={10} onChange={setChildren} />

            {changes.count > 0 && (
              <div className="ib-sum" data-testid="ib-summary">
                <b>Your changes ({changes.count})</b>
                <ul>{changes.lines.filter((l) => /^Day /.test(l)).slice(0, 8).map((l) => <li key={l}>{l}</li>)}</ul>
                {changes.addOns > 0 && <span>Activities added: about {formatPrice(changes.addOns)}</span>}
                <small>Our team prices removed and added services when they confirm.</small>
              </div>
            )}
            {hasPrice && (
              <div className="booking-total">
                <span>Total for {adults} adult{adults === 1 ? '' : 's'}{children ? ' (children priced by our team)' : ''}{changes.addOns > 0 ? ', with the activities you added' : ''}</span>
                <strong>{formatPrice(estimate + changes.addOns)}</strong>
              </div>
            )}
            {canLock && (
              <div className="pl-box">
                <h4><Lock size={15} /> Book now, pay later</h4>
                <p>Prices can rise closer to the date. Lock today's price free for {lockHours} hours; pay only when our team confirms.</p>
                <button type="button" className="pl-btn" onClick={() => setLockOpen(true)} data-testid="pd-lock"><Lock size={15} /> Lock this price</button>
              </div>
            )}
            <p className="booking-small">Final price depends on dates and hotel availability. No payment needed to enquire.</p>

            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%' }}
              onClick={() =>
                openLead({
                  pkg,
                  travelDate,
                  adults,
                  children,
                  notes: [hasPrice ? `Price shown on website${chosen ? ` (${chosen.name})` : ''}: ${formatPrice(estimate)} for ${adults} adults${children ? ` + ${children} children (to be priced)` : ''}.` : '', ...(changes.lines.length ? ['Customised plan:', ...changes.lines] : [])].filter(Boolean).join('\n')
                })
              }
            >
              Get exact quote <ArrowRight size={16} />
            </button>
            <a href={waUrl} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp" style={{ width: '100%', marginTop: 10 }}>
              <MessageCircle size={16} /> Ask on WhatsApp
            </a>
            <button type="button" className={`btn pd-save ${savedHere ? 'is-on' : ''}`} aria-pressed={savedHere} onClick={toggleSave}>
              <Heart size={16} fill={savedHere ? 'currentColor' : 'none'} /> {savedHere ? 'Saved to wishlist' : 'Save to wishlist'}
            </button>
            <a href={`tel:${tenant.contactPhone.replace(/\s/g, '')}`} className="booking-call">
              <PhoneCall size={14} /> Call {tenant.contactPhone}
            </a>

            <ul className="booking-trust">
              <li><ShieldCheck size={15} /> Pay only 25% to confirm</li>
              <li><Users size={15} /> Dedicated trip manager</li>
              <li><Check size={15} /> Free changes before confirmation</li>
            </ul>
          </aside>
        </div>

        {/* Similar */}
        {similar.length > 0 && (
          <section className="section-wrapper section-wrapper-alt">
            <div className="container">
              <SectionHeader align="left" eyebrow="You may also like" title="Similar trips" />
              <PackageGrid packages={similar} />
            </div>
          </section>
        )}
      </div>

      {/* Mobile sticky action bar */}
      <div className="mobile-book-bar">
        <div>
          <span>{hasPrice ? 'From / adult' : 'Price'}</span>
          <strong>{hasPrice ? formatPrice(price) : 'On request'}</strong>
        </div>
        <button type="button" className={`btn pd-save-m ${savedHere ? 'is-on' : ''}`} aria-pressed={savedHere} aria-label={savedHere ? 'Remove from wishlist' : 'Save to wishlist'} onClick={toggleSave}>
          <Heart size={16} fill={savedHere ? 'currentColor' : 'none'} />
        </button>
        <a href={waUrl} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp" aria-label="WhatsApp"><MessageCircle size={16} /></a>
        {canLock
          ? <button type="button" className="btn btn-primary" onClick={() => setLockOpen(true)}><Lock size={15} /> Lock price</button>
          : <button type="button" className="btn btn-primary" onClick={requestTrip}>Get quote</button>}
      </div>

      {lockOpen && canLock && (
        <PriceLockForm
          pkg={pkg}
          facts={f}
          option={chosen?.name || ''}
          initial={{ date: travelDate, adults, children, rooms: g0.rooms, from: q0.get('from') || '' }}
          custom={changes.lines.join('; ')}
          onClose={() => setLockOpen(false)}
        />
      )}
      {shot >= 0 && photos[shot] && (
        <div className="pd-lightbox" role="dialog" aria-modal="true" aria-label="Photos" onClick={(e) => e.target === e.currentTarget && setShot(-1)}>
          <img src={photos[shot].replace('w=1000', 'w=1800')} alt="" />
          <button type="button" className="is-x" onClick={() => setShot(-1)} aria-label="Close"><X size={20} /></button>
          {photos.length > 1 && <button type="button" className="is-prev" onClick={() => setShot((shot + photos.length - 1) % photos.length)} aria-label="Previous photo"><ChevronLeft size={22} /></button>}
          {photos.length > 1 && <button type="button" className="is-next" onClick={() => setShot((shot + 1) % photos.length)} aria-label="Next photo"><ChevronRight size={22} /></button>}
          <span>{shot + 1} / {photos.length}</span>
        </div>
      )}
    </>
  );
};
