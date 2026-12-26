/**
 * Lexi's voice guide, the page side: what is on screen, the guide's answer (/api/guide.php),
 * carrying out its actions, speaking replies aloud and recording the visitor's voice.
 *
 * The guide only ever picks from a fixed list of actions: open a page, open sign-up or sign-in,
 * open a top menu, fill the home search, open the AI planner, point at (or press) a button on screen.
 * Pay, confirm, book, cancel and sign-out buttons are never pressed for the visitor: they are pointed at.
 */
import { apiUrl } from './apiBase';
import { navigate } from '../router';
import type { Tab, SearchPrefill } from '../components/explore/SuperSearch';
import { LANGUAGES } from '../data/languages';
import type { OpenAction } from './lexiTrips';

export type GuideAction =
  | { type: 'navigate'; to: string }
  | OpenAction
  | { type: 'signup' } | { type: 'signin' }
  | { type: 'menu'; menu: 'holidays' | 'india' | 'intl' | 'book' }
  | { type: 'search'; tab: Tab; from?: string; to?: string; toName?: string; city?: string; run?: boolean }
  | { type: 'plan'; request: string }
  | { type: 'highlight'; target: string } | { type: 'click'; target: string };
export interface GuideAnswer { reply: string; actions: GuideAction[]; steps: string[]; handoff: boolean }
export interface GuidePage { path: string; title: string; signed_in: boolean; cart: number; flights_live: boolean; holidays?: string[] }

/** same as setSearch() in SuperSearch, without loading the search code into every page */
const setSearch = (detail: SearchPrefill) => { window.dispatchEvent(new CustomEvent('tg:search-set', { detail })); };
const RISKY = /\b(pay|payment|confirm|book|reserve|cancel|delete|remove|sign ?out|log ?out|place order|checkout)\b/i;
const visible = (el: Element) => {
  const r = (el as HTMLElement).getBoundingClientRect();
  if (r.width < 4 || r.height < 4) return false;
  const s = getComputedStyle(el as HTMLElement);
  return s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05 && !(el as HTMLElement).closest('[aria-hidden="true"], .cdock');
};
const labelOf = (el: Element) => ((el as HTMLElement).getAttribute('aria-label') || (el as HTMLElement).innerText || (el as HTMLInputElement).placeholder || '').replace(/\s+/g, ' ').trim().slice(0, 50);

/** the buttons, links and fields the guide can point at on this screen */
export function screenTargets(): Array<{ id: string; label: string }> {
  const out: Array<{ id: string; label: string }> = [];
  const seen = new Set<string>();
  const add = (id: string, label: string) => { if (id && !seen.has(id) && out.length < 45) { seen.add(id); out.push({ id, label }); } };
  document.querySelectorAll('[data-guide]').forEach((el) => { if (visible(el) || el.closest('.nm-bar')) add((el as HTMLElement).dataset.guide || '', labelOf(el)); });
  const vh = window.innerHeight;
  document.querySelectorAll('main button, main a[href], main input, main select, header button, .ss button').forEach((el) => {
    if (!visible(el)) return;
    const r = el.getBoundingClientRect();
    if (r.bottom < -vh || r.top > vh * 2.5) return;   // near the visible part of the page
    const l = labelOf(el);
    if (l.length < 2 || l.length > 40) return;
    add(`btn:${l}`, '');
  });
  return out;
}

function findTarget(id: string): HTMLElement | null {
  const byData = [...document.querySelectorAll<HTMLElement>('[data-guide]')].filter((e) => e.dataset.guide === id);
  const shown = byData.find(visible) || byData[0];
  if (shown) return shown;
  if (!id.startsWith('btn:')) return null;
  const want = id.slice(4).toLowerCase();
  return [...document.querySelectorAll<HTMLElement>('main button, main a[href], main input, main select, header button, .ss button')]
    .find((e) => visible(e) && labelOf(e).toLowerCase() === want) || null;
}

/** a soft ring around the element, scrolled into view */
export function spotlight(el: HTMLElement) {
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  el.classList.remove('tg-guide-spot');
  void el.offsetWidth;
  el.classList.add('tg-guide-spot');
  window.setTimeout(() => el.classList.remove('tg-guide-spot'), 4200);
}

const wait = (ms: number) => new Promise((r) => window.setTimeout(r, ms));
const onHome = () => window.location.pathname === '/' || window.location.pathname === '/explore';

/** open a page; Hotels and Flights read their search only when they open, so on the same page they open afresh */
async function goTo(to: string) {
  if (window.location.pathname + window.location.search === to) return;
  const again = window.location.pathname === to.split('?')[0] && /^\/(hotels|flights)$/.test(window.location.pathname);
  navigate(to);
  if (again) window.dispatchEvent(new Event('tg:search-again'));
  await wait(700);
}

