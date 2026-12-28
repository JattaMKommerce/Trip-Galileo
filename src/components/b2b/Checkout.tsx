import React, { useState } from 'react';
import { Check, Globe, Lock, type LucideIcon } from 'lucide-react';
import { B2bOptions, Tool } from '../../services/b2b';
import { Err, Star, Text } from './parts';

/** The cart and the checkout of the business sign-up: a cart with prices, then address, payment and items in numbered steps
 *  with the order summary beside them. No card, UPI or bank detail is ever asked for here. */
type On = Extract<B2bOptions, { on: true }>;
export interface Bill { name: string; address: string; city: string; state: string; pin: string; country: string; gst: string }
export const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`;
/** the same sums as the server's (b2b/catalog.ts), which checks them again */
export const sums = (items: Tool[], gst: number) => { const subtotal = items.reduce((n, t) => n + (t.price || 0), 0); const tax = Math.round((subtotal * gst) / 100); return { subtotal, tax, total: subtotal + tax }; };
const count = (n: number) => `${n} ${n === 1 ? 'item' : 'items'}`;
const Sample: React.FC<{ on: boolean }> = ({ on }) => (on ? <p className="b2b-sample" data-testid="b2b-sample">Sample prices. We confirm the final price with you before you pay anything.</p> : null);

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

const Line: React.FC<{ t: Tool; icon: LucideIcon; children?: React.ReactNode }> = ({ t, icon: I, children }) => (
  <li data-testid={`b2b-line-${t.key}`}><i className="b2b-ic"><I size={22} /></i><span><b>{t.name}</b><small>{t.text}</small>{children}</span><strong>{rupees(t.price || 0)}<small>a month</small></strong></li>
);

export const Cart: React.FC<{ o: On; items: Tool[]; icons: Record<string, LucideIcon>; remove: (k: string) => void; more: () => void; busy: boolean; head: React.Ref<HTMLHeadingElement> }> = ({ o, items, icons, remove, more, busy, head }) => {
  const { subtotal } = sums(items, o.gst);
  const line = <>Subtotal ({count(items.length)}): <b>{rupees(subtotal)}</b> a month</>;
  return (
    <div className="b2b-shop">
      <section className="b2b-cart" data-testid="b2b-cart"><div className="b2b-h"><h1 ref={head} tabIndex={-1} data-testid="b2b-title">Your cart</h1><button type="button" className="b2b-link" onClick={more}>Add more</button></div>
        <ul className="b2b-lines">{items.map((t) => <Line key={t.key} t={t} icon={icons[t.key] || Globe}>{o.included.includes(t.key) ? <em>Part of every account</em> : <button type="button" className="b2b-link" onClick={() => remove(t.key)} aria-label={`Remove ${t.name}`} data-testid={`b2b-remove-${t.key}`}>Remove</button>}</Line>)}</ul>
        <p className="b2b-subtotal" data-testid="b2b-subtotal">{line}</p></section>
      <aside className="b2b-buybox" data-testid="b2b-sum"><p className="is-free"><Check size={17} /> Free for {o.trialDays} days</p><p className="is-big">{line}</p><p>To pay today: <b>₹0</b></p><button type="submit" className="b2b-btn is-buy" disabled={busy}>Proceed to checkout</button><Sample on={o.samplePrices} /></aside>
    </div>
  );
};

export type Step = 'address' | 'pay' | 'items';
export const Checkout: React.FC<{
  o: On; items: Tool[]; icons: Record<string, LucideIcon>; bill: Bill; setBill: (k: keyof Bill, v: string) => void; pay: string; setPay: (k: string) => void; step: Step; setStep: (s: Step) => void;
  errs: Record<string, string>; setErrs: (e: Record<string, string>) => void; terms: boolean; setTerms: (v: boolean) => void; editCart: () => void; editBusiness: () => void; about: [string, string][]; busy: boolean; head: React.Ref<HTMLHeadingElement>;
}> = ({ o, items, icons, bill, setBill, pay, setPay, step, setStep, errs, setErrs, terms, setTerms, editCart, editBusiness, about, busy, head }) => {
  const s = sums(items, o.gst);
  const [seen, setSeen] = useState(false);
  const field = (k: keyof Bill) => ({ name: `bill_${k}`, must: k !== 'gst', value: bill[k], err: errs[`bill_${k}`], on: (v: string) => { const { [`bill_${k}`]: _, ...rest } = errs; setErrs(rest); setBill(k, v); } });
  const useAddress = () => { const bad = billErrors(bill); setErrs(bad); if (Object.keys(bad).length) { window.setTimeout(() => document.querySelector<HTMLElement>('.b2b [aria-invalid=true]')?.focus(), 30); return; } setStep(pay && seen ? 'items' : 'pay'); };
  const usePay = () => { if (!pay) return setErrs({ pay: 'Please choose how you want to pay.' }); setErrs({}); setSeen(true); setStep('items'); };
  const change = (to: Step, what: string) => <button type="button" className="b2b-link" onClick={() => { setErrs({}); setStep(to); }} aria-label={`Change ${what}`} data-testid={`b2b-change-${to}`}>Change</button>;
  const method = o.payWith.find((p) => p.key === pay);
  return <>
    <h1 ref={head} tabIndex={-1} data-testid="b2b-title">Checkout <button type="button" className="b2b-link" onClick={editCart}>({count(items.length)})</button></h1>
    <div className="b2b-shop">
      <ol className="b2b-checkout">
        <li className={step === 'address' ? 'is-open' : ''}><h2><i>1</i> Billing address</h2>
          {step === 'address' ? <div className="b2b-panel" data-testid="b2b-step-address">
            <Text label="Full name or company name" auto="organization" {...field('name')} /><Text label="Address" place="Building, street, area" auto="street-address" {...field('address')} />
            <div className="b2b-two"><Text label="PIN code" auto="postal-code" {...field('pin')} /><Text label="City" auto="address-level2" {...field('city')} /></div>
            <div className="b2b-two"><Text label="State" auto="address-level1" {...field('state')} /><Text label="Country" auto="country-name" {...field('country')} /></div>
            <Text label="GST number (optional)" {...field('gst')} />
            <button type="button" className="b2b-btn is-buy" onClick={useAddress} data-testid="b2b-use-address">Use this address</button></div>
            : <div className="b2b-chosen"><p><b>{bill.name}</b><br />{bill.address}, {bill.city}, {bill.state} {bill.pin}, {bill.country}{bill.gst && <><br />GST {bill.gst.toUpperCase()}</>}</p>{change('address', 'the billing address')}</div>}</li>
        <li className={step === 'pay' ? 'is-open' : ''}><h2><i>2</i> Payment method</h2>
          {step === 'pay' ? <div className="b2b-panel" data-testid="b2b-step-pay"><fieldset className="b2b-methods"><legend>How would you like to pay after your free trial?</legend>
            {o.payWith.map((p) => <label key={p.key} className={pay === p.key ? 'is-on' : ''}><input type="radio" name="pay" checked={pay === p.key} onChange={() => { setErrs({}); setPay(p.key); }} data-testid={`b2b-pay-${p.key}`} /><span><b>{p.name}</b><small>{p.text}</small></span></label>)}</fieldset><Err text={errs.pay} />
            <p><Lock size={15} /> You do not enter any payment details today. We ask for them before your free trial ends.</p>
            <button type="button" className="b2b-btn is-buy" onClick={usePay} data-testid="b2b-use-pay">Use this payment method</button></div>
            : step === 'items' && method ? <div className="b2b-chosen"><p><b>{method.name}</b><br />Nothing is charged today</p>{change('pay', 'the payment method')}</div> : null}</li>
        <li className={step === 'items' ? 'is-open' : ''}><h2><i>3</i> Review your order</h2>
          {step === 'items' && <div className="b2b-panel" data-testid="b2b-step-items">
            <p className="is-free"><Check size={17} /> Your {o.trialDays} free days start when our team activates your account</p>
            <ul className="b2b-lines">{items.map((t) => <Line key={t.key} t={t} icon={icons[t.key] || Globe} />)}</ul><button type="button" className="b2b-link" onClick={editCart}>Change items</button>
            <div className="b2b-chosen" data-testid="b2b-review"><p>{about.map(([k, v]) => <span key={k}>{k}: <b>{v}</b></span>)}</p><button type="button" className="b2b-link" onClick={editBusiness} aria-label="Change your business details">Change</button></div></div>}</li>
      </ol>
      <aside className="b2b-buybox" data-testid="b2b-ordersum">
        <button type="submit" className="b2b-btn is-buy" disabled={busy}>{busy ? 'Please wait…' : step === 'items' ? 'Place your order' : step === 'address' ? 'Use this address' : 'Use this payment method'}</button>
        <div className="b2b-terms"><label><input type="checkbox" checked={terms} aria-invalid={!!errs.terms} onChange={(e) => { const { terms: _, ...rest } = errs; setErrs(rest); setTerms(e.target.checked); }} data-testid="b2b-terms" /><span>I accept the <a href="/terms" target="_blank" rel="noopener">Terms and Conditions</a> and the <a href="/privacy" target="_blank" rel="noopener">Privacy Policy</a>.<Star /></span></label><Err text={errs.terms} /></div>
        <h2>Order summary</h2>
        <dl><div><dt>Items ({items.length})</dt><dd>{rupees(s.subtotal)}</dd></div><div><dt>GST ({o.gst}%)</dt><dd>{rupees(s.tax)}</dd></div><div><dt>Total a month</dt><dd data-testid="b2b-total">{rupees(s.total)}</dd></div><div className="is-off"><dt>{o.trialDays}-day free trial</dt><dd>−{rupees(s.total)}</dd></div><div className="is-total"><dt>To pay today</dt><dd>₹0</dd></div></dl>
        <p>After the trial: {rupees(s.total)} a month, GST included.</p><Sample on={o.samplePrices} />
      </aside>
    </div>
  </>;
};
