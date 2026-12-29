import React, { useState } from 'react';
import { Check, Globe, type LucideIcon } from 'lucide-react';
import { B2bOptions, Tool } from '../../services/b2b';
import { Err, Star, Text } from './parts';

/** The last page of the business sign-up: the package with its prices, and one button that starts the free trial.
 *  No card, UPI or bank detail is ever asked for here; a billing address only when the business wants to give one. */
type On = Extract<B2bOptions, { on: true }>;
export interface Bill { name: string; address: string; city: string; state: string; pin: string; country: string; gst: string }
export const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`;
/** the same sums as the server's (b2b/catalog.ts), which checks them again */
export const sums = (items: Tool[], gst: number) => { const subtotal = items.reduce((n, t) => n + (t.price || 0), 0); const tax = Math.round((subtotal * gst) / 100); return { subtotal, tax, total: subtotal + tax }; };
const Sample: React.FC<{ on: boolean }> = ({ on }) => (on ? <p className="b2b-sample" data-testid="b2b-sample">Sample prices. We confirm the final price with you before you pay anything.</p> : null);

/** has it started to fill in the bill's address (then all of it is checked) */
export const billAsked = (b: Bill) => [b.address, b.state, b.pin, b.gst].some((v) => v.trim());
/** the same rules as the server's billingOf */
export const billErrors = (b: Bill) => {
  const bad: Record<string, string> = {};
  const india = /^india$/i.test(b.country.trim()), pin = b.pin.replace(/\s/g, ''), gst = b.gst.toUpperCase().replace(/\s/g, '');
  if (b.name.trim().length < 2) bad.bill_name = 'Enter the name for the bill.';
  if (b.address.trim().length < 5) bad.bill_address = 'Enter your address.';
  if (b.city.trim().length < 2) bad.bill_city = 'Enter the city.';
  if (b.state.trim().length < 2) bad.bill_state = 'Enter the state.';
  if (b.country.trim().length < 2) bad.bill_country = 'Enter the country.';
  if (india ? !/^[1-9]\d{5}$/.test(pin) : pin.length < 3) bad.bill_pin = india ? 'Enter a 6-digit PIN code.' : 'Enter the postal code.';
  if (gst && india && !/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test(gst)) bad.bill_gst = 'Check the GST number, or leave it empty.';
  return bad;
};

/** the picture of each item: only what it is, in the style of the search tabs' icons */
const ART: Record<string, string> = { website: 'biz-agent', crm: 'pack-crm', whatsapp: 'pack-whatsapp', full_suite: 'biz-agency', lexi: 'pack-lexi', plan_ai: 'biz-dmc', domain: 'pack-domain',
  sell_packages: 'tab-packages', sell_rooms: 'tab-stays', sell_cabs: 'tab-cars', sell_activities: 'biz-activity', book_stays: 'tab-stays', book_flights: 'tab-flights', book_cars: 'tab-cars', book_packages: 'tab-packages',
  book_things: 'tab-things', book_cruises: 'tab-cruises', book_visa: 'biz-other', book_groups: 'pack-groups', book_clients: 'biz-company' };
const Line: React.FC<{ t: Tool; icon: LucideIcon; children?: React.ReactNode }> = ({ t, icon: I, children }) => (
  <li data-testid={`b2b-line-${t.key}`}>{ART[t.key] ? <img src={`/images/icons/${ART[t.key]}.webp`} alt="" width={64} height={64} /> : <i className="b2b-ic"><I size={22} /></i>}<span><b>{t.name}</b><small>{t.text}</small>{children}</span><strong>{rupees(t.price || 0)}<small>a month</small></strong></li>
);

export const Trial: React.FC<{
  o: On; items: Tool[]; icons: Record<string, LucideIcon>; remove: (k: string) => void; /** it keeps its own website, and took this in place of ours */ keeps: boolean; instead: string; more: () => void; bill: Bill; setBill: (k: keyof Bill, v: string) => void; confirmed: boolean;
  errs: Record<string, string>; setErrs: (e: Record<string, string>) => void; terms: boolean; setTerms: (v: boolean) => void; busy: boolean; head: React.Ref<HTMLHeadingElement>;
}> = ({ o, items, icons, remove, keeps, instead, more, bill, setBill, confirmed, errs, setErrs, terms, setTerms, busy, head }) => {
  const s = sums(items, o.gst);
  const [open, setOpen] = useState(() => billAsked(bill));
  const field = (k: keyof Bill) => ({ name: `bill_${k}`, value: bill[k], err: errs[`bill_${k}`], on: (v: string) => { const { [`bill_${k}`]: _, ...rest } = errs; setErrs(rest); setBill(k, v); } });
  return <>
    <h1 ref={head} tabIndex={-1} data-testid="b2b-title">Start your {o.trialDays}-day free trial</h1>
    <p className="b2b-sub">{confirmed ? `We check your details, then your ${keeps ? 'CRM opens' : 'website and CRM open'}. We email you at once.` : 'Confirm your WhatsApp number or your email, and we check your details and start it.'}</p>
    <div className="b2b-shop">
      <section className="b2b-cart" data-testid="b2b-cart"><div className="b2b-h"><h2>Your package</h2><button type="button" className="b2b-link" onClick={more}>Add more</button></div>
        <ul className="b2b-lines">{items.map((t) => <Line key={t.key} t={t} icon={icons[t.key] || Globe}>{o.included.includes(t.key) ? <em>Part of every account</em> : <>{t.key === instead && <em>Instead of a website</em>} <button type="button" className="b2b-link" onClick={() => remove(t.key)} aria-label={`Remove ${t.name}`} data-testid={`b2b-remove-${t.key}`}>Remove</button></>}</Line>)}</ul>
        <details className="b2b-bill" open={open || Object.keys(errs).some((k) => k.startsWith('bill_'))} onToggle={(e) => setOpen(e.currentTarget.open)}><summary data-testid="b2b-bill">Add a GST number or billing address <small>Optional</small></summary>
          <div className="b2b-fields"><Text label="GST number" {...field('gst')} /><Text label="Full name or company name" auto="organization" {...field('name')} /><Text label="Address" place="Building, street, area" auto="street-address" {...field('address')} />
            <div className="b2b-two"><Text label="PIN code" auto="postal-code" {...field('pin')} /><Text label="City" auto="address-level2" {...field('city')} /></div>
            <div className="b2b-two"><Text label="State" auto="address-level1" {...field('state')} /><Text label="Country" auto="country-name" {...field('country')} /></div></div></details></section>
      <aside className="b2b-buybox" data-testid="b2b-ordersum">
        <p className="is-free"><Check size={17} /> Free for {o.trialDays} days. No card needed.</p>
        <dl><div><dt>Items ({items.length})</dt><dd>{rupees(s.subtotal)}</dd></div><div><dt>GST ({o.gst}%)</dt><dd>{rupees(s.tax)}</dd></div><div><dt>A month, after the trial</dt><dd data-testid="b2b-total">{rupees(s.total)}</dd></div><div className="is-total"><dt>To pay today</dt><dd>₹0</dd></div></dl>
        <div className="b2b-terms"><label><input type="checkbox" checked={terms} aria-invalid={!!errs.terms} onChange={(e) => { const { terms: _, ...rest } = errs; setErrs(rest); setTerms(e.target.checked); }} data-testid="b2b-terms" /><span>I accept the <a href="/terms" target="_blank" rel="noopener">Terms and Conditions</a> and the <a href="/privacy" target="_blank" rel="noopener">Privacy Policy</a>.<Star /></span></label><Err text={errs.terms} /><p>To support you, the TripGalileo team can see how you use your account and can open your CRM.</p></div>
        <button type="submit" className="b2b-btn is-buy" disabled={busy}>{busy ? 'Please wait…' : 'Start my free trial'}</button><Sample on={o.samplePrices} />
      </aside>
    </div>
  </>;
};
