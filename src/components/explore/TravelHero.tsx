import React, { useEffect, useState } from 'react';
import { ArrowRight, BadgeCheck, Check, MessageCircle, UserPlus, Sparkles } from 'lucide-react';
import { navigate } from '../../router';
import { useSite } from '../../context/SiteContext';
import { clientDisplayName } from '../../services/clientAuth';

/**
 * The first screen of the traveller site (in place of the globe): the original front-page slideshow
 * (one-word title, a line and a button per photo, slow zoom and cross-fade) inside a framed hero;
 * the search box below overlaps its bottom edge (the box is SuperSearch, unchanged).
 */
const SLIDES = [
  { image: '/images/hero/slide-1-mountains.jpg', title: 'Travel', line: 'With purpose. Book retreats, active tours, and boutique stays in one place.', button: 'Explore Retreats', to: '/packages' },
  { image: '/images/hero/slide-2-beach.jpg', title: 'Escape', line: 'Untouched coastal hideaways, private islands, and azure ocean sanctuaries.', button: 'Explore Islands', to: '/international/maldives' },
  { image: '/images/hero/slide-3-wildlife.jpg', title: 'Wild', line: 'Untamed golden savannas, big-game trails and luxury safari camps.', button: 'Explore Safaris', to: '/international/kenya' },
  { image: '/images/hero/slide-4-tajmahal.jpg', title: 'Heritage', line: 'Imperial palaces, timeless monuments, and royal bespoke hospitality.', button: 'Explore Heritage', to: '/domestic/uttarpradesh' },
  { image: '/images/hero/slide-5-balloons.jpg', title: 'Journey', line: 'Sunrise balloon expeditions, surreal landscapes, and unforgettable journeys.', button: 'Explore Cappadocia', to: '/international/turkey' },
  { image: '/images/hero/slide-6-snow-town.jpg', title: 'Alpine', line: 'Snow-capped peaks, pine-scented valleys, and cozy winter retreats.', button: 'Explore Winter', to: '/domestic/manali' },
  { image: '/images/hero/slide-7-lake-boat.jpg', title: 'Serenity', line: 'Hidden limestone coves, emerald waters, and untouched tropical wonders.', button: 'Explore Waters', to: '/international/thailand' },
  { image: '/images/hero/slide-8-paris.png', title: 'Wander', line: 'Iconic European capitals, world-renowned architecture, and timeless romance.', button: 'Explore Europe', to: '/international/france' },
  { image: '/images/hero/slide-9-dubai.jpg', title: 'Luxury', line: 'Ultra-modern skylines, desert glamour, and world-class luxury hospitality.', button: 'Explore Dubai', to: '/international/dubai' }
];

export const TravelHero: React.FC<{ onExplore: () => void }> = () => {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = window.setInterval(() => setI((n) => (n + 1) % SLIDES.length), 3500);
    return () => window.clearInterval(t);
  }, [i]);

  return (
    <section className="th" aria-label="TripGalileo">
      <div className="th-frame">
        {SLIDES.map((x, n) => (
          <img key={x.image} className={`th-photo${n === i ? ' is-on' : ''}`} src={x.image} alt={n === i ? x.title : ''} aria-hidden={n !== i} loading={n === 0 ? 'eager' : 'lazy'} />
        ))}
        <div className="th-shade" aria-hidden="true" />

        <div className="th-in">
          {/* Every slide's words stay on the page (only the current one shows), so a translated page
              has them all translated already when the photo changes. */}
          <div className="th-copy">
            <p className="th-eyebrow">Holidays · Flights · Hotels · Cabs · Visas</p>
            <div className="th-stack">
              {SLIDES.map((x, n) => (
                <div key={x.image} className={`th-slide${n === i ? ' is-on' : ''}`} aria-hidden={n !== i}>
                  <h1>{x.title}</h1>
                  <p className="th-lede">{x.line}</p>
                </div>
              ))}
            </div>
            <div className="th-acts">
              <span className="th-stack">
                {SLIDES.map((x, n) => (
                  <button key={x.image} type="button" className={`th-btn is-light th-slide${n === i ? ' is-on' : ''}`} aria-hidden={n !== i} tabIndex={n === i ? 0 : -1} onClick={() => navigate(x.to)}>{x.button} <ArrowRight size={17} /></button>
                ))}
              </span>
              <button type="button" className="th-btn is-ghost" onClick={() => navigate('/make-your-own-package')}><Sparkles size={15} /> Make your own package</button>
            </div>
            <ul className="th-trust">
              <li><BadgeCheck size={16} /> Real travel experts</li>
              <li><MessageCircle size={16} /> Quotes on WhatsApp</li>
              <li><UserPlus size={16} /> Free to sign up</li>
            </ul>
          </div>
          <div className="th-dots" role="tablist" aria-label="Slides">
            {SLIDES.map((x, n) => <button key={x.image} type="button" role="tab" aria-selected={n === i} aria-label={x.title} className={n === i ? 'is-on' : ''} onClick={() => setI(n)} />)}
          </div>
        </div>
      </div>
    </section>
  );
};

/** why it is worth signing up: plain benefits that are all real on the site today */
const PERKS = ['Save trips and hotels to your wishlist', 'Get quotes on WhatsApp in minutes', 'Lock a holiday price now, pay later', 'Every booking and voucher in one place'];

/** red strip at the top of the traveller site: sign up free. It always stays; signed in, it says hello and opens My bookings. */
export const SignupRibbon: React.FC = () => {
  const { client, openSignIn } = useSite();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (client || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const t = window.setInterval(() => setN((x) => (x + 1) % PERKS.length), 3200);
    return () => window.clearInterval(t);
  }, [client]);
  const first = client ? clientDisplayName(client).split(/[\s@]/)[0] : '';
  return (
    <div className="th-ribbon">
      <div className="th-ribbon-in">
        {client ? (
          <>
            <span className="th-rb-text"><Sparkles size={15} className="th-rb-spark" /><b>{first ? `Welcome, ${first}!` : 'Welcome back!'}</b><span className="th-ribbon-more"> Your trips, quotes and bookings are all in one place.</span></span>
            <button type="button" onClick={() => navigate('/account')} data-testid="ribbon-account">My bookings <ArrowRight size={14} /></button>
          </>
        ) : (
          <>
            <span className="th-rb-text">
              <Sparkles size={15} className="th-rb-spark" />
              <b>Sign up free</b><span className="th-rb-sep">·</span><span className="th-rb-quick">takes 30 seconds</span>
              <span className="th-rb-perk" aria-live="polite"><Check size={14} /> <span key={n} className="th-rb-perk-t">{PERKS[n]}</span></span>
            </span>
            <button type="button" className="th-rb-cta" onClick={() => openSignIn(undefined, 'signup')} data-guide="signup">Sign up free <ArrowRight size={14} /></button>
          </>
        )}
      </div>
    </div>
  );
};
