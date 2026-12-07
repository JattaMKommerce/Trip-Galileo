import React, { useEffect, useRef, useState } from 'react';
import { X, Minus, Plus, Check, MessageCircle } from 'lucide-react';
import { TenantConfig, HolidayPackage, GITSlot } from '../types/travel';
import { submitLead, validateLead } from '../services/leads';
import { generateWhatsAppLink } from '../utils/whatsapp';
import { useSite } from '../context/SiteContext';

/**
 * The app's "Enquire now": a clean sheet that slides up from the bottom (the website keeps its own
 * two-column popup, LeadEnquiryModal). Same fields and the same CRM lead as the website.
 */
interface Props {
  tenant: TenantConfig;
  initialPackage?: HolidayPackage | null;
  initialSlotInfo?: { slot: GITSlot; totalAmount: number; summaryText: string } | null;
  initialDestination?: string;
  initialTravelDate?: string;
  initialAdults?: number;
  initialChildren?: number;
  initialNotes?: string;
  onClose: () => void;
}

const Stepper: React.FC<{ label: string; hint: string; value: number; min: number; max: number; onChange: (n: number) => void }> = ({ label, hint, value, min, max, onChange }) => (
  <div className="aq-step">
    <div>
      <b>{label}</b>
      <span>{hint}</span>
    </div>
    <div className="aq-step-ctl">
      <button type="button" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label={`Fewer ${label.toLowerCase()}`}><Minus size={16} /></button>
      <output aria-live="polite">{value}</output>
      <button type="button" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label={`More ${label.toLowerCase()}`}><Plus size={16} /></button>
    </div>
  </div>
);

