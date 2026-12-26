import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Clock, MapPin, Plus, Check, Search, X } from 'lucide-react';
import { PageHero } from '../components/site/PageHero';
import { EnquiryForm } from '../components/site/EnquiryForm';
import { navigate, usePageTitle } from '../router';
import { img } from '../data/images';
import { formatPrice, formatInr } from '../utils/currency';
import { SIGHTSEEING, ACTIVITY_KINDS, Activity } from '../data/sightseeing';
import { ActivityOptions, activityOptions, cruisesOpen } from '../services/activities';
import { ActivitiesPage } from './ActivitiesPage';
import { ActivityTourPage } from './ActivityTourPage';
import '../styles/trip-planner.css';

/**
 * /sightseeing and /sightseeing/tour. With Viator on for this visitor (testers until the owner opens it):
 * real tours, reviews and live prices (ActivitiesPage, ActivityTourPage). Otherwise the page below.
 */
export const SightseeingPage: React.FC<{ query: URLSearchParams; tour?: boolean }> = ({ query, tour }) => {
  const [opts, setOpts] = useState<ActivityOptions | null>(null);
  useEffect(() => { activityOptions().then(setOpts); }, []);
  if (!opts) return <div className="site-content-white act-page" style={{ minHeight: '70vh' }} />;
  if (opts.on) return tour ? <ActivityTourPage query={query} sandbox={opts.sandbox} /> : <ActivitiesPage query={query} sandbox={opts.sandbox} />;
  // cruises can be open while Things to Do is not: the server only opens tours from the cruise list
  if (tour && cruisesOpen(opts) && query.get('from') === 'cruises') return <ActivityTourPage query={query} sandbox={opts.sandbox} />;
  if (tour) return <SightseeingRequestPage query={new URLSearchParams()} />;
  return <SightseeingRequestPage query={query} />;
};

/**
 * Things to Do (request page): every activity first, full width. What you add goes into "Your list" at the
 * top (it stays in view while you scroll); "Book now" opens the booking there: your picks and one request
 * form (date, travellers, contact). Prices are sample "from" prices; our team confirms times and the price.
 */
const PICKS_KEY = 'tg-sg-picks';
const readPicks = (): string[] => {
  try { const v = JSON.parse(sessionStorage.getItem(PICKS_KEY) || '[]'); return Array.isArray(v) ? v.filter((x) => SIGHTSEEING.some((a) => a.id === x)) : []; } catch { return []; }
};

