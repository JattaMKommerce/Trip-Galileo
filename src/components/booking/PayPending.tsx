import React from 'react';
import { CheckCircle2, Circle, Clock, Info, XCircle } from 'lucide-react';
import '../../styles/pay-pending.css';

/**
 * Booking without online payment (no payment gateway yet: the server's BOOKING_PAYMENT=none). Shared by
 * the worldwide hotel and flight pages. Everything shown comes from the booking server's answer: the
 * status, the payment state and what CRM staff decided. Nothing here says "paid" or "confirmed" unless
 * the server does.
 */

/** above the submit button: what submitting does and does not do */
export const PayLaterNote: React.FC<{ what: 'hotel' | 'flight' }> = ({ what }) => (
  <div className="pp-note" data-testid="pay-later-note">
    <Info size={16} />
    <p>
      <b>No payment now.</b> {what === 'hotel' ? 'We check the room and price live with the hotel' : 'We check the fare live with the airline'}, save your booking with a reference and send it to our team.
      It is <b>not confirmed yet</b>: our team contacts you to complete payment, then {what === 'hotel' ? 'books the room and sends the hotel’s confirmation' : 'issues the ticket and sends the PNR'}. Prices can change until payment.
    </p>
  </div>
);

/**
 * Shown to every visitor while our hotel and flight partner is still on its test connection (the server's
 * `indicative`): prices are a guide until our team checks them; submitting is free and nothing is charged.
 */
export const IndicativeNote: React.FC<{ what: 'hotel' | 'flight'; booked?: boolean }> = ({ what, booked }) => (
  <div className="pp-note pp-note-check" data-testid="indicative-note">
    <Info size={16} />
    <p>
      {booked
        ? <><b>Price to be confirmed.</b> The price above came from our partner’s preview connection. Our team checks the real {what === 'hotel' ? 'room price and availability with the hotel' : 'fare and seats with the airline'} and tells you before you pay anything.</>
        : <><b>Prices are a guide for now.</b> We are finishing our live connection with our {what === 'hotel' ? 'hotel' : 'airline'} partner. You can search and submit a booking for free: our team checks the real price and availability and contacts you before any payment.</>}
    </p>
  </div>
);

type Step = { label: string; detail: string; state: 'done' | 'now' | 'todo' | 'stopped' };

const Icon: React.FC<{ s: Step['state'] }> = ({ s }) =>
  s === 'done' ? <CheckCircle2 size={20} /> : s === 'now' ? <Clock size={20} /> : s === 'stopped' ? <XCircle size={20} /> : <Circle size={20} />;

/**
 * Where a submitted booking stands. status: requested | request_cancelled | confirmed_offline (or the
 * card-payment statuses, which this does not show). paymentText: the server's words for the payment.
 */
export const BookingProgress: React.FC<{ what: 'hotel' | 'flight'; status: string; paymentText: string; submittedAt?: string; confirmation?: string }> = ({ what, status, paymentText, submittedAt, confirmation }) => {
  const when = submittedAt ? new Date(`${submittedAt.replace(' ', 'T')}+05:30`) : null;
  const at = when && !Number.isNaN(when.getTime()) ? when.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '';
  const cancelled = status === 'request_cancelled';
  const done = status === 'confirmed_offline';
  const steps: Step[] = [
    { label: 'Booking submitted', detail: at ? `Saved with your reference · ${at}` : 'Saved with your reference', state: 'done' },
    { label: 'Payment', detail: cancelled ? 'Nothing was charged' : paymentText, state: cancelled ? 'stopped' : done ? 'todo' : 'now' },
    {
      label: what === 'hotel' ? 'Confirmation from the hotel' : 'Ticket from the airline',
      detail: cancelled ? 'Request cancelled' : done ? (confirmation ? `${what === 'hotel' ? 'Hotel confirmation' : 'PNR'} ${confirmation}` : 'Confirmed by our team') : 'After payment',
      state: cancelled ? 'stopped' : done ? 'done' : 'todo'
    }
  ];
  return (
    <ol className="pp-steps" data-testid="booking-progress">
      {steps.map((s) => (
        <li key={s.label} className={`pp-step is-${s.state}`}>
          <Icon s={s.state} />
          <div><b>{s.label}</b><small>{s.detail}</small></div>
        </li>
      ))}
    </ol>
  );
};

/** the chips at the top of a submitted booking */
export const StatusChips: React.FC<{ status: string; paymentText: string; sandbox?: boolean }> = ({ status, paymentText, sandbox }) => (
  <div className="pp-chips">
    {status === 'requested' && <span className="pp-chip is-wait">Not confirmed yet</span>}
    {status === 'confirmed_offline' && <span className="pp-chip is-ok">Confirmed</span>}
    {status === 'request_cancelled' && <span className="pp-chip is-off">Cancelled</span>}
    <span className={`pp-chip ${/pending/i.test(paymentText) ? 'is-pay' : 'is-plain'}`} data-testid="payment-chip">{paymentText}</span>
    {sandbox && <span className="pp-chip is-plain">Test booking</span>}
  </div>
);
