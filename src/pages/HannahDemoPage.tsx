import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Link2Off, RotateCcw } from 'lucide-react';
import { SceneFrame, SceneKey, SCENE_MS } from '../components/biz/DemoScenes';
import { BookDemo, DemoPrefill } from '../components/biz/BookDemo';
import { navigate, usePageTitle } from '../router';
import { submitLead } from '../services/leads';

/**
 * Hannah's live product tour (/hannah): Hannah on the left (public/hannah-ai, docked), the TripGalileo
 * portal filling the rest of the screen. Nothing else on the page.
 *
 *  1. The tour starts as soon as the page opens: Hannah walks through the portal, one line per
 *     screen. A question pauses the tour; she answers and the matching screen shows; "Continue the
 *     tour" carries on. Until the visitor touches the page the browser keeps her silent, so she talks
 *     with her words on screen and "Tap to hear Hannah" turns the sound on.
 *  2. After 40 seconds: "Unlock the interactive experience" (first name, last name, email, mobile).
 *     The details become a lead in the CRM (retried, and re-sent on the next visit if the network
 *     failed) and are kept in this browser, so a returning visitor is not asked again. Hannah then
 *     thanks them by name and carries on from the screen she was on.
 *  3. Only when the visitor has done nothing for 8 minutes (no mouse movement, touch, typing or
 *     scrolling) does the session end: "Are you still there?"; Restart reloads the page and the tour
 *     starts again. Any activity resets the clock, so someone using the page is never interrupted.
 *
 * The portal shows sample data (labelled on screen). Hannah only claims what TripGalileo does
 * today, in the same words as the business page: check with the team before adding a claim.
 * If her scripts fail to load, the screens still move on by themselves.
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
  { scene: 'ai', line: 'Describe a trip, and our AI drafts every day of the itinerary for you. You just make it yours.' },
  { scene: 'whatsapp', line: 'Share your quotes on WhatsApp, right where your customers already chat.' },
  { scene: 'payments', line: "Keep track of every payment on the booking, so you always know what's paid and what's due." },
  { scene: 'marketplace', line: 'Put your packages on the TripGalileo marketplace, and reach travellers looking for their next holiday.' },
  { scene: 'insights', line: 'And your reports show how the business is doing, from the first enquiry to the final booking.' }
];
const OUTRO = "That's TripGalileo! Would you like a live demo for your own business?";
const THANKS = "Thank you! Let's carry on with the tour.";
const STEP_MS = 8600;              // each screen stays at least this long (its animation runs 8s)

// for testing on a developer's machine only (never on the live site): ?hannahgate=5&hannahidle=30
const devParam = (k: string) => (import.meta.env.DEV ? Number(new URLSearchParams(window.location.search).get(k)) || 0 : 0);
const GATE_MS = (devParam('hannahgate') || 40) * 1000;          // the sign-up form, after 40 s of tour
const IDLE_MS = (devParam('hannahidle') || 480) * 1000;         // the end, after 8 minutes with no activity
const ACTIVITY = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll', 'tg:hannah-asked'];
const VISITOR_KEY = 'tg-tour-visitor';
const PENDING_KEY = 'tg-tour-lead-pending';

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

// Hannah says a line (true if uninterrupted). Without her (her scripts did not load) the screens still
// move on, at about the pace she would have spoken.
async function say(line: string, name?: string): Promise<boolean> {
  const h = hannah();
  if (h?.present) return h.present(line, name);
  await wait(Math.min(6000, 1500 + line.length * 35));
  return true;
}

/* The visitor ------------------------------------------------------------------------------------ */
interface Visitor { first: string; last: string; email: string; mobile: string }
const EMPTY: Visitor = { first: '', last: '', email: '', mobile: '' };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const mobileOk = (m: string) => { const d = m.replace(/\D/g, ''); return d.length >= 10 && d.length <= 13 && /^[+\d\s()-]+$/.test(m.trim()); };

function readJson<T>(key: string): Partial<T> | null {
  try { const v = JSON.parse(localStorage.getItem(key) || 'null'); return v && typeof v === 'object' ? v : null; } catch { return null; }
}
function savedVisitor(): Visitor {
  const v = readJson<Visitor>(VISITOR_KEY) || {};
  return {
    first: String(v.first || ''), last: String(v.last || ''), email: String(v.email || ''), mobile: String(v.mobile || '')
  };
}
const complete = (v: Visitor) => !!(v.first.trim() && v.last.trim() && EMAIL_RE.test(v.email.trim()) && mobileOk(v.mobile));
const firstName = (v: Visitor | null) => (v ? v.first.trim().split(/\s+/)[0] : undefined);

