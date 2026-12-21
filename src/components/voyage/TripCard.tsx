import React from 'react';
import { Heart, ArrowUpRight, MapPin, Clock } from 'lucide-react';
import { HolidayPackage } from '../../types/travel';
import { useSite } from '../../context/SiteContext';
import { priceLabel } from '../lux/util';
import { formatPrice } from '../../utils/currency';
import { demoPackagePrice } from '../../data/demoPrices';
import { useTripBoard, openTripBoard } from './tripBoard';
import { nextDeparture, themeWords, niceTitle } from './travelMeta';

interface Props {
  pkg: HolidayPackage;
  onOpen: (pkg: HolidayPackage) => void;
  onEnquire?: (pkg: HolidayPackage) => void;
}

/** Trip card: large photo with duration, then place, title, themes and price with two clear actions. */
export const TripCard: React.FC<Props> = ({ pkg, onOpen, onEnquire }) => {
  const { openLead, client } = useSite();
  const board = useTripBoard();
  const saved = board.has(pkg.slug);
  const dep = nextDeparture(pkg);
  const open = () => onOpen(pkg);
  const tags = themeWords(pkg).slice(0, 2);

  return (
    <article className="tc">
      <div className="tc-img" onClick={open} role="button" tabIndex={0} aria-label={`View ${pkg.title}`} onKeyDown={(e) => e.key === 'Enter' && open()}>
        <img src={pkg.imageUrl} alt="" loading="lazy" />
        {pkg.sample && <span className="tg-sample-tag">Sample</span>}
        <span className="tc-dur"><Clock size={13} /> {pkg.durationNights}N / {pkg.durationDays}D</span>
        {dep && dep.remainingSeats <= 10 && <span className="tc-tag">{dep.remainingSeats} seats left</span>}
        <button
          type="button"
          className={`tc-heart ${saved ? 'is-on' : ''}`}
          aria-pressed={saved}
          aria-label={saved ? 'Remove from wishlist' : 'Add to wishlist'}
          onClick={(e) => {
            e.stopPropagation();
            const first = !saved && board.ids.length === 0;
            board.toggle(pkg.slug);
            if (first && !client) window.dispatchEvent(new CustomEvent('tg:signup-nudge'));
            else if (first) setTimeout(openTripBoard, 350);
          }}
        >
          <Heart size={17} fill={saved ? 'currentColor' : 'none'} />
        </button>
      </div>
      <div className="tc-body">
        <span className="tc-meta">
          <MapPin size={13} />
          <span>{pkg.destinationName}{pkg.agencyName && pkg.agencyName !== 'TripGalileo' ? ` · by ${pkg.agencyName}` : ''}</span>
        </span>
        <h3 className="tc-title" onClick={open}>{niceTitle(pkg.title)}</h3>
        {tags.length > 0 && <div className="tc-tags">{tags.map((t) => <span key={t}>{t}</span>)}</div>}
        <div className="tc-foot">
          <span className="tc-price">
            {pkg.startingPrice > 0 ? (
              <><small>Starting from</small><b>{priceLabel(pkg)}</b></>
            ) : (
              <><small>Sample price</small><b>{formatPrice(demoPackagePrice(pkg))}</b></>
            )}
          </span>
          <span className="tc-actions">
            <button type="button" className="tc-view" onClick={open}>View</button>
            <button type="button" className="tc-enquire" onClick={() => (onEnquire ? onEnquire(pkg) : openLead({ pkg }))}>
              Enquire <ArrowUpRight size={15} />
            </button>
          </span>
        </div>
      </div>
    </article>
  );
};
