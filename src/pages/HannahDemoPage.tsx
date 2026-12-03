import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link2Off, RotateCcw } from 'lucide-react';
import { SceneFrame, SceneKey, SCENE_MS } from '../components/biz/DemoScenes';
import { BookDemo, DemoPrefill } from '../components/biz/BookDemo';
import { navigate, usePageTitle } from '../router';

/**
 * Hannah's live product tour (/hannah): Hannah on the left (public/hannah, docked), the TripGalileo
 * portal filling the rest of the screen with sample data. Nothing else on the page.
 *
 *  1. "Unlock the interactive experience": first name, last name, email (kept in this browser and
 *     filled in next time). The portal shows blurred behind it.
 *  2. Hannah greets the visitor by name and walks through the portal, one line per screen. A question
 *     pauses the tour; she answers and the matching screen shows; "Continue the tour" carries on.
 *  3. After 3 minutes the session ends: "Looks like this session has expired"; Restart session
 *     reloads the page and everything starts again from step 1.
 *
 * Her lines are matched to her talking clips by their exact text (hannah-knowledge.json → demoTour,
 * read by scripts/hannah/make_clip_list.py), so change them there and here together.
 */
interface Step { scene: SceneKey; line: string }

const INTRO = "Hi, I'm Hannah from TripGalileo! Let me show you how travel companies run their whole business here. It takes about a minute.";
const TOUR: Step[] = [
  { scene: 'overview', line: 'This is your TripGalileo dashboard: revenue, bookings, and where every enquiry comes from, all in one place.' },
  { scene: 'queries', line: 'Every enquiry lands here automatically, from your website, WhatsApp, the marketplace, and from me.' },
  { scene: 'query', line: 'Open any enquiry, and the whole trip is in one place: the quote, the chats, the documents and the payments.' },
  { scene: 'ai', line: 'Describe a trip, and our AI drafts every day of the itinerary in seconds. You just make it yours.' },
  { scene: 'whatsapp', line: 'Share the quote on WhatsApp in one click, and every message is saved on the enquiry.' },
  { scene: 'payments', line: 'Send payment links, track every instalment, and receipts go out automatically.' },
  { scene: 'marketplace', line: 'Put your packages on the TripGalileo marketplace, and reach travellers looking for their next holiday.' },
  { scene: 'insights', line: "And sales insights show what's working: your best destinations, your top sellers, and what's still due." }
];
const OUTRO = "That's TripGalileo! Would you like a live demo for your own business?";
const STEP_MS = 8600;              // each screen stays at least this long (its animation runs 8s)
// the walkthrough ends after 3 minutes (?hannahsession=10 makes it 10 seconds, for testing)
const SESSION_MS = (Number(new URLSearchParams(window.location.search).get('hannahsession')) || 180) * 1000;
const VISITOR_KEY = 'tg-tour-visitor';

const CHIPS_PLAYING = ['Show me the AI', 'How do payments work?', 'Where do enquiries come from?'];
const CHIPS_PAUSED = ['Continue the tour', 'Show me the AI', 'How do payments work?'];
const CONTINUE = /\b(continue|resume|carry on|go on)\b|\bnext\b/i;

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

interface HannahApi {
  open?: (q?: string) => void; present?: (text: string, name?: string) => Promise<boolean>; close?: () => void;
  ask?: (t: string) => void; chips?: (list: string[]) => void; stop?: () => void;
}
const hannah = () => (window as unknown as { NexoraHannah?: HannahApi }).NexoraHannah;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface Visitor { first: string; last: string; email: string }
function savedVisitor(): Visitor {
  try { return { first: '', last: '', email: '', ...JSON.parse(localStorage.getItem(VISITOR_KEY) || '{}') }; } catch { return { first: '', last: '', email: '' }; }
}

