import React from 'react';
import { Heart, Hotel, Plane, Car, Utensils, Camera, Stamp, Clock, Lock, ChevronRight, Users } from 'lucide-react';
import { HolidayPackage } from '../../types/travel';
import { HolidayFacts } from '../../services/crm';
import { useSite } from '../../context/SiteContext';
import { formatPrice } from '../../utils/currency';
import { navigate } from '../../router';
import { useTripBoard, openTripBoard } from '../voyage/tripBoard';
import { Guests, placesOf, routeOf, soonDeparture } from './holidayData';
import { vibeOf } from '../../utils/vibe';

interface Props {
  pkg: HolidayPackage;
  facts?: HolidayFacts;
  price: number;
  guests: Guests;
  views?: number;
  /** query to carry to the package page (from, date, guests) */
  trip: (extra?: Record<string, string>) => string;
}

const fmtDay = (iso: string) => new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/** One holiday in the results: photo, route with nights, what is included, hotel categories, price and actions. */
export const HolidayCard: React.FC<Props> = ({ pkg, facts, price, guests, views = 0, trip }) => {
  const { openLead, client } = useSite();
  const board = useTripBoard();
  const saved = board.has(pkg.slug);
  const route = routeOf(pkg, facts);
  const places = placesOf(pkg);
  const soon = soonDeparture(pkg, facts);
  const inc = facts?.includes;
  const photo = pkg.imageUrl || facts?.photos[0] || '';
  const open = (extra?: Record<string, string>) => navigate(`/package/${pkg.slug}${trip(extra)}`);
  const total = price * guests.adults;

  const features: Array<[boolean, React.ReactNode, string]> = inc
    ? [
        [inc.hotel, <Hotel size={14} />, 'Hotel'],
        [inc.flights, <Plane size={14} />, 'Flights'],
        [inc.transfers, <Car size={14} />, 'Transfers'],
        [inc.meals, <Utensils size={14} />, 'Meals'],
        [inc.sightseeing, <Camera size={14} />, 'Sightseeing'],
        [inc.visa, <Stamp size={14} />, 'Visa']
      ]
    : [];

  const toggleSave = (e: React.MouseEvent) => {
    e.stopPropagation();
    const first = !saved && board.ids.length === 0;
    board.toggle(pkg.slug);
    if (first && !client) window.dispatchEvent(new CustomEvent('tg:signup-nudge'));
    else if (first) setTimeout(openTripBoard, 350);
  };

  return (
    <article className="hc" data-testid="holiday-card" data-slug={pkg.slug}>
      <div className="hc-img" role="button" tabIndex={0} aria-label={`View ${pkg.title}`} onClick={() => open()} onKeyDown={(e) => e.key === 'Enter' && open()}>
        {photo && <img src={photo} alt="" loading="lazy" />}
        <span className="hc-dur"><Clock size={12} /> {pkg.durationNights}N / {pkg.durationDays}D</span>
        <span className="tg-vibe">{vibeOf(pkg)}</span>
        <button type="button" className={`hc-heart ${saved ? 'is-on' : ''}`} aria-pressed={saved} aria-label={saved ? 'Remove from wishlist' : 'Add to wishlist'} onClick={toggleSave}>
          <Heart size={16} fill={saved ? 'currentColor' : 'none'} />
        </button>
      </div>

      <div className="hc-body">
        <div className="hc-top">
          {places.length > 0 && <span className="hc-place">{places.map((p) => p.name).join(' · ')}</span>}
          {soon && <span className="hc-soon">Departs {fmtDay(soon.start)} · {soon.seats} seats left</span>}
        </div>
        <h3 className="hc-title"><a href={`/package/${pkg.slug}`} onClick={(e) => { e.preventDefault(); open(); }}>{pkg.title}</a></h3>
        <p className="hc-route" title={route.map((r) => r.city).join(' → ')}>
          {route.map((r, i) => (
            <span key={`${r.city}-${i}`}>{r.nights > 0 && <b>{r.nights}N</b>} {r.city}</span>
          ))}
        </p>
        {features.length > 0 && (
          <ul className="hc-inc" aria-label="Included">
            {features.filter(([on]) => on).map(([, icon, label]) => <li key={label}>{icon} {label}</li>)}
            {!inc!.flights && <li className="is-off"><Plane size={14} /> Flights not included</li>}
          </ul>
        )}
        {facts && facts.hotels.length > 0 && (
          <p className="hc-hotels"><Hotel size={13} /> {facts.hotels.map((h) => h.name).join(' · ')}</p>
        )}
        {views >= 5 && <p className="hc-views"><Users size={13} /> {views} travellers viewed this in the last 90 days</p>}
      </div>

      <div className="hc-price">
        {price > 0 ? (
          <>
            <span className="hc-from">Starts from</span>
            <strong>{formatPrice(price)}</strong>
            <span className="hc-per">per adult · twin sharing</span>
            <span className="hc-total">{formatPrice(total)} for {guests.adults} adult{guests.adults === 1 ? '' : 's'}</span>
            <button type="button" className="hc-book" onClick={() => open({ lock: '1' })} data-testid="card-lock">
              <Lock size={14} /> Lock price, pay later
            </button>
            <button type="button" className="hc-view" onClick={() => open()}>View details <ChevronRight size={14} /></button>
          </>
        ) : (
          <>
            <span className="hc-from">Price</span>
            <strong className="is-ask">On request</strong>
            <span className="hc-per">Our team sends the price for your dates</span>
            <button type="button" className="hc-book" onClick={() => openLead({ pkg, adults: guests.adults, children: guests.children })}>Get a quote</button>
            <button type="button" className="hc-view" onClick={() => open()}>View details <ChevronRight size={14} /></button>
          </>
        )}
      </div>
    </article>
  );
};