const SightseeingRequestPage: React.FC<{ query: URLSearchParams }> = ({ query }) => {
  usePageTitle('Things to Do: tours, tickets & activities', 'Day tours, tickets and adventures in India and around the world. Pick what you like and our team books it.');
  const [city, setCity] = useState(query.get('city') || 'all');
  const [kind, setKind] = useState<Activity['kind'] | 'all'>('all');
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<string[]>(readPicks);
  const [booking, setBooking] = useState(false);
  const [sent, setSent] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => { setCity(query.get('city') || 'all'); }, [query]);
  useEffect(() => { try { sessionStorage.setItem(PICKS_KEY, JSON.stringify(picked)); } catch { /* private mode */ } }, [picked]);
  useEffect(() => { if (!picked.length && !sent) setBooking(false); }, [picked, sent]);

  const cities = useMemo(() => ['all', ...new Set(SIGHTSEEING.map((a) => a.city))], []);
  const list = useMemo(() => SIGHTSEEING.filter((a) =>
    (city === 'all' || a.city === city) && (kind === 'all' || a.kind === kind) &&
    (!q.trim() || `${a.title} ${a.city} ${a.country} ${a.blurb}`.toLowerCase().includes(q.trim().toLowerCase()))
  ), [city, kind, q]);
  const chosen = picked.map((id) => SIGHTSEEING.find((a) => a.id === id)).filter((a): a is Activity => !!a);
  const total = chosen.reduce((n, a) => n + a.from, 0);
  const toggle = (id: string) => { setSent(false); setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id])); };
  const clear = () => { setPicked([]); setBooking(false); setSent(false); };
  const book = () => { setBooking(true); requestAnimationFrame(() => top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })); };
  const notes = chosen.length ? `Sightseeing request:\n${chosen.map((a) => `• ${a.title}, ${a.city} (${a.duration}, from ${formatInr(a.from)} sample price)`).join('\n')}` : '';
  const places = [...new Set(chosen.map((a) => a.city))];

  return (
    <>
      <PageHero eyebrow="Things to do" title="Things to Do" subtitle="Day tours, tickets and adventures in India and around the world. Add them to your holiday or book them on their own." image={img('balloons', 1600)} crumbs={[{ label: 'Home', to: '/' }, { label: 'Things to Do' }]} />
      <div className="site-content-white">
        <section className="section-wrapper">
          <div className="container sg-page" ref={top}>
            {chosen.length > 0 && (
              <div className={`sg-cart${booking ? ' is-open' : ''}`} data-testid="sg-cart">
                <div className="sg-cart-bar">
                  <div className="sg-cart-l">
                    <b>Your list <span>{chosen.length}</span></b>
                    <ul className="sg-cart-chips">
                      {chosen.map((a) => (
                        <li key={a.id}><span>{a.title}</span><button type="button" onClick={() => toggle(a.id)} aria-label={`Remove ${a.title}`}><X size={13} /></button></li>
                      ))}
                    </ul>
                  </div>
                  <div className="sg-cart-r">
                    <span className="sg-cart-sum"><small>from</small> <b>{formatPrice(total)}</b> <small>per person · sample prices</small></span>
                    <button type="button" className="sg-cart-clear" onClick={clear} data-testid="sg-cart-clear">{sent ? 'Start a new list' : 'Clear'}</button>
                    {booking
                      ? <button type="button" className="sg-cart-go is-ghost" onClick={() => setBooking(false)} data-testid="sg-cart-close">{sent ? 'Close' : 'Add more'}</button>
                      : <button type="button" className="sg-cart-go" onClick={book} data-testid="sg-cart-book">Book now <ArrowRight size={15} /></button>}
                  </div>
                </div>
                {booking && (
                  <div className="sg-book" data-testid="sg-book">
                    <div className="sg-book-l">
                      <h2>{sent ? 'Your request is with our team' : `Book ${chosen.length === 1 ? 'this activity' : `these ${chosen.length} activities`}`}</h2>
                      <p>{sent ? 'We confirm times, tickets and the final price with you. Nothing is charged online.' : 'Send one request for everything on your list. We confirm times, tickets and the final price with you: nothing is charged online.'}</p>
                      <ul className="sg-book-list">
                        {chosen.map((a) => (
                          <li key={a.id}>
                            <img src={img(a.image, 200)} alt="" loading="lazy" />
                            <span><b>{a.title}</b><small><MapPin size={11} /> {a.city} · <Clock size={11} /> {a.duration}</small></span>
                            <em>from {formatPrice(a.from)}</em>
                            {!sent && <button type="button" onClick={() => toggle(a.id)} aria-label={`Remove ${a.title}`}><X size={14} /></button>}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="sg-book-r">
                      <EnquiryForm source="general" idPrefix="ss" title="Your details" subtitle="We reply within 2 working hours." fields={['date', 'travellers', 'notes']}
                        defaults={{ destination: places.join(', ') }} appendNotes={notes} notesPlaceholder="Preferred times, hotel area, anything else…" submitLabel="Send request" onSent={() => setSent(true)} />
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="sg-tools">
              <label className="tp-field sg-search"><span><Search size={15} /> Search</span><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Safari, temple, tickets, Dubai…" /></label>
              <label className="tp-field"><span><MapPin size={15} /> City</span>
                <select value={city} onChange={(e) => setCity(e.target.value)}>{cities.map((c) => <option key={c} value={c}>{c === 'all' ? 'All cities' : c}</option>)}</select>
              </label>
            </div>
            <div className="tp-chips sg-kinds">
              {ACTIVITY_KINDS.map(([k, l]) => <button key={k} type="button" className={kind === k ? 'is-on' : ''} onClick={() => setKind(k)}><b>{l}</b></button>)}
            </div>
            {list.length === 0 && <p className="tp-error">Nothing matches yet. <button type="button" className="sg-link" onClick={() => navigate('/enquiry')}>Tell us what you want to do</button> and we will find it for you.</p>}
            <div className="sg-grid" data-testid="sg-grid">
              {list.map((a) => {
                const on = picked.includes(a.id);
                return (
                  <article key={a.id} id={a.id} className={`sg-card ${on ? 'is-on' : ''}`}>
                    <div className="sg-img"><img src={img(a.image, 600)} alt="" loading="lazy" /><span><Clock size={12} /> {a.duration}</span></div>
                    <div className="sg-body">
                      <small><MapPin size={12} /> {a.city}, {a.country}</small>
                      <h3>{a.title}</h3>
                      <p>{a.blurb}</p>
                      <div className="sg-foot">
                        <span><em>from {formatPrice(a.from)}</em><i>per person</i></span>
                        <button type="button" onClick={() => toggle(a.id)} aria-pressed={on} data-testid="sg-add">{on ? <><Check size={15} /> Added</> : <><Plus size={15} /> Add</>}</button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </>
  );
};

export default SightseeingPage;
