import React, { useEffect, useState } from 'react';
import { ArrowRight, BadgeCheck, MessageCircle, UserPlus } from 'lucide-react';
import { Link, navigate } from '../../router';
import { useSite } from '../../context/SiteContext';
import { destinationImage } from '../../data/images';
import { packagesForDestination } from '../../data/catalog';

/**
 * The first screen of the traveller site (in place of the globe): one large travel photo that
 * changes slowly between real destinations, a plain promise, two actions, and the search box
 * below overlapping its bottom edge (the box is SuperSearch, unchanged).
 */
const SLIDES = [
  { slug: 'maldives', region: 'international', name: 'Maldives', line: 'Overwater villas and coral lagoons' },
  { slug: 'switzerland', region: 'international', name: 'Switzerland', line: 'Alpine lakes and mountain railways' },
  { slug: 'kashmir', region: 'domestic', name: 'Kashmir', line: 'Houseboats, meadows and snow peaks' },
  { slug: 'bali', region: 'international', name: 'Bali', line: 'Rice terraces, temples and beaches' },
  { slug: 'ladak', region: 'domestic', name: 'Ladakh', line: 'High passes and turquoise lakes' }
] as const;

export const TravelHero: React.FC<{ onExplore: () => void }> = ({ onExplore }) => {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = window.setInterval(() => setI((n) => (n + 1) % SLIDES.length), 7000);
    return () => window.clearInterval(t);
  }, []);
  const s = SLIDES[i];
  const count = packagesForDestination(s.slug).length;
  const to = `/${s.region}/${s.slug}`;

  return (
    <section className="th" aria-label="TripGalileo">
      <div className="th-frame">
        {SLIDES.map((x, n) => (
          <img key={x.slug} className={`th-photo${n === i ? ' is-on' : ''}`} src={destinationImage(x.slug, 2000)} alt={n === i ? x.name : ''} aria-hidden={n !== i} loading={n === 0 ? 'eager' : 'lazy'} />
        ))}
        <div className="th-shade" aria-hidden="true" />

        <div className="th-in">
          <div className="th-copy">
            <p className="th-eyebrow">Holidays · Flights · Hotels · Cabs · Visas</p>
            <h1>Your next holiday,<br /><em>planned for you.</em></h1>
            <p className="th-lede">Holidays in India and abroad, flights, hotels, cabs and visas, booked in one place and checked by real travel experts.</p>
            <div className="th-acts">
              <button type="button" className="th-btn is-light" onClick={onExplore}>Explore holidays <ArrowRight size={17} /></button>
              <button type="button" className="th-btn is-ghost" onClick={() => navigate('/enquiry')}>Plan my trip</button>
            </div>
            <ul className="th-trust">
              <li><BadgeCheck size={16} /> Real travel experts</li>
              <li><MessageCircle size={16} /> Quotes on WhatsApp</li>
              <li><UserPlus size={16} /> Free to sign up</li>
            </ul>
          </div>

          <Link to={to} className="th-place" aria-label={`${s.name} holidays`}>
            <span><b>{s.name}</b><small>{s.line}{count ? ` · ${count} holiday${count > 1 ? 's' : ''}` : ''}</small></span>
            <ArrowRight size={18} />
          </Link>
          <div className="th-dots" role="tablist" aria-label="Destinations">
            {SLIDES.map((x, n) => <button key={x.slug} type="button" role="tab" aria-selected={n === i} aria-label={x.name} className={n === i ? 'is-on' : ''} onClick={() => setI(n)} />)}
          </div>
        </div>
      </div>
    </section>
  );
};

/** red strip at the top of the traveller site: sign up free (hidden once signed in) */
export const SignupRibbon: React.FC = () => {
  const { client, openSignIn } = useSite();
  if (client) return null;
  return (
    <div className="th-ribbon">
      <div className="th-ribbon-in">
        <span><b>Sign up for free</b><span className="th-ribbon-more"> and save trips, get quotes on WhatsApp and track every booking in one place.</span></span>
        <button type="button" onClick={() => openSignIn(undefined, 'signup')}>Sign up free <ArrowRight size={14} /></button>
      </div>
    </div>
  );
};