/* 1. The gate ---------------------------------------------------------------------------------- */
const Gate: React.FC<{ onDone: (v: Visitor) => void }> = ({ onDone }) => {
  const [v, setV] = useState<Visitor>(savedVisitor);
  const [tried, setTried] = useState(false);
  const errs = {
    first: !v.first.trim() ? 'First Name is required' : '',
    last: !v.last.trim() ? 'Last Name is required' : '',
    email: !v.email.trim() ? 'Email is required' : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim()) ? 'Please enter a valid email' : ''
  };
  const field = (k: keyof Visitor, label: string, ph: string, type = 'text', auto = '') => (
    <label className={`tg-field ${tried && errs[k] ? 'is-bad' : ''}`}>
      <span>{label} <i aria-hidden="true">*</i></span>
      <input type={type} value={v[k]} placeholder={ph} autoComplete={auto} required aria-invalid={tried && !!errs[k]}
        onChange={(e) => setV({ ...v, [k]: e.target.value })} />
      {tried && errs[k] && <small role="alert">{errs[k]}</small>}
    </label>
  );
  return (
    <div className="tg-veil" role="dialog" aria-modal="true" aria-labelledby="tg-gate-h">
      <form className="tg-card tg-gate" noValidate onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (errs.first || errs.last || errs.email) return;
        const clean = { first: v.first.trim(), last: v.last.trim(), email: v.email.trim() };
        try { localStorage.setItem(VISITOR_KEY, JSON.stringify(clean)); } catch { /* private mode */ }
        onDone(clean);
      }}>
        <h2 id="tg-gate-h">Unlock the interactive experience</h2>
        <p className="tg-sub">No Spam. Email is only used to personalise your experience</p>
        <div className="tg-row">
          {field('first', 'First Name', 'Type your answer…', 'text', 'given-name')}
          {field('last', 'Last Name', 'Type your answer…', 'text', 'family-name')}
        </div>
        {field('email', 'Email', 'you@example.com', 'email', 'email')}
        <p className="tg-fine">Your information is safe with us. By clicking submit, you acknowledge your data will be processed according to our <a href="/privacy" target="_blank" rel="noopener">Privacy Policy</a>.</p>
        <button type="submit" className="tg-go">Submit</button>
      </form>
    </div>
  );
};

/* 3. Session over ------------------------------------------------------------------------------- */
const Expired: React.FC = () => (
  <div className="tg-veil is-dark" role="alertdialog" aria-modal="true" aria-labelledby="tg-exp-h">
    <div className="tg-card tg-expired">
      <span className="tg-exp-ic"><Link2Off size={22} /></span>
      <h2 id="tg-exp-h">Looks like this session has expired</h2>
      <p className="tg-sub">No worries, you can restart the walkthrough.</p>
      <button type="button" className="tg-go" onClick={() => window.location.reload()}><RotateCcw size={16} /> Restart session</button>
    </div>
  </div>
);

