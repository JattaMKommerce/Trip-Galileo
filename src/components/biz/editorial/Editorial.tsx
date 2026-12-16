import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ArrowUpRight, CalendarCheck } from 'lucide-react';
import { Link } from '../../../router';
import { ALL_PACKAGES } from '../../../data/catalog';
import { img, ImageKey } from '../../../data/images';
import { niceTitle } from '../../voyage/travelMeta';

/**
 * The business landing, editorial edition: real photography of real marketplace packages,
 * set like a travel magazine. Every place shown links to a package that is live on TripGalileo.
 */

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
/** the first live package for a place (matched on its title or link, as packages come and go) */
const pkg = (match: RegExp) => ALL_PACKAGES.find((p) => match.test(p.title) || match.test(p.slug));

interface Scene { place: string; country: string; photo: ImageKey; match: RegExp }
const SCENES: Scene[] = [
  { place: 'Paris', country: 'France', photo: 'paris', match: /europe/i },
  { place: 'Maldives', country: 'Indian Ocean', photo: 'maldives2', match: /maldives/i },
  { place: 'Lauterbrunnen', country: 'Switzerland', photo: 'switzerland', match: /switzerland|swiss/i },
  { place: 'Dubai', country: 'United Arab Emirates', photo: 'dubai', match: /dubai/i },
  { place: 'Kashmir', country: 'India', photo: 'kashmir', match: /kashmir/i }
];
const SLIDE_MS = 6500;

/** The hero: a full-bleed, slowly moving photograph of a real package, with the pitch over it. */
export const HeroGallery: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [i, setI] = useState(0);
  const [loaded, setLoaded] = useState<Record<number, boolean>>({ 0: false });
  useEffect(() => {
    if (reduced()) return;
    const t = window.setTimeout(() => setI((x) => (x + 1) % SCENES.length), SLIDE_MS);
    return () => clearTimeout(t);
  }, [i]);
  // load the next photo a little ahead so the change is seamless
  const keep = useMemo(() => new Set([i, (i + 1) % SCENES.length, (i + SCENES.length - 1) % SCENES.length]), [i]);
  const s = SCENES[i];
  const p = pkg(s.match);
  return (
    <section className="ed-hero">
      <div className="ed-frame">
        {SCENES.map((sc, k) => (keep.has(k) || loaded[k]) && (
          <img
            key={sc.place}
            className={`ed-shot ${k === i ? 'is-on' : ''}`}
            src={img(sc.photo, 2200)}
            alt=""
            fetchPriority={k === 0 ? 'high' : 'auto'}
            onLoad={() => setLoaded((l) => ({ ...l, [k]: true }))}
          />
        ))}
        <div className="ed-shade" aria-hidden />
        <div className="ed-content">{children}</div>

        <div className="ed-bar">
          <ol className="ed-places" aria-label="Places">
            {SCENES.map((sc, k) => (
              <li key={sc.place}>
                <button type="button" className={k === i ? 'is-on' : ''} onClick={() => setI(k)} aria-label={`Show ${sc.place}`}>
                  <span>{sc.place}</span>
                  <i style={{ animationDuration: `${SLIDE_MS}ms` }} />
                </button>
              </li>
            ))}
          </ol>
          {p && (
            <Link to={`/package/${p.slug}`} className="ed-now" key={s.place}>
              <span className="ed-now-k">On the marketplace now</span>
              <b>{niceTitle(p.title)}</b>
              <span>{s.place}, {s.country} · {p.durationNights} nights{p.startingPrice ? ` · from ${inr(p.startingPrice)}` : ''}</span>
              <ArrowUpRight size={18} className="ed-now-go" />
            </Link>
          )}
        </div>
      </div>
    </section>
  );
};

interface Tile { match: RegExp; place: string; photo: ImageKey; size?: 'tall' | 'wide' }
const TILES: Tile[] = [
  { match: /europe/i, place: 'Europe', photo: 'paris', size: 'tall' },
  { match: /maldives/i, place: 'Maldives', photo: 'maldives' },
  { match: /switzerland|swiss/i, place: 'Switzerland', photo: 'switzerland' },
  { match: /bali/i, place: 'Bali', photo: 'bali', size: 'tall' },
  { match: /kashmir/i, place: 'Kashmir', photo: 'kashmir' },
  { match: /dubai/i, place: 'Dubai', photo: 'dubai' }
];

/** Real packages from the marketplace, as a magazine spread. */
export const DestinationMosaic: React.FC = () => {
  const tiles = TILES.map((t) => ({ ...t, p: pkg(t.match) })).filter((t) => t.p);
  return (
    <div className="ed-mosaic">
      {tiles.map(({ place, photo, size, p }) => (
        <Link key={place} to={`/package/${p!.slug}`} className={`ed-tile ${size ? `is-${size}` : ''}`}>
          <img src={img(photo, size === 'tall' ? 1100 : 900)} alt="" loading="lazy" />
          <span className="ed-tile-text">
            <b>{place}</b>
            <small>{p!.durationNights} nights{p!.startingPrice ? ` · from ${inr(p!.startingPrice)}` : ''}</small>
          </span>
          <ArrowUpRight size={18} className="ed-tile-go" />
        </Link>
      ))}
    </div>
  );
};

/** The closing call to action, over a photograph. */
export const PhotoCta: React.FC<{ onBookDemo: () => void; onGetStarted: () => void }> = ({ onBookDemo, onGetStarted }) => (
  <div className="ed-cta">
    <img src={img('greece', 2000)} alt="" loading="lazy" />
    <div className="ed-cta-in">
      <span className="ed-eyebrow">Santorini, Greece</span>
      <h2>Let’s see what TripGalileo <em>can do for you</em></h2>
      <p>Book a live demo with your own packages, or jump straight into the marketplace.</p>
      <div className="ed-cta-btns">
        <button type="button" className="ed-btn is-light" onClick={onBookDemo}><CalendarCheck size={18} /> Book a demo</button>
        <button type="button" className="ed-btn is-ghost" onClick={onGetStarted}>Get started <ArrowRight size={18} /></button>
      </div>
    </div>
  </div>
);
