import React, { useEffect, useMemo, useRef, useState } from 'react';
import { chosenLanguage, languageName } from '../utils/language';
import { Sparkles, MapPin, CalendarDays, Users, Wallet, Heart, Mountain, Baby, User, PartyPopper, Palmtree, BedDouble, Lightbulb, CheckCircle2, RotateCcw, Loader2, ArrowRight, Mic, Square, PiggyBank } from 'lucide-react';
import { PageHero } from '../components/site/PageHero';
import { EnquiryForm } from '../components/site/EnquiryForm';
import { PackageGrid } from '../components/site/ui';
import { usePageTitle } from '../router';
import { apiUrl } from '../services/apiBase';
import { destinationSlugsFor } from '../services/crm';
import { packagesForDestination } from '../data/catalog';
import { DOMESTIC_DESTINATIONS, INTERNATIONAL_DESTINATIONS } from '../data/navDestinations';
import { img } from '../data/images';
import { formatPrice, formatInr, toInr, useCurrency } from '../utils/currency';
import '../styles/trip-planner.css';

interface PlanDay { day: number; title: string; place: string; plan: string; stay: string }
interface Plan {
  title: string; summary: string; best_time: string; days: PlanDay[]; includes: string[]; tips: string[];
  estimate: { low: number; high: number; currency: string; note: string } | null;
  destination?: string;
  budget_fit?: { target: number; fits: boolean; changes: string[]; date_tip: string };
  /** what the AI read from their words: who, what kind of trip, the dates */
  trip?: { adults: number; children: number; style: string; start_date: string; end_date: string; from: string; month: string; suggested: boolean };
}
/** ready-to-try requests: one tap writes it and creates the package */
const SAMPLES: Array<[Parameters<typeof img>[0], string]> = [
  ['family', '6 days in Singapore with my wife and 2 kids in May, Universal Studios and Sentosa'],
  ['honeymoon', '5 nights honeymoon in Bali in March, private pool villa and beaches'],
  ['kerala', 'Kerala for 7 days with parents in January: Munnar, a houseboat and slow mornings'],
  ['switzerland', '8 days in Switzerland in June for 2, scenic trains and snow at Jungfraujoch'],
  ['ladakh', 'Ladakh adventure for 4 friends in July, Nubra, Pangong and a bike day'],
  ['dubai', 'Dubai for 5 days with family in February, desert safari and theme parks']
];
/** what their own words filled in (mode "parse") */
interface Read { destination: string; from: string; days: number; month: string; start_date: string; end_date: string; adults: number; children: number; style: string; budget: string; interests: string; language: string }
const fmtDay = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

