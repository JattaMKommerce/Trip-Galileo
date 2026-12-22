import React, { useEffect, useState } from 'react';
import { BedDouble, CalendarDays, Car, Clock, Lock, MapPin, MessageCircle, Plane, Users, Utensils } from 'lucide-react';
import { stayApi } from '../../services/cabApi';
import { marketplaceUrl } from '../../services/marketplace';
import { resolveCrmImage } from '../../services/crm';
import { img } from '../../data/images';

/**
 * The bookings made on the website (hotels worldwide, flights, partner stays, holiday price locks, cabs), from
 * TripGalileo_Platform's /stay-api/me/bookings: it asks the website's own sign-in who is signed in. Each card
 * shows the photo, the hotel or route, the dates, who travels, the room, the status and the amount. TEST DEMO
 * bookings say so. The CRM's own list (enquiries, packages, invoices) is shown below by the account page.
 */

export type MyKind = 'hotel' | 'flight' | 'stay' | 'holiday' | 'cab';
export interface MyBooking {
  ref: string; kind: MyKind; title: string; place: string; photo: string; start: string; end: string; nights: number;
  detail: string; guests: string; status: string; statusLabel: string; test: boolean; amount: number; currency: string; createdAt: string;
}

/** the signed-in customer's website bookings: null while loading */
export function useMyTrips(clientId: unknown): { trips: MyBooking[] | null; failed: boolean } {
  const [trips, setTrips] = useState<MyBooking[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    setTrips(null);
    setFailed(false);
    stayApi<{ signedIn: boolean; bookings: MyBooking[] }>('/me/bookings')
      .then((r) => { if (live) setTrips(Array.isArray(r.bookings) ? r.bookings : []); })
      .catch(() => { if (live) { setTrips([]); setFailed(true); } });
    return () => { live = false; };
  }, [clientId]);
  return { trips, failed };
}

const KIND: Record<MyKind, { name: string; icon: React.ReactNode }> = {
  hotel: { name: 'Hotel', icon: <BedDouble size={14} /> },
  stay: { name: 'Stay', icon: <BedDouble size={14} /> },
  flight: { name: 'Flight', icon: <Plane size={14} /> },
  holiday: { name: 'Holiday', icon: <Lock size={14} /> },
  cab: { name: 'Cab', icon: <Car size={14} /> }
};
const tone = (st: string) => (/^(confirmed|accepted|assigned|completed|checked_out|locked)$/.test(st) ? 'ok' : /cancel|failed|rejected|expired|withdrawn|no_show/.test(st) ? 'off' : 'wait');
const asDate = (v: string) => (v ? new Date(v.length <= 10 ? `${v}T12:00:00` : v.replace(' ', 'T')) : null);
const fmt = (v: string, time = false) => {
  const d = asDate(v);
  if (!d || Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: d.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined })
    + (time ? `, ${d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}` : '');
};
const money = (n: number, cur: string) => {
  try { return new Intl.NumberFormat('en-IN', { style: 'currency', currency: cur || 'INR', maximumFractionDigits: n % 1 ? 2 : 0 }).format(n); } catch { return `${cur} ${n.toFixed(2)}`; }
};
/** days until the trip starts (null when it has started or there is no date) */
const daysTo = (v: string) => {
  const d = asDate(v);
  if (!d) return null;
  const n = Math.ceil((d.getTime() - Date.now()) / 86400_000);
  return n >= 0 ? n : null;
};
export const isUpcoming = (b: MyBooking) => tone(b.status) !== 'off' && (daysTo(b.end || b.start) !== null);

function photoOf(b: MyBooking): string {
  if (b.photo.startsWith('/stay-api/')) return marketplaceUrl(b.photo);
  if (b.kind === 'holiday') return resolveCrmImage(b.photo, img('planning', 480));
  if (b.photo) return b.photo;
  return b.kind === 'cab' ? img('car', 480) : b.kind === 'flight' ? '' : img('hotel', 480);
}

export const TripCard: React.FC<{ b: MyBooking; waLink: (t: string) => string }> = ({ b, waLink }) => {
  const ph = photoOf(b);
  const k = KIND[b.kind];
  const soon = tone(b.status) !== 'off' ? daysTo(b.start) : null;
  const timed = b.kind === 'flight' || b.kind === 'cab';
  const [from, to] = b.kind === 'flight' ? b.title.replace(/ and back$/, '').split(' → ') : ['', ''];
  return (
    <article className={`trip-card is-${tone(b.status)}`} data-testid="trip-card">
      <div className={`trip-card-media${ph ? '' : ' is-ticket'}`}>
        {ph ? <img src={ph} alt={b.title} loading="lazy" onError={(e) => { (e.currentTarget as HTMLImageElement).src = img(b.kind === 'cab' ? 'car' : 'hotel', 480); }} />
          : <div className="trip-ticket"><b>{from}</b><Plane size={18} /><b>{to}</b></div>}
        <span className="trip-kind">{k.icon} {k.name}</span>
        {soon !== null && <span className="trip-soon">{soon === 0 ? 'Today' : soon === 1 ? 'Tomorrow' : `In ${soon} days`}</span>}
      </div>
      <div className="trip-card-body">
        <div className="trip-card-top">
          <span className="trip-ref">{b.ref}</span>
          <span className={`trip-status is-${tone(b.status)}`}>{b.statusLabel}</span>
          {b.test && <span className="trip-test">TEST DEMO</span>}
        </div>
        <h4>{b.title}</h4>
        {b.place && <p className="trip-place"><MapPin size={13} /> {b.place}</p>}
        <ul className="trip-facts">
          {(b.start || b.end) && (
            <li><CalendarDays size={14} />
              <span>{fmt(b.start, timed)}{b.end ? ` → ${fmt(b.end, timed)}` : ''}{b.nights && b.kind !== 'holiday' ? ` · ${b.nights} night${b.nights === 1 ? '' : 's'}` : ''}</span>
            </li>
          )}
          {b.guests && <li><Users size={14} /><span>{b.guests}</span></li>}
          {b.detail && <li>{b.kind === 'holiday' ? <Clock size={14} /> : b.kind === 'flight' || b.kind === 'cab' ? <Car size={14} /> : <Utensils size={14} />}<span>{b.detail}</span></li>}
        </ul>
        <div className="trip-card-foot">
          <div className="trip-amount">
            <small>{b.test && b.amount === 0 ? 'Paid (TEST DEMO)' : b.kind === 'holiday' ? 'Locked price' : 'Total'}</small>
            <strong>{money(b.amount, b.currency)}</strong>
          </div>
          <a className="btn btn-outline btn-sm" href={waLink(`Hi! About my booking ${b.ref} (${b.title}): `)} target="_blank" rel="noopener noreferrer"><MessageCircle size={14} /> Help with this booking</a>
        </div>
        <small className="trip-booked">Booked {fmt(b.createdAt)}</small>
      </div>
    </article>
  );
};
