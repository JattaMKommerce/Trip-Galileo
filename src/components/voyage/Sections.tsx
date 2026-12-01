import React, { useMemo, useState } from 'react';
import { ArrowRight, ArrowUpRight, Palmtree, Users, Stamp, Briefcase, Plane, MessageCircle, Star, Phone } from 'lucide-react';
import { ALL_PACKAGES, destinationsWithPackages, allUpcomingDepartures, findDestination } from '../../data/catalog';
import { VISA_GUIDES } from '../../data/visaGuides';
import { img, destinationImage } from '../../data/images';
import { CrmDestinationPick, CrmTestimonial } from '../../services/siteContent';
import { useSite } from '../../context/SiteContext';
import { Link, navigate } from '../../router';
import { formatPrice } from '../../utils/currency';
import { generateWhatsAppLink } from '../../utils/whatsapp';
import { MONTH_SHORT } from './travelMeta';
import { Reveal, CountUp, useInView } from './motion';
import { Section, Segmented } from './Shell';

const go = (to: string) => {
  if (to.startsWith('#')) document.querySelector(to)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  else navigate(to);
};

/* ── Who we are: one clear line, then real numbers from the catalogue ── */
export const Intro: React.FC = () => {
  const [ref, seen] = useInView<HTMLDListElement>(0.3);
  const stats = useMemo(
    () => [
      { n: ALL_PACKAGES.length, l: 'Holiday packages' },
      { n: destinationsWithPackages('domestic').length + destinationsWithPackages('international').length, l: 'Destinations' },
      { n: VISA_GUIDES.length, l: 'Visa countries' },
      { n: allUpcomingDepartures().length, l: 'Group departures' }
    ].filter((s) => s.n > 0),
    []
  );
  return (
    <Section
      tone="white"
      kicker="About TripGalileo"
      title={<>Your whole trip, <em>planned by one team</em></>}
      sub="Holidays in India and abroad, group tours, visas and business travel. You tell us the idea; we plan, book and look after it."
      className="hs-intro"
    >
      <dl ref={ref} className={`hs-stats ${seen ? 'is-in' : ''}`}>
        {stats.map((s, i) => (
          <div key={s.l} style={{ ['--i' as string]: i } as React.CSSProperties}>
            <dt><CountUp to={s.n} start={seen} /></dt>
            <dd>{s.l}</dd>
          </div>
        ))}
      </dl>
    </Section>
  );
};

/* ── What we offer: photo panels that open up ── */
const OFFERS = [
  { icon: Palmtree, title: 'Holiday packages', line: 'India and international trips, planned day by day.', to: '/packages', image: img('maldives2', 1200) },
  { icon: Users, title: 'Group tours', line: 'Fixed-date departures. Book a seat and join the group.', to: '/group-tours', image: img('srilanka', 1200) },
  { icon: Stamp, title: 'Visa assistance', line: 'Checklists, forms and appointments, handled for you.', to: '/visa', image: img('planning', 1200) },
  { icon: Briefcase, title: 'Corporate & MICE', line: 'Offsites, conferences and incentive trips.', to: '/corporate-mice', image: img('mice', 1200) },
  { icon: Plane, title: 'Flights, hotels & more', line: 'Send your route and dates. We share the options.', to: '#live-transit-engine', image: img('planeTakeoff', 1200) }
];

export const Offerings: React.FC = () => {
  const [active, setActive] = useState(0);
  return (
    <Section tone="sand" kicker="What we do" title="Everything for your trip, in one place" sub="Pick a service to see more.">
      <Reveal className="vy-panels">
        {OFFERS.map(({ icon: I, title, line, to, image }, i) => (
          <div
            key={title}
            className={`vy-panel ${active === i ? 'is-open' : ''}`}
            style={{ ['--i' as string]: i } as React.CSSProperties}
            onMouseEnter={() => setActive(i)}
            onFocus={() => setActive(i)}
            onClick={() => (active === i ? go(to) : setActive(i))}
            role="button"
            tabIndex={0}
            aria-expanded={active === i}
            onKeyDown={(e) => e.key === 'Enter' && go(to)}
          >
            <img src={image} alt="" loading="lazy" />
            <div className="vy-panel-body">
              <span className="vy-panel-icon"><I size={22} /></span>
              <strong>{title}</strong>
              <p>{line}</p>
              <span className="vy-panel-go">Explore <ArrowRight size={16} /></span>
            </div>
          </div>
        ))}
      </Reveal>
    </Section>
  );
};

