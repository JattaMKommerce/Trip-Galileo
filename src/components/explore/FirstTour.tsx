import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Sparkles, X } from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { useAskLexi } from '../../services/tester';
import '../../styles/first-tour.css';

/**
 * First visit to the home page: a short guided tour, like the first minutes of a game.
 * It starts with signing up, then shows flights, hotels, holidays, Plan with AI, Trips (saved trips and bookings) and Lexi.
 * It ends with Ask Lexi (select words, ask about them), acted out in the card. Visitors who took or skipped the tour
 * before seeing that step get that one card on a later visit, once.
 * Shown once per browser (Skip or Done ends it); `window.dispatchEvent(new Event('tg:tour'))` shows it again.
 * Steps whose button is not on the screen (a phone's menu, a signed-in visitor's sign-up) are left out.
 */
const DONE_KEY = 'tg-tour-v1';
const ASK_KEY = 'tg-tour-ask-v1';
/** one tour per page load: skipping it must not bring the next card a moment later */
let ran = false;

interface Step { target: string; title: string; text: string; signup?: boolean; ask?: boolean }

const STEPS: Step[] = [
  { target: '[data-guide="signup"]', title: 'Start here: sign up free', text: 'Create your free account in 30 seconds with your mobile, email or Google. Save trips, get quotes on WhatsApp and keep every booking in one place.', signup: true },
  { target: '[data-guide="search-flights"]', title: 'Book flights', text: 'Pick where from, where to and your dates, then press Search flights to see fares.' },
  { target: '[data-guide="search-hotels"]', title: 'Hotels in 234 countries', text: 'Over 29 lakh hotels with photos, rooms, maps and prices for each date. Compare up to 4 and book.' },
  { target: '[data-guide="search-holidays"]', title: 'Holiday packages', text: 'Ready-made holidays you can change day by day: hotel, cab, meals and activities. Lock the price now and pay later.' },
  { target: '[data-guide="nav-ai"]', title: 'Plan with AI', text: 'Type or say your trip in your own words, in any language. You get a day-by-day plan with a budget.' },
  { target: '[data-testid="nav-trips"]', title: 'Your trips', text: 'Tap the heart on any trip or hotel to save it. Your saved trips and your bookings are under Trips.' },
  { target: '.cdock-btn.is-ai', title: 'Lexi, your travel guide', text: 'Ask anything, by voice or text, in your language. Lexi can also take you to the right page.' },
  { target: '.th h1, main h1, main h2, .cdock-btn.is-ai', title: 'New: ask about anything you see', text: '', ask: true }
];
const touch = () => window.matchMedia?.('(pointer: coarse)').matches;

const shown = (el: Element) => {
  const r = el.getBoundingClientRect();
  if (r.width < 4 || r.height < 4) return false;
  const st = getComputedStyle(el);
  return st.visibility !== 'hidden' && st.display !== 'none' && Number(st.opacity) > 0.05;
};
const find = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)].find(shown) || null;
const done = (key = DONE_KEY) => { try { return localStorage.getItem(key) === 'done'; } catch { return true; } };
const markDone = (key = DONE_KEY) => { try { localStorage.setItem(key, 'done'); } catch { /* private mode */ } };
/** something else is open (sign-in, a language offer, a menu): wait for it */
const busy = () => !!document.querySelector('[role="dialog"], [aria-modal="true"], .tg-lang-offer');

