import React from 'react';
import { Check, Clock, Star } from 'lucide-react';
import { navigate } from '../../router';
import { formatPrice } from '../../utils/currency';
import { ActivityCard, tourUrl } from '../../services/activities';

/** one tour in a list (Things to do, Cruises): photo, title, duration, free cancellation, rating, from price */
export const TourCard: React.FC<{ a: ActivityCard; date: string; pax?: { a: number; c: number } }> = ({ a, date, pax }) => {
  const to = tourUrl(a.code, date, pax);
  return (
  <a className="act-card" href={to} onClick={(e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); navigate(to); }} data-testid="act-card">
    <div className="act-card-img">{a.image ? <img src={a.image} alt="" loading="lazy" decoding="async" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} /> : <span />}</div>
    <div className="act-card-b">
      <h3>{a.title}</h3>
      <div className="act-card-meta">
        {a.duration && <span><Clock size={13} /> {a.duration}</span>}
        {a.flags.includes('Free cancellation') && <span className="is-good"><Check size={13} /> Free cancellation</span>}
      </div>
      {a.reviews > 0 && (
        <div className="act-rate"><b>{a.rating.toFixed(1)}</b><Star size={13} fill="currentColor" /><span>({a.reviews.toLocaleString('en-IN')} reviews)</span></div>
      )}
      <div className="act-card-f">
        {a.flags.filter((f) => f !== 'Free cancellation').slice(0, 2).map((f) => <i key={f}>{f}</i>)}
        <span className="act-price">
          {a.from > 0 ? <><small>from</small>{a.was > a.from && <s>{formatPrice(a.was)}</s>}<b>{formatPrice(a.from)}</b></> : <small>Price on request</small>}
        </span>
      </div>
    </div>
  </a>
);
};