/* ── Destinations: large photo tiles.
   The places shown (and their order/photos) come from CRM → Website Settings → Website Destinations.
   A tab with fewer than 4 CRM picks is topped up with destinations that have packages. ── */
interface DestTile { slug: string; name: string; image: string; count: number; from: number }

export const Destinations: React.FC<{ picks?: CrmDestinationPick[] }> = ({ picks = [] }) => {
  const [region, setRegion] = useState<'international' | 'domestic'>('international');
  const list = useMemo<DestTile[]>(() => {
    const stats = new Map(destinationsWithPackages(region).map((d) => [d.slug, d]));
    const tiles: DestTile[] = [];
    const seen = new Set<string>();
    [...picks].sort((a, b) => a.order - b.order).forEach((p) => {
      const info = findDestination(p.slug);
      if (!info || info.region !== region || seen.has(p.slug)) return;
      seen.add(p.slug);
      const st = stats.get(p.slug);
      tiles.push({ slug: p.slug, name: p.title || info.name, image: p.image || destinationImage(p.slug, 900), count: st?.count || 0, from: st?.from ?? Infinity });
    });
    if (tiles.length < 8) {
      [...stats.values()].sort((a, b) => b.count - a.count).forEach((d) => {
        if (tiles.length >= 8 || seen.has(d.slug)) return;
        seen.add(d.slug);
        tiles.push({ slug: d.slug, name: d.name, image: destinationImage(d.slug, 900), count: d.count, from: d.from });
      });
    }
    return tiles.slice(0, 8);
  }, [region, picks]);

  return (
    <Section
      tone="sky"
      kicker="Destinations"
      title="Where would you like to go?"
      sub="Tap a place to see every trip we have there."
      controls={<Segmented label="Region" value={region} onChange={setRegion} options={[['international', 'International'], ['domestic', 'India']]} />}
      foot={<Link to={`/${region}`} className="hs-btn">All {region === 'domestic' ? 'India' : 'international'} destinations <ArrowRight size={16} /></Link>}
    >
      <Reveal className="vy-dest-grid" key={region}>
        {list.map((d, i) => (
          <Link key={`${region}-${d.slug}`} to={`/${region}/${d.slug}`} className="vy-dest mo-item" style={{ ['--i' as string]: i } as React.CSSProperties}>
            <img
              src={d.image}
              alt=""
              loading="lazy"
              onError={(e) => {
                const fb = destinationImage(d.slug, 900);
                if (e.currentTarget.src !== fb) e.currentTarget.src = fb;
              }}
            />
            <span className="vy-dest-text">
              <strong>{d.name}</strong>
              <small>
                {d.count > 0 ? `${d.count} ${d.count === 1 ? 'trip' : 'trips'}` : 'Plan a trip'}
                {d.count > 0 && isFinite(d.from) && d.from > 0 ? ` · from ${formatPrice(d.from)}` : ''}
              </small>
            </span>
            <span className="vy-dest-go"><ArrowUpRight size={18} /></span>
          </Link>
        ))}
      </Reveal>
    </Section>
  );
};