export const FirstTour: React.FC<{ active: boolean }> = ({ active }) => {
  const { client, clientReady, openSignIn } = useSite();
  const askOn = useAskLexi();
  const [steps, setSteps] = useState<Step[] | null>(null);
  const [i, setI] = useState(0);
  const [box, setBox] = useState<DOMRect | null>(null);

  const start = useCallback((onlyAsk = false) => {
    const list = STEPS.filter((s) => (!s.signup || !client) && (s.ask ? askOn : !onlyAsk) && find(s.target));
    if (!list.length) return;
    ran = true;
    setSteps(list);
    setI(0);
  }, [client, askOn]);

  // first visit: once the page has settled and nothing else is open
  useEffect(() => {
    if (!active || !clientReady || ran || (done() && (!askOn || done(ASK_KEY)))) return;
    let tries = 0;
    const t = window.setInterval(() => {
      tries += 1;
      if (tries > 40) { window.clearInterval(t); return; }
      if (tries < 2 || busy()) return;
      window.clearInterval(t);
      start(done());
    }, 1000);
    return () => window.clearInterval(t);
  }, [active, clientReady, start, askOn]);

  // left the home page (a search, a link): the tour stops here and does not come back
  useEffect(() => { if (!active && steps) { markDone(); setSteps(null); setBox(null); } }, [active, steps]);

  useEffect(() => {
    const on = () => start(false);
    window.addEventListener('tg:tour', on);
    return () => window.removeEventListener('tg:tour', on);
  }, [start]);

  const step = steps?.[i];
  useEffect(() => { if (step?.ask) markDone(ASK_KEY); }, [step]);
  const close = useCallback(() => { markDone(); setSteps(null); setBox(null); }, []);

  // keep the ring on the button while the page scrolls or resizes
  useLayoutEffect(() => {
    if (!step) return;
    const el = find(step.target);
    if (!el) { if (steps && i < steps.length - 1) setI(i + 1); else close(); return; }
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    let raf = 0;
    // look the button up again each time: the page may have drawn it anew (sign-in check, language)
    const measure = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { const now = find(step.target) || el; const r = now.getBoundingClientRect(); if (r.width > 0) setBox(r); }); };
    measure();
    const late = window.setTimeout(measure, 450);
    const tick = window.setInterval(measure, 700);
    window.addEventListener('scroll', measure, true);
    window.addEventListener('resize', measure);
    return () => { cancelAnimationFrame(raf); window.clearTimeout(late); window.clearInterval(tick); window.removeEventListener('scroll', measure, true); window.removeEventListener('resize', measure); };
  }, [step, steps, i, close]);

  useEffect(() => {
    if (!steps) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight') setI((n) => Math.min(n + 1, steps.length - 1));
      else if (e.key === 'ArrowLeft') setI((n) => Math.max(n - 1, 0));
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [steps, close]);

  if (!steps || !step || !box) return null;
  const last = i === steps.length - 1;
  const pad = 8;
  const vw = window.innerWidth, vh = window.innerHeight;
  const w = Math.min(340, vw - 24);
  const tall = step.ask ? 300 : 190;
  const below = box.bottom + pad + tall < vh || box.top < tall + 20;
  const left = Math.max(12, Math.min(box.left + box.width / 2 - w / 2, vw - w - 12));
  const card: React.CSSProperties = below ? { top: Math.min(box.bottom + pad + 12, vh - tall - 10), left, width: w } : { bottom: vh - box.top + pad + 12, left, width: w };
  const arrowX = Math.max(18, Math.min(box.left + box.width / 2 - left, w - 18));

  return (
    <div className="gt" role="dialog" aria-label="Quick tour of TripGalileo" data-testid="tour">
      <div className="gt-catch" onClick={close} />
      <div className="gt-ring" style={{ top: box.top - pad, left: box.left - pad, width: box.width + pad * 2, height: box.height + pad * 2 }} />
      <div className={`gt-card ${below ? 'is-below' : 'is-above'}`} style={card}>
        <i className="gt-arrow" style={{ left: arrowX }} />
        <div className="gt-top">
          <span className="gt-count">{steps.length > 1 ? `${i + 1} of ${steps.length}` : 'Quick tip'}</span>
          <button type="button" className="gt-x" onClick={close} aria-label="Skip the tour"><X size={16} /></button>
        </div>
        <h3>{step.title}</h3>
        {step.ask ? (
          <>
            <p>{touch() ? 'Press and hold any words on the page' : 'Select any words on the page with your mouse'}, then tap <b>Ask Lexi</b>. Lexi explains them right there.</p>
            <div className="gt-demo" aria-hidden="true" data-testid="tour-ask">
              <span className="gt-demo-line">5 nights with <mark>half board</mark> included</span>
              <span className="gt-demo-btn"><i><Sparkles size={11} /></i>Ask Lexi</span>
              <span className="gt-demo-say">Half board means breakfast and dinner are included.</span>
            </div>
          </>
        ) : <p>{step.text}</p>}
        {steps.length > 1 && <div className="gt-dots" aria-hidden="true">{steps.map((s, n) => <b key={s.target} className={n === i ? 'is-on' : n < i ? 'is-done' : ''} />)}</div>}
        <div className="gt-btns">
          {i > 0 ? <button type="button" className="gt-back" onClick={() => setI(i - 1)}><ArrowLeft size={15} /> Back</button> : steps.length > 1 && <button type="button" className="gt-skip" onClick={close}>Skip tour</button>}
          <span className="gt-gap" />
          {step.signup && <button type="button" className="gt-ghost" onClick={() => { close(); openSignIn(undefined, 'signup'); }} data-testid="tour-signup">Sign up now</button>}
          <button type="button" className="gt-next" onClick={() => (last ? close() : setI(i + 1))} data-testid="tour-next">{last ? (steps.length > 1 ? 'Done' : 'Got it') : <>Next <ArrowRight size={15} /></>}</button>
        </div>
      </div>
    </div>
  );
};
