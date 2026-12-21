import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, CheckCircle2, MapPin, CalendarDays, Users, Wallet, Phone, MessageCircle, Minus, Plus, Send } from 'lucide-react';
import { useSite } from '../context/SiteContext';
import { useRoute, usePageTitle, Link, navigate } from '../router';
import { destinationsWithPackages, getPackage } from '../data/catalog';
import { img } from '../data/images';
import { submitLead, validateLead, leadWhatsAppText, Lead } from '../services/leads';
import { generateWhatsAppLink } from '../utils/whatsapp';

/**
 * /enquiry — the full "plan my trip" page.
 * Four short steps (where, when, who & budget, contact) with a live summary of the trip.
 * Can be pre-filled from links: ?destination=Bali&theme=beach&who=couple&budget=60000&region=international&pkg=<slug>
 */
const TRIP_TYPES = [
  ['couple', 'Couple / honeymoon'],
  ['family', 'Family'],
  ['friends', 'Friends'],
  ['solo', 'Solo'],
  ['group', 'Office / large group']
] as const;
const BUDGETS = ['Under ₹25,000', '₹25,000 – 50,000', '₹50,000 – 1 lakh', '₹1 – 2 lakh', 'Above ₹2 lakh', 'Not sure yet'];
const HOTELS = ['3 star', '4 star', '5 star / luxury', 'No preference'];
const INTERESTS: Array<[string, string]> = [
  ['beach', 'Beaches'], ['hills', 'Mountains'], ['adventure', 'Adventure'], ['luxury', 'Luxury stays'],
  ['spiritual', 'Pilgrimage'], ['sightseeing', 'Sightseeing'], ['food', 'Food & shopping'], ['relax', 'Relaxing']
];
const STEPS = [
  { t: 'Where', icon: MapPin },
  { t: 'When', icon: CalendarDays },
  { t: 'Who & budget', icon: Users },
  { t: 'Your details', icon: Phone }
];

function budgetFromNumber(n: number): string {
  if (!n) return '';
  if (n <= 25000) return BUDGETS[0];
  if (n <= 50000) return BUDGETS[1];
  if (n <= 100000) return BUDGETS[2];
  if (n <= 200000) return BUDGETS[3];
  return BUDGETS[4];
}

const Stepper: React.FC<{ label: string; value: number; min: number; max: number; onChange: (v: number) => void; hint?: string }> = ({ label, value, min, max, onChange, hint }) => (
  <div className="eq-stepper">
    <span>{label}{hint && <small>{hint}</small>}</span>
    <div>
      <button type="button" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label={`Fewer ${label}`}><Minus size={16} /></button>
      <b aria-live="polite">{value}</b>
      <button type="button" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label={`More ${label}`}><Plus size={16} /></button>
    </div>
  </div>
);