/* ── Testimonials (CRM → Website Settings → Testimonials; hidden when there are none) ── */
export const Testimonials: React.FC<{ items?: CrmTestimonial[] }> = ({ items = [] }) => {
  if (!items.length) return null;
  return (
    <Section tone="sand" kicker="Reviews" title="What our travellers say">
      <Reveal className="hs-quotes">
        {items.slice(0, 6).map((t, i) => (
          <figure key={t.id} className="hs-quote mo-item" style={{ ['--i' as string]: i } as React.CSSProperties}>
            {t.rating > 0 && (
              <span className="hs-quote-stars" aria-label={`${t.rating} out of 5`}>
                {Array.from({ length: Math.round(t.rating) }, (_, k) => <Star key={k} size={15} fill="currentColor" />)}
              </span>
            )}
            <blockquote>“{t.quote}”</blockquote>
            <figcaption>
              {t.image ? <img src={t.image} alt="" loading="lazy" /> : <span className="hs-quote-avatar">{t.name.replace(/^mohd\.?\s*/i, '').charAt(0)}</span>}
              <span><strong>{t.name}</strong>{t.trip && <small>{t.trip}</small>}</span>
            </figcaption>
          </figure>
        ))}
      </Reveal>
    </Section>
  );
};

/* ── Group departures (real slots only) ── */
export const Departures: React.FC = () => {
  const rows = useMemo(() => allUpcomingDepartures().slice(0, 5), []);
  if (!rows.length) return null;
  return (
    <Section
      tone="sky"
      kicker="Group tours"
      title="Upcoming group departures"
      sub="Fixed dates, live seat counts. Book a seat and travel with a group."
      foot={<Link to="/group-tours" className="hs-btn">All departures <ArrowRight size={16} /></Link>}
    >
      <Reveal as="ul" className="vy-deps">
        {rows.map(({ pkg, slot }, i) => {
          const d = new Date(slot.startDate + 'T00:00:00');
          const booked = slot.totalSeats > 0 ? (slot.totalSeats - slot.remainingSeats) / slot.totalSeats : 0;
          return (
            <li key={slot.id} className="mo-item" style={{ ['--i' as string]: i } as React.CSSProperties}>
              <Link to={`/package/${pkg.slug}#departures`}>
                <span className="vy-dep-date"><b>{String(d.getDate()).padStart(2, '0')}</b>{MONTH_SHORT[d.getMonth()]}</span>
                <span className="vy-dep-name">{pkg.title.split(':')[0]}<small>{pkg.durationNights}N / {pkg.durationDays}D</small></span>
                <span className={`vy-dep-seats ${slot.remainingSeats <= 8 ? 'is-low' : ''}`}>
                  {slot.remainingSeats} of {slot.totalSeats} seats left
                  <i><span style={{ ['--w' as string]: `${Math.round(booked * 100)}%` } as React.CSSProperties} /></i>
                </span>
                <span className="vy-dep-price">{slot.prices[0] ? formatPrice(slot.prices[0].amount) : 'On request'}</span>
                <ArrowUpRight size={18} className="vy-dep-go" />
              </Link>
            </li>
          );
        })}
      </Reveal>
    </Section>
  );
};

/* ── Closing call to action ── */
export const ClosingCta: React.FC = () => {
  const { tenant } = useSite();
  return (
    <section className="hs hs-white hs-cta-wrap">
      <div className="container">
        <Reveal className="hs-cta">
          <img src={img('maldives', 1600)} alt="" loading="lazy" />
          <div className="hs-cta-body">
            <span className="hs-kicker">Ready when you are</span>
            <h2>Tell us your idea. We'll plan the rest.</h2>
            <p>Share where and when. You get a day-by-day plan and a clear quote, with no payment needed to ask.</p>
            <div className="hs-cta-btns">
              <button type="button" className="hs-btn is-light" onClick={() => navigate('/enquiry')}>Plan my trip <ArrowRight size={16} /></button>
              <a className="hs-btn is-wa" href={generateWhatsAppLink(tenant.whatsappNumber, `Hi ${tenant.agencyName}! I'd like help planning a trip.`)} target="_blank" rel="noopener noreferrer">
                <MessageCircle size={16} /> WhatsApp us
              </a>
              {tenant.contactPhone && (
                <a className="hs-btn is-ghost" href={`tel:${tenant.contactPhone.replace(/\s/g, '')}`}><Phone size={16} /> {tenant.contactPhone}</a>
              )}
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
};
