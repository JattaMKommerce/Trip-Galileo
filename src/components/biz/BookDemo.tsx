import React, { useEffect, useState } from 'react';
import { X, CheckCircle2, MessageCircle, Send } from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { submitLead, validateLead } from '../../services/leads';
import { generateWhatsAppLink } from '../../utils/whatsapp';

const BUSINESS = ['Travel agency', 'Tour operator', 'DMC', 'Corporate travel desk', 'Other'];
const TEAM = ['Just me', '2 – 5', '6 – 20', '20+'];
const WANTS = ['List packages on the marketplace', 'Travel CRM', 'AI itineraries', 'Staff app'];

/** "Book a demo" form. The request goes into the CRM as a lead (source: demo-request).
 *  partner: the same form for a travel agency that wants to sell on the marketplace (source: partner-request). */
export interface DemoPrefill { name?: string; phone?: string; email?: string; company?: string }

export const BookDemo: React.FC<{ open: boolean; onClose: () => void; prefill?: DemoPrefill | null; partner?: boolean }> = ({ open, onClose, prefill, partner = false }) => {
  const { tenant } = useSite();
  const [f, setF] = useState({ name: '', company: '', mobile: '', email: '', city: '', business: '', team: '', wants: partner ? [WANTS[0]] : ([] as string[]) });
  const [err, setErr] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle');

  useEffect(() => {
    if (!open || !prefill) return;
    setF((x) => ({ ...x, name: x.name || prefill.name || '', mobile: x.mobile || prefill.phone || '', email: x.email || prefill.email || '', company: x.company || prefill.company || '' }));
  }, [open, prefill]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => { const v = e.target.value; setF((x) => ({ ...x, [k]: v })); };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validateLead({ name: f.name, mobile: f.mobile, email: f.email });
    if (v) return setErr(v);
    if (!f.company.trim()) return setErr('Please enter your company name.');
    setErr('');
    setState('sending');
    try {
      await submitLead(
        {
          source: partner ? 'partner-request' : 'demo-request',
          name: f.name,
          mobile: f.mobile,
          email: f.email || undefined,
          company: f.company,
          destination: partner ? 'Partner request – sell on the TripGalileo marketplace' : 'Demo request – TripGalileo platform',
          notes: [
            partner ? 'PARTNER REQUEST (agency wants a partner account)' : 'DEMO REQUEST (business)',
            f.business && `Business: ${f.business}`,
            f.team && `Team size: ${f.team}`,
            f.city && `City: ${f.city}`,
            f.wants.length && `Interested in: ${f.wants.join(', ')}`
          ].filter(Boolean).join(' | ')
        },
        tenant.subdomain
      );
      setState('done');
    } catch (ex) {
      setErr((ex as Error).message);
      setState('idle');
    }
  };

  return (
    <div className="bd-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label={partner ? 'Become a partner' : 'Book a demo'}>
      <div className="bd-modal" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="bd-close" onClick={onClose} aria-label="Close"><X size={18} /></button>
        {state === 'done' ? (
          <div className="bd-done">
            <CheckCircle2 size={44} />
            <h3>Thanks, {f.name.split(' ')[0]}! {partner ? 'Your partner request is in.' : 'Your demo is requested.'}</h3>
            <p>{partner ? <>Our partner team will call you on <b>{f.mobile}</b> to set up your account.</> : <>Our team will contact you on <b>{f.mobile}</b> to fix a time.</>}</p>
            <a className="bz-btn is-wa" href={generateWhatsAppLink(tenant.whatsappNumber, partner ? `Hi ${tenant.agencyName}! I just asked to become a partner (${f.company}).` : `Hi ${tenant.agencyName}! I just booked a demo for ${f.company}.`)} target="_blank" rel="noopener noreferrer">
              <MessageCircle size={16} /> Message us on WhatsApp
            </a>
          </div>
        ) : (
          <form onSubmit={submit} noValidate>
            <span className="bz-kicker">{partner ? 'Partner with us' : 'Let’s talk'}</span>
            <h3>{partner ? 'Become a TripGalileo partner' : 'Book a demo'}</h3>
            <p className="bd-sub">{partner ? 'Sell your packages on the TripGalileo marketplace. Tell us about your agency and our team will set up your partner account.' : 'See the marketplace, CRM, AI and app with your own use case.'}</p>
            <div className="bd-grid">
              <label><span>Your name</span><input value={f.name} onChange={set('name')} autoComplete="name" /></label>
              <label><span>Company</span><input value={f.company} onChange={set('company')} autoComplete="organization" /></label>
              <label><span>Mobile (WhatsApp)</span><input value={f.mobile} onChange={set('mobile')} inputMode="tel" autoComplete="tel" /></label>
              <label><span>Work email <small>(optional)</small></span><input type="email" value={f.email} onChange={set('email')} autoComplete="email" /></label>
            </div>
            <span className="bd-label">You are a</span>
            <div className="bd-chips">{BUSINESS.map((b) => <button key={b} type="button" className={f.business === b ? 'is-on' : ''} onClick={() => setF((x) => ({ ...x, business: x.business === b ? '' : b }))}>{b}</button>)}</div>
            <span className="bd-label">Team size</span>
            <div className="bd-chips">{TEAM.map((b) => <button key={b} type="button" className={f.team === b ? 'is-on' : ''} onClick={() => setF((x) => ({ ...x, team: x.team === b ? '' : b }))}>{b}</button>)}</div>
            <span className="bd-label">Interested in</span>
            <div className="bd-chips">{WANTS.map((b) => <button key={b} type="button" className={f.wants.includes(b) ? 'is-on' : ''} onClick={() => setF((x) => ({ ...x, wants: x.wants.includes(b) ? x.wants.filter((w) => w !== b) : [...x.wants, b] }))}>{b}</button>)}</div>
            {err && <div className="bd-err" role="alert">{err}</div>}
            <button type="submit" className="bz-btn is-primary bd-submit" disabled={state === 'sending'}>
              {state === 'sending' ? 'Sending…' : <>{partner ? 'Send my request' : 'Book my demo'} <Send size={16} /></>}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
