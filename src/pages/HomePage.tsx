import React, { useMemo, useState } from 'react';
import { ArrowRight, CalendarDays, Compass, FileCheck2, MapPin, MessageCircle, Users, Building2, BookOpen, PhoneCall } from 'lucide-react';
import { HeroBanner } from '../components/home/HeroBanner';
import { LiveTransitBookingEngine } from '../components/booking/LiveTransitBookingEngine';
import { InstantTripEstimator } from '../components/home/InstantTripEstimator';
import { WhyChooseUs } from '../components/home/WhyChooseUs';
import { Testimonials } from '../components/home/Testimonials';
import { FaqAccordion } from '../components/home/FaqAccordion';
import { SectionHeader, PackageGrid, Tabs } from '../components/site/ui';
import { useSite } from '../context/SiteContext';
import { Link, navigate, usePageTitle } from '../router';
import { ALL_PACKAGES, THEMES, themeImage, destinationsWithPackages, allUpcomingDepartures } from '../data/catalog';
import { VISA_GUIDES } from '../data/visaGuides';
import { useBlogs } from '../data/useBlogs';
import { img } from '../data/images';
import { formatPrice } from '../utils/currency';
import { generateWhatsAppLink } from '../utils/whatsapp';

const TRENDING_ORDER = [
  'thailand-bangkok-pattaya-phuket',
  'paradise-kashmir-srinagar-gulmarg-pahalgam',
  'bali-ubud-kintamani-seminyak',
  'leh-ladakh-nubra-pangong',
  'glamorous-dubai-burj-desert-safari',
  'kerala-munnar-thekkady-alleppey',
  'singapore-malaysia-family',
  'sikkim-gangtok-pelling-darjeeling',
  'maldives-overwater-villa'
];

