import React, { useEffect, useMemo, useState } from 'react';
import { rememberViewed } from '../data/history';
import { PROMO } from '../data/promo';
import {
  CalendarDays, MapPin, Hotel, Utensils, Check, X, ChevronDown, MessageCircle, PhoneCall,
  ShieldCheck, Clock, Users, Minus, Plus, Star, ArrowRight, Heart, Car, Plane, Map as MapIcon, Tag
} from 'lucide-react';
import { useTripBoard, openTripBoard } from '../components/voyage/tripBoard';
import { PageHero } from '../components/site/PageHero';
import { PackageGrid, SectionHeader } from '../components/site/ui';
import { GitSlotCalculator } from '../components/packages/GitSlotCalculator';
import { useSite } from '../context/SiteContext';
import { navigate, usePageTitle } from '../router';
import { ALL_PACKAGES, getPackage, packageSlugs, upcomingSlots, THEMES, findDestination, updatePackage } from '../data/catalog';
import { CrmPackage, fetchCrmPackageDetail } from '../services/crm';
import { MARKETPLACE_LIVE } from '../services/marketplace';
import { HolidayPackage } from '../types/travel';
import { formatPrice } from '../utils/currency';
import { demoPackagePrice } from '../data/demoPrices';
import { generateWhatsAppLink, createPackageWhatsAppMessage } from '../utils/whatsapp';
import { NotFoundPage } from './NotFoundPage';