// the sign-up becomes a lead in the CRM. A failed send is kept and tried again (now, and on the next visit).
let sending = '';   // the lead being sent (never the same one twice at once)
async function sendLead(v: Visitor): Promise<void> {
  const id = `${v.email}|${v.mobile}`;
  if (sending === id) return;
  sending = id;
  try { await sendLeadNow(v); } finally { if (sending === id) sending = ''; }
}
async function sendLeadNow(v: Visitor): Promise<void> {
  try { localStorage.setItem(PENDING_KEY, JSON.stringify(v)); } catch { /* private mode */ }
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await submitLead({
        source: 'demo-request',
        name: `${v.first} ${v.last}`.trim(),
        mobile: v.mobile,
        email: v.email,
        notes: "Signed up for Hannah's interactive product tour (tripgalileo.com/hannah)"
      });
      try { localStorage.removeItem(PENDING_KEY); } catch { /* private mode */ }
      return;
    } catch (e) {
      // too many from this connection: trying again now would not help
      if (e instanceof Error && /too many/i.test(e.message)) return;
      await wait(2500 * (attempt + 1));
    }
  }
}

/* 2. The sign-up form ---------------------------------------------------------------------------- */
const Gate: React.FC<{ onDone: (v: Visitor) => void }> = ({ onDone }) => {
  const [v, setV] = useState<Visitor>(() => ({ ...EMPTY, ...savedVisitor() }));
  const [trap, setTrap] = useState('');   // hidden from people; bots fill it in
  const [tried, setTried] = useState(false);
  const errs = {
    first: !v.first.trim() ? 'First Name is required' : '',
    last: !v.last.trim() ? 'Last Name is required' : '',
    email: !v.email.trim() ? 'Email is required' : !EMAIL_RE.test(v.email.trim()) ? 'Please enter a valid email' : '',
    mobile: !v.mobile.trim() ? 'Mobile number is required' : !mobileOk(v.mobile) ? 'Please enter a valid mobile number' : ''
  };
  const field = (k: keyof Visitor, label: string, ph: string, type = 'text', auto = '', extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className={`tg-field ${tried && errs[k] ? 'is-bad' : ''}`}>
      <span>{label} <i aria-hidden="true">*</i></span>
      <input type={type} value={v[k]} placeholder={ph} autoComplete={auto} required aria-invalid={tried && !!errs[k]} maxLength={k === 'email' ? 120 : 60}
        onChange={(e) => setV({ ...v, [k]: e.target.value })} {...extra} />
      {tried && errs[k] && <small role="alert">{errs[k]}</small>}
    </label>
  );
  return (
    <div className="tg-veil" role="dialog" aria-modal="true" aria-labelledby="tg-gate-h">
      <form className="tg-card tg-gate" noValidate onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (errs.first || errs.last || errs.email || errs.mobile) {
          const form = e.currentTarget;
          setTimeout(() => form.querySelector<HTMLInputElement>('.is-bad input')?.focus(), 0);   // the first field to fix
          return;
        }
        const clean = { first: v.first.trim(), last: v.last.trim(), email: v.email.trim(), mobile: v.mobile.trim() };
        try { localStorage.setItem(VISITOR_KEY, JSON.stringify(clean)); } catch { /* private mode */ }
        if (!trap) void sendLead(clean);
        onDone(clean);
      }}>
        <h2 id="tg-gate-h">Unlock the interactive experience</h2>
        <p className="tg-sub">No spam. We use your details to personalise this tour, and our team may get in touch about TripGalileo.</p>
        <div className="tg-row">
          {field('first', 'First Name', 'Type your answer…', 'text', 'given-name', { autoFocus: true })}
          {field('last', 'Last Name', 'Type your answer…', 'text', 'family-name')}
        </div>
        {field('email', 'Email', 'you@example.com', 'email', 'email')}
        {field('mobile', 'Mobile number', '+91 98765 43210', 'tel', 'tel', { inputMode: 'tel' })}
        <input className="tg-trap" tabIndex={-1} autoComplete="off" aria-hidden="true" value={trap} onChange={(e) => setTrap(e.target.value)} name="website" />
        <p className="tg-fine">Your information is safe with us. By clicking submit, you acknowledge your data will be processed according to our <a href="/privacy" target="_blank" rel="noopener">Privacy Policy</a>.</p>
        <button type="submit" className="tg-go">Submit</button>
      </form>
    </div>
  );
};