export const HomePage: React.FC = () => {
  const { tenant, openLead } = useSite();
  usePageTitle(`${tenant.agencyName} | Domestic & International Holiday Packages`);

  const [trendRegion, setTrendRegion] = useState('all');
  const [destRegion, setDestRegion] = useState<'domestic' | 'international'>('domestic');

  const trending = useMemo(() => {
    const ordered = [
      ...TRENDING_ORDER.map((s) => ALL_PACKAGES.find((p) => p.slug === s)).filter(Boolean),
      ...ALL_PACKAGES.filter((p) => !TRENDING_ORDER.includes(p.slug))
    ] as typeof ALL_PACKAGES;
    return ordered.filter((p) => trendRegion === 'all' || p.region === trendRegion).slice(0, 6);
  }, [trendRegion]);

  const destTiles = useMemo(() => destinationsWithPackages(destRegion).slice(0, 8), [destRegion]);
  const departures = useMemo(() => allUpcomingDepartures().slice(0, 4), []);
  const popularVisas = VISA_GUIDES.slice(0, 8);
  const { posts: blogs } = useBlogs();

  return (
    <>
      {/* Section 1 — Hero (unchanged) */}
      <HeroBanner
        tenant={tenant}
        onExplorePackages={() => navigate('/packages')}
        onOpenVisaModal={() => navigate('/visa')}
        onOpenLeadModal={() => openLead()}
        onSelectMood={(mood) => navigate(`/packages?q=${encodeURIComponent(mood)}`)}
        onRequestEstimateQuote={(d) => openLead({ destination: d.destination })}
      />

      <div className="site-content-white">
        {/* Section 2 — Flights / Trains / Buses (unchanged) */}
        <LiveTransitBookingEngine onOpenLeadModal={() => openLead()} />

        {/* Section 3 — Trending packages */}
        <section className="section-wrapper" style={{ paddingTop: 48 }} id="packages-section">
          <div className="container">
            <SectionHeader
              align="left"
              eyebrow="Trending Now"
              title="Most-booked holiday packages"
              subtitle="Day-by-day itineraries with hotels, transfers and sightseeing included. Prices are per person on twin sharing."
              action={
                <Tabs
                  ariaLabel="Package region"
                  value={trendRegion}
                  onChange={setTrendRegion}
                  options={[
                    { value: 'all', label: 'All' },
                    { value: 'domestic', label: 'India' },
                    { value: 'international', label: 'International' }
                  ]}
                />
              }
            />
            <PackageGrid packages={trending} />
            <div className="center-action">
              <Link to={trendRegion === 'all' ? '/packages' : `/${trendRegion}`} className="btn btn-outline">
                View all {ALL_PACKAGES.filter((p) => trendRegion === 'all' || p.region === trendRegion).length} packages <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        </section>

        {/* Section 4 — Shop by theme */}
        <section className="section-wrapper section-wrapper-alt">
          <div className="container">
            <SectionHeader eyebrow="Travel Your Way" icon={<Compass size={14} />} title="Pick a trip style" subtitle="Honeymoon, family, adventure or pilgrimage — start with how you like to travel." />
            <div className="theme-grid">
              {THEMES.map((t) => {
                const count = ALL_PACKAGES.filter((p) => p.themes?.includes(t.key)).length;
                return (
                  <Link key={t.key} to={`/packages?theme=${t.key}`} className="theme-tile">
                    <img src={themeImage(t.key)} alt="" loading="lazy" />
                    <div className="theme-tile-shade" />
                    <div className="theme-tile-text">
                      <strong>{t.label}</strong>
                      <span>{t.blurb}</span>
                      <em>{count} packages</em>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* Section 5 — Destinations */}
        <section className="section-wrapper">
          <div className="container">
            <SectionHeader
              align="left"
              eyebrow="Top Destinations"
              icon={<MapPin size={14} />}
              title="Where do you want to go next?"
              subtitle="Explore by state or country. Every destination has ready itineraries and a custom-quote option."
              action={
                <Tabs
                  ariaLabel="Destination region"
                  value={destRegion}
                  onChange={(v) => setDestRegion(v as 'domestic' | 'international')}
                  options={[
                    { value: 'domestic', label: 'India' },
                    { value: 'international', label: 'International' }
                  ]}
                />
              }
            />
            <div className="dest-grid">
              {destTiles.map((d) => (
                <Link key={d.slug} to={`/${destRegion}/${d.slug}`} className="dest-tile">
                  <img src={d.image} alt={d.name} loading="lazy" />
                  <div className="dest-tile-shade" />
                  <div className="dest-tile-text">
                    <span className="dest-tile-place">{d.place}</span>
                    <strong>{d.name}</strong>
                    <span className="dest-tile-meta">
                      {d.count} {d.count === 1 ? 'package' : 'packages'}{Number.isFinite(d.from) ? ` · from ${formatPrice(d.from)}` : ''}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
            <div className="center-action">
              <Link to={`/${destRegion}`} className="btn btn-outline">
                All {destRegion === 'domestic' ? 'India' : 'international'} destinations <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        </section>

        {/* Section 6 — Fixed group departures */}
        {departures.length > 0 && (
          <section className="section-wrapper section-wrapper-alt">
            <div className="container">
              <SectionHeader
                align="left"
                eyebrow="Group Tours"
                icon={<Users size={14} />}
                title="Upcoming fixed departures"
                subtitle="Join a small group with a tour manager. Fixed dates, fixed price — just pick your seat."
                action={<Link to="/group-tours" className="btn btn-outline">All departures <ArrowRight size={16} /></Link>}
              />
              <div className="departure-list">
                {departures.map(({ pkg, slot }) => {
                  const d = new Date(slot.startDate + 'T00:00:00');
                  const filled = slot.totalSeats - slot.remainingSeats;
                  return (
                    <Link key={slot.id} to={`/package/${pkg.slug}#departures`} className="departure-row">
                      <div className="departure-date">
                        <span>{d.toLocaleString('en-IN', { month: 'short' })}</span>
                        <strong>{d.getDate()}</strong>
                      </div>
                      <div className="departure-main">
                        <strong>{pkg.title}</strong>
                        <span>
                          <CalendarDays size={13} /> {slot.startLabel} – {slot.endLabel} · {pkg.durationNights}N/{pkg.durationDays}D
                        </span>
                        <div className="seat-bar" aria-label={`${slot.remainingSeats} of ${slot.totalSeats} seats left`}>
                          <div style={{ width: `${(filled / slot.totalSeats) * 100}%` }} />
                        </div>
                        <span className={slot.remainingSeats <= 8 ? 'seat-warn' : 'seat-ok'}>
                          {slot.remainingSeats <= 8 ? `Only ${slot.remainingSeats} seats left` : `${slot.remainingSeats} seats available`}
                        </span>
                      </div>
                      <div className="departure-price">
                        <span>from</span>
                        <strong>{formatPrice(slot.prices[0].amount)}</strong>
                        <em>Reserve seat <ArrowRight size={14} /></em>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* Section 7 — Trip cost estimator (existing) */}
        <section className="section-wrapper">
          <div className="container" style={{ maxWidth: '820px' }}>
            <SectionHeader eyebrow="Plan in 60 Seconds" title="Estimate your trip cost" subtitle="Choose a destination, style and hotel category to see an approximate price — then get the detailed quote on WhatsApp." />
            <InstantTripEstimator tenant={tenant} onRequestQuote={(d) => openLead({ destination: d.destination })} />
          </div>
        </section>

        {/* Section 8 — Why us (existing) */}
        <WhyChooseUs tenant={tenant} />

        {/* Section 9 — Reviews (existing) */}
        <Testimonials />

        {/* Section 10 — Visa desk */}
        <section className="section-wrapper section-wrapper-alt">
          <div className="container">
            <SectionHeader
              align="left"
              eyebrow="Visa Desk"
              icon={<FileCheck2 size={14} />}
              title="Visa help for 19 countries"
              subtitle="Document checklist, fees and processing time — we prepare the file and book the appointment."
              action={<Link to="/visa" className="btn btn-outline">Open visa desk <ArrowRight size={16} /></Link>}
            />
            <div className="visa-chip-grid">
              {popularVisas.map((v) => (
                <Link key={v.id} to={`/visa/${v.slug}`} className="visa-chip">
                  <span className="visa-flag" aria-hidden>{v.flag}</span>
                  <div>
                    <strong>{v.country.replace(/\s*\(.*\)/, '')}</strong>
                    <span>{v.entryType} · {v.feeStarting > 0 ? `from ${formatPrice(v.feeStarting)}` : 'No fee'}</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Section 11 — Corporate & MICE */}
        <section className="section-wrapper">
          <div className="container">
            <div className="mice-banner">
              <img src={img('conference', 1600)} alt="" loading="lazy" />
              <div className="mice-banner-shade" />
              <div className="mice-banner-text">
                <div className="page-hero-eyebrow"><Building2 size={14} /> Corporate & MICE</div>
                <h2>Offsites, incentive trips and conferences</h2>
                <p>From 20 to 500 delegates — venues, flights, hotels, events and on-ground team handled end to end.</p>
                <div className="btn-row">
                  <Link to="/corporate-mice" className="btn btn-accent">Plan a corporate trip <ArrowRight size={16} /></Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 12 — FAQ (existing) */}
        <FaqAccordion />

        {/* Section 13 — Travel guides */}
        <section className="section-wrapper">
          <div className="container">
            <SectionHeader
              align="left"
              eyebrow="Travel Guides"
              icon={<BookOpen size={14} />}
              title="Plan smarter with our guides"
              action={<Link to="/blog" className="btn btn-outline">All guides <ArrowRight size={16} /></Link>}
            />
            <div className="blog-grid">
              {blogs.slice(0, 3).map((p) => (
                <Link key={p.slug} to={`/blog/${p.slug}`} className="blog-card white-card">
                  <img src={p.imageUrl} alt="" loading="lazy" />
                  <div className="blog-card-body">
                    <span className="blog-cat">{p.category} · {p.readMinutes} min read</span>
                    <strong>{p.title}</strong>
                    <p>{p.excerpt}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Section 14 — Final CTA */}
        <section className="cta-band">
          <div className="container cta-band-inner">
            <div>
              <h2>Not sure where to go?</h2>
              <p>Tell us your dates and budget. We'll send 2–3 options with prices on WhatsApp, usually within 2 hours.</p>
            </div>
            <div className="btn-row">
              <button type="button" className="btn btn-accent" onClick={() => openLead()}>
                Plan my trip <ArrowRight size={16} />
              </button>
              <a
                className="btn btn-whatsapp"
                href={generateWhatsAppLink(tenant.whatsappNumber, `Hi ${tenant.agencyName}! I need help planning a trip.`)}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle size={16} /> WhatsApp us
              </a>
              <a className="btn cta-call" href={`tel:${tenant.contactPhone.replace(/\s/g, '')}`}>
                <PhoneCall size={16} /> {tenant.contactPhone}
              </a>
            </div>
          </div>
        </section>
      </div>
    </>
  );
};

