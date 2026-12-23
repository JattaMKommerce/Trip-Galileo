import React, { useState } from 'react';
import { ChevronRight, MapPin, Quote, Star } from 'lucide-react';
import type { CrmTestimonial } from '../../services/siteContent';
import { placeImageFromTitle } from '../../data/images';
import { navigate } from '../../router';
import '../../styles/stories.css';

/**
 * Traveller stories: the testimonials the team keeps in the CRM (Website → Testimonials), as review cards.
 * Stars come only from the rating saved in the CRM (Star rating on the testimonial form): a story without a
 * rating shows no stars (never made up).
 */
/** a luxury photo for the featured story's trip (the spot the guest went to); other places use the usual place photo */
const STORY_PHOTO: Record<string, string> = {
  dubai: 'dubai', maldives: 'maldives', thailand: 'thailand', phuket: 'thailand', krabi: 'thailand', kashmir: 'kashmir', srinagar: 'kashmir',
  singapore: 'singapore', bali: 'bali', indonesia: 'bali', italy: 'italy', rome: 'italy', venice: 'italy', florence: 'italy'
};
const storyPhoto = (trip: string) => {
  const t = trip.toLowerCase();
  const k = Object.keys(STORY_PHOTO).find((x) => t.includes(x));
  return k ? `/images/stories/${STORY_PHOTO[k]}.webp` : placeImageFromTitle(trip, 1400);
};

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

const WORDS: Array<[number, string]> = [[5, 'Excellent'], [4, 'Very good'], [3, 'Average'], [2, 'Poor'], [1, 'Terrible']];

/** a trip photo shown whole (never cropped): the same photo, blurred, fills the space around it */
const FullPhoto: React.FC<{ src: string; place: string }> = ({ src, place }) => (
  <figure className="st-ph">
    <img className="st-ph-bg" src={src} alt="" aria-hidden="true" loading="lazy" />
    <img className="st-ph-img" src={src} alt={`${place} trip`} loading="lazy" />
    <figcaption><MapPin size={12} /> {place}</figcaption>
  </figure>
);

/**
 * Laid out like a review site: the summary on the left (score, how many gave each star, filter by trip),
 * the reviews on the right, each with the guest's stars, words and the trip's photo.
 */
export const TravellerStories: React.FC<{ list: CrmTestimonial[] }> = ({ list }) => {
  const [trip, setTrip] = useState('');
  const [all, setAll] = useState(false);
  const rated = list.filter((t) => t.rating > 0);
  const avg = rated.length ? rated.reduce((s, t) => s + t.rating, 0) / rated.length : 0;
  const places = [...new Set(list.map((t) => t.trip.trim()).filter(Boolean))];
  if (!list.length) return null;
  const shown = list.filter((t) => !trip || t.trip.trim() === trip);
  const few = all ? shown : shown.slice(0, 4);
  return (
    <section className="st st-ta" aria-labelledby="stories-title" data-testid="traveller-stories">
      <header className="st-head">
        <div>
          <span className="st-kicker">Traveller stories</span>
          <h2 id="stories-title">Trips people remember</h2>
          <p>In their own words: {list.length} travellers on their trips to {places.slice(0, 4).join(', ')}{places.length > 4 ? ' and more' : ''}.</p>
        </div>
      </header>
      <div className="st-ta-grid">
        <aside className="st-sum">
          {rated.length > 0 ? (
            <div className="st-score" data-testid="stories-score">
              <b>{avg.toFixed(1)}</b>
              <span><Stars n={avg} size={18} /><small>{rated.length} {rated.length === 1 ? 'review' : 'reviews'} with stars</small></span>
            </div>
          ) : (
            <div className="st-score is-plain"><Quote size={26} /><span><b>{list.length} reviews</b><small>from TripGalileo travellers</small></span></div>
          )}
          {rated.length > 0 && (
            <ul className="st-bars" aria-label="How many travellers gave each star">
              {WORDS.map(([n, w]) => {
                const c = rated.filter((t) => Math.round(t.rating) === n).length;
                return <li key={n}><span>{w}</span><i><em style={{ width: `${(c / rated.length) * 100}%` }} /></i><small>{c}</small></li>;
              })}
            </ul>
          )}
          {places.length > 1 && (
            <div className="st-trips">
              <h4>Filter by trip</h4>
              <div>
                <button type="button" className={!trip ? 'on' : ''} onClick={() => setTrip('')}>All</button>
                {places.map((p) => <button key={p} type="button" className={trip === p ? 'on' : ''} onClick={() => setTrip(p)} data-testid="story-trip">{p}</button>)}
              </div>
            </div>
          )}
          <button type="button" className="st-plan" onClick={() => navigate('/packages')}>Plan a trip like these <ChevronRight size={15} /></button>
        </aside>
        <div className="st-list">
          {few.map((t, i) => (
            <article className="st-rev" key={t.id} data-testid="story-card">
              <header>
                <Avatar t={t} i={i} />
                <span><b>{t.name}</b>{t.trip && <small>Travelled to {t.trip.trim()} with TripGalileo</small>}</span>
              </header>
              {t.rating > 0 && <Stars n={t.rating} size={16} />}
              <p>“{t.quote}”</p>
              {t.trip && storyPhoto(t.trip) && <FullPhoto src={storyPhoto(t.trip) as string} place={t.trip.trim()} />}
              {t.trip && <button type="button" className="st-cta" onClick={() => navigate(`/packages?q=${encodeURIComponent(t.trip.trim())}`)}>See {t.trip.trim()} holidays <ChevronRight size={15} /></button>}
            </article>
          ))}
          {shown.length > 4 && <button type="button" className="st-all" onClick={() => setAll(!all)}>{all ? 'Show fewer reviews' : `Read all ${shown.length} reviews`}</button>}
        </div>
      </div>
    </section>
  );
};
