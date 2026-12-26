import React, { useState } from 'react';
import { CheckCircle2, MessageCircle, Send, Tag } from 'lucide-react';
import { PROMO } from '../../data/promo';
import { useSite } from '../../context/SiteContext';
import { Lead, LeadSource, submitLead, validateLead, leadWhatsAppText } from '../../services/leads';
import { generateWhatsAppLink } from '../../utils/whatsapp';
import { DateBox } from '../explore/InnerSearch';

type Field = 'email' | 'destination' | 'date' | 'travellers' | 'company' | 'groupSize' | 'budget' | 'notes';

interface EnquiryFormProps {
  source: LeadSource;
  title?: string;
  subtitle?: string;
  fields?: Field[];
  defaults?: Partial<Lead>;
  submitLabel?: string;
  notesPlaceholder?: string;
  destinationOptions?: string[];
  idPrefix?: string;
  /** text added to the notes when sent (e.g. the activities picked or the AI plan), not shown in the box */
  appendNotes?: string;
  /** told when the request has been sent */
  onSent?: () => void;
}

/** Inline enquiry card used on destination, visa, MICE, contact and package pages. */
export const EnquiryForm: React.FC<EnquiryFormProps> = ({
  source,
  title = 'Get a free quote',
  subtitle = 'Our travel expert will call you back within 2 working hours.',
  fields = ['email', 'destination', 'date', 'travellers', 'notes'],
  defaults = {},
  submitLabel = 'Get My Quote',
  notesPlaceholder = 'Hotel category, budget, departure city, special requests…',
  destinationOptions,
  idPrefix = 'enq',
  appendNotes = '',
  onSent
}) => {
  const { tenant, client } = useSite();
  const [form, setForm] = useState({
    name: client ? String(client.display_name || client.name || '') : '',
    mobile: String(client?.mobile || ''),
    email: String(client?.email || ''),
    fromDestination: '',
    destination: defaults.destination || '',
    travelDate: defaults.travelDate || '',
    adults: defaults.adults ?? 2,
    children: defaults.children ?? 0,
    company: '',
    groupSize: '',
    budget: '',
    notes: defaults.notes || ''
  });
  const [error, setError] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'done'>('idle');
  const has = (f: Field) => fields.includes(f);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm({ ...form, [k]: k === 'adults' || k === 'children' ? Number(e.target.value) : e.target.value });

  const lead: Lead = {
    ...defaults,
    source,
    name: form.name,
    mobile: form.mobile,
    email: has('email') ? form.email : undefined,
    fromDestination: has('destination') ? form.fromDestination : undefined,
    destination: has('destination') ? form.destination : defaults.destination,
    travelDate: has('date') ? form.travelDate : defaults.travelDate,
    adults: has('travellers') ? form.adults : undefined,
    children: has('travellers') ? form.children : undefined,
    company: has('company') ? form.company : undefined,
    notes: [form.notes.trim(), appendNotes.trim()].filter(Boolean).join('\n\n'),
    extra: { groupSize: form.groupSize || undefined, budget: form.budget || undefined }
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validateLead(lead);
    if (v) return setError(v);
    setError('');
    setStatus('sending');
    try {
      await submitLead(lead, tenant.subdomain);
      setStatus('done');
      onSent?.();
    } catch (err) {
      setError((err as Error).message);
      setStatus('idle');
    }
  };

  const waUrl = generateWhatsAppLink(tenant.whatsappNumber, leadWhatsAppText(tenant.agencyName, lead));
  const today = new Date().toISOString().slice(0, 10);

  if (status === 'done') {
    return (
      <div className="enquiry-card enquiry-success">
        <CheckCircle2 size={44} className="enquiry-success-icon" />
        <h3>Thank you, {form.name.split(' ')[0]}!</h3>
        <p>
          We've received your enquiry. A {tenant.agencyName} travel expert will call you on <strong>{form.mobile}</strong> shortly.
          Want a faster reply? Message us on WhatsApp.
        </p>
        <a href={waUrl} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp">
          <MessageCircle size={16} /> Continue on WhatsApp
        </a>
      </div>
    );
  }

  return (
    <form className="enquiry-card" onSubmit={onSubmit} noValidate>
      {title && <h3 className="enquiry-title">{title}</h3>}
      {subtitle && <p className="enquiry-subtitle">{subtitle}</p>}

      <div className="form-grid-2">
        <div className="form-group">
          <label className="form-label" htmlFor={`${idPrefix}-name`}>Full name *</label>
          <input id={`${idPrefix}-name`} className="form-control" value={form.name} onChange={set('name')} placeholder="Your name" autoComplete="name" />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor={`${idPrefix}-mobile`}>Mobile / WhatsApp *</label>
          <input id={`${idPrefix}-mobile`} type="tel" inputMode="tel" className="form-control" value={form.mobile} onChange={set('mobile')} placeholder="98765 43210" autoComplete="tel" />
        </div>
      </div>

      {(has('email') || has('company')) && (
        <div className={has('email') && has('company') ? 'form-grid-2' : ''}>
          {has('company') && (
            <div className="form-group">
              <label className="form-label" htmlFor={`${idPrefix}-company`}>Company</label>
              <input id={`${idPrefix}-company`} className="form-control" value={form.company} onChange={set('company')} placeholder="Company name" autoComplete="organization" />
            </div>
          )}
          {has('email') && (
            <div className="form-group">
              <label className="form-label" htmlFor={`${idPrefix}-email`}>Email</label>
              <input id={`${idPrefix}-email`} type="email" className="form-control" value={form.email} onChange={set('email')} placeholder="name@example.com" autoComplete="email" />
            </div>
          )}
        </div>
      )}

      {has('destination') && (
        <div className="form-group">
          <label className="form-label" htmlFor={`${idPrefix}-from-dest`}>Travelling from (City)</label>
          <input id={`${idPrefix}-from-dest`} className="form-control" value={form.fromDestination} onChange={set('fromDestination')} placeholder="e.g. Delhi, Mumbai" />
        </div>
      )}

      {(has('destination') || has('date')) && (
        <div className={has('destination') && has('date') ? 'form-grid-2' : ''}>
          {has('destination') && (
            <div className="form-group">
              <label className="form-label" htmlFor={`${idPrefix}-dest`}>Destination</label>
              {destinationOptions ? (
                <select id={`${idPrefix}-dest`} className="form-control" value={form.destination} onChange={set('destination')}>
                  <option value="">Select…</option>
                  {destinationOptions.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              ) : (
                <input id={`${idPrefix}-dest`} className="form-control" value={form.destination} onChange={set('destination')} placeholder="e.g. Kashmir, Bali" />
              )}
            </div>
          )}
          {has('date') && (
            <div className="form-group">
              <span className="form-label">Travel date</span>
              <DateBox value={form.travelDate} min={today} onChange={(d) => setForm((x) => ({ ...x, travelDate: d }))} testId={`${idPrefix}-date`} />
            </div>
          )}
        </div>
      )}

      {has('travellers') && (
        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label" htmlFor={`${idPrefix}-adults`}>Adults</label>
            <select id={`${idPrefix}-adults`} className="form-control" value={form.adults} onChange={set('adults')}>
              {[1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 15, 20].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor={`${idPrefix}-children`}>Children (below 12)</label>
            <select id={`${idPrefix}-children`} className="form-control" value={form.children} onChange={set('children')}>
              {[0, 1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
        </div>
      )}

      {(has('groupSize') || has('budget')) && (
        <div className="form-grid-2">
          {has('groupSize') && (
            <div className="form-group">
              <label className="form-label" htmlFor={`${idPrefix}-group`}>Group size</label>
              <select id={`${idPrefix}-group`} className="form-control" value={form.groupSize} onChange={set('groupSize')}>
                <option value="">Select…</option>
                {['10–25', '26–50', '51–100', '100–250', '250+'].map((g) => <option key={g}>{g}</option>)}
              </select>
            </div>
          )}
          {has('budget') && (
            <div className="form-group">
              <label className="form-label" htmlFor={`${idPrefix}-budget`}>Budget per person</label>
              <select id={`${idPrefix}-budget`} className="form-control" value={form.budget} onChange={set('budget')}>
                <option value="">Select…</option>
                {['Under ₹25,000', '₹25,000 – ₹50,000', '₹50,000 – ₹1,00,000', 'Above ₹1,00,000'].map((b) => <option key={b}>{b}</option>)}
              </select>
            </div>
          )}
        </div>
      )}

      {has('notes') && (
        <div className="form-group">
          <label className="form-label" htmlFor={`${idPrefix}-notes`}>Anything else?</label>
          <textarea id={`${idPrefix}-notes`} rows={3} className="form-control" value={form.notes} onChange={set('notes')} placeholder={notesPlaceholder} style={{ resize: 'vertical' }} />
        </div>
      )}

      {error && <div className="form-error" role="alert">{error}</div>}

      {source !== 'visa' && source !== 'demo-request' && source !== 'partner-request' && (
        <p className="tg-promo-line"><Tag size={14} /> <span>Code <b>{PROMO.code}</b> applied: {PROMO.short}</span> <a href="/terms" className="tg-tc" target="_blank" rel="noopener noreferrer">T&amp;C apply</a></p>
      )}
      <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={status === 'sending'}>
        <Send size={16} /> {status === 'sending' ? 'Sending…' : submitLabel}
      </button>
      <a href={waUrl} target="_blank" rel="noopener noreferrer" className="enquiry-wa-link">
        <MessageCircle size={14} /> Or chat with us on WhatsApp
      </a>
    </form>
  );
};
