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
}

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
  const result = useRef<HTMLDivElement>(null);

  const places = useMemo(() => [...DOMESTIC_DESTINATIONS.map((d) => d.state), ...INTERNATIONAL_DESTINATIONS.map((d) => d.country), ...DOMESTIC_DESTINATIONS.map((d) => d.name), ...INTERNATIONAL_DESTINATIONS.map((d) => d.name)], []);
  const ready = useMemo(() => {
    if (!dest.trim()) return [];
    const slugs = destinationSlugsFor([dest.trim()]);
    const nav = [...DOMESTIC_DESTINATIONS, ...INTERNATIONAL_DESTINATIONS].find((d) => [('state' in d ? d.state : d.country), d.name, d.slug].some((x) => x.toLowerCase() === dest.trim().toLowerCase()));
    const slug = nav?.slug || slugs[0];
    return slug ? packagesForDestination(slug).slice(0, 3) : [];
  }, [dest, status]); // eslint-disable-line react-hooks/exhaustive-deps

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
      if (j.plan.days?.length >= 2 && j.plan.days.length <= 15) setDays(j.plan.days.length);
    } catch (err) {
      setError((err as Error).message || 'Something went wrong.'); setStatus('error');
    }
  };

  const planText = plan ? [
    `AI package request: ${plan.title}`,
    said ? `In their words${lang ? ` (${lang})` : ''}: ${said}` : '',
    plan.budget_fit ? `Budget per person: ${formatInr(plan.budget_fit.target)} (${plan.budget_fit.fits ? 'fits' : 'does not fit'})` : '',
    `${dest || plan.destination || ''}${from ? ` from ${from}` : ''} · ${plan.days.length} days · ${month} · ${travellers} · ${BUDGETS.find((b) => b[0] === budget)?.[1]} · ${STYLES.find((s) => s[0] === style)?.[1]}`,
    ...plan.days.map((d) => `Day ${d.day}: ${d.title} (${d.place})`),
    plan.estimate ? `AI estimate: ${formatInr(plan.estimate.low)} – ${formatInr(plan.estimate.high)} per person` : '',
    interests ? `Interests: ${interests}` : ''
  ].filter(Boolean).join('\n') : '';

  return (
    <>
      <PageHero
        eyebrow="Make your own package"
        title="Design your trip with AI"
        subtitle="Anywhere in the world. Tell us where, when and how you like to travel: you get a day-by-day package with a price estimate in seconds, and our travel experts make it real."
        image={img('planning', 1600)}
        crumbs={[{ label: 'Home', to: '/' }, { label: 'Make your own package' }]}
      />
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
                <textarea value={said} onChange={(e) => { setSaid(e.target.value); setLang(''); }} rows={2} maxLength={800} placeholder="e.g. 5 days in Bali with my wife in March, beaches and good food, not too expensive" />
              </label>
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
                    <span className="tp-badge"><Sparkles size={13} /> Your AI package</span>
                    <h2>{plan.title}</h2>
                    <p>{plan.summary}</p>
                    <div className="tp-facts">
                      <span><CalendarDays size={15} /> {plan.days.length} days / {plan.days.length - 1} nights</span>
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
                      defaults={{ destination: dest, adults, children: kids }}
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
                <section className="tp-how">
                  {[['1', 'Tell us your trip', 'Where, when, who and your budget.'], ['2', 'AI drafts the package', 'Day by day, with stays and a price estimate.'], ['3', 'Experts make it real', 'Real hotels, real prices, on WhatsApp.']].map(([n, t, d]) => (
                    <div key={n}><span>{n}</span><b>{t}</b><p>{d}</p></div>
                  ))}
                </section>
              )}
            </div>
          </div>
        </section>
      </div>
    </>
  );
};

export default TripPlannerPage;
