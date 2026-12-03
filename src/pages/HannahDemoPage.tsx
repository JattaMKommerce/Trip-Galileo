import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CalendarCheck, Pause, Play, RotateCcw } from 'lucide-react';
import { SceneFrame, SceneKey, SCENE_MS } from '../components/biz/DemoScenes';
import { BookDemo, DemoPrefill } from '../components/biz/BookDemo';
import { navigate, usePageTitle } from '../router';

/**
 * Hannah's live product tour (/hannah), like a sales call with screen-share: Hannah on the left
 * (public/hannah, docked), the TripGalileo product on the right with sample data. She says one line
 * per screen and the screen changes with her. When the visitor asks something the tour pauses, she
 * answers, and the matching screen is shown; "Resume tour" carries on.
 *
 * Her lines are matched to her talking clips by their exact text (scripts/hannah/make_clip_list.py
 * reads them from hannah-knowledge.json → demoTour), so change them there and here together.
 */
interface Step { scene: SceneKey; label: string; line: string }

const INTRO = "Hi, I'm Hannah from TripGalileo! Let me show you how travel companies run their whole business here. It takes about a minute.";
const TOUR: Step[] = [
  { scene: 'overview', label: 'Dashboard', line: 'This is your TripGalileo dashboard: revenue, bookings, and where every enquiry comes from, all in one place.' },
  { scene: 'queries', label: 'Enquiries', line: 'Every enquiry lands here automatically, from your website, WhatsApp, the marketplace, and from me.' },
  { scene: 'query', label: 'Trip details', line: 'Open any enquiry, and the whole trip is in one place: the quote, the chats, the documents and the payments.' },
  { scene: 'ai', label: 'AI itinerary', line: 'Describe a trip, and our AI drafts every day of the itinerary in seconds. You just make it yours.' },
  { scene: 'whatsapp', label: 'WhatsApp', line: 'Share the quote on WhatsApp in one click, and every message is saved on the enquiry.' },
  { scene: 'payments', label: 'Payments', line: 'Send payment links, track every instalment, and receipts go out automatically.' },
  { scene: 'marketplace', label: 'Marketplace', line: 'Put your packages on the TripGalileo marketplace, and reach travellers looking for their next holiday.' },
  { scene: 'insights', label: 'Insights', line: "And sales insights show what's working: your best destinations, your top sellers, and what's still due." }
];
const OUTRO = "That's TripGalileo! Would you like a live demo for your own business?";
const STEP_MS = 8600;   // each screen stays at least this long (its animation runs 8s)

// what the visitor asked → the screen that shows it
const ASK_SCENES: Array<[RegExp, SceneKey]> = [
  [/\b(ai|itinerar|day by day|plan a trip)/i, 'ai'],
  [/\b(pay|invoice|receipt|instal|collect)/i, 'payments'],
  [/whats ?app|message/i, 'whatsapp'],
  [/\b(market ?place|package|listing|list my)/i, 'marketplace'],
  [/\b(report|insight|analytic|sales|perform|best seller|top seller)/i, 'insights'],
  [/\b(enquir|lead|quer|crm|pipeline)/i, 'queries'],
  [/\b(dashboard|revenue|overview|come from|source)/i, 'overview'],
  [/\b(flight|hotel|ticket)/i, 'flights'],
  [/\b(team|staff|attendance)/i, 'attendance'],
  [/\b(campaign|marketing|flyer|creative|poster)/i, 'creative'],
  [/\b(role|permission|access)/i, 'roles'],
  [/\bbookings?\b(?! a demo)/i, 'bookings']
];
// Hannah's own "phase" actions (from her knowledge base) → screens
const PHASE_SCENES: Record<number, SceneKey> = { 1: 'overview', 2: 'query', 3: 'overview', 4: 'ai', 5: 'overview', 6: 'overview', 7: 'marketplace' };

