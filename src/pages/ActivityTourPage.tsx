import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, Clock, Globe2, Info, MapPin, Star, Ticket, Users, X } from 'lucide-react';
import { navigate, usePageTitle } from '../router';
import { PageHero } from '../components/site/PageHero';
import { PageAssistant } from '../components/common/PageAssistant';
import { tourPage, type TourPart } from '../services/tourTalk';
import { TourCheckout } from '../components/activities/TourCheckout';
import { Counter, RangeField } from '../components/explore/SuperSearch';
import { formatInr, formatPrice } from '../utils/currency';
import { BAND_NAMES, CRUISE_GUIDE_NOTE, Tour, TourCheck, TourSlot, TourStop, checkTour, loadTour } from '../services/activities';
import '../styles/activities.css';

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayName = (v: string) => (v ? new Date(v + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : '');
const time12 = (t: string) => { if (!/^\d{2}:\d{2}$/.test(t)) return t; const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
const paras = (s: string) => s.split(/\n+/).map((x) => x.trim()).filter(Boolean);

const Stops: React.FC<{ stops: TourStop[] }> = ({ stops }) => (
  <ol className="act-stops">
    {stops.map((s, i) => (
      <li key={i}>
        <i>{i + 1}</i>
        <div>
          {s.place && <b>{s.place}</b>}
          {s.text && <p>{s.text}</p>}
          <small>{[s.passBy ? 'Pass by' : s.duration, s.admission].filter(Boolean).join(' · ')}</small>
        </div>
      </li>
    ))}
  </ol>
);

/** /sightseeing/tour?code=: one Viator tour; pick a date and group, see the live price, send a request (no payment) */
export const ActivityTourPage: React.FC<{ query: URLSearchParams; sandbox: boolean }> = ({ query, sandbox }) => {
  const code = (query.get('code') || '').replace(/[^0-9A-Za-z]/g, '').slice(0, 24);
  const [tour, setTour] = useState<Tour | null>(null);
  const [error, setError] = useState('');
  const [date, setDate] = useState(/^\d{4}-\d{2}-\d{2}$/.test(query.get('date') || '') ? query.get('date')! : '');
  const [pax, setPax] = useState<Record<string, number>>({});
  const [check, setCheck] = useState<TourCheck | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkErr, setCheckErr] = useState('');
  const [slot, setSlot] = useState<TourSlot | null>(null);
  const [photo, setPhoto] = useState(0);
  const [more, setMore] = useState(false);
  const [step, setStep] = useState<'tour' | 'book'>('tour');
  const cruise = query.get('from') === 'cruises';
  usePageTitle(tour ? `${tour.title} | ${cruise ? 'Cruises' : 'Things to do'}` : cruise ? 'Cruises' : 'Things to do');

  useEffect(() => {
    let live = true;
    setTour(null); setError(''); setCheck(null); setSlot(null); setStep('tour');
    loadTour(code)
      .then((t) => {
        if (!live) return;
        setTour(t);
        const start: Record<string, number> = {};
        for (const b of t.bands) start[b.band] = ['ADULT', 'TRAVELER'].includes(b.band) ? Math.max(b.min || 0, Math.min(2, b.max || 2, t.maxTravellers)) : 0;
        if (!Object.values(start).some(Boolean) && t.bands[0]) start[t.bands[0].band] = Math.max(1, t.minTravellers);
        // guests carried over from a search (the Cruises page sends a= adults, c= children), kept inside the tour's own limits
        const qa = Number(query.get('a')), qc = Number(query.get('c'));
        if (Number.isInteger(qa) && qa > 0) {
          const kids = Number.isInteger(qc) && qc > 0 ? Math.min(qc, 20) : 0;
          const hasChild = t.bands.some((b) => b.band === 'CHILD');
          const fit = (b: { min: number; max: number }, v: number) => Math.max(b.min || 0, Math.min(v, b.max || t.maxTravellers || 99));
          for (const b of t.bands) {
            if (b.band === 'ADULT' || b.band === 'TRAVELER') start[b.band] = fit(b, Math.min(qa, 20) + (hasChild ? 0 : kids));
            else if (b.band === 'CHILD') start[b.band] = fit(b, kids);
          }
          const cap = t.maxTravellers || 99;
          let over = Object.values(start).reduce((x, y) => x + y, 0) - cap;
          if (over > 0 && start.CHILD) { const cut = Math.min(over, start.CHILD); start.CHILD -= cut; over -= cut; }
          for (const k of ['ADULT', 'TRAVELER']) if (over > 0 && start[k]) { const cut = Math.min(over, start[k] - 1); start[k] -= cut; over -= cut; }
        }
        setPax(start);
      })
      .catch((e: Error) => { if (live) setError(e.message || 'We could not load this tour.'); });
    return () => { live = false; };
  }, [code]);

  const people = Object.values(pax).reduce((a, b) => a + b, 0);
  const paxText = useMemo(() => (tour?.bands || []).filter((b) => pax[b.band]).map((b) => `${pax[b.band]} ${(BAND_NAMES[b.band] || b.band).toLowerCase()}`).join(', '), [pax, tour]);
  const runCheck = async () => {
    if (!tour) return;
    if (!date) { setCheckErr('Choose a date first.'); return; }
    setChecking(true); setCheckErr(''); setSlot(null);
    try {
      const r = await checkTour(tour.code, date, pax);
      setCheck(r);
      const first = r.options.find((o) => o.available) || null;
      setSlot(first);
      if (!first) setCheckErr('Nothing is free on this day for your group. Try another date.');
    } catch (e) {
      setCheck(null);
      setCheckErr((e as Error).message || 'Could not check this date. Please try again.');
    } finally {
      setChecking(false);
    }
  };
  // a new date or group needs a new check
  useEffect(() => { setCheck(null); setSlot(null); setCheckErr(''); }, [date, pax]);

  // "Ask about this cruise / activity", and Hannah's call while it is open
  const checkNow = useRef(check); checkNow.current = check;
  const talk = useMemo(() => (tour ? tourPage({ tour, cruise, guide: sandbox || cruise, check: () => checkNow.current, money: (n) => formatPrice(n), time: time12 }, (p: TourPart) => {
    const el = document.querySelector<HTMLElement>(p === 'book' ? '[data-testid=act-book]' : `[data-part~=${p}]`);
    el?.scrollIntoView({ behavior: 'smooth', block: p === 'book' ? 'center' : 'start' });
    return !!el;
  }) : null), [tour, cruise, sandbox]);

  if (error) return (
    <>
      <PageHero title={cruise ? 'Cruises' : 'Things to do'} />
      <div className="site-content-white act-page"><section className="section-wrapper"><div className="container stay-wrap act-wrap">
        <div className="act-empty" role="alert"><b>{error}</b><button type="button" onClick={() => navigate(cruise ? '/cruises' : '/sightseeing')}>{cruise ? 'See other cruises' : 'See other things to do'}</button></div>
      </div></section></div>
    </>
  );
  if (!tour) return (
    <>
      <PageHero title={cruise ? 'Cruises' : 'Things to do'} />
      <div className="site-content-white act-page"><section className="section-wrapper"><div className="container stay-wrap act-wrap"><div className="act-tour is-ghost"><div className="act-gal" /><p>Loading the tour…</p></div></div></section></div>
    </>
  );

  const imgs = tour.images;
  const desc = paras(tour.description);
  const notes = slot && check ? [
    `${cruise ? 'Cruise' : 'Tour / activity'} reservation (Viator${sandbox ? ' TEST SYSTEM' : ''})`,
    `Tour: ${tour.title}`,
    `Viator product code: ${tour.code}${slot.option ? ` | option ${slot.option}` : ''}`,
    slot.title && slot.title !== tour.title ? `Option: ${slot.title}` : '',
    `Date: ${dayName(check.date)}${slot.time ? ` at ${time12(slot.time)}` : ''}`,
    `Travellers: ${paxText}`,
    `Price shown to the customer: ${formatInr(slot.total)} in total (Viator live price when requested; confirm before payment)`,
    tour.operator ? `Operator: ${tour.operator}` : ''
  ].filter(Boolean).join('\n') : '';

  if (step === 'book' && slot && check) return (
    <>
      <PageHero title={tour.title} />
      <div className="site-content-white act-page">
        <section className="section-wrapper">
          <div className="container stay-wrap act-wrap">
            {sandbox && <p className="act-test">{cruise ? CRUISE_GUIDE_NOTE : "Test connection: Viator's test system. Customers do not see this yet."}</p>}
            <TourCheckout tour={tour} check={check} slot={slot} pax={pax} paxText={paxText} kind={cruise ? 'Cruise' : 'Activity'} notes={notes}
              when={`${dayName(check.date)}${slot.time ? `, ${time12(slot.time)}` : ''}`} onBack={() => setStep('tour')} />
          </div>
        </section>
      </div>
    </>
  );

  return (
    <>
      <PageHero title={tour.title} />
      <div className="site-content-white act-page">
        <section className="section-wrapper">
          <div className="container stay-wrap act-wrap act-tour" data-testid="act-tour">
            <button type="button" className="act-back" onClick={() => (window.history.length > 1 ? window.history.back() : navigate(cruise ? '/cruises' : '/sightseeing'))}><ArrowLeft size={16} /> {cruise ? 'All cruises' : 'All things to do'}</button>
            {sandbox && <p className="act-test">{cruise ? CRUISE_GUIDE_NOTE : "Test connection: this tour's times and prices come from Viator's test system. Customers do not see this yet."}</p>}

            <div className="act-gal" data-testid="act-gallery">
              {imgs[0] && <button type="button" className="act-gal-main" onClick={() => setPhoto(0)}><img src={imgs[photo]?.big || imgs[photo]?.src} alt={imgs[photo]?.caption || tour.title} onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} onLoad={(e) => { e.currentTarget.style.visibility = ''; }} /></button>}
              <div className="act-gal-side">
                {imgs.slice(1, 5).map((im, i) => (
                  <button type="button" key={im.src} className={photo === i + 1 ? 'is-on' : ''} onClick={() => setPhoto(i + 1)}><img src={im.src} alt={im.caption || ''} loading="lazy" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} /></button>
                ))}
              </div>
            </div>

            <div className="act-tour-grid">
              <div className="act-tour-main">
                <h1 data-testid="act-tour-title">{tour.title}</h1>
                <div className="act-tour-meta">
                  {tour.reviewCount > 0 && <span className="act-rate"><b>{tour.rating.toFixed(1)}</b><Star size={14} fill="currentColor" /><span>({tour.reviewCount.toLocaleString('en-IN')} reviews)</span></span>}
                  {tour.duration && <span><Clock size={15} /> {tour.duration}</span>}
                  {tour.freeCancellation && <span className="is-good"><Check size={15} /> Free cancellation</span>}
                  {tour.privateTour && <span><Users size={15} /> Private tour</span>}
                  {tour.skipTheLine && <span><Ticket size={15} /> Skip the line</span>}
                  {tour.languages.length > 0 && <span><Globe2 size={15} /> {[...tour.languages].sort((x, y) => Number(y === 'English') - Number(x === 'English')).slice(0, 4).join(', ')}{tour.languages.length > 4 ? ` +${tour.languages.length - 4}` : ''}</span>}
                </div>

                {talk && <PageAssistant key={talk.key} page={talk} className="is-tour" onTeam={() => navigate('/enquiry')} />}

                <section className="act-sec" data-part="top">
                  <h2>Overview</h2>
                  {(more ? desc : desc.slice(0, 2)).map((p, i) => <p key={i}>{p}</p>)}
                  {desc.length > 2 && <button type="button" className="act-more" onClick={() => setMore(!more)}>{more ? 'Show less' : 'Read more'}</button>}
                </section>

                {(tour.included.length > 0 || tour.excluded.length > 0) && (
                  <section className="act-sec act-inc" data-part="included">
                    <h2>What's included</h2>
                    <ul>
                      {tour.included.map((x, i) => <li key={`i${i}`}><Check size={16} className="is-good" />{x}</li>)}
                      {tour.excluded.map((x, i) => <li key={`e${i}`} className="is-no"><X size={16} />{x}</li>)}
                    </ul>
                  </section>
                )}

                {(tour.itinerary.stops.length > 0 || tour.itinerary.days.length > 0 || tour.itinerary.text) && (
                  <section className="act-sec" data-part="plan">
                    <h2>What to expect</h2>
                    {tour.itinerary.text && paras(tour.itinerary.text).map((p, i) => <p key={i}>{p}</p>)}
                    {tour.itinerary.stops.length > 0 && <Stops stops={tour.itinerary.stops} />}
                    {tour.itinerary.days.map((d) => (
                      <div key={d.day} className="act-day"><h3>Day {d.day}{d.title ? `: ${d.title}` : ''}</h3><Stops stops={d.stops} /></div>
                    ))}
                  </section>
                )}

                {(tour.meeting.start.length > 0 || tour.meeting.pickup || tour.meeting.pickupNote || tour.meeting.end.length > 0) && (
                  <section className="act-sec" data-part="meeting">
                    <h2>Meeting and pickup</h2>
                    {tour.meeting.pickup && <p><b>{tour.meeting.pickup}</b></p>}
                    {tour.meeting.pickupNote && <p>{tour.meeting.pickupNote}</p>}
                    {tour.meeting.start.length > 0 && <p><MapPin size={15} /> <b>Start:</b> {tour.meeting.start.join(' · ')}</p>}
                    {tour.meeting.end.length > 0 && <p><MapPin size={15} /> <b>End:</b> {tour.meeting.end.join(' · ')}</p>}
                    {tour.meeting.note && <p>{tour.meeting.note}</p>}
                  </section>
                )}

                {tour.cancellation && (
                  <section className="act-sec" data-part="cancel"><h2>Cancellation policy</h2><p>{tour.cancellation}</p></section>
                )}

                {tour.info.length > 0 && (
                  <section className="act-sec" data-part="info"><h2>Good to know</h2><ul className="act-info">{tour.info.map((x, i) => <li key={i}><Info size={15} />{x}</li>)}</ul></section>
                )}

                {tour.reviews.length > 0 && (
                  <section className="act-sec" data-part="reviews" data-testid="act-reviews">
                    <h2>Reviews</h2>
                    <p className="act-rev-sum"><b>{tour.rating.toFixed(1)}</b> out of 5 · {tour.reviewCount.toLocaleString('en-IN')} reviews from Viator and Tripadvisor travellers</p>
                    <div className="act-revs">
                      {tour.reviews.map((r, i) => (
                        <article key={i}>
                          <div className="act-rev-h"><span className="act-stars" aria-label={`${r.rating} out of 5`}>{Array.from({ length: 5 }, (_, k) => <Star key={k} size={13} fill={k < r.rating ? 'currentColor' : 'none'} />)}</span><b>{r.name || 'Traveller'}</b><small>{r.date ? new Date(r.date + 'T00:00:00').toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) : ''} · {r.source}</small></div>
                          {r.title && <h3>{r.title}</h3>}
                          <p>{r.text}</p>
                        </article>
                      ))}
                    </div>
                  </section>
                )}
                {tour.operator && <p className="act-credit">Run by {tour.operator}. Tour details and reviews from Viator.</p>}
              </div>

              <aside className={`act-book${slot || (check && check.options.length > 3) ? ' is-long' : ''}`} data-testid="act-book">
                <div className="act-book-card">
                  <div className="act-book-price">{tour.from > 0 ? <><small>from</small><b>{formatPrice(tour.from)}</b></> : <b>Check your date</b>}</div>
                  <RangeField single label="Date" placeholder="Choose a date" start={date} end="" min={ymd(new Date(Date.now() + 86400000))} max={ymd(new Date(Date.now() + 365 * 86400000))} onChange={(s) => setDate(s)} testId="act-book-date" className="act-book-date" oneMonth />
                  <div className="act-pax" data-testid="act-pax">
                    {tour.bands.map((b) => (
                      <Counter key={b.band} label={BAND_NAMES[b.band] || b.band} hint={`${b.band === 'ADULT' || b.band === 'TRAVELER' ? `Age ${b.from}+` : `Age ${b.from}–${b.to}`}${b.min > 0 ? ` · at least ${b.min}` : ''}`} value={pax[b.band] || 0} min={0} max={Math.min(b.max || 15, tour.maxTravellers)} onChange={(n) => setPax((p) => ({ ...p, [b.band]: n }))} />
                    ))}
                  </div>
                  <button type="button" className="act-check" onClick={runCheck} disabled={checking || people < 1} data-testid="act-check">{checking ? 'Checking…' : 'Check availability'}</button>
                  {checkErr && <p className="act-err" role="alert">{checkErr}</p>}
                  {check && check.options.length > 0 && (
                    <div className="act-slots" data-testid="act-slots">
                      <p>{dayName(check.date)} · {paxText}</p>
                      {check.options.map((o, i) => (
                        <button key={`${o.option}${o.time}${i}`} type="button" disabled={!o.available} className={slot === o ? 'is-on' : ''} onClick={() => setSlot(o)} data-testid="act-slot">
                          <span><b>{o.time ? time12(o.time) : 'Any time'}</b>{o.title !== tour.title && <small>{o.title}</small>}{!o.available && <small>{o.reason}</small>}</span>
                          {o.available && <em>{formatPrice(o.total)}</em>}
                        </button>
                      ))}
                      {slot && <p className="act-total" data-testid="act-total">Total for {check.people} {check.people === 1 ? 'traveller' : 'travellers'}: <b>{formatPrice(slot.total)}</b></p>}
                    </div>
                  )}
                </div>
                {slot && check && (
                  <button type="button" className="act-reserve" onClick={() => setStep('book')} data-testid="act-reserve">Reserve · {formatPrice(slot.total)}</button>
                )}
                {slot && <p className="act-book-note">Reserve now, pay later: nothing is charged online.</p>}
                {!slot && <p className="act-book-note">Choose a date and your group to see the live times and price. Reserve now, pay later.</p>}
              </aside>
            </div>
          </div>
        </section>
      </div>
    </>
  );
};

export default ActivityTourPage;
