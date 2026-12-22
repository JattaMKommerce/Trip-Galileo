import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, MapPin, Quote, Star } from 'lucide-react';
import type { CrmTestimonial } from '../../services/siteContent';
import { placeImageFromTitle } from '../../data/images';
import { navigate } from '../../router';
import '../../styles/stories.css';

/**
 * Traveller stories: the testimonials the team keeps in the CRM (Website → Testimonials), as review cards.
 * Stars come only from the rating saved in the CRM: a story without a rating shows no stars (never made up).
 */
const initials = (n: string) => n.split(/[\s.]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');
const HUES = ['#F15B50', '#7B4BB7', '#12A06E', '#2F80ED', '#E08A00', '#C2185B'];

const Stars: React.FC<{ n: number; size?: number }> = ({ n, size = 15 }) => (
  <span className="st-stars" aria-label={`${n} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((i) => <Star key={i} size={size} className={i <= Math.round(n) ? 'on' : ''} />)}
  </span>
);

const Avatar: React.FC<{ t: CrmTestimonial; i: number; big?: boolean }> = ({ t, i, big }) => {
  const [bad, setBad] = useState(!t.image);
  return (
    <span className={`st-av${big ? ' is-big' : ''}`} style={{ background: HUES[i % HUES.length] }}>
      {!bad ? <img src={t.image} alt="" loading="lazy" onError={() => setBad(true)} /> : initials(t.name)}
    </span>
  );
};

export const TravellerStories: React.FC<{ list: CrmTestimonial[] }> = ({ list }) => {
  const [at, setAt] = useState(0);
  const paused = useRef(false);
  const rated = list.filter((t) => t.rating > 0);
  const avg = rated.length ? rated.reduce((s, t) => s + t.rating, 0) / rated.length : 0;
  const places = [...new Set(list.map((t) => t.trip).filter(Boolean))];
  // the featured story turns every 6 s (not while the visitor is reading it)
  useEffect(() => {
    if (list.length < 2) return;
    const t = setInterval(() => { if (!paused.current) setAt((a) => (a + 1) % list.length); }, 6000);
    return () => clearInterval(t);
  }, [list.length]);
  if (!list.length) return null;
  const f = list[at % list.length]!;
  const fPhoto = placeImageFromTitle(f.trip || '', 1200);
  return (
    <section className="st" aria-labelledby="stories-title" data-testid="traveller-stories">
      <header className="st-head">
        <div>
          <span className="st-kicker">Traveller stories</span>
          <h2 id="stories-title">Trips people remember</h2>
          <p>In their own words: {list.length} travellers on their trips to {places.slice(0, 4).join(', ')}{places.length > 4 ? ' and more' : ''}.</p>
        </div>
        {rated.length > 0 && (
          <div className="st-score" data-testid="stories-score">
            <b>{avg.toFixed(1)}</b>
            <span><Stars n={avg} size={17} /><small>from {rated.length} rated {rated.length === 1 ? 'story' : 'stories'}</small></span>
          </div>
        )}
      </header>

      <div className="st-stage" onMouseEnter={() => { paused.current = true; }} onMouseLeave={() => { paused.current = false; }}>
        <figure className="st-feature" key={f.id}>
          <div className="st-photo" style={fPhoto ? { backgroundImage: `url(${fPhoto})` } : undefined}>
            {f.trip && <span className="st-place"><MapPin size={13} /> {f.trip}</span>}
          </div>
          <div className="st-body">
            <Quote size={34} className="st-q" />
            {f.rating > 0 && <Stars n={f.rating} size={18} />}
            <blockquote>{f.quote}</blockquote>
            <figcaption>
              <Avatar t={f} i={at} big />
              <span><b>{f.name}</b>{f.trip && <small>Travelled to {f.trip} with TripGalileo</small>}</span>
            </figcaption>
            {f.trip && <button type="button" className="st-cta" onClick={() => navigate(`/packages?q=${encodeURIComponent(f.trip)}`)}>See {f.trip} holidays <ChevronRight size={15} /></button>}
          </div>
        </figure>
        {list.length > 1 && (
          <div className="st-nav">
            <button type="button" aria-label="Previous story" onClick={() => setAt((a) => (a - 1 + list.length) % list.length)}><ChevronLeft size={18} /></button>
            <span className="st-dots">{list.map((t, i) => <i key={t.id} className={i === at % list.length ? 'on' : ''} />)}</span>
            <button type="button" aria-label="Next story" onClick={() => setAt((a) => (a + 1) % list.length)}><ChevronRight size={18} /></button>
          </div>
        )}
      </div>

      {list.length > 1 && (
        <div className="st-wall">
          {list.map((t, i) => (
            <button type="button" key={t.id} className={`st-card${i === at % list.length ? ' is-on' : ''}`} onClick={() => setAt(i)} data-testid="story-card">
              <span className="st-card-top">
                <Avatar t={t} i={i} />
                <span><b>{t.name}</b>{t.trip && <small><MapPin size={11} /> {t.trip}</small>}</span>
              </span>
              {t.rating > 0 && <Stars n={t.rating} size={13} />}
              <span className="st-card-q">“{t.quote}”</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
};