/** carry out the guide's actions, one after another */
export async function runActions(actions: GuideAction[], openSignIn: (start: 'signup' | 'otp') => void) {
  for (const a of actions) {
    if (a.type === 'navigate') {
      await goTo(a.to);
    } else if (a.type === 'open') {
      await goTo(await (await import('./lexiTrips')).openUrl(a));
    } else if (a.type === 'signup' || a.type === 'signin') {
      openSignIn(a.type === 'signup' ? 'signup' : 'otp');
      await wait(400);
    } else if (a.type === 'menu') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      window.dispatchEvent(new CustomEvent('tg:guide-menu', { detail: a.menu }));
      await wait(500);
    } else if (a.type === 'search') {
      if (!onHome()) { navigate('/'); await wait(900); }
      setSearch({ tab: a.tab, from: a.from, to: a.to, toName: a.toName, city: a.city });
      await wait(450);
      const panel = document.getElementById('live-transit-engine');
      panel?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const go = document.querySelector<HTMLElement>('[data-guide="search-go"]');
      if (go && a.run) { await wait(500); go.click(); } else if (go) spotlight(go);
      await wait(400);
    } else if (a.type === 'plan') {
      const to = `/make-your-own-package?ask=${encodeURIComponent(a.request.slice(0, 600))}`;
      if (window.location.pathname === '/make-your-own-package') window.dispatchEvent(new CustomEvent('tg:planner-ask', { detail: a.request }));
      else navigate(to);
      await wait(700);
    } else if (a.type === 'highlight' || a.type === 'click') {
      const el = findTarget(a.target);
      if (!el) continue;
      if (a.type === 'click' && !RISKY.test(`${a.target} ${labelOf(el)}`)) { el.scrollIntoView({ block: 'center' }); await wait(250); el.click(); await wait(500); }
      else spotlight(el);
    }
  }
}

/** ask the guide; null when it is unavailable (the chat then uses Lexi's trained bot) */
/** Ask Lexi: what the visitor selected on the page and the text around it (optional; the guide then explains it in context) */
export interface GuideAsk { selection: string; context: string; heading: string }

export async function askGuide(message: string, history: Array<{ role: string; content: string }>, page: GuidePage, language: string, ask?: GuideAsk | null): Promise<GuideAnswer | null> {
  try {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 28000);
    const r = await fetch(apiUrl('/api/guide.php'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: message.slice(0, 600), history, page: { ...page, targets: screenTargets() }, language, ...(ask ? { ask } : {}) }),
      signal: ctrl.signal
    });
    window.clearTimeout(timer);
    if (!r.ok) return null;
    const j = await r.json();
    if (!j || typeof j !== 'object') return null;
    return { reply: String(j.reply || ''), actions: Array.isArray(j.actions) ? j.actions : [], steps: Array.isArray(j.steps) ? j.steps.map(String) : [], handoff: !!j.handoff };
  } catch { return null; }
}

/* ───── speaking ───── */
export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window;
/** language code for a name the speech service gives ("hindi") or the site language code ("hi") */
export const langCode = (nameOrCode: string) => {
  const s = (nameOrCode || '').trim().toLowerCase();
  if (!s) return 'en';
  const hit = LANGUAGES.find(([c, n]) => c.toLowerCase() === s || n.toLowerCase() === s);
  return hit ? hit[0] : 'en';
};
export function speak(text: string, lang: string, onEnd?: () => void) {
  if (!canSpeak()) { onEnd?.(); return; }
  const synth = window.speechSynthesis;
  synth.cancel();
  const clean = text.replace(/[*_#`>]/g, '').replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim();
  if (!clean) { onEnd?.(); return; }
  const u = new SpeechSynthesisUtterance(clean.slice(0, 900));
  const code = lang || 'en';
  const voices = synth.getVoices();
  const base = code.split('-')[0].toLowerCase();
  const pick = voices.filter((v) => v.lang.toLowerCase().startsWith(base));
  const v = (base === 'en' ? pick.find((x) => /en-(IN|GB)/i.test(x.lang) && /female|samantha|veena|google/i.test(x.name)) : null) || pick.find((x) => /google|natural|premium|enhanced/i.test(x.name)) || pick[0];
  if (v) u.voice = v;
  u.lang = v?.lang || code;
  u.rate = 1.02;
  u.onend = () => onEnd?.();
  u.onerror = () => onEnd?.();
  synth.speak(u);
}
export const stopSpeaking = () => { if (canSpeak()) window.speechSynthesis.cancel(); };

/* ───── listening: record, then /api/voice.php turns it into text (any language) ───── */
export interface Recording { stop: () => void }
export async function record(onText: (text: string, language: string) => void, onError: (msg: string) => void, onBusy: () => void): Promise<Recording | null> {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { onError('Voice is not supported in this browser. Please type instead.'); return null; }
  let stream: MediaStream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { onError('Please allow the microphone to talk to Lexi, or type instead.'); return null; }
  const type = ['audio/webm', 'audio/mp4', 'audio/ogg'].find((t) => MediaRecorder.isTypeSupported(t)) || '';
  const r = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
  const parts: Blob[] = [];
  r.ondataavailable = (ev) => { if (ev.data.size) parts.push(ev.data); };
  r.onstop = async () => {
    stream.getTracks().forEach((t) => t.stop());
    const blob = new Blob(parts, { type: (r.mimeType || 'audio/webm').split(';')[0] });
    onBusy();
    try {
      const res = await fetch(apiUrl('/api/voice.php'), { method: 'POST', headers: { 'Content-Type': blob.type }, body: blob });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.text) throw new Error(j.error === 'no_speech' || j.error === 'too_short' ? 'I could not hear anything. Tap the mic and speak a little longer.' : 'I could not understand that. Please try again or type it.');
      onText(String(j.text), String(j.language || ''));
    } catch (e) { onError((e as Error).message); }
  };
  r.start();
  const cap = window.setTimeout(() => { if (r.state === 'recording') r.stop(); }, 30000);
  return { stop: () => { window.clearTimeout(cap); if (r.state === 'recording') r.stop(); } };
}