/* 3. Session over --------------------------------------------------------------------------------- */
const Expired: React.FC = () => (
  <div className="tg-veil" role="alertdialog" aria-modal="true" aria-labelledby="tg-exp-h">
    <div className="tg-card tg-expired">
      <span className="tg-exp-ic"><Link2Off size={22} /></span>
      <h2 id="tg-exp-h">Are you still there?</h2>
      <p className="tg-sub">The tour paused because nothing happened for 8 minutes. Start it again whenever you are ready.</p>
      <button type="button" className="tg-go" autoFocus onClick={() => window.location.reload()}><RotateCcw size={16} /> Restart the tour</button>
    </div>
  </div>
);

/* Anything unexpected: a calm message instead of a blank page */
class TourBoundary extends React.Component<{ children: React.ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  componentDidCatch(error: unknown) { console.error('[Product tour]', error); try { hannah()?.close?.(); } catch { /* ignore */ } }
  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <div className="tg-veil" role="alertdialog" aria-modal="true" aria-labelledby="tg-err-h">
        <div className="tg-card tg-expired">
          <span className="tg-exp-ic"><AlertTriangle size={22} /></span>
          <h2 id="tg-err-h">Something went wrong</h2>
          <p className="tg-sub">Sorry about that. Restarting the tour usually fixes it.</p>
          <button type="button" className="tg-go" onClick={() => window.location.reload()}><RotateCcw size={16} /> Restart the tour</button>
        </div>
      </div>
    );
  }
}

/* The page ---------------------------------------------------------------------------------------- */
type Phase = 'tour' | 'gate' | 'expired';

