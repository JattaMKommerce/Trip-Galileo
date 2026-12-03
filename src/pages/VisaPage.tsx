import React, { useState } from 'react';
import { CheckCircle2, MessageCircle, Send } from 'lucide-react';
import { PageHero } from '../components/site/PageHero';
import { usePageTitle } from '../router';
import { useSite } from '../context/SiteContext';
import { VISA_COUNTRIES, visaCountryFromSlug } from '../data/visaCountries';
import { img } from '../data/images';
import { Lead, submitLead, validateLead, leadWhatsAppText } from '../services/leads';
import { generateWhatsAppLink } from '../utils/whatsapp';

/** What the visitor picks → the CRM's purpose_of_visit and visa_type. */
const PURPOSES: { l: string; visa: string }[] = [
  { l: 'Tourism', visa: 'Tourist visa' },
  { l: 'Business', visa: 'Business visa' },
  { l: 'Visiting family or friends', visa: 'Visit visa' },
  { l: 'Other', visa: '' }
];

/**
 * The visa page is only an enquiry form. Every enquiry goes to the CRM as a
 * Visa query; the visa team calls back with the documents and the fee.
 * (Old guide links such as /visa/dubai-visa open this form with the country filled in.)
 */
export const VisaPage: React.FC<{ slug?: string }> = ({ slug }) => {
  const { tenant, client } = useSite();
  usePageTitle(`Visa Assistance – Apply for Your Visa | ${tenant.agencyName}`, 'Tell us where you are travelling. Our visa team will call you back and help you apply.');

  const asked = new URLSearchParams(window.location.search).get('country') || visaCountryFromSlug(slug)?.country || '';
  const [form, setForm] = useState({
    name: client ? String(client.display_name || client.name || '') : '',
    mobile: String(client?.mobile || ''),
    email: String(client?.email || ''),
    country: asked.slice(0, 60),
    purpose: 'Tourism',
    travelDate: '',
    returnDate: '',
    travellers: 1,
    notes: ''
  });
  const [error, setError] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'done'>('idle');
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm({ ...form, [k]: k === 'travellers' ? Number(e.target.value) : e.target.value });

  const purpose = PURPOSES.find((p) => p.l === form.purpose) || PURPOSES[0];
  const lead: Lead = {
    source: 'visa',
    name: form.name,
    mobile: form.mobile,
    email: form.email || undefined,
    destination: form.country.trim(),
    travelDate: form.travelDate || undefined,
    adults: form.travellers,
    children: 0,
    notes: form.notes,
    extra: { purpose: form.purpose, visaType: purpose.visa || undefined, returnDate: form.returnDate || undefined }
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validateLead(lead) || (!lead.destination ? 'Please tell us which country you need a visa for.' : '')
      || (form.returnDate && form.travelDate && form.returnDate < form.travelDate ? 'The return date is before the travel date.' : '');
    if (v) return setError(v);
    setError('');
    setStatus('sending');
    try {
      await submitLead(lead, tenant.subdomain);
      setStatus('done');
    } catch (err) {
      setError((err as Error).message);
      setStatus('idle');
    }
  };

  const waUrl = generateWhatsAppLink(tenant.whatsappNumber, leadWhatsAppText(tenant.agencyName, lead));
  const today = new Date().toISOString().slice(0, 10);

  return (
    <>
      <PageHero
        title="Visa"
        subtitle="Tell us where you're going. Our visa team will call you back and help you apply."
        image={img('planeTakeoff', 1800)}
        crumbs={[{ label: 'Home', to: '/' }, { label: 'Visa' }]}
      />
      <div className="site-content-white">
        <section className="section-wrapper visa-form-wrap">
          <div className="container">
            {status === 'done' ? (
              <div className="enquiry-card enquiry-success">
                <CheckCircle2 size={44} className="enquiry-success-icon" />
                <h3>Thank you, {form.name.trim().split(' ')[0]}!</h3>
                <p>
                  We've received your visa enquiry for <strong>{lead.destination}</strong>. Our visa team will call you on{' '}
                  <strong>{form.mobile}</strong> with the documents you need.
                </p>
                <a href={waUrl} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp">
                  <MessageCircle size={16} /> Continue on WhatsApp
                </a>
              </div>
            ) : (
              <form className="enquiry-card" onSubmit={onSubmit} noValidate>
                <h2 className="enquiry-title">Visa enquiry</h2>

                <div className="form-grid-2">
                  <div className="form-group">
                    <label className="form-label" htmlFor="visa-name">Full name *</label>
                    <input id="visa-name" className="form-control" value={form.name} onChange={set('name')} placeholder="Your name" autoComplete="name" />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="visa-mobile">Mobile / WhatsApp *</label>
                    <input id="visa-mobile" type="tel" inputMode="tel" className="form-control" value={form.mobile} onChange={set('mobile')} placeholder="98765 43210" autoComplete="tel" />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="visa-email">Email</label>
                  <input id="visa-email" type="email" className="form-control" value={form.email} onChange={set('email')} placeholder="name@example.com" autoComplete="email" />
                </div>

                <div className="form-grid-2">
                  <div className="form-group">
                    <label className="form-label" htmlFor="visa-country">Country *</label>
                    <input id="visa-country" className="form-control" list="visa-country-list" value={form.country} onChange={set('country')} placeholder="e.g. Dubai, Schengen, UK" maxLength={60} autoComplete="off" />
                    <datalist id="visa-country-list">
                      {VISA_COUNTRIES.map((c) => <option key={c.slug} value={c.country} />)}
                    </datalist>
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="visa-purpose">Purpose of trip</label>
                    <select id="visa-purpose" className="form-control" value={form.purpose} onChange={set('purpose')}>
                      {PURPOSES.map((p) => <option key={p.l}>{p.l}</option>)}
                    </select>
                  </div>
                </div>

                <div className="form-grid-2">
                  <div className="form-group">
                    <label className="form-label" htmlFor="visa-date">Travel date</label>
                    <input id="visa-date" type="date" min={today} className="form-control" value={form.travelDate} onChange={set('travelDate')} />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="visa-return">Return date</label>
                    <input id="visa-return" type="date" min={form.travelDate || today} className="form-control" value={form.returnDate} onChange={set('returnDate')} />
                  </div>
                </div>

                <div className="form-grid-2">
                  <div className="form-group">
                    <label className="form-label" htmlFor="visa-travellers">Number of travellers</label>
                    <select id="visa-travellers" className="form-control" value={form.travellers} onChange={set('travellers')}>
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20].map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="visa-notes">Anything else?</label>
                    <input id="visa-notes" className="form-control" value={form.notes} onChange={set('notes')} placeholder="Passport city, earlier refusals…" maxLength={500} />
                  </div>
                </div>

                {error && <div className="form-error" role="alert">{error}</div>}

                <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={status === 'sending'}>
                  <Send size={16} /> {status === 'sending' ? 'Sending…' : 'Get visa help'}
                </button>
                <a href={waUrl} target="_blank" rel="noopener noreferrer" className="enquiry-wa-link">
                  <MessageCircle size={14} /> Or chat with us on WhatsApp
                </a>
              </form>
            )}
          </div>
        </section>
      </div>
    </>
  );
};