const STYLES: Array<[string, string, React.ElementType]> = [
  ['honeymoon', 'Honeymoon', Heart], ['family', 'Family', Baby], ['friends', 'Friends', PartyPopper],
  ['solo', 'Solo', User], ['adventure', 'Adventure', Mountain], ['relaxed', 'Relaxed', Palmtree]
];
const BUDGETS: Array<[string, string, string]> = [['budget', 'Budget', '3★ stays'], ['mid', 'Comfort', '4★ stays'], ['luxury', 'Luxury', '5★ & villas']];
const MONTHS = ['Any month', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const IDEAS = ['Bali', 'Switzerland', 'Kashmir', 'Japan', 'Kerala', 'Dubai', 'Iceland', 'Peru', 'Vietnam', 'Rajasthan'];

const ERRORS: Record<string, string> = {
  unknown_destination: 'We could not find that place. Try a city, region or country, for example "Bali" or "Swiss Alps".',
  rate_limited: 'You have made a lot of plans in a short time. Please wait a minute and try again.',
  busy: 'Our planner is very busy right now. Send your details below and our team will plan it for you.',
  destination_required: 'Tell us where you want to go.'
};

/** "Make your own package": the visitor describes the trip, our AI drafts a day-by-day package, our team confirms it. */
export const TripPlannerPage: React.FC = () => {
  usePageTitle('Make your own package with AI', 'Tell us where, when and how you like to travel. Our AI drafts a day-by-day holiday package with a price estimate in seconds, and our travel experts confirm it.');
  const [dest, setDest] = useState('');
  const [from, setFrom] = useState('');
  const [days, setDays] = useState(6);
  const [month, setMonth] = useState('Any month');
  const [adults, setAdults] = useState(2);
  const [kids, setKids] = useState(0);
  const [budget, setBudget] = useState('mid');
  const [style, setStyle] = useState('relaxed');
  const [interests, setInterests] = useState('');
  // Lexi's voice guide can open the planner with the trip filled in: ?ask=… or the tg:planner-ask event
  const [said, setSaid] = useState(() => { try { return (new URLSearchParams(window.location.search).get('ask') || '').slice(0, 800); } catch { return ''; } });
  useEffect(() => {
    const on = (e: Event) => { const t = String((e as CustomEvent).detail || '').slice(0, 800); if (t) setSaid(t); };
    window.addEventListener('tg:planner-ask', on);
    return () => window.removeEventListener('tg:planner-ask', on);
  }, []);           // "travel without typing": their own words, any language
  const [lang, setLang] = useState('');           // language the speech service heard
  const [maxBudget, setMaxBudget] = useState(''); // budget optimiser, per person, in the shown currency
  const [rec, setRec] = useState<'off' | 'on' | 'busy'>('off');
  const [recError, setRecError] = useState('');
  const recorder = useRef<MediaRecorder | null>(null);
  const currency = useCurrency();
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [error, setError] = useState('');
  const [plan, setPlan] = useState<Plan | null>(null);
  /** reading their words into the form: what was read, and whether it is reading now */
  const [read, setRead] = useState<{ text: string; f: Read } | null>(null);
  const [reading, setReading] = useState(false);
  const autoGo = useRef(false);
  const result = useRef<HTMLDivElement>(null);

  const places = useMemo(() => [...DOMESTIC_DESTINATIONS.map((d) => d.state), ...INTERNATIONAL_DESTINATIONS.map((d) => d.country), ...DOMESTIC_DESTINATIONS.map((d) => d.name), ...INTERNATIONAL_DESTINATIONS.map((d) => d.name)], []);
  const ready = useMemo(() => {
    if (!dest.trim()) return [];
    const slugs = destinationSlugsFor([dest.trim()]);
    const nav = [...DOMESTIC_DESTINATIONS, ...INTERNATIONAL_DESTINATIONS].find((d) => [('state' in d ? d.state : d.country), d.name, d.slug].some((x) => x.toLowerCase() === dest.trim().toLowerCase()));
    const slug = nav?.slug || slugs[0];
    return slug ? packagesForDestination(slug).slice(0, 3) : [];
  }, [dest, status]); // eslint-disable-line react-hooks/exhaustive-deps

  // typing or speaking fills the form: a moment after they stop, their words are read into the fields
  const apply = (f: Read) => {
    if (f.destination) setDest(f.destination);
    if (f.from) setFrom(f.from);
    const d = f.start_date && f.end_date ? Math.round((Date.parse(f.end_date) - Date.parse(f.start_date)) / 86400000) + 1 : 0;
    const n = f.days || d;
    if (n >= 2 && n <= 15) setDays(n);
    if (f.month && MONTHS.includes(f.month)) setMonth(f.month);
    if (f.adults > 0) setAdults(Math.min(12, f.adults));
    if (f.adults > 0 || f.children > 0) setKids(Math.min(6, f.children));
    if (STYLES.some((x) => x[0] === f.style)) setStyle(f.style);
    if (BUDGETS.some((x) => x[0] === f.budget)) setBudget(f.budget);
    if (f.interests) setInterests(f.interests);
    if (f.language && !/^english$/i.test(f.language)) setLang(f.language);
  };
  useEffect(() => {
    const text = said.trim();
    if (text.length < 12 || read?.text === text) {
      if (autoGo.current && read?.text === text) { autoGo.current = false; void create(); }
      return;
    }
    let live = true;
    const t = setTimeout(async () => {
      setReading(true);
      try {
        const r = await fetch(apiUrl('/api/trip-planner.php'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'parse', request: text }) });
        const j = await r.json().catch(() => ({}));
        if (!live || !j.fields) return;
        apply(j.fields as Read);
        setRead({ text, f: j.fields as Read });
        if (autoGo.current) { autoGo.current = false; setTimeout(() => document.querySelector<HTMLButtonElement>('.tp-go')?.click(), 0); }
      } catch { /* the form can still be filled by hand */ } finally { if (live) setReading(false); }
    }, autoGo.current ? 0 : 1100);
    return () => { live = false; clearTimeout(t); };
  }, [said]); // eslint-disable-line react-hooks/exhaustive-deps

  const travellers = `${adults} adult${adults === 1 ? '' : 's'}${kids ? `, ${kids} child${kids === 1 ? '' : 'ren'}` : ''}`;

  const startVoice = async () => {
    setRecError('');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { setRecError('Voice is not supported in this browser. Please type your trip instead.'); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const type = ['audio/webm', 'audio/mp4', 'audio/ogg'].find((t) => MediaRecorder.isTypeSupported(t)) || '';
      const r = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      const parts: Blob[] = [];
      r.ondataavailable = (ev) => { if (ev.data.size) parts.push(ev.data); };
      r.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(parts, { type: (r.mimeType || 'audio/webm').split(';')[0] });
        setRec('busy');
        try {
          const res = await fetch(apiUrl('/api/voice.php'), { method: 'POST', headers: { 'Content-Type': blob.type }, body: blob });
          const j = await res.json().catch(() => ({}));
          if (!res.ok || !j.text) throw new Error(j.error === 'no_speech' || j.error === 'too_short' ? 'We could not hear anything. Tap the mic and speak a little longer.' : 'We could not understand the recording. Please try again or type it.');
          setSaid(j.text); setLang(j.language || '');
          // they spoke their trip: fill the form from it and build the package straight away
          autoGo.current = true;
        } catch (err) { setRecError((err as Error).message); }
        setRec('off');
      };
      recorder.current = r;
      r.start();
      setRec('on');
      setTimeout(() => { if (r.state === 'recording') r.stop(); }, 45000);
    } catch {
      setRecError('Please allow the microphone to speak your trip, or type it instead.');
    }
  };
  const stopVoice = () => { if (recorder.current?.state === 'recording') recorder.current.stop(); };

  const create = async (e?: React.FormEvent, budgetOverride?: number) => {
    e?.preventDefault();
    if (dest.trim().length < 2 && said.trim().length < 4) { setStatus('error'); setError(ERRORS.destination_required); return; }
    const budgetInr = budgetOverride ?? (Number(maxBudget) > 0 ? toInr(Number(maxBudget)) : 0);
    setStatus('loading'); setError(''); setPlan(null);
    setTimeout(() => result.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    try {
      const r = await fetch(apiUrl('/api/trip-planner.php'), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ destination: dest, from, days, month: month === 'Any month' ? '' : month, travellers, budget, style, interests, request: said, language: lang || (chosenLanguage() !== 'en' ? languageName() : ''), max_budget: budgetInr })
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.plan) throw new Error(ERRORS[j.error] || 'Our planner could not finish this plan. Try again, or send your details below and our team will plan it for you.');
      setPlan(j.plan); setStatus('done');
      if (!dest.trim() && j.plan.destination) setDest(j.plan.destination);
      // their own words win: keep the form in step with what the AI read (who, style, where from, month)
      const t = (j.plan as Plan).trip;
      if (t && said.trim()) {
        if (t.adults > 0) setAdults(Math.min(12, t.adults));
        setKids(Math.min(6, t.children || 0));
        if (STYLES.some((x) => x[0] === t.style)) setStyle(t.style);
        if (t.from && !from.trim()) setFrom(t.from);
        const m = t.start_date ? MONTHS[new Date(`${t.start_date}T00:00:00`).getMonth() + 1] : MONTHS.find((x) => x.toLowerCase() === (t.month || '').toLowerCase());
        if (m) setMonth(m);
      }
      if (j.plan.days?.length >= 2 && j.plan.days.length <= 15) setDays(j.plan.days.length);
    } catch (err) {
      setError((err as Error).message || 'Something went wrong.'); setStatus('error');
    }
  };

  const planText = plan ? [
    `AI package request: ${plan.title}`,
    said ? `In their words${lang ? ` (${lang})` : ''}: ${said}` : '',
    plan.budget_fit ? `Budget per person: ${formatInr(plan.budget_fit.target)} (${plan.budget_fit.fits ? 'fits' : 'does not fit'})` : '',
    `${dest || plan.destination || ''}${from ? ` from ${from}` : ''} · ${plan.days.length} days · ${plan.trip?.start_date ? `${fmtDay(plan.trip.start_date)}${plan.trip.end_date ? ` – ${fmtDay(plan.trip.end_date)}` : ''}` : month} · ${travellers} · ${BUDGETS.find((b) => b[0] === budget)?.[1]} · ${STYLES.find((s) => s[0] === style)?.[1]}`,
    ...plan.days.map((d) => `Day ${d.day}: ${d.title} (${d.place})`),
    plan.estimate ? `AI estimate: ${formatInr(plan.estimate.low)} – ${formatInr(plan.estimate.high)} per person` : '',
    interests ? `Interests: ${interests}` : ''
  ].filter(Boolean).join('\n') : '';

  return (
    <>
      <PageHero title="Design your trip with AI" />
      <div className="site-content-white">
        <section className="section-wrapper">
          <div className="container tp">
            <form className="tp-form" onSubmit={create}>
              <div className="tp-voice">
                <button type="button" className={`tp-mic ${rec === 'on' ? 'is-on' : ''}`} onClick={rec === 'on' ? stopVoice : startVoice} disabled={rec === 'busy'} aria-label={rec === 'on' ? 'Stop recording' : 'Speak your trip'}>
                  {rec === 'busy' ? <Loader2 size={22} className="tp-spin" /> : rec === 'on' ? <Square size={20} /> : <Mic size={22} />}
                </button>
                <div>
                  <b>Travel without typing</b>
                  <small>{rec === 'on' ? 'Listening… tap to stop' : rec === 'busy' ? 'Understanding you…' : 'Speak in your own language. TripGalileo understands and builds your trip.'}</small>
                </div>
              </div>
              {recError && <p className="tp-error is-sm">{recError}</p>}
              <label className="tp-field">
                <span>Or say it in your words (any language)</span>
                <textarea value={said} onChange={(e) => { setSaid(e.target.value); setLang(''); }} rows={3} maxLength={800} placeholder="e.g. 5 days in Bali with my wife in March, beaches and good food, not too expensive" data-testid="tp-said" />
              </label>
              {(reading || (read && read.text === said.trim())) && (
                <div className="tp-read" aria-live="polite" data-testid="tp-read">
                  {reading ? <><Loader2 size={14} className="tp-spin" /> Reading your trip…</> : read && (
                    <>
                      <span className="tp-read-h"><CheckCircle2 size={14} /> Filled from your words</span>
                      {[read.f.destination, read.f.from && `from ${read.f.from}`,
                        read.f.start_date ? `${fmtDay(read.f.start_date)}${read.f.end_date ? ` – ${fmtDay(read.f.end_date)}` : ''}` : read.f.month,
                        (read.f.days || 0) > 0 && `${read.f.days} days`,
                        read.f.adults > 0 && `${read.f.adults} adult${read.f.adults === 1 ? '' : 's'}${read.f.children ? `, ${read.f.children} child${read.f.children === 1 ? '' : 'ren'}` : ''}`,
                        STYLES.find((x) => x[0] === read.f.style)?.[1], BUDGETS.find((x) => x[0] === read.f.budget)?.[1]
                      ].filter(Boolean).map((x) => <em key={String(x)}>{x}</em>)}
                    </>
                  )}
                </div>
              )}
              <div className="tp-or"><span>or fill in the details</span></div>
              <div className="tp-row">
                <label className="tp-field is-wide">
                  <span><MapPin size={15} /> Where do you want to go?</span>
                  <input list="tp-places" value={dest} onChange={(e) => setDest(e.target.value)} placeholder="Any city, region or country" maxLength={80} />
                  <datalist id="tp-places">{places.map((p) => <option key={p} value={p} />)}</datalist>
                </label>
                <label className="tp-field">
                  <span>Travelling from</span>
                  <input value={from} onChange={(e) => setFrom(e.target.value)} placeholder="e.g. Mumbai, London, Dubai" maxLength={60} />
                </label>
              </div>
              <div className="tp-ideas">Ideas: {IDEAS.map((x) => <button key={x} type="button" onClick={() => setDest(x)}>{x}</button>)}</div>

              <div className="tp-row is-4">
                <label className="tp-field">
                  <span><CalendarDays size={15} /> Days</span>
                  <select value={days} onChange={(e) => setDays(Number(e.target.value))}>{Array.from({ length: 14 }, (_, i) => i + 2).map((n) => <option key={n} value={n}>{n} days / {n - 1} nights</option>)}</select>
                </label>
                <label className="tp-field">
                  <span>When</span>
                  <select value={month} onChange={(e) => setMonth(e.target.value)}>{MONTHS.map((m) => <option key={m}>{m}</option>)}</select>
                </label>
                <label className="tp-field">
                  <span><Users size={15} /> Adults</span>
                  <select value={adults} onChange={(e) => setAdults(Number(e.target.value))}>{Array.from({ length: 12 }, (_, i) => i + 1).map((n) => <option key={n}>{n}</option>)}</select>
                </label>
                <label className="tp-field">
                  <span>Children</span>
                  <select value={kids} onChange={(e) => setKids(Number(e.target.value))}>{Array.from({ length: 7 }, (_, i) => i).map((n) => <option key={n}>{n}</option>)}</select>
                </label>
              </div>

              <div className="tp-group">
                <span className="tp-label"><Wallet size={15} /> Budget</span>
                <div className="tp-chips">
                  {BUDGETS.map(([k, l, s]) => <button key={k} type="button" className={budget === k ? 'is-on' : ''} onClick={() => setBudget(k)}><b>{l}</b><small>{s}</small></button>)}
                </div>
              </div>
              <div className="tp-group">
                <span className="tp-label">Trip style</span>
                <div className="tp-chips">
                  {STYLES.map(([k, l, Icon]) => <button key={k} type="button" className={style === k ? 'is-on' : ''} onClick={() => setStyle(k)}><Icon size={16} /><b>{l}</b></button>)}
                </div>
              </div>
              <label className="tp-field">
                <span><PiggyBank size={15} /> My budget per person ({currency}, optional)</span>
                <input type="number" inputMode="numeric" min={0} value={maxBudget} onChange={(e) => setMaxBudget(e.target.value)} placeholder="AI fits hotels, dates and activities to this" />
              </label>
              <label className="tp-field">
                <span>Anything you love? (optional)</span>
                <input value={interests} onChange={(e) => setInterests(e.target.value)} placeholder="Beaches, food, temples, shopping, snow, nightlife, slow mornings…" maxLength={200} />
              </label>

              <button type="submit" className="tp-go" disabled={status === 'loading'}>
                {status === 'loading' ? <><Loader2 size={18} className="tp-spin" /> Designing your package…</> : <><Sparkles size={18} /> Create my package</>}
              </button>
              <p className="tp-fine">Free, no sign-up. The plan is a draft: our team confirms hotels, availability and the final price.</p>
            </form>

            <div ref={result} className="tp-result">
              {status === 'loading' && (
                <div className="tp-loading">
                  {Array.from({ length: 4 }, (_, i) => <div key={i} className="tp-skel" style={{ animationDelay: `${i * 0.15}s` }} />)}
                </div>
              )}
              {status === 'error' && <div className="tp-error">{error}</div>}
              {status === 'done' && plan && (
                <article className="tp-plan">
                  <header className="tp-plan-head">
                    <span className="tp-badge"><Sparkles size={13} /> {plan.trip?.suggested ? 'Our AI picked this for you' : 'Your AI package'}</span>
                    <h2>{plan.title}</h2>
                    <p>{plan.summary}</p>
                    <div className="tp-facts">
                      <span><CalendarDays size={15} /> {plan.days.length} days / {plan.days.length - 1} nights{plan.trip?.start_date ? ` · ${fmtDay(plan.trip.start_date)}${plan.trip.end_date ? ` – ${fmtDay(plan.trip.end_date)}` : ''}` : ''}</span>
                      {plan.trip?.style && <span>{STYLES.find((x) => x[0] === plan.trip!.style)?.[1]} trip</span>}
                      <span><Users size={15} /> {travellers}</span>
                      {plan.best_time && <span><Sparkles size={15} /> {plan.best_time}</span>}
                    </div>
                    {plan.estimate && (
                      <div className="tp-price">
                        <small>Estimated price per person</small>
                        <b>{formatPrice(plan.estimate.low)} – {formatPrice(plan.estimate.high)}</b>
                        <em>{plan.estimate.note || 'Hotels, transfers and sightseeing. Flights not included.'}</em>
                      </div>
                    )}
                  </header>

                  {plan.budget_fit && (
                    <section className={`tp-fit ${plan.budget_fit.fits ? 'is-ok' : 'is-no'}`}>
                      <h3><PiggyBank size={18} /> {plan.budget_fit.fits ? `Fits your budget of ${formatPrice(plan.budget_fit.target)}` : `Hard to do for ${formatPrice(plan.budget_fit.target)}`}</h3>
                      {plan.budget_fit.changes.length > 0 && <ul>{plan.budget_fit.changes.map((x) => <li key={x}>{x}</li>)}</ul>}
                      {plan.budget_fit.date_tip && <p><CalendarDays size={14} /> {plan.budget_fit.date_tip}</p>}
                    </section>
                  )}
                  {!plan.budget_fit && plan.estimate && (
                    <div className="tp-fit-ask">
                      <span><PiggyBank size={16} /> Too much? Our AI budget optimiser adjusts hotels, dates and activities to your budget.</span>
                      <button type="button" onClick={() => { const b = Number(maxBudget) > 0 ? toInr(Number(maxBudget)) : Math.round((plan.estimate!.low * 0.8) / 1000) * 1000; void create(undefined, b); }}>
                        Fit to {Number(maxBudget) > 0 ? formatPrice(toInr(Number(maxBudget))) : formatPrice(Math.round((plan.estimate.low * 0.8) / 1000) * 1000)}
                      </button>
                    </div>
                  )}

                  <ol className="tp-days">
                    {plan.days.map((d) => (
                      <li key={d.day}>
                        <span className="tp-day-n">Day {d.day}</span>
                        <div>
                          <h3>{d.title}</h3>
                          <small><MapPin size={13} /> {d.place}</small>
                          <p>{d.plan}</p>
                          {d.stay && !/^n\/?a$/i.test(d.stay) && <small className="tp-stay"><BedDouble size={13} /> {d.stay}</small>}
                        </div>
                      </li>
                    ))}
                  </ol>

                  <div className="tp-two">
                    {plan.includes.length > 0 && (
                      <section><h3>What the package includes</h3><ul>{plan.includes.map((x) => <li key={x}><CheckCircle2 size={16} /> {x}</li>)}</ul></section>
                    )}
                    {plan.tips.length > 0 && (
                      <section><h3>Good to know</h3><ul>{plan.tips.map((x) => <li key={x}><Lightbulb size={16} /> {x}</li>)}</ul></section>
                    )}
                  </div>

                  <div className="tp-send">
                    <div>
                      <h3>Like it? Make it real</h3>
                      <p>Send this package to our travel experts. They pick the hotels, check dates and send you the final price on WhatsApp, usually the same day. Changes are free until you confirm.</p>
                      <button type="button" className="tp-again" onClick={() => create()}><RotateCcw size={15} /> Create another version</button>
                    </div>
                    <EnquiryForm
                      key={plan.title}
                      source="trip-planner"
                      idPrefix="tp"
                      title="Send my package"
                      subtitle="We reply within 2 working hours."
                      fields={['email', 'date', 'notes']}
                      defaults={{ destination: dest || plan.destination || '', adults, children: kids, travelDate: plan.trip?.start_date || '' }}
                      appendNotes={planText}
                      notesPlaceholder="Anything to change? Hotel area, pace, special requests…"
                      submitLabel="Send to our team"
                    />
                  </div>
                </article>
              )}
              {status === 'error' && (
                <div className="tp-send is-solo">
                  <div><h3>Let our team plan it</h3><p>Share your details and a travel expert will design your {dest || 'trip'} package for you.</p></div>
                  <EnquiryForm source="trip-planner" idPrefix="tpf" title="Plan my trip" fields={['email', 'date', 'travellers', 'budget', 'notes']} defaults={{ destination: dest, adults, children: kids }} />
                </div>
              )}

              {ready.length > 0 && status !== 'loading' && (
                <section className="tp-ready">
                  <h3>Ready-made {dest} packages <ArrowRight size={16} /></h3>
                  <PackageGrid packages={ready} />
                </section>
              )}
              {status === 'idle' && (
                <>
                  <header className="tp-intro">
                    <span className="tp-badge"><Sparkles size={13} /> Make your own package</span>
                    <h2>Design your trip with AI</h2>
                    <p>Say or type your trip in any language. You get a day-by-day package with a price estimate in seconds; our travel experts then confirm hotels and the final price.</p>
                    <ol className="tp-steps"><li>Tell us your trip</li><li>AI drafts the package</li><li>Experts make it real</li></ol>
                  </header>
                  <section className="tp-samples" aria-label="Try one of these">
                    <h3>Try one of these</h3>
                    <div>
                      {SAMPLES.map(([k, text]) => (
                        <button key={k} type="button" onClick={() => { setSaid(text); setLang(''); setDest(''); setTimeout(() => document.querySelector<HTMLButtonElement>('.tp-go')?.click(), 0); }}>
                          <img src={img(k, 480)} alt="" loading="lazy" />
                          <span>{text}</span>
                        </button>
                      ))}
                    </div>
                  </section>
                </>
              )}
            </div>
          </div>
        </section>
      </div>
    </>
  );
};

export default TripPlannerPage;