export const AppEnquirySheet: React.FC<Props> = ({
  tenant, initialPackage, initialSlotInfo, initialDestination, initialTravelDate, initialAdults, initialChildren, initialNotes, onClose
}) => {
  const { client } = useSite();
  const [name, setName] = useState(() => (client ? String(client.display_name || client.name || [client.first_name, client.last_name].filter(Boolean).join(' ') || '') : ''));
  const [mobile, setMobile] = useState(() => String(client?.mobile || ''));
  const [email, setEmail] = useState(() => String(client?.email || ''));
  const [destination, setDestination] = useState(initialPackage?.destinationName || initialDestination || '');
  const [travelDate, setTravelDate] = useState(initialSlotInfo?.slot.startDate || initialTravelDate || '');
  const [adults, setAdults] = useState(initialAdults ?? 2);
  const [children, setChildren] = useState(initialChildren ?? 0);
  const [notes, setNotes] = useState(initialSlotInfo?.summaryText ? `Group departure ${initialSlotInfo.slot.startLabel}: ${initialSlotInfo.summaryText}` : initialNotes || '');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [shown, setShown] = useState(false);

  // slide up on open; the page behind does not scroll
  useEffect(() => {
    const t = requestAnimationFrame(() => setShown(true));
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { cancelAnimationFrame(t); document.body.style.overflow = prev; };
  }, []);

  // the phone's Back button closes the sheet (and does not leave the page behind it): opening the sheet
  // adds a history entry; Back removes it, and closing with X or Done removes it too
  const pushed = useRef(false);
  const closing = useRef(false);
  const close = () => {
    if (closing.current) return;
    closing.current = true;
    setShown(false);
    if (pushed.current && window.history.state?.tgSheet) window.history.back();
    setTimeout(onClose, 220);
  };
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    if (!pushed.current) {
      pushed.current = true;
      window.history.pushState({ ...(window.history.state || {}), tgSheet: 1 }, '');
    }
    const onPop = () => { if (!window.history.state?.tgSheet) closeRef.current(); };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const invalid = validateLead({ name, mobile, email });
    if (invalid) return setError(invalid);
    setBusy(true);
    try {
      await submitLead(
        {
          source: initialSlotInfo ? 'group-departure' : initialPackage ? 'package' : 'general',
          name, mobile, email,
          fromDestination: '',
          destination, travelDate, adults, children, notes,
          packageSlug: initialPackage?.slug,
          packageTitle: initialPackage?.title,
          slotId: initialSlotInfo?.slot.id,
          estimatedAmount: initialSlotInfo?.totalAmount
        },
        tenant.subdomain
      );
      setDone(true);
    } catch (err) {
      setError((err as Error).message || 'Could not send your enquiry. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const tripName = initialPackage?.title || destination || 'your holiday';
  const firstName = name.trim().split(/\s+/)[0] || '';
  const wa = generateWhatsAppLink(
    tenant.whatsappNumber,
    `Hi ${tenant.agencyName}! I just sent an enquiry for ${tripName}` + (travelDate ? ` (${travelDate})` : '') + `, ${adults} adult${adults === 1 ? '' : 's'}` + (children ? ` and ${children} child${children === 1 ? '' : 'ren'}` : '') + '.'
  );

  return (
    <div className={`aq${shown ? ' is-shown' : ''}`} role="dialog" aria-modal="true" aria-labelledby="aq-title">
      <div className="aq-scrim" onClick={close} />
      <div className="aq-sheet">
        <div className="aq-grab" aria-hidden="true" />
        <header className="aq-head">
          <h2 id="aq-title">{done ? '' : 'Enquire now'}</h2>
          <button type="button" className="aq-x" onClick={close} aria-label="Close"><X size={20} /></button>
        </header>

        {done ? (
          <div className="aq-done">
            <span className="aq-done-icon"><Check size={30} strokeWidth={2.6} /></span>
            <h3>Thank you{firstName ? `, ${firstName}` : ''}!</h3>
            <p>We've received your enquiry for <b>{tripName}</b>. We'll get back to you on {mobile} soon.</p>
            <a className="app-btn is-block aq-wa" href={wa} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} /> Chat with us on WhatsApp</a>
            <button type="button" className="app-btn is-primary is-block" onClick={close}>Done</button>
          </div>
        ) : (
          <form className="aq-form" onSubmit={send} noValidate>
            <div className="aq-body">
              {initialPackage && (
                <div className="aq-trip">
                  <img src={initialPackage.imageUrl} alt="" />
                  <div>
                    <b>{initialPackage.title}</b>
                    <span>{initialPackage.durationNights}N · {initialPackage.durationDays}D{initialPackage.destinationName ? ` · ${initialPackage.destinationName}` : ''}</span>
                  </div>
                </div>
              )}

              <div className="aq-fields">
                <label className="aq-field">
                  <span>Name</span>
                  <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Your full name" />
                </label>
                <label className="aq-field">
                  <span>Mobile</span>
                  <input type="tel" inputMode="tel" value={mobile} onChange={(e) => setMobile(e.target.value)} autoComplete="tel" placeholder="98765 43210" />
                </label>
                <label className="aq-field">
                  <span>Email</span>
                  <input type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="name@example.com" />
                </label>
              </div>

              <div className="aq-fields">
                {!initialPackage && (
                  <label className="aq-field">
                    <span>Where to</span>
                    <input value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="e.g. Bali, Kashmir, Europe" />
                  </label>
                )}
                <label className="aq-field">
                  <span>When</span>
                  <input type="date" value={travelDate} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setTravelDate(e.target.value)} className={travelDate ? '' : 'is-empty'} />
                </label>
              </div>

              <div className="aq-fields">
                <Stepper label="Adults" hint="12 years and over" value={adults} min={1} max={20} onChange={setAdults} />
                <Stepper label="Children" hint="Under 12" value={children} min={0} max={10} onChange={setChildren} />
              </div>

              <label className="aq-note">
                <span>Anything else? <i>(optional)</i></span>
                <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Hotel type, food, flights…" />
              </label>

              {error && <p className="aq-error" role="alert">{error}</p>}
            </div>

            <div className="aq-foot">
              <button type="submit" className="app-btn is-primary is-block" disabled={busy}>{busy ? 'Sending…' : 'Send enquiry'}</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
