import React from 'react';
import { Heart } from 'lucide-react';
import { navigate } from '../router';
import { useTripBoard } from '../components/voyage/tripBoard';
import { formatPrice } from '../utils/currency';
import { HolidayPackage } from '../types/travel';

/** Holiday cards in the app's style (home rails, every holiday list, Saved). */

export const price = (p: HolidayPackage) => (p.startingPrice > 0 ? `From ${formatPrice(p.startingPrice, p.currency)}` : 'Price on request');

export const SaveButton: React.FC<{ slug: string }> = ({ slug }) => {
  const board = useTripBoard();
  const on = board.has(slug);
  return (
    <button
      type="button"
      className={`app-save${on ? ' is-on' : ''}`}
      aria-label={on ? 'Remove from saved' : 'Save'}
      aria-pressed={on}
      onClick={(e) => { e.stopPropagation(); board.toggle(slug); }}
    >
      <Heart size={17} strokeWidth={2.2} fill={on ? 'currentColor' : 'none'} />
    </button>
  );
};

export const AppPackageCard: React.FC<{ pkg: HolidayPackage; wide?: boolean }> = ({ pkg, wide }) => (
  <article className={`app-pcard${wide ? ' is-wide' : ''}`} onClick={() => navigate(`/package/${pkg.slug}`)}>
    <div className="app-pcard-img">
      <img src={pkg.imageUrl} alt="" loading="lazy" />
      <span className="app-chip">{pkg.durationNights}N · {pkg.durationDays}D</span>
      <SaveButton slug={pkg.slug} />
    </div>
    <h3>{pkg.title}</h3>
    <p className="app-muted">{pkg.destinationName}</p>
    <p className="app-price">{price(pkg)}</p>
  </article>
);

