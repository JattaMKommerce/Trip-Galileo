import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { PROMO } from '../../data/promo';
import '../../styles/first-tour.css';

/**
 * First visit to the home page: a short guided tour, like the first minutes of a game.
 * It starts with signing up, then shows flights, hotels, holidays, Plan with AI, the wishlist and Lexi.
 * Shown once per browser (Skip or Done ends it); `window.dispatchEvent(new Event('tg:tour'))` shows it again.
 * Steps whose button is not on the screen (a phone's menu, a signed-in visitor's sign-up) are left out.
 */
const DONE_KEY = 'tg-tour-v1';

interface Step { target: string; title: string; text: string; signup?: boolean }

const STEPS: Step[] = [
  { target: '[data-guide="signup"]', title: 'Start here: sign up free', text: `Create your free account in seconds with your mobile, email or Google. You get ${PROMO.short} with code ${PROMO.code}, and every booking stays in one place.`, signup: true },
  { target: '[data-guide="search-flights"]', title: 'Book flights', text: 'Pick where from, where to and your dates, then press Search flights to see fares.' },
  { target: '[data-guide="search-hotels"]', title: 'Hotels in 234 countries', text: 'Over 29 lakh hotels with photos, rooms, maps and prices for each date. Compare up to 4 and book.' },
  { target: '[data-guide="search-holidays"]', title: 'Holiday packages', text: 'Ready-made holidays you can change day by day: hotel, cab, meals and activities. Lock the price now and pay later.' },
  { target: '[data-guide="nav-ai"]', title: 'Plan with AI', text: 'Type or say your trip in your own words, in any language. You get a day-by-day plan with a budget.' },
  { target: 'button.nav-wish[title="Wishlist"], button.nav-wish-m', title: 'Your wishlist', text: 'Tap the heart on any trip or hotel to save it. Your saved trips are here.' },
  { target: '.cdock-btn.is-ai', title: 'Lexi, your travel guide', text: 'Ask anything, by voice or text, in your language. Lexi can also take you to the right page.' }
];

const shown = (el: Element) => {
  const r = el.getBoundingClientRect();
  if (r.width < 4 || r.height < 4) return false;
  const st = getComputedStyle(el);
  return st.visibility !== 'hidden' && st.display !== 'none' && Number(st.opacity) > 0.05;
};
const find = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)].find(shown) || null;
const done = () => { try { return localStorage.getItem(DONE_KEY) === 'done'; } catch { return true; } };
const markDone = () => { try { localStorage.setItem(DONE_KEY, 'done'); } catch { /* private mode */ } };
/** something else is open (sign-in, a language offer, a menu): wait for it */
const busy = () => !!document.querySelector('[role="dialog"], [aria-modal="true"], .tg-lang-offer');

export const FirstTour: React.FC<{ active: boolean }> = ({ active }) => {
  const { client, clientReady, openSignIn } = useSite();
  const [steps, setSteps] = useState<Step[] | null>(null);
  const [i, setI] = useState(0);
  const [box, setBox] = useState<DOMRect | null>(null);

  const start = useCallback(() => {
    const list = STEPS.filter((s) => (!s.signup || !client) && find(s.target));
    if (!list.length) return;
    setSteps(list);
    setI(0);
  }, [client]);

  // first visit: once the page has settled and nothing else is open
  useEffect(() => {
    if (!active || !clientReady || done()) return;
    let tries = 0;
    const t = window.setInterval(() => {
      tries += 1;
      if (tries > 40) { window.clearInterval(t); return; }
      if (tries < 2 || busy()) return;
      window.clearInterval(t);
      start();
    }, 1000);
    return () => window.clearInterval(t);
  }, [active, clientReady, start]);

  // left the home page (a search, a link): the tour stops here and does not come back
  useEffect(() => { if (!active && steps) { markDone(); setSteps(null); setBox(null); } }, [active, steps]);

  useEffect(() => {
    const on = () => start();
    window.addEventListener('tg:tour', on);
    return () => window.removeEventListener('tg:tour', on);
  }, [start]);

  const step = steps?.[i];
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
  const below = box.bottom + pad + 190 < vh || box.top < 210;
  const left = Math.max(12, Math.min(box.left + box.width / 2 - w / 2, vw - w - 12));
  const card: React.CSSProperties = below ? { top: Math.min(box.bottom + pad + 12, vh - 200), left, width: w } : { bottom: vh - box.top + pad + 12, left, width: w };
  const arrowX = Math.max(18, Math.min(box.left + box.width / 2 - left, w - 18));

  return (
    <div className="gt" role="dialog" aria-label="Quick tour of TripGalileo" data-testid="tour">
      <div className="gt-catch" onClick={close} />
      <div className="gt-ring" style={{ top: box.top - pad, left: box.left - pad, width: box.width + pad * 2, height: box.height + pad * 2 }} />
      <div className={`gt-card ${below ? 'is-below' : 'is-above'}`} style={card}>
        <i className="gt-arrow" style={{ left: arrowX }} />
        <div className="gt-top">
          <span className="gt-count">{i + 1} of {steps.length}</span>
          <button type="button" className="gt-x" onClick={close} aria-label="Skip the tour"><X size={16} /></button>
        </div>
        <h3>{step.title}</h3>
        <p>{step.text}</p>
        <div className="gt-dots" aria-hidden="true">{steps.map((s, n) => <b key={s.target} className={n === i ? 'is-on' : n < i ? 'is-done' : ''} />)}</div>
        <div className="gt-btns">
          {i > 0 ? <button type="button" className="gt-back" onClick={() => setI(i - 1)}><ArrowLeft size={15} /> Back</button> : <button type="button" className="gt-skip" onClick={close}>Skip tour</button>}
          <span className="gt-gap" />
          {step.signup && <button type="button" className="gt-ghost" onClick={() => { close(); openSignIn(undefined, 'signup'); }} data-testid="tour-signup">Sign up now</button>}
          <button type="button" className="gt-next" onClick={() => (last ? close() : setI(i + 1))} data-testid="tour-next">{last ? 'Done' : <>Next <ArrowRight size={15} /></>}</button>
        </div>
      </div>
    </div>
  );
};
