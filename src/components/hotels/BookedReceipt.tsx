import React, { useState } from 'react';
import { BedDouble, CalendarDays, Check, Copy, Hourglass, MessageCircle, Printer, ReceiptText, Users, X } from 'lucide-react';
import { navigate } from '../../router';

/**
 * The page after a hotel is booked: an animated tick in a ring, the booking's progress in circles,
 * then the stay and the payment receipt side by side. A TEST DEMO booking (the supplier's test system,
 * nothing charged) says so everywhere: the receipt shows the amount charged as 0.
 */
export interface ReceiptBooking {
  ref: string;
  demo?: boolean;
  /** TEST DEMO: our team's check in the CRM */
  team?: 'checking' | 'confirmed' | 'cancelled' | null;
  hotel: { name: string; address: string; city: string };
  room: string;
  board: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  rooms: number;
  adults: number;
  children: number;
  total: number;
  currency: string;
  guest: string;
  hotelConfirmation: string;
  payment?: { state: string; text: string; paid: number };
  submittedAt?: string;
  extras?: { coupon?: string; guests?: string[] } | null;
}

const day = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const when = (s?: string) => (s ? new Date(s.replace(' ', 'T') + (/[zZ+]/.test(s.slice(10)) ? '' : '+05:30')).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');
const pl = (n: number, w: string, many = `${w}s`) => `${n} ${n === 1 ? w : many}`;

export const BookedReceipt: React.FC<{
  b: ReceiptBooking;
  money: (n: number, c: string) => string;
  signedIn: boolean;
  cancelLine: React.ReactNode;
  actions?: React.ReactNode;
}> = ({ b, money, signedIn, cancelLine, actions }) => {
  const [copied, setCopied] = useState(false);
  const charged = b.demo ? 0 : b.payment?.paid ?? 0;
  const team = b.demo ? b.team || 'checking' : 'confirmed';
  const steps: { k: string; title: string; sub: string; state: 'done' | 'wait' | 'off' }[] = [
    { k: 'booked', title: 'Booked', sub: when(b.submittedAt) || 'Just now', state: 'done' },
    { k: 'pay', title: 'Payment confirmed', sub: b.demo ? `${money(0, b.currency)} charged · TEST DEMO` : b.payment?.text || 'Paid', state: 'done' },
    { k: 'hotel', title: 'Hotel confirmed', sub: b.hotelConfirmation ? `Code ${b.hotelConfirmation}` : 'Confirmed', state: 'done' },
    {
      k: 'team',
      title: team === 'cancelled' ? 'Not approved' : 'TripGalileo check',
      sub: team === 'confirmed' ? 'Approved by our team' : team === 'cancelled' ? 'Our team will contact you' : 'Our team is reviewing it',
      state: team === 'confirmed' ? 'done' : team === 'cancelled' ? 'off' : 'wait'
    }
  ];
  const copy = () => {
    void navigator.clipboard?.writeText(b.ref).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); });
  };
  return (
    <div className="rc" data-testid="world-booking">
      <div className="rc-hero">
        <div className="rc-ring" aria-hidden="true">
          <svg viewBox="0 0 120 120">
            <circle className="rc-ring-bg" cx="60" cy="60" r="52" />
            <circle className="rc-ring-fg" cx="60" cy="60" r="52" />
            <path className="rc-tick" d="M37 62 l15 15 l31 -33" />
          </svg>
          {Array.from({ length: 10 }, (_, i) => <i key={i} style={{ '--a': `${i * 36}deg` } as React.CSSProperties} />)}
        </div>
        <h2 data-testid="booking-head">Booking confirmed{b.demo ? ' (TEST DEMO)' : ''}</h2>
        <p className="rc-hotel">{b.hotel.name}</p>
        <div className="rc-ref">
          <span>Booking ID</span><b>{b.ref}</b>
          <button type="button" onClick={copy} aria-label="Copy booking ID">{copied ? <Check size={14} /> : <Copy size={14} />}</button>
        </div>
        {b.demo && (
          <p className="rc-demo" data-testid="demo-note">
            <b>TEST DEMO</b> Confirmed on our hotel supplier's test system. Nothing was charged, and it is not a real hotel reservation.
          </p>
        )}
      </div>

      <ol className="rc-track" aria-label="Booking progress">
        {steps.map((s, i) => (
          <li key={s.k} className={`is-${s.state}`} style={{ '--d': `${0.5 + i * 0.25}s` } as React.CSSProperties} data-testid={`rc-step-${s.k}`}>
            <span className="rc-dot">{s.state === 'done' ? <Check size={16} strokeWidth={3} /> : s.state === 'wait' ? <Hourglass size={15} /> : <X size={16} />}</span>
            <b>{s.title}</b>
            <small>{s.sub}</small>
          </li>
        ))}
      </ol>

      <p className="rc-sent" data-testid="booking-sent">
        <MessageCircle size={16} /> A copy of this receipt goes to your email and WhatsApp.{' '}
        {signedIn ? <>It is also in <button type="button" className="rc-link" onClick={() => navigate('/account')}>My bookings</button>.</> : 'Keep this page link: it always shows the latest status.'}
      </p>

      <div className="rc-grid">
        <section className="rc-card rc-stay">
          <h3><BedDouble size={17} /> Your stay</h3>
          <p className="rc-addr">{b.hotel.address || b.hotel.city}</p>
          <div className="rc-dates">
            <div><span>Check-in</span><b>{day(b.checkIn)}</b></div>
            <em>{pl(b.nights, 'night')}</em>
            <div><span>Check-out</span><b>{day(b.checkOut)}</b></div>
          </div>
          <ul className="rc-facts">
            <li><BedDouble size={15} /> {b.room} · {b.board || 'Room only'}</li>
            <li><Users size={15} /> {pl(b.rooms, 'room')} · {pl(b.adults, 'adult')}{b.children ? `, ${pl(b.children, 'child', 'children')}` : ''}</li>
            <li><CalendarDays size={15} /> Main guest: <b>{b.guest}</b>{b.extras?.guests?.length ? ` + ${b.extras.guests.join(', ')}` : ''}</li>
            <li className="rc-cl">{cancelLine}</li>
          </ul>
        </section>

        <section className="rc-card rc-receipt" data-testid="rc-receipt">
          <h3><ReceiptText size={17} /> Payment receipt</h3>
          <div className="rc-paid">
            <span className="rc-chip"><Check size={13} strokeWidth={3} /> Payment confirmed{b.demo ? ' · TEST DEMO' : ''}</span>
            <small>Receipt {b.ref}{b.submittedAt ? ` · ${when(b.submittedAt)}` : ''}</small>
          </div>
          <table>
            <tbody>
              <tr><td>Room charges ({pl(b.nights, 'night')})</td><td>{money(b.total, b.currency)}</td></tr>
              <tr><td>Taxes &amp; fees</td><td>Included</td></tr>
              {b.extras?.coupon && <tr><td>Coupon {b.extras.coupon}</td><td>Applied</td></tr>}
              {b.demo && <tr className="rc-muted"><td>TEST DEMO, not charged</td><td>−{money(b.total, b.currency)}</td></tr>}
              <tr className="rc-total"><td>Amount charged</td><td data-testid="payment-row">{money(charged, b.currency)}</td></tr>
              <tr><td>Payment method</td><td>{b.demo ? 'TEST DEMO (no payment)' : b.payment?.text || 'Online'}</td></tr>
              {b.hotelConfirmation && <tr><td>Hotel confirmation</td><td>{b.hotelConfirmation}</td></tr>}
            </tbody>
          </table>
          <div className="rc-actions">
            <button type="button" className="btn btn-outline" onClick={() => window.print()}><Printer size={15} /> Print receipt</button>
            {signedIn && <button type="button" className="btn btn-primary" onClick={() => navigate('/account')} data-testid="rc-mybookings">My bookings</button>}
            {actions}
          </div>
        </section>
      </div>
    </div>
  );
};
