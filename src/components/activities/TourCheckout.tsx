import React, { useEffect, useRef, useState } from 'react';
import { CalendarDays, CheckCircle2, Clock, MessageCircle, Users, XCircle } from 'lucide-react';
import { navigate } from '../../router';
import { useSite } from '../../context/SiteContext';
import { submitLead, validateLead } from '../../services/leads';
import { generateWhatsAppLink } from '../../utils/whatsapp';
import { formatPrice } from '../../utils/currency';
import { Tour, TourCheck, TourSlot } from '../../services/activities';
import '../../styles/hotels-list.css';

/**
 * Step 2 of a tour or cruise, laid out like the hotel checkout: who is going, then "Reserve now, pay later".
 * There is no payment gateway and Viator does not let us book yet, so the reservation goes to the CRM as
 * waiting for confirmation: the team confirms the time and price with the operator before anything is paid.
 */
export const TourCheckout: React.FC<{
  tour: Tour; check: TourCheck; slot: TourSlot; paxText: string; pax: Record<string, number>;
  kind: 'Cruise' | 'Activity'; notes: string; when: string; onBack: () => void;
}> = ({ tour, check, slot, paxText, pax, kind, notes, when, onBack }) => {
  const { tenant } = useSite();
  const [who, setWho] = useState({ first: '', last: '', mobile: '', email: '', ask: '' });
  const [err, setErr] = useState('');
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState<{ id: string } | null>(null);
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => { top.current?.scrollIntoView({ block: 'start' }); window.scrollBy(0, -90); }, [done]);
  const set = (k: keyof typeof who) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setWho({ ...who, [k]: e.target.value });
  const name = `${who.first.trim()} ${who.last.trim()}`.trim();
  const pic = tour.images[0]?.src || '';
  const adults = (pax.ADULT || 0) + (pax.SENIOR || 0) + (pax.TRAVELER || 0) + (pax.YOUTH || 0);
  const kids = (pax.CHILD || 0) + (pax.INFANT || 0);

  const reserve = async () => {
    if (!who.first.trim() || !who.last.trim()) return setErr('Please enter the first and last name of the lead traveller.');
    const v = validateLead({ name, mobile: who.mobile, email: who.email || undefined });
    if (v) return setErr(v);
    if (!who.email.trim()) return setErr('Please enter an email for your booking details.');
    setErr(''); setSending(true);
    try {
      const s = await submitLead({
        source: 'general', name, mobile: who.mobile, email: who.email.trim(),
        destination: tour.title, travelDate: check.date, adults, children: kids,
        packageTitle: `${kind}: ${tour.title}`.slice(0, 180), estimatedAmount: slot.total,
        notes: [`RESERVATION, pay later: waiting for confirmation (no payment taken)`, notes, who.ask.trim() ? `Traveller's note: ${who.ask.trim()}` : ''].filter(Boolean).join('\n\n')
      }, tenant.subdomain);
      setDone({ id: s.id });
    } catch (e) {
      setErr((e as Error).message || 'Could not send your reservation. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const Summary = (
    <aside className="rb-side">
      <section className="rb-card tco-sum" data-testid="tco-summary">
        {pic && <img className="tco-pic" src={pic} alt="" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
        <small className="rb-kicker">{kind === 'Cruise' ? 'Your cruise' : 'Your activity'}</small>
        <h3>{tour.title}</h3>
        <ul className="tco-facts">
          <li><CalendarDays size={15} /> {when}</li>
          {tour.duration && <li><Clock size={15} /> {tour.duration}</li>}
          <li><Users size={15} /> {paxText}</li>
          <li className={tour.freeCancellation ? 'is-yes' : ''}>{tour.freeCancellation ? <CheckCircle2 size={15} /> : <XCircle size={15} />} {tour.freeCancellation ? 'Free cancellation' : 'See the cancellation policy'}</li>
        </ul>
      </section>
      <div className="rb-card rb-sum" data-testid="tco-price">
        <h3>Price details</h3>
        <table className="stay-price">
          <tbody>
            <tr><td>{paxText}</td><td>{formatPrice(slot.total)}</td></tr>
            <tr className="stay-price-total"><td>Total</td><td data-testid="tco-total">{formatPrice(slot.total)}</td></tr>
            <tr><td>Pay now</td><td>{formatPrice(0)}</td></tr>
          </tbody>
        </table>
        <p className="rb-muted tco-small">Live price from the operator for this date and time. Our team confirms it before you pay.</p>
      </div>
    </aside>
  );

  if (done) {
    const wa = generateWhatsAppLink(tenant.whatsappNumber, `Hi ${tenant.agencyName}, about my reservation ${done.id}: ${tour.title}, ${when}, ${paxText}.`);
    return (
      <div ref={top} className="rb tco" data-testid="tco-done">
        <h2 className="rb-title">Reservation received</h2>
        <div className="rb-grid">
          <div className="rb-main">
            <section className="rb-card tco-ok">
              <CheckCircle2 size={40} className="tco-ok-ico" />
              <h3>Thank you, {who.first.trim()}!</h3>
              <p>Reference <b data-testid="tco-ref">{done.id}</b> · <span className="tco-wait">Waiting for confirmation</span> · nothing charged</p>
              <ol className="tco-next">
                <li><b>We check with the operator</b>Your time and the price of {formatPrice(slot.total)}.</li>
                <li><b>We confirm with you</b>On WhatsApp {who.mobile} and by email to {who.email}.</li>
                <li><b>You pay, you get your voucher</b>Only after you say yes.</li>
              </ol>
              <div className="tco-btns">
                <a className="tco-wa" href={wa} target="_blank" rel="noopener noreferrer"><MessageCircle size={16} /> Message us on WhatsApp</a>
                <button type="button" className="tco-more" onClick={() => navigate(kind === 'Cruise' ? '/cruises' : '/sightseeing')}>{kind === 'Cruise' ? 'See more cruises' : 'See more things to do'}</button>
              </div>
            </section>
          </div>
          {Summary}
        </div>
      </div>
    );
  }

  return (
    <div ref={top} className="rb tco" data-testid="tco">
      <button type="button" className="btn btn-link cab-back rb-back" onClick={onBack}>&larr; Back to {kind === 'Cruise' ? 'the cruise' : 'the activity'}</button>
      <h2 className="rb-title">Complete your reservation</h2>
      <form className="rb-grid" onSubmit={(e) => { e.preventDefault(); void reserve(); }} noValidate>
        <div className="rb-main">
          <section className="rb-card" data-testid="tco-who">
            <h3 className="cab-step-title ck-h">Lead traveller <small className="ck-req">* Required</small></h3>
            <p className="rb-muted ck-why">As on their photo ID. Your booking details are sent to this email and on WhatsApp to this number.</p>
            <div className="form-grid-2">
              <div className="form-group"><label className="form-label" htmlFor="tco-first">First name *</label><input id="tco-first" className="form-control" value={who.first} onChange={set('first')} autoComplete="given-name" maxLength={60} /></div>
              <div className="form-group"><label className="form-label" htmlFor="tco-last">Last name *</label><input id="tco-last" className="form-control" value={who.last} onChange={set('last')} autoComplete="family-name" maxLength={60} /></div>
            </div>
            <div className="form-grid-2">
              <div className="form-group"><label className="form-label" htmlFor="tco-email">Email *</label><input id="tco-email" type="email" className="form-control" value={who.email} onChange={set('email')} autoComplete="email" /></div>
              <div className="form-group"><label className="form-label" htmlFor="tco-mobile">Mobile / WhatsApp *</label><input id="tco-mobile" type="tel" inputMode="tel" className="form-control" value={who.mobile} onChange={set('mobile')} placeholder="+91 98765 43210" autoComplete="tel" /></div>
            </div>
          </section>
          <section className="rb-card">
            <h3 className="cab-step-title">{tour.meeting.pickup ? 'Pickup and requests' : 'Anything we should know?'} <small className="rb-muted">optional</small></h3>
            <textarea id="tco-ask" className="form-control" rows={3} value={who.ask} onChange={set('ask')} maxLength={600} placeholder={tour.meeting.pickup ? 'Hotel for pickup, language, celebrations, dietary needs…' : 'Language, celebrations, dietary needs…'} />
          </section>
          {tour.cancellation && (
            <section className="rb-card"><h3 className="cab-step-title">Cancellation policy</h3><p className="rb-muted">{tour.cancellation}</p></section>
          )}
          <section className="rb-card" data-testid="tco-pay">
            <h3 className="cab-step-title">Pay later</h3>
            <p className="rb-muted">Nothing is charged now. Our team confirms your time and price with the operator, then sends you a payment link and your voucher.</p>
            {err && <div className="form-error" role="alert">{err}</div>}
            <button type="submit" className="tco-go" disabled={sending} data-testid="tco-go">{sending ? 'Reserving…' : `Reserve now, pay later · ${formatPrice(slot.total)}`}</button>
          </section>
        </div>
        {Summary}
      </form>
    </div>
  );
};