/* The page -------------------------------------------------------------------------------------- */
export const HannahDemoPage: React.FC<{ question?: string }> = ({ question }) => {
  usePageTitle('TripGalileo · Interactive product tour');
  const [phase, setPhase] = useState<'gate' | 'live' | 'expired'>('gate');
  const [visitor, setVisitor] = useState<Visitor | null>(null);
  const [scene, setScene] = useState<SceneKey>('overview');
  const [t, setT] = useState(0);
  const [demo, setDemo] = useState(false);
  const [prefill, setPrefill] = useState<DemoPrefill | null>(null);
  const run = useRef(0);          // bumps to cancel a running tour
  const step = useRef(-1);        // -1 intro … TOUR.length the end
  const sceneAt = useRef(performance.now());
  const expired = useRef(false);

  // the screen's clock: restarts with each new screen and stops at its end state
  const show = useCallback((s: SceneKey) => {
    setScene((cur) => {
      if (cur !== s) sceneAt.current = performance.now();
      return s;
    });
  }, []);
  useEffect(() => {
    let raf = 0;
    const tick = () => { setT(Math.min(SCENE_MS, performance.now() - sceneAt.current)); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const tour = useCallback(async (from: number, name?: string) => {
    const id = ++run.current;
    hannah()?.chips?.(CHIPS_PLAYING);
    for (let i = from; i <= TOUR.length; i++) {
      if (id !== run.current) return;
      step.current = i;
      if (i >= 0 && i < TOUR.length) show(TOUR[i].scene);
      const started = performance.now();
      const line = i < 0 ? INTRO : i < TOUR.length ? TOUR[i].line : OUTRO;
      const ok = await (hannah()?.present?.(line, i < 0 ? name : undefined) ?? Promise.resolve(false));
      if (id !== run.current) return;
      if (!ok) { run.current++; hannah()?.chips?.(CHIPS_PAUSED); return; }
      if (i === TOUR.length) break;
      await wait(Math.max(0, (i < 0 ? 3200 : STEP_MS) - (performance.now() - started)));
    }
    if (id === run.current) hannah()?.chips?.(CHIPS_PAUSED.slice(1));
  }, [show]);
  const resume = useCallback(() => { void tour(step.current >= TOUR.length ? 0 : Math.max(0, step.current)); }, [tour]);

  // 2. once unlocked: Hannah opens and leads; after 3 minutes the session ends
  useEffect(() => {
    if (phase !== 'live' || !visitor) return;
    let off = false;
    const w = window as unknown as { HANNAH_CONTEXT?: { page: string; name: string } };
    w.HANNAH_CONTEXT = { page: 'demo', name: visitor.first };
    const onReady = () => {
      if (question) { hannah()?.chips?.(CHIPS_PAUSED); hannah()?.ask?.(question); }
      else void tour(-1, visitor.first.split(/\s+/)[0]);
    };
    const onAsked = (e: Event) => {
      const text = String(((e as CustomEvent).detail || {}).text || '');
      run.current++;
      hannah()?.chips?.(CHIPS_PAUSED);
      if (CONTINUE.test(text)) { setTimeout(resume, 0); return; }
      const hit = ASK_SCENES.find(([re]) => re.test(text));
      if (hit) {
        show(hit[1]);
        const i = TOUR.findIndex((s) => s.scene === hit[1]);
        if (i >= 0) step.current = i;
      }
    };
    const onShow = (e: Event) => { const s = PHASE_SCENES[Number(((e as CustomEvent).detail || {}).phase)]; if (s) show(s); };
    const onDemo = (e: Event) => {
      run.current++;
      const d = ((e as CustomEvent).detail || {}) as DemoPrefill;
      setPrefill({ name: `${visitor.first} ${visitor.last}`.trim(), email: visitor.email, ...d });
      setDemo(true);
    };
    const onClosed = () => navigate('/');
    window.addEventListener('tg:hannah-ready', onReady);
    window.addEventListener('tg:hannah-asked', onAsked);
    window.addEventListener('tg:hannah-tour', resume);
    window.addEventListener('tg:hannah-show', onShow);
    window.addEventListener('tg:hannah-demo', onDemo);
    window.addEventListener('tg:hannah-closed', onClosed);
    (function openHer() {
      if (off) return;
      const h = hannah();
      if (h?.open) h.open();
      else setTimeout(openHer, 100);   // her scripts load after the page
    })();
    const expire = setTimeout(() => {
      expired.current = true;
      run.current++;
      hannah()?.stop?.();
      setDemo(false);
      setPhase('expired');
    }, SESSION_MS);
    return () => {
      off = true;
      run.current++;
      clearTimeout(expire);
      window.removeEventListener('tg:hannah-ready', onReady);
      window.removeEventListener('tg:hannah-asked', onAsked);
      window.removeEventListener('tg:hannah-tour', resume);
      window.removeEventListener('tg:hannah-show', onShow);
      window.removeEventListener('tg:hannah-demo', onDemo);
      window.removeEventListener('tg:hannah-closed', onClosed);
      // the session ending keeps her panel (blurred under the popup); anything else closes her
      if (!expired.current) hannah()?.close?.();
    };
  }, [phase, visitor, question, tour, resume, show]);

  useEffect(() => {
    document.documentElement.classList.add('hd-on');
    return () => { document.documentElement.classList.remove('hd-on'); hannah()?.close?.(); };
  }, []);

  return (
    <div className={`hd is-${phase}`}>
      <SceneFrame scene={scene} t={phase === 'gate' ? SCENE_MS : t} className="hd-portal" bare />
      {phase === 'gate' && <Gate onDone={(v) => { setVisitor(v); sceneAt.current = performance.now(); setPhase('live'); }} />}
      {phase === 'expired' && <Expired />}
      <BookDemo open={demo} onClose={() => setDemo(false)} prefill={prefill} />
    </div>
  );
};