const SECTIONS = [
  { id: 'overview', label: 'Overview' },
  { id: 'itinerary', label: 'Itinerary' },
  { id: 'inclusions', label: 'Inclusions' },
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

  const [openDays, setOpenDays] = useState<number[]>([1]);
  const [travelDate, setTravelDate] = useState('');
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [activeSection, setActiveSection] = useState('overview');

  useEffect(() => { if (pkg?.slug) rememberViewed(pkg.slug); }, [pkg?.slug]);
  usePageTitle(pkg ? `${pkg.title} – ${pkg.durationNights}N/${pkg.durationDays}D${pkg.startingPrice > 0 ? ` from ${formatPrice(pkg.startingPrice)}` : ''} | ${tenant.agencyName}` : 'Package not found', pkg?.overview);

  useEffect(() => {
    setOpenDays([1]);
    setTravelDate('');
    setAdults(2);
    setChildren(0);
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
  const sections = SECTIONS.filter((s) => {
    if (s.id === 'departures') return slots.length > 0;
    if (s.id === 'inclusions') return pkg.inclusions.length + pkg.exclusions.length > 0 || pkg.dayItinerary.some((d) => d.hotelRecommendation);
    if (s.id === 'policies') return pkg.policies.payment.length + pkg.policies.cancellation.length + pkg.policies.notes.length > 0;
    return true;
  });
  const dest = findDestination(packageSlugs(pkg)[0]);
  const childPrice = Math.round(pkg.startingPrice * 0.6);
  const estimate = adults * pkg.startingPrice + children * childPrice;
  const hasPrice = pkg.startingPrice > 0;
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
      hasPrice ? `${formatPrice(estimate)} for ${adults} adults${children ? ` + ${children} children` : ''}` : `${adults} adults${children ? ` + ${children} children` : ''}`
    )
  );

  const requestTrip = () => openLead({ pkg, travelDate, adults, children });

  const allOpen = openDays.length === pkg.dayItinerary.length;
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
        tall
        image={pkg.imageUrl.replace('w=1000', 'w=1800')}
        eyebrow={pkg.destinationName}
        title={pkg.title}
        crumbs={[
          { label: 'Home', to: '/' },
          { label: pkg.region === 'domestic' ? 'Domestic' : 'International', to: `/${pkg.region}` },
          ...(dest ? [{ label: dest.name, to: `/${dest.region}/${dest.slug}` }] : []),
          { label: `${pkg.durationNights}N/${pkg.durationDays}D` }
        ]}
      >
        <div className="hero-chips">
          <span><Clock size={14} /> {pkg.durationNights} Nights / {pkg.durationDays} Days</span>
          <span><MapPin size={14} /> {cities.slice(0, 4).join(' · ')}</span>
          {themeLabels.slice(0, 2).map((t) => <span key={t}><Star size={14} /> {t}</span>)}
        </div>
      </PageHero>

      <div className="site-content-white">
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

              <div className="fact-grid">
                <div><Clock size={18} /><span>Duration</span><strong>{pkg.durationNights}N / {pkg.durationDays}D</strong></div>
                <div><MapPin size={18} /><span>Places</span><strong>{cities.length} {cities.length === 1 ? 'city' : 'stops'}</strong></div>
                <div><Hotel size={18} /><span>Stays</span><strong>{hotels.length} {hotels.length === 1 ? 'hotel' : 'hotels'}</strong></div>
                <div><Utensils size={18} /><span>Meals</span><strong>{pkg.region === 'domestic' ? 'Breakfast & dinner' : 'As per plan'}</strong></div>
              </div>

              {pkg.highlights && pkg.highlights.length > 0 && (
                <>
                  <h3 className="detail-h3">Highlights</h3>
                  <ul className="highlight-grid">
                    {pkg.highlights.map((h) => <li key={h}><Check size={16} /> {h}</li>)}
                  </ul>
                </>
              )}

              {pkg.hotelOptions && pkg.hotelOptions.length > 0 && (
                <>
                  <h3 className="detail-h3">Hotel options</h3>
                  <ul className="highlight-grid">
                    {pkg.hotelOptions.map((h) => <li key={h}><Hotel size={16} /> {h}</li>)}
                  </ul>
                </>
              )}

              {pkg.galleryImages && pkg.galleryImages.length > 0 && (
                <div className="detail-gallery">
                  {[pkg.imageUrl, ...pkg.galleryImages].slice(0, 3).map((src) => (
                    <img key={src} src={src.replace('w=1000', 'w=700')} alt={pkg.destinationName} loading="lazy" />
                  ))}
                </div>
              )}
            </section>

            {/* Itinerary */}
            <section id="itinerary" className="detail-section">
              <div className="detail-section-head">
                <h2>Day-by-day itinerary</h2>
                <button type="button" className="link-btn" onClick={() => setOpenDays(allOpen ? [] : pkg.dayItinerary.map((d) => d.dayNumber))}>
                  {allOpen ? 'Collapse all' : 'Expand all'}
                </button>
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
              <ol className="itinerary">
                {pkg.dayItinerary.map((day) => {
                  const open = openDays.includes(day.dayNumber);
                  return (
                    <li key={day.dayNumber} className={`itinerary-day ${open ? 'is-open' : ''}`}>
                      <button
                        type="button"
                        className="itinerary-head"
                        aria-expanded={open}
                        onClick={() => setOpenDays(open ? openDays.filter((d) => d !== day.dayNumber) : [...openDays, day.dayNumber])}
                      >
                        <span className="day-badge">Day {day.dayNumber}</span>
                        <span className="itinerary-title">
                          <strong>{day.title}</strong>
                          <em><MapPin size={12} /> {day.location}</em>
                        </span>
                        <ChevronDown size={18} className="itinerary-chevron" />
                      </button>
                      {open && (
                        <div className="itinerary-body">
                          <p>{day.description}</p>
                          {day.activities && day.activities.length > 0 && (
                            <div className="chip-row">
                              {day.activities.map((a) => <span key={a} className="chip">{a}</span>)}
                            </div>
                          )}
                          <div className="itinerary-meta">
                            {day.meals && day.meals.length > 0 && <span><Utensils size={14} /> {day.meals.join(', ')}</span>}
                            {day.hotelRecommendation && <span><Hotel size={14} /> {day.hotelRecommendation}</span>}
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
            </section>

            {/* Inclusions */}
            {(pkg.inclusions.length > 0 || pkg.exclusions.length > 0 || hotels.length > 0) && (
            <section id="inclusions" className="detail-section">
              <h2>What's included</h2>
              <div className="incl-grid">
                {pkg.inclusions.length > 0 && <div className="incl-box is-yes">
                  <h3>Included</h3>
                  <ul>{pkg.inclusions.map((i) => <li key={i}><Check size={16} /> {i}</li>)}</ul>
                </div>}
                {pkg.exclusions.length > 0 && <div className="incl-box is-no">
                  <h3>Not included</h3>
                  <ul>{pkg.exclusions.map((i) => <li key={i}><X size={16} /> {i}</li>)}</ul>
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
            {pkg.sample && <span className="tg-sample-tag is-inline">Sample holiday</span>}
            <span className="booking-from">{hasPrice ? 'Starting from' : 'Sample price'}</span>
            <div className="booking-price">
              {formatPrice(hasPrice ? pkg.startingPrice : demoPackagePrice(pkg))} <small>/ person</small>
            </div>
            <span className="booking-note">{hasPrice ? 'Twin sharing · taxes extra' : 'Sample price: our team confirms the real price for your dates'}</span>
            <p className="tg-promo-line" style={{ marginTop: 12 }}><Tag size={14} /> <span>First booking? Code <b>{PROMO.code}</b>: {PROMO.short}</span></p>

            <div className="form-group" style={{ marginTop: 18 }}>
              <label className="form-label" htmlFor="bk-date"><CalendarDays size={14} /> Travel date</label>
              <input id="bk-date" type="date" className="form-control" min={new Date().toISOString().slice(0, 10)} value={travelDate} onChange={(e) => setTravelDate(e.target.value)} />
            </div>
            <Stepper label="Adults" hint="12+ years" value={adults} min={1} max={20} onChange={setAdults} />
            <Stepper label="Children" hint="2–11 years" value={children} min={0} max={10} onChange={setChildren} />

            {hasPrice && (
              <div className="booking-total">
                <span>Estimated total</span>
                <strong>{formatPrice(estimate)}</strong>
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
                  notes: hasPrice ? `Estimate shown on website: ${formatPrice(estimate)} for ${adults} adults${children ? ` + ${children} children` : ''}.` : ''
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
          <span>{hasPrice ? 'From' : 'Sample price'}</span>
          <strong>{formatPrice(hasPrice ? pkg.startingPrice : demoPackagePrice(pkg))}</strong>
        </div>
        <button type="button" className={`btn pd-save-m ${savedHere ? 'is-on' : ''}`} aria-pressed={savedHere} aria-label={savedHere ? 'Remove from wishlist' : 'Save to wishlist'} onClick={toggleSave}>
          <Heart size={16} fill={savedHere ? 'currentColor' : 'none'} />
        </button>
        <a href={waUrl} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp" aria-label="WhatsApp"><MessageCircle size={16} /></a>
        <button type="button" className="btn btn-primary" onClick={requestTrip}>Get quote</button>
      </div>
    </>
  );
};