const Tour: React.FC<{ question?: string }> = ({ question }) => {
  usePageTitle('TripGalileo · Interactive product tour');
  const [phase, setPhase] = useState<Phase>('tour');
  const visitor = useRef<Visitor | null>((() => { const v = savedVisitor(); return complete(v) ? v : null; })());
  const [scene, setScene] = useState<SceneKey>('overview');
  const [t, setT] = useState(0);
  const [demo, setDemo] = useState(false);
  const [prefill, setPrefill] = useState<DemoPrefill | null>(null);
  const run = useRef(0);          // bumps to cancel a running tour
  const step = useRef(-1);        // -1 intro … TOUR.length the end
  const sceneAt = useRef(performance.now());
  const used = useRef(0);         // ms of tour so far (time on a form does not count)
  const active = useRef(Date.now());   // the visitor's last mouse movement, touch, key press or scroll

  // the screen's clock: restarts with each new screen and stops at its end state
  const show = useCallback((s: SceneKey) => {
    setScene((cur) => {
      if (cur !== s) sceneAt.current = performance.now();
      return s;
    });
  }, []);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const k = Math.min(SCENE_MS, performance.now() - sceneAt.current);
      setT((prev) => (prev === k ? prev : k));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  // a sign-up the network lost last time goes to the CRM now
  useEffect(() => {
    const pending = readJson<Visitor>(PENDING_KEY);
    if (pending && complete({ ...EMPTY, ...pending } as Visitor)) void sendLead({ ...EMPTY, ...pending } as Visitor);
  }, []);

  // Hannah says `first` (to the visitor by name, if given), then walks the tour from `from`
  const tour = useCallback(async (from: number, first?: string, name?: string) => {
    const id = ++run.current;
    hannah()?.chips?.(CHIPS_PLAYING);
    if (first) {
      const ok = await say(first, name);
      if (id !== run.current) return;
      if (!ok) { run.current++; hannah()?.chips?.(CHIPS_PAUSED); return; }
      await wait(700);
    }
    for (let i = from; i <= TOUR.length; i++) {
      if (id !== run.current) return;
      step.current = i;
      if (i >= 0 && i < TOUR.length) show(TOUR[i].scene);
      const started = performance.now();
      const line = i < 0 ? INTRO : i < TOUR.length ? TOUR[i].line : OUTRO;
      const ok = await say(line, i < 0 ? name : undefined);
      if (id !== run.current) return;
      if (!ok) { run.current++; hannah()?.chips?.(CHIPS_PAUSED); return; }
      if (i === TOUR.length) break;
      await wait(Math.max(0, (i < 0 ? 3200 : STEP_MS) - (performance.now() - started)));
    }
    if (id === run.current) hannah()?.chips?.(CHIPS_PAUSED.slice(1));
  }, [show]);
  const resume = useCallback(() => { void tour(step.current >= TOUR.length ? 0 : Math.max(0, step.current)); }, [tour]);

  // 1. Hannah opens as the page does and leads the tour
  useEffect(() => {
    let off = false;
    let started = false;
    const w = window as unknown as { HANNAH_CONTEXT?: { page: string; name: string } };
    w.HANNAH_CONTEXT = { page: 'demo', name: visitor.current?.first || '' };
    const onReady = () => {
      if (started) return;
      started = true;
      if (question && hannah()?.ask) { hannah()?.chips?.(CHIPS_PAUSED); hannah()?.ask?.(question); }
      else void tour(-1, undefined, firstName(visitor.current));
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
      const v = visitor.current;
      setPrefill(v ? { name: `${v.first} ${v.last}`.trim(), email: v.email, phone: v.mobile, ...d } : d);
      setDemo(true);
    };
    const onClosed = () => navigate('/business');
    window.addEventListener('tg:hannah-ready', onReady);
    window.addEventListener('tg:hannah-asked', onAsked);
    window.addEventListener('tg:hannah-tour', resume);
    window.addEventListener('tg:hannah-show', onShow);
    window.addEventListener('tg:hannah-demo', onDemo);
    window.addEventListener('tg:hannah-closed', onClosed);
    let tries = 0;
    (function openHer() {
      if (off) return;
      const h = hannah();
      if (h?.open) h.open();
      else if (++tries > 120) onReady();        // her scripts did not load in 12 s: the tour runs without her
      else setTimeout(openHer, 100);            // her scripts load after the page
    })();
    return () => {
      off = true;
      run.current++;
      window.removeEventListener('tg:hannah-ready', onReady);
      window.removeEventListener('tg:hannah-asked', onAsked);
      window.removeEventListener('tg:hannah-tour', resume);
      window.removeEventListener('tg:hannah-show', onShow);
      window.removeEventListener('tg:hannah-demo', onDemo);
      window.removeEventListener('tg:hannah-closed', onClosed);
      hannah()?.close?.();
    };
  }, [question, tour, resume, show]);

  const pause = useCallback((next: Phase) => {
    run.current++;
    hannah()?.stop?.();
    setPhase(next);
  }, []);

  // the sign-up form after 40 seconds of tour (the clock stops while a form is open)
  useEffect(() => {
    if (phase !== 'tour' || demo || visitor.current) return;
    const since = performance.now();
    // not while the visitor is typing a question to Hannah: the form waits until they have sent it
    const typing = () => !!document.querySelector<HTMLInputElement>('.hn input')?.value.trim();
    let ask = 0;
    const gate = () => { if (typing()) ask = window.setTimeout(gate, 3000); else pause('gate'); };
    ask = window.setTimeout(gate, Math.max(0, GATE_MS - used.current));
    return () => {
      used.current += performance.now() - since;
      clearTimeout(ask);
    };
  }, [phase, demo, pause]);

  // the session ends only after 8 minutes without any activity (on the tour, a form or Hannah)
  useEffect(() => {
    if (phase === 'expired') return;
    const touch = () => { active.current = Date.now(); };
    touch();
    ACTIVITY.forEach((e) => window.addEventListener(e, touch, { capture: true, passive: true }));
    const check = window.setInterval(() => { if (Date.now() - active.current >= IDLE_MS) pause('expired'); }, 5000);
    return () => {
      ACTIVITY.forEach((e) => window.removeEventListener(e, touch, { capture: true }));
      clearInterval(check);
    };
  }, [phase, pause]);

  // behind a popup nothing can be reached with the keyboard or a screen reader
  useEffect(() => {
    const blocked = phase !== 'tour';
    document.querySelectorAll('.hn, .hd-portal').forEach((el) => {
      if (blocked) el.setAttribute('inert', ''); else el.removeAttribute('inert');
    });
  }, [phase]);

  const unlocked = (v: Visitor) => {
    visitor.current = v;
    const w = window as unknown as { HANNAH_CONTEXT?: { page: string; name: string } };
    w.HANNAH_CONTEXT = { page: 'demo', name: v.first };
    setPhase('tour');
    // she thanks them by name and picks up from the screen she was on
    const from = step.current >= TOUR.length ? TOUR.length : Math.max(0, step.current);
    void tour(from, THANKS, firstName(v));
  };

  useEffect(() => {
    document.documentElement.classList.add('hd-on');
    return () => {
      document.documentElement.classList.remove('hd-on');
      document.querySelectorAll('.hn').forEach((el) => el.removeAttribute('inert'));
    };
  }, []);

  return (
    <div className={`hd is-${phase}`}>
      <SceneFrame scene={scene} t={t} className="hd-portal" bare />
      {phase === 'gate' && <Gate onDone={unlocked} />}
      {phase === 'expired' && <Expired />}
      <BookDemo open={demo} onClose={() => setDemo(false)} prefill={prefill} />
    </div>
  );
};

export const HannahDemoPage: React.FC<{ question?: string }> = ({ question }) => (
  <TourBoundary><Tour question={question} /></TourBoundary>
);
