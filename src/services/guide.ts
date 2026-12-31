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
export interface GuideAnswer { reply: string; actions: GuideAction[]; steps: string[]; handoff: boolean; /** support call: the id of the ready answer that fits */ use?: string }
export interface GuidePage { path: string; title: string; signed_in: boolean; cart: number; flights_live: boolean; holidays?: string[]; /** Hannah's support call: her own short instructions and guide book */ support?: boolean; /** ids of her ready answers that came close */ near?: string[] }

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
    return { reply: String(j.reply || ''), actions: Array.isArray(j.actions) ? j.actions : [], steps: Array.isArray(j.steps) ? j.steps.map(String) : [], handoff: !!j.handoff, ...(typeof j.use === 'string' && j.use ? { use: j.use } : {}) };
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
/** the site's language codes where the speech service uses another one */
const SPEECH: Record<string, string> = { iw: 'he', jw: 'jv', tl: 'fil', no: 'nb', 'zh-CN': 'zh-CN', 'zh-TW': 'zh-TW' };
/** women's and men's voices, by the names Apple, Microsoft and Google give them */
const WOMAN = /\b(female|lekha|kiyara|vani|geeta|soumya|ananya|piya|heera|kalpana|swara|neerja|samantha|karen|moira|tessa|veena|m[oó]nica|paulina|marisol|isabela|soledad|sabina|helena|laura|elvira|dalia|am[eé]lie|audrey|aur[eé]lie|marie|hortense|julie|denise|anna|petra|helena|hedda|katja|alice|federica|emma|elsa|isabella|luciana|joana|catarina|fernanda|maria|heloisa|francisca|kyoko|o-ren|haruka|ayumi|nanami|yuna|heami|sunhi|ting-?ting|li-?mu|mei-?jia|sin-?ji|huihui|yaoyao|xiaoxiao|hanhan|tracy|milena|katya|irina|svetlana|zosia|ewa|paulina|zofia|yelda|laila|mariam|salma|zariyah|hoda|carmit|kanya|premwadee|linh|hoaimy|damayanti|gadis|ellen|claire|colette|fenna|alva|klara|hedvig|sofie|nora|pernille|sara|satu|noora|melina|athina|ioana|alina|zuzana|vlasta|m[aá]ria|t[uü]nde|noemi|lesya|polina|montse|joana|dilara|flo|sandy|shelley|grandma)\b/i;
const MAN = /\b(male|rishi|hemant|madhur|ravi|prabhat|jorge|juan|diego|pablo|raul|alvaro|carlos|enrique|thomas|nicolas|paul|henri|daniel|markus|yannick|viktor|stefan|conrad|luca|cosimo|rocco|giuseppe|felipe|joaquim|otoya|hattori|ichiro|keita|kangkang|yunyang|danny|yuri|pavel|dmitry|krzysztof|adam|marek|cem|tolga|maged|tarik|naayf|shakir|asaf|pattara|minsu|an|andika|xander|frank|maarten|oskar|bengt|henrik|magnus|jon|onni|nikos|stefanos|andrei|jakub|filip|szabolcs|ostap|alex|fred|aaron|arthur|gordon|eddy|reed|rocko|ralph|grandpa|albert|bahh|bells|boing|bubbles|cellos|jester|organ|trinoids|whisper|wobble|zarvox|superstar|good news|bad news)\b/i;

export const isMan = (name: string) => MAN.test(name) && !WOMAN.test(name);

/** the voices of this device; browsers load them a moment late */
const deviceVoices = () => new Promise<SpeechSynthesisVoice[]>((ok) => {
  const synth = window.speechSynthesis, now = synth.getVoices();
  if (now.length) return ok(now);
  const done = () => { window.clearTimeout(t); synth.removeEventListener?.('voiceschanged', done); ok(synth.getVoices()); };
  const t = window.setTimeout(done, 1500);
  synth.addEventListener?.('voiceschanged', done);
});
/** the best voice for a language: a woman's voice first, then a natural one; null when the device has none */
export async function voiceFor(lang: string): Promise<{ voice: SpeechSynthesisVoice | null; code: string; none: boolean }> {
  const code = SPEECH[lang] || lang || 'en';
  if (!canSpeak()) return { voice: null, code, none: true };
  const all = await deviceVoices(), low = (x: string) => x.toLowerCase().replace('_', '-'), base = low(code).split('-')[0];
  const good = (v: SpeechSynthesisVoice) => (WOMAN.test(v.name) ? 40 : MAN.test(v.name) ? -40 : 0) + (/natural|premium|enhanced|neural/i.test(v.name) ? 12 : /google/i.test(v.name) ? 10 : 0)
    + (low(v.lang) === low(code) ? 6 : 0) + (base === 'en' && /en-(in|gb)/.test(low(v.lang)) ? 8 : 0) + (v.default ? 1 : 0);
  const voice = all.filter((v) => low(v.lang).split('-')[0] === base).sort((a, b) => good(b) - good(a))[0] || null;
  return { voice, code: voice?.lang.replace('_', '-') || code, none: all.length > 0 && !voice };
}
/** call it in a tap: iPhones let a page speak later only when it has spoken in a tap once */
export function allowSpeech() {
  if (!canSpeak()) return;
  try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; window.speechSynthesis.speak(u); } catch { /* not needed there */ }
}

let speaking = 0;
/** reads a text aloud; onEnd(false) when this device could not */
export function speak(text: string, lang: string, onEnd?: (ok: boolean) => void) {
  if (!canSpeak()) { onEnd?.(false); return; }
  const synth = window.speechSynthesis, mine = ++speaking;
  synth.cancel();
  const clean = text.replace(/[*_#`>]/g, '').replace(/https?:\/\/\S+/g, '').replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 900);
  if (!clean) { onEnd?.(true); return; }
  // sentence by sentence: Chrome's online voices stop in the middle of a long text
  const parts = clean.replace(/([.!?؟।॥])\s+/g, '$1\n').replace(/([。！？])/g, '$1\n').split('\n').flatMap((p) => (p.length > 180 ? p.replace(/([,;،、，])\s*/g, '$1\n').split('\n') : [p])).map((p) => p.trim()).filter(Boolean);
  void voiceFor(lang).then(({ voice, code, none }) => {
    if (mine !== speaking) return;
    if (none) { onEnd?.(false); return; }
    let over = false;
    const end = (ok: boolean) => { if (!over && mine === speaking) { over = true; onEnd?.(ok); } };
    parts.forEach((p, i) => {
      const u = new SpeechSynthesisUtterance(p);
      if (voice) u.voice = voice;
      u.lang = code; u.rate = 1.02;
      if (i === parts.length - 1) u.onend = () => end(true);
      u.onerror = (e) => { if (e.error !== 'canceled' && e.error !== 'interrupted') end(false); };
      synth.speak(u);
    });
  });
}
export const stopSpeaking = () => { speaking++; if (canSpeak()) window.speechSynthesis.cancel(); };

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