export const EnquiryPage: React.FC = () => {
  const { tenant, client } = useSite();
  const { query } = useRoute();
  usePageTitle(`Plan my trip | ${tenant.agencyName}`, 'Tell us where and when you want to travel. Our team will send you a plan and a clear quote.');

  const pre = useMemo(() => {
    const pkg = query.get('pkg') ? getPackage(query.get('pkg') as string) : undefined;
    return {
      pkg,
      destination: query.get('destination') || pkg?.destinationName || '',
      themes: (query.get('theme') || '').split(',').filter(Boolean),
      who: query.get('who') || '',
      budget: budgetFromNumber(Number(query.get('budget') || 0)),
      nights: pkg?.durationNights || Number(query.get('nights') || 0) || 5,
      region: query.get('region') || '',
      notes: (query.get('notes') || '').slice(0, 500)
    };
  }, [query]);

  const months = useMemo(() => {
    const out: Array<{ key: string; label: string; short: string }> = [];
    const d = new Date();
    d.setDate(1);
    for (let i = 0; i < 12; i++) {
      const m = new Date(d.getFullYear(), d.getMonth() + i, 1);
      out.push({
        key: `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`,
        label: m.toLocaleString('en-IN', { month: 'long', year: 'numeric' }),
        short: m.toLocaleString('en-IN', { month: 'short' }) + (i > 0 && m.getMonth() === 0 ? ` ’${String(m.getFullYear()).slice(2)}` : '')
      });
    }
    return out;
  }, []);

  const popular = useMemo(() => {
    const pick = (r: 'domestic' | 'international') => destinationsWithPackages(r).sort((a, b) => b.count - a.count).slice(0, 6).map((d) => d.name);
    if (pre.region === 'domestic') return pick('domestic');
    if (pre.region === 'international') return pick('international');
    return [...pick('international').slice(0, 4), ...pick('domestic').slice(0, 4)];
  }, [pre.region]);

  const [step, setStep] = useState(0);
  const [f, setF] = useState({
    destination: pre.destination,
    notSure: false,
    from: '',
    month: '',
    exactDate: '',
    flexible: false,
    nights: pre.nights,
    adults: 2,
    children: 0,
    tripType: pre.who,
    budget: pre.budget,
    hotel: '',
    interests: pre.themes,
    notes: pre.notes,
    name: client ? String(client.display_name || client.name || '') : '',
    mobile: String(client?.mobile || ''),
    email: String(client?.email || '')
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const [error, setError] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'done'>('idle');

  const monthLabel = f.exactDate
    ? new Date(f.exactDate + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
    : f.month ? months.find((m) => m.key === f.month)?.label || '' : f.flexible ? 'Flexible dates' : '';
  const where = f.notSure ? 'Not sure yet, suggest me' : f.destination.trim();
  const tripTypeLabel = TRIP_TYPES.find((t) => t[0] === f.tripType)?.[1] || '';
  const interestLabels = f.interests.map((k) => INTERESTS.find((i) => i[0] === k)?.[1]).filter(Boolean) as string[];

  const lead: Lead = {
    source: 'trip-planner',
    name: f.name,
    mobile: f.mobile,
    email: f.email || undefined,
    fromDestination: f.from || undefined,
    destination: f.notSure ? 'Not decided – needs suggestions' : f.destination.trim() || undefined,
    travelDate: f.exactDate || (f.month ? `${f.month}-01` : undefined),
    adults: f.adults,
    children: f.children,
    packageSlug: pre.pkg?.slug,
    packageTitle: pre.pkg?.title,
    notes: [
      monthLabel && `When: ${monthLabel}${f.month && !f.exactDate ? ' (dates flexible within the month)' : ''}`,
      `Length: ${f.nights} nights`,
      tripTypeLabel && `Trip type: ${tripTypeLabel}`,
      f.budget && `Budget per person: ${f.budget}`,
      f.hotel && `Hotel: ${f.hotel}`,
      interestLabels.length && `Interested in: ${interestLabels.join(', ')}`,
      f.notes.trim() && `Message: ${f.notes.trim()}`
    ].filter(Boolean).join(' | '),
    extra: { budget: f.budget || undefined, nights: f.nights, tripType: tripTypeLabel || undefined, hotel: f.hotel || undefined }
  };

  const canNext = [
    () => (where ? '' : 'Type a place, pick one, or choose "Not sure yet".'),
    () => (f.month || f.exactDate || f.flexible ? '' : 'Pick a month, a date, or "Flexible".'),
    () => '',
    () => validateLead(lead) || ''
  ];

  const next = () => {
    const e = canNext[step]();
    if (e) return setError(e);
    setError('');
    setStep((s) => Math.min(3, s + 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step < 3) return next();
    const v = canNext[3]();
    if (v) return setError(v);
    setError('');
    setStatus('sending');
    try {
      await submitLead(lead, tenant.subdomain);
      setStatus('done');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError((err as Error).message);
      setStatus('idle');
    }
  };

  const wa = generateWhatsAppLink(tenant.whatsappNumber, leadWhatsAppText(tenant.agencyName, lead));

  const summary = (
    <aside className="eq-summary">
      <div className="eq-summary-img"><img src={img('maldives2', 900)} alt="" /><span>Your trip</span></div>
      <dl>
        <div className={where ? 'is-set' : ''}><dt><MapPin size={16} /> Where</dt><dd>{where || '—'}{f.from && <small>from {f.from}</small>}</dd></div>
        <div className={monthLabel ? 'is-set' : ''}><dt><CalendarDays size={16} /> When</dt><dd>{monthLabel || '—'}<small>{f.nights} nights</small></dd></div>
        <div className="is-set"><dt><Users size={16} /> Who</dt><dd>{f.adults} adult{f.adults > 1 ? 's' : ''}{f.children ? `, ${f.children} child${f.children > 1 ? 'ren' : ''}` : ''}{tripTypeLabel && <small>{tripTypeLabel}</small>}</dd></div>
        <div className={f.budget ? 'is-set' : ''}><dt><Wallet size={16} /> Budget</dt><dd>{f.budget || '—'}{f.hotel && <small>{f.hotel} hotels</small>}</dd></div>
      </dl>
      {pre.pkg && <p className="eq-summary-pkg">About: <Link to={`/package/${pre.pkg.slug}`}>{pre.pkg.title.split(':')[0]}</Link></p>}
      <div className="eq-next">
        <strong>What happens next</strong>
        <ol>
          <li>Our travel expert calls or WhatsApps you.</li>
          <li>You get a day-by-day plan and a clear quote.</li>
          <li>Change anything you like, then confirm.</li>
        </ol>
      </div>
      <div className="eq-direct">
        <a href={generateWhatsAppLink(tenant.whatsappNumber, `Hi ${tenant.agencyName}! I'd like help planning a trip.`)} target="_blank" rel="noopener noreferrer"><MessageCircle size={16} /> WhatsApp us</a>
        {tenant.contactPhone && <a href={`tel:${tenant.contactPhone.replace(/\s/g, '')}`}><Phone size={16} /> {tenant.contactPhone}</a>}
      </div>
    </aside>
  );

  if (status === 'done') {
    return (
      <section className="eq-page">
        <div className="container eq-done">
          <span className="eq-done-icon"><CheckCircle2 size={44} /></span>
          <h1>Thanks{f.name ? `, ${f.name.split(' ')[0]}` : ''}! Your enquiry is with us.</h1>
          <p>Our team will contact you on <b>{f.mobile}</b> with a plan and a quote. Want a faster reply? Send it on WhatsApp too.</p>
          <div className="eq-done-btns">
            <a className="vy-btn is-wa" href={wa} target="_blank" rel="noopener noreferrer"><MessageCircle size={16} /> Send on WhatsApp</a>
            {client ? (
              <button type="button" className="vy-btn is-ink" onClick={() => navigate('/account')}>Track it in My Account <ArrowRight size={16} /></button>
            ) : (
              <button type="button" className="vy-btn is-ink" onClick={() => navigate('/packages')}>Browse packages <ArrowRight size={16} /></button>
            )}
          </div>
          <div className="eq-done-sum">{summary}</div>
        </div>
      </section>
    );
  }

  return (
    <section className="eq-page">
      <div className="container">
        <header className="eq-hero">
          <h1>Plan my trip</h1>
          <p>Four quick steps. No payment needed. A real person replies, usually within a few hours.</p>
        </header>

        <div className="eq-grid">
          <form className="eq-form" onSubmit={submit} noValidate>
            <ol className="eq-progress" aria-label="Steps">
              {STEPS.map((s, i) => {
                const I = s.icon;
                return (
                  <li key={s.t} className={i === step ? 'is-on' : i < step ? 'is-done' : ''}>
                    <button type="button" onClick={() => i < step && setStep(i)} disabled={i > step}>
                      <span>{i < step ? <Check size={15} /> : <I size={15} />}</span>
                      <em>{s.t}</em>
                    </button>
                  </li>
                );
              })}
            </ol>

            <div className="eq-step" key={step}>
              {step === 0 && (
                <>
                  <h2>Where would you like to go?</h2>
                  <label className="eq-field">
                    <span>Destination</span>
                    <input value={f.destination} onChange={(e) => setF({ ...f, destination: e.target.value, notSure: false })} placeholder="e.g. Bali, Kashmir, Europe" autoComplete="off" disabled={f.notSure} />
                  </label>
                  <div className="eq-chips">
                    {popular.map((p) => (
                      <button key={p} type="button" className={`xp-chip ${!f.notSure && f.destination === p ? 'is-on' : ''}`} onClick={() => setF({ ...f, destination: p, notSure: false })}>{p}</button>
                    ))}
                    <button type="button" className={`xp-chip ${f.notSure ? 'is-on' : ''}`} onClick={() => set('notSure', !f.notSure)}>Not sure yet, suggest me</button>
                  </div>
                  <label className="eq-field">
                    <span>Travelling from <small>(optional)</small></span>
                    <input value={f.from} onChange={(e) => set('from', e.target.value)} placeholder="Your city" autoComplete="address-level2" />
                  </label>
                </>
              )}

              {step === 1 && (
                <>
                  <h2>When are you thinking?</h2>
                  <div className="eq-months">
                    {months.map((m) => (
                      <button key={m.key} type="button" className={f.month === m.key && !f.exactDate ? 'is-on' : ''} onClick={() => setF({ ...f, month: m.key, exactDate: '', flexible: false })}>
                        <b>{m.short}</b><small>{m.key.slice(0, 4)}</small>
                      </button>
                    ))}
                  </div>
                  <div className="eq-row2">
                    <label className="eq-field">
                      <span>Or an exact start date</span>
                      <input type="date" value={f.exactDate} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setF({ ...f, exactDate: e.target.value, month: e.target.value.slice(0, 7), flexible: false })} />
                    </label>
                    <button type="button" className={`xp-chip eq-flex ${f.flexible ? 'is-on' : ''}`} onClick={() => setF({ ...f, flexible: !f.flexible, month: '', exactDate: '' })}>My dates are flexible</button>
                  </div>
                  <Stepper label="Nights" value={f.nights} min={1} max={30} onChange={(v) => set('nights', v)} hint={`${f.nights + 1} days`} />
                </>
              )}

              {step === 2 && (
                <>
                  <h2>Who's travelling, and your budget?</h2>
                  <div className="eq-row2">
                    <Stepper label="Adults" value={f.adults} min={1} max={60} onChange={(v) => set('adults', v)} hint="12+ years" />
                    <Stepper label="Children" value={f.children} min={0} max={20} onChange={(v) => set('children', v)} hint="Under 12" />
                  </div>
                  <span className="eq-label">Type of trip</span>
                  <div className="eq-chips">
                    {TRIP_TYPES.map(([k, l]) => <button key={k} type="button" className={`xp-chip ${f.tripType === k ? 'is-on' : ''}`} onClick={() => set('tripType', f.tripType === k ? '' : k)}>{l}</button>)}
                  </div>
                  <span className="eq-label">Budget per person</span>
                  <div className="eq-chips">
                    {BUDGETS.map((b) => <button key={b} type="button" className={`xp-chip ${f.budget === b ? 'is-on' : ''}`} onClick={() => set('budget', f.budget === b ? '' : b)}>{b}</button>)}
                  </div>
                  <span className="eq-label">Hotels</span>
                  <div className="eq-chips">
                    {HOTELS.map((h) => <button key={h} type="button" className={`xp-chip ${f.hotel === h ? 'is-on' : ''}`} onClick={() => set('hotel', f.hotel === h ? '' : h)}>{h}</button>)}
                  </div>
                  <span className="eq-label">You'd enjoy <small>(pick any)</small></span>
                  <div className="eq-chips">
                    {INTERESTS.map(([k, l]) => (
                      <button key={k} type="button" className={`xp-chip ${f.interests.includes(k) ? 'is-on' : ''}`} onClick={() => set('interests', f.interests.includes(k) ? f.interests.filter((x) => x !== k) : [...f.interests, k])}>{l}</button>
                    ))}
                  </div>
                </>
              )}

              {step === 3 && (
                <>
                  <h2>Where should we send your plan?</h2>
                  <div className="eq-row2">
                    <label className="eq-field"><span>Your name</span><input value={f.name} onChange={(e) => set('name', e.target.value)} autoComplete="name" required /></label>
                    <label className="eq-field"><span>Mobile (WhatsApp)</span><input value={f.mobile} onChange={(e) => set('mobile', e.target.value)} inputMode="tel" autoComplete="tel" placeholder="10-digit mobile" required /></label>
                  </div>
                  <label className="eq-field"><span>Email <small>(optional)</small></span><input type="email" value={f.email} onChange={(e) => set('email', e.target.value)} autoComplete="email" /></label>
                  <label className="eq-field"><span>Anything else? <small>(optional)</small></span><textarea rows={3} value={f.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Special occasion, places you must see, food needs…" /></label>
                  <p className="eq-privacy">We use your details only to plan this trip. No spam.</p>
                </>
              )}
            </div>

            {error && <div className="eq-error" role="alert">{error}</div>}

            <div className="eq-nav">
              {step > 0 ? <button type="button" className="eq-back" onClick={() => { setError(''); setStep(step - 1); }}><ArrowLeft size={16} /> Back</button> : <span />}
              {step < 3 ? (
                <button type="button" className="vy-btn is-ink" onClick={next}>Next <ArrowRight size={16} /></button>
              ) : (
                <button type="submit" className="vy-btn is-ink" disabled={status === 'sending'}>{status === 'sending' ? 'Sending…' : <>Send my enquiry <Send size={16} /></>}</button>
              )}
            </div>
          </form>

          {summary}
        </div>
      </div>
    </section>
  );
};