interface HannahApi { open?: (q?: string) => void; present?: (text: string) => Promise<boolean>; close?: () => void; ask?: (t: string) => void }
const hannah = () => (window as unknown as { NexoraHannah?: HannahApi }).NexoraHannah;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const HannahDemoPage: React.FC<{ question?: string }> = ({ question }) => {
  usePageTitle('Hannah · Live product tour · TripGalileo');
  const [scene, setScene] = useState<SceneKey>('overview');
  const [step, setStep] = useState(-1);          // -1 intro, TOUR.length = the end
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const [demo, setDemo] = useState(false);
  const [prefill, setPrefill] = useState<DemoPrefill | null>(null);
  const run = useRef(0);                          // bumps to cancel a running tour
  const sceneAt = useRef(performance.now());
  const frozen = useRef<number | null>(null);

  // the screen's clock: restarts with each new screen, stops at its end state, freezes while paused
  const show = useCallback((s: SceneKey) => {
    setScene((cur) => {
      if (cur !== s) { sceneAt.current = performance.now(); frozen.current = null; }
      return s;
    });
  }, []);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      setT(frozen.current ?? Math.min(SCENE_MS, performance.now() - sceneAt.current));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const tour = useCallback(async (from: number) => {
    const id = ++run.current;
    setPlaying(true);
    for (let i = from; i <= TOUR.length; i++) {
      if (id !== run.current) return;
      setStep(i);
      if (i >= 0 && i < TOUR.length) show(TOUR[i].scene);
      const started = performance.now();
      const ok = await (hannah()?.present?.(i < 0 ? INTRO : i < TOUR.length ? TOUR[i].line : OUTRO) ?? Promise.resolve(false));
      if (id !== run.current) return;
      if (!ok) { run.current++; setPlaying(false); return; }
      if (i === TOUR.length) break;
      await wait(Math.max(0, (i < 0 ? 3200 : STEP_MS) - (performance.now() - started)));
    }
    if (id === run.current) setPlaying(false);
  }, [show]);

  const pause = useCallback(() => { run.current++; setPlaying(false); }, []);
  const goTo = useCallback((i: number) => { void tour(i); }, [tour]);

  // open Hannah in her panel and let her lead
  useEffect(() => {
    let off = false;
    const onReady = () => {
      if (question) hannah()?.ask?.(question);
      else void tour(-1);
    };
    const onAsked = (e: Event) => {
      const text = String(((e as CustomEvent).detail || {}).text || '');
      pause();
      const hit = ASK_SCENES.find(([re]) => re.test(text));
      if (hit) {
        show(hit[1]);
        const i = TOUR.findIndex((s) => s.scene === hit[1]);
        if (i >= 0) setStep(i);
      }
    };
    const onTour = () => { void tour(0); };
    const onShow = (e: Event) => { const s = PHASE_SCENES[Number(((e as CustomEvent).detail || {}).phase)]; if (s) show(s); };
    const onDemo = (e: Event) => { pause(); setPrefill(((e as CustomEvent).detail || null) as DemoPrefill | null); setDemo(true); };
    const onClosed = () => navigate('/');
    window.addEventListener('tg:hannah-ready', onReady);
    window.addEventListener('tg:hannah-asked', onAsked);
    window.addEventListener('tg:hannah-tour', onTour);
    window.addEventListener('tg:hannah-show', onShow);
    window.addEventListener('tg:hannah-demo', onDemo);
    window.addEventListener('tg:hannah-closed', onClosed);
    document.documentElement.classList.add('hd-on');
    (function openHer() {
      if (off) return;
      const h = hannah();
      if (h?.open) h.open();
      else setTimeout(openHer, 100);   // her scripts load after the page
    })();
    return () => {
      off = true;
      run.current++;
      document.documentElement.classList.remove('hd-on');
      window.removeEventListener('tg:hannah-ready', onReady);
      window.removeEventListener('tg:hannah-asked', onAsked);
      window.removeEventListener('tg:hannah-tour', onTour);
      window.removeEventListener('tg:hannah-show', onShow);
      window.removeEventListener('tg:hannah-demo', onDemo);
      window.removeEventListener('tg:hannah-closed', onClosed);
      hannah()?.close?.();
    };
  }, [question, tour, pause, show]);

  const active = step >= 0 && step < TOUR.length ? step : step < 0 ? 0 : TOUR.length - 1;

  return (
    <div className="hd">
      <header className="hd-top">
        <a href="/" className="hd-logo" onClick={(e) => { e.preventDefault(); navigate('/'); }}>
          <img src="/images/brand/tripgalileo-logo.png" alt="TripGalileo" />
        </a>
        <span className="hd-live"><i /> Live product tour</span>
        <div className="hd-actions">
          <button type="button" className="hd-btn is-line" onClick={() => goTo(0)}><RotateCcw size={16} /> Restart tour</button>
          <button type="button" className="hd-btn is-solid" onClick={() => { pause(); setPrefill(null); setDemo(true); }}><CalendarCheck size={16} /> Book a demo</button>
        </div>
      </header>

      <div className="hd-stage">
        <SceneFrame scene={scene} t={t} className="hd-frame" />
        <nav className="hd-steps" aria-label="Tour steps">
          <button type="button" className="hd-play" onClick={() => (playing ? pause() : goTo(step >= TOUR.length ? 0 : Math.max(0, step)))}
            aria-label={playing ? 'Pause the tour' : 'Play the tour'}>
            {playing ? <Pause size={16} /> : <Play size={16} />}<span>{playing ? 'Pause' : step >= TOUR.length ? 'Play again' : step < 0 ? 'Start tour' : 'Resume tour'}</span>
          </button>
          <ol>
            {TOUR.map((s, i) => (
              <li key={s.scene}>
                <button type="button" className={`${i === active && scene === s.scene ? 'is-on' : ''} ${i < active ? 'is-done' : ''}`} onClick={() => goTo(i)} aria-current={i === active ? 'step' : undefined}>
                  <span>{s.label}</span>
                  <i><b style={{ width: i === active && scene === s.scene ? `${(t / SCENE_MS) * 100}%` : i < active ? '100%' : '0%' }} /></i>
                </button>
              </li>
            ))}
          </ol>
        </nav>
      </div>


      <BookDemo open={demo} onClose={() => setDemo(false)} prefill={prefill} />
    </div>
  );
};
