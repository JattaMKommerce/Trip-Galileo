import React, { useCallback, useEffect, useRef, useState } from 'react';
import { supportMail } from '../../services/supportEmail';
import { startRing, stopRing } from '../../services/ringtone';
import { ArrowUpRight, Check, Headphones, LifeBuoy, List, Maximize2, Mic, MicOff, Minimize2, Minus, PhoneOff, Send, Sparkles, Video, Volume2, VolumeX, X } from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { navigate } from '../../router';
import { askGuide, runActions } from '../../services/guide';
import { canHear, codeOfLetters, hearCaller, hush, sayIn, sayLine, sayWoman, type Heard, type Listening, tappedVideo } from '../../services/supportVoice';
import { sayOf } from '../../services/hotelPrices';
import { goWanted, leaves, wanted } from '../../services/openTalk';
import { SHOW, useTalkHere, type TalkButton, type TalkReply } from '../../services/pageTalk';
import { submitLead } from '../../services/leads';
import { sendChatLog } from '../../services/chatLog';
import { apiUrl } from '../../services/apiBase';
import { chosenLanguage, languageName, setLanguage, useLanguage } from '../../utils/language';
import { supportBrain, type SupportData, type SupportItem } from '../../services/supportBrain';
import { generateWhatsAppLink } from '../../utils/whatsapp';
import '../../styles/support-call.css';

/**
 * Video call support: Hannah on video, answering customers' questions from sign-up to payment.
 *
 * Her answers are ready-made clips (scripts/hannah/support), so any number of customers can call at once.
 *   known question   → her clip, the words beside her, and a button to the right page
 *   a page by name   → it opens, already searched ("hotels in Goa", "flights from Bangalore to Delhi": services/openTalk.ts)
 *   not sure         → up to three questions to choose from
 *   a hotel, flights or a tour is open → questions about it from its live data (services/pageTalk.ts), said by the
 *                      device's woman's voice over her picture, because no clip can know today's price
 *   something else   → the AI guide answers in writing (it has a daily limit); if it cannot, she offers the team
 *   not solved       → what happened + booking reference + mobile number go to the CRM as a support request
 * A sentence with no clip yet, or any language but English, is shown in writing; in other languages the
 * device reads it aloud when it has that voice. Opened with window event 'tg:support-call'.
 */
const BASE = '/hannah-ai/';
/** raised by scripts/hannah/support/install.py when new clips are installed */
const CLIPS = '8';
/** languages whose answers are written and checked by us (support-<code>.json, scripts/hannah/languages/make_words.py); the page translator does the others */
const WRITTEN = new Set(['hi']);
/** it rings this long before she picks up */
const RING_MS = 6500;
/** other languages: an audio call, read by the device's voice (her videos are in English) */
const AUDIO_HELLO = 'Hello! This is TripGalileo audio support. How can I help you?';
/** where the caller moved the window (distance from the right and bottom edges), remembered like Lexi's spot */
const POS = 'tg.hannah.pos';
interface Spot { r: number; b: number }
export const SUPPORT_CALL_EVENT = 'tg:support-call';

interface Player {
  ready: Promise<boolean>; has(s: string): boolean; preload(s: string): void; cancel(): void; destroy(): void; setMuted(m: boolean): void; unblock(): boolean;
  speak(s: string, cb?: { onStart?: () => void; onEnd?: (ok: boolean) => void; onBlocked?: () => void }): Promise<boolean>;
}
type Win = Window & { NexoraHannahVideo?: (el: HTMLElement, o: Record<string, unknown>) => Player };
const win = window as unknown as Win;
interface Line { who: 'user' | 'bot'; text: string; own?: boolean; item?: SupportItem; options?: SupportItem[]; help?: boolean; done?: boolean; page?: { key: string; card?: TalkReply['card']; go?: TalkButton }; /** a new sentence she says with the device's voice */ aloud?: boolean; at: string }
type Stage = null | 'issue' | 'ref' | 'phone';

let files: Promise<SupportData> | null = null;
const load = () => (files ??= Promise.all([
  fetch(`${BASE}support.json?v=${CLIPS}`).then((r) => { if (!r.ok) throw new Error('support.json'); return r.json() as Promise<SupportData>; }),
  win.NexoraHannahVideo ? null : new Promise<void>((ok, no) => { const s = document.createElement('script'); s.src = `${BASE}hannah-video.js?v=4`; s.onload = () => ok(); s.onerror = () => no(new Error('hannah-video.js')); document.head.appendChild(s); })
]).then(([d]) => d).catch((e) => { files = null; throw e; }));

/** questions a first-time caller sees */
const FIRST = ['find-booking', 'otp-missing', 'cancel', 'refund-time', 'how-to-pay', 'human'];
/** she opens these, already searched */
const OPEN_FIRST = ['Show me hotels in Goa', 'Flights from Mumbai to Delhi', 'Maldives packages', 'Open my bookings'];
/** the short name of an answer, for its button */
const ask = (i: SupportItem) => { const q = i.q[0]; return q.charAt(0).toUpperCase() + q.slice(1).replace(/\bi\b/g, 'I').replace(/\b(otp|pnr|gst|crm|ai|id)\b/g, (x) => x.toUpperCase()).replace('tripgalileo', 'TripGalileo') + (/^(how|what|where|when|why|who|is|are|can|do|does|will)\b/.test(q) ? '?' : ''); };
/** these need our team's hands: she asks for the details straight away, or offers to send them */
const TEAM_NOW = new Set(['human', 'complaint', 'no-reply']);
const TEAM_OFFER = new Set(['booking-not-showing', 'signin-trouble', 'invoice', 'flight-names', 'flight-change', 'left-in-cab', 'visa-status', 'pay-link', 'pay-failed', 'charged-twice', 'pay-proof', 'change-dates', 'change-travellers', 'refund-howto', 'refund-less', 'emergency-cancel', 'site-problem', 'hotel-problem', 'driver-late', 'trip-problem', 'cab-extra', 'coupon-fail', 'biz-crm-login']);
const TALK: [RegExp, string][] = [
  [/^(hi+|hello|hey|hii+|good (morning|afternoon|evening)|namaste|hi hannah|hello hannah|hey hannah|hi there|hello there)$/, 'hi'],
  [/^(hi |hello |hey )?(hannah )?(how are you|how are you doing|how r u|how do you do|whats up|how is it going)( today| hannah)?$/, 'how-are-you'],
  [/^(you are|youre|ur|u are) (so |very |really )?(nice|great|good|sweet|kind|lovely|amazing|awesome|beautiful|cute|the best|helpful)( hannah)?$|^(nice to meet you|good job|well done|i love you|love you)( hannah)?$/, 'kind'],
  [/^(thanks?|thank you|thank you so much|thx|ty|great|perfect|awesome|ok thanks|okay thank you|solved|it worked|that worked)\b/, 'thanks'],
  [/^(bye|goodbye|good bye|see you|end call|that is all|thats all|nothing else)\b/, 'bye'],
  [/\b(are you (an? )?(ai|robot|bot|real|human|machine|person))\b/, 'are-you-ai']
];
const YES = /^(yes|yeah|yep|yup|ya|sure|ok|okay|please|yes please|haan|ha|do it|send it)\b/, NO = /^(no|nope|nah|none|dont have|do not have|i dont have|not now|skip|nahi)\b/;
const plain = (s: string) => s.toLowerCase().replace(/['’]/g, '').replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim();
/** the same in other languages, as the whole answer */
const YES_ELSE = /^(हाँ|हां|हा|जी|जी हाँ|s[ií]|oui|sim|ja|da|да|evet|tak|نعم|ہاں|はい|是|好|네|예|ஆம்|అవును|ಹೌದು|അതെ|হ্যাঁ|હા|होय|ਹਾਂ|ya|có|ใช่)[\s.!।]*$/i, NO_ELSE = /^(नहीं|नही|ना|non|n[aã]o|nein|nee|нет|hay[ıi]r|nie|لا|نہیں|いいえ|不|没有|아니요|இல்லை|లేదు|ಇಲ್ಲ|ഇല്ല|না|ના|नाही|ਨਹੀਂ|tidak|kh[oô]ng|ไม่)[\s.!।]*$/i;
const isYes = (s: string) => YES.test(plain(s)) || YES_ELSE.test(s.trim()), isNo = (s: string) => NO.test(plain(s)) || NO_ELSE.test(s.trim());
const phoneOf = (s: string) => { const t = s.replace(/[\s().-]/g, '').match(/\+?\d{7,15}/)?.[0] || ''; return /^(\+?91|0)?[6-9]\d{9}$/.test(t) ? t.slice(-10) : /^\+\d{8,15}$/.test(t) ? t : ''; };
/** a booking reference inside a sentence: letters followed by at least three digits, as in TG-2026-0012 */
const refOf = (s: string) => s.match(/\b[a-z]{2,8}[-\s]?\d[\d-]{2,}\b/i)?.[0] || '';
const now = () => new Date().toISOString();

export const SupportCall: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { client, tenant, openSignIn } = useSite();
  const [data, setData] = useState<SupportData | null>(null);
  const [failed, setFailed] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  const [input, setInput] = useState('');
  const [state, setState] = useState<'ringing' | 'ready' | 'talking' | 'listening' | 'thinking'>('ringing');
  const [muted, setMuted] = useState(false);
  const [mini, setMini] = useState(false);
  const [full, setFull] = useState(false);
  const [topics, setTopics] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [note, setNote] = useState('');
  const [secs, setSecs] = useState(0);
  const video = useRef<HTMLDivElement>(null), log = useRef<HTMLDivElement>(null), field = useRef<HTMLInputElement>(null);
  const player = useRef<Player | null>(null), brain = useRef<ReturnType<typeof supportBrain> | null>(null);
  const stage = useRef<Stage>(null), offer = useRef(false), issue = useRef(''), about = useRef(''), refNo = useRef(''), dead = useRef(false), mutedNow = useRef(false);
  const all = useRef<Line[]>([]), sent = useRef(0), call = useRef(`support-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`), part = useRef(1);
  const language = useLanguage();
  const [videoAnyway, setVideoAnyway] = useState(false);   // another language, but the customer asked for Hannah in English
  const english = language === 'en' || videoAnyway;
  const [written, setWritten] = useState<Record<string, string>>({});
  useEffect(() => {
    let left = false;
    setWritten({});
    if (!english && WRITTEN.has(language)) void fetch(`${BASE}support-${language}.json?v=${CLIPS}`).then((r) => (r.ok ? r.json() : {})).then((w) => { if (!left) setWritten(w); }).catch(() => { /* the page translator then */ });
    return () => { left = true; };
  }, [english, language]);
  /** our own words for it, which the page translator must leave alone */
  const T = (en: string) => (written[en] ? <span key={en} className="notranslate" translate="no">{written[en]}</span> : en);
  const [live, setLive] = useState(false);                 // she has picked up
  const [audio, setAudio] = useState(false);               // the audio call has taken over
  const [noVoice, setNoVoice] = useState(false);
  const [own, setOwn] = useState(false);                   // she says a new sentence, over her picture
  const page = useTalkHere(), pageNow = useRef(page), before = useRef(''); pageNow.current = page;
  useEffect(() => { before.current = ''; }, [page?.key]);

  // hold her picture and move: the window follows. A press that hardly moves is still a tap. The CSS keeps it on screen.
  const [spot, setSpot] = useState<Spot | null>(() => {
    try { const p = JSON.parse(localStorage.getItem(POS) || 'null') as Spot | null; return p && Number.isFinite(p.r) && Number.isFinite(p.b) ? p : null; } catch { return null; }
  });
  const box = useRef<HTMLElement>(null), dragged = useRef(false);
  const drag = useRef<{ id: number; x: number; y: number; r: number; b: number; w: number; h: number; to: Spot | null; off: () => void } | null>(null);
  useEffect(() => () => drag.current?.off(), []);
  const dragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    dragged.current = false;
    if (e.button !== 0 || drag.current || (!mini && (full || window.innerWidth <= 760 || (e.target as HTMLElement).closest('button')))) return;
    const q = box.current!.getBoundingClientRect(), root = document.documentElement;
    const off = () => { window.removeEventListener('pointermove', dragMove); window.removeEventListener('pointerup', dragEnd); window.removeEventListener('pointercancel', dragEnd); };
    window.addEventListener('pointermove', dragMove); window.addEventListener('pointerup', dragEnd); window.addEventListener('pointercancel', dragEnd);
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, r: root.clientWidth - q.right, b: window.innerHeight - q.bottom, w: q.width, h: q.height, to: null, off };
  };
  // the whole window is watched while the button is down: a quick pull leaves her picture before it has caught up
  const dragMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.to && Math.hypot(dx, dy) < 6) return;
    const keep = (v: number, room: number) => Math.round(Math.max(8, Math.min(v, room - 8)));
    d.to = { r: keep(d.r - dx, document.documentElement.clientWidth - d.w), b: keep(d.b - dy, window.innerHeight - d.h) };
    setSpot(d.to);
  };
  const dragEnd = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null; d.off();
    if (!d.to) return;
    dragged.current = true;   // the click that follows the drag at once is not a tap
    window.setTimeout(() => { dragged.current = false; }, 60);
    try { localStorage.setItem(POS, JSON.stringify(d.to)); } catch { /* private mode */ }
  };

  const add = useCallback((l: Omit<Line, 'at'>) => { all.current = [...all.current, { ...l, at: now() }]; setLines(all.current); }, []);

  /** she says a line: her clip when there is one, else in writing (read by the device in other languages) */
  const say = useCallback((text: string, extra: Partial<Line> = {}) => {
    if (dead.current) return;
    add({ who: 'bot', text, ...extra });
    const p = player.current;
    hush();
    if (english && p?.has(text)) {
      setOwn(false); setState('talking');
      void p.speak(text, { onBlocked: () => setBlocked(true), onEnd: () => { if (!dead.current) setState((s) => (s === 'talking' ? 'ready' : s)); } });
      return;
    }
    p?.cancel();
    setState('ready'); setOwn(false);
    if (english && (extra.page || extra.aloud) && !mutedNow.current) {
      const count = all.current.length;
      setOwn(true); setState('talking');
      void sayWoman(text, sayOf(text) === 'en' ? 'en' : 'hi').then(() => { if (!dead.current && all.current.length === count) { setOwn(false); setState((s) => (s === 'talking' ? 'ready' : s)); } });
      return;
    }
    if (english || mutedNow.current) return;
    // the page translator rewrites the words on screen a moment later: read those
    const since = Date.now(), count = all.current.length;
    const read = () => {
      if (dead.current || mutedNow.current || all.current.length !== count) return;
      const el = [...(log.current?.querySelectorAll<HTMLElement>('.sc-line.is-bot .sc-words') || [])].pop(), words = el?.innerText || '';
      if (words.trim() === text.trim() && /^[\x20-\x7e’]*$/.test(text) && Date.now() - since < 6000) { window.setTimeout(read, 200); return; }
      if (!words) return;
      setState((s) => (s === 'ready' ? 'talking' : s));
      // still English after a while: the translator is not there, so it is read in English
      const lang = words.trim() === text.trim() && /^[\x20-\x7e’]*$/.test(text) ? 'en' : chosenLanguage();
      void sayIn(words, lang).then((ok) => { if (dead.current || all.current.length !== count) return; setNoVoice(!ok); setState((s) => (s === 'talking' ? 'ready' : s)); });
    };
    // her own recording of this line first; anything else is read from the screen
    const gone = () => dead.current || all.current.length !== count;
    void sayLine(text, chosenLanguage(), () => setState((s) => (s === 'ready' ? 'talking' : s))).then((ok) => {
      if (gone()) return;
      if (!ok) { window.setTimeout(read, 250); return; }
      setNoVoice(false); setState((s) => (s === 'talking' ? 'ready' : s));
    });
  }, [add, english]);

  const flush = useCallback(() => {
    const fresh = all.current.slice(sent.current);
    if (!fresh.some((l) => l.who === 'user')) return;
    sent.current = all.current.length;
    sendChatLog(apiUrl('/api/chat-log.php'), { bot: 'hannah', id: call.current, part: part.current++, page: `${window.location.pathname} (video support)`,
      lead: client ? { name: String(client.display_name || client.name || '') || undefined, phone: String(client.mobile || '') || undefined, email: client.email ? String(client.email) : undefined } : undefined,
      turns: fresh.map((l) => ({ who: l.who, text: l.text, at: l.at })) });
  }, [client]);
  const flushNow = useRef(flush); flushNow.current = flush;

  // the call starts
  useEffect(() => {
    dead.current = false;
    let p: Player | null = null, gone = false;
    // it rings first; she appears once her videos are here too
    const rung = new Promise<void>((ok) => { window.setTimeout(ok, RING_MS); });
    startRing();
    load().then((d) => {
      if (gone || !video.current || !win.NexoraHannahVideo) return;
      brain.current = supportBrain(d);
      setData(d);
      p = win.NexoraHannahVideo(video.current, { talk: tappedVideo() || undefined, base: `${BASE}video/`, version: `5s${CLIPS}`, manifestUrl: `${BASE}video/manifest.json?v=5s${CLIPS}`, poster: `${BASE}video/poster.jpg?v=5` });
      player.current = p;
      void p.ready.then(() => { if (!gone) p!.preload([d.say.welcome, d.say.hello].find((x) => p!.has(x)) || ''); return rung; }).then(() => {
        if (gone) return;
        stopRing(true); setSecs(0); setState('ready'); setLive(true);
      });
    }).catch(() => { if (!gone) { stopRing(); setFailed(true); setState('ready'); } });
    const hidden = () => { if (document.visibilityState === 'hidden') flushNow.current(); };
    document.addEventListener('visibilitychange', hidden);
    const t = window.setInterval(() => setSecs((s) => s + 1), 1000);
    return () => { gone = dead.current = true; stopRing(); flushNow.current(); window.clearInterval(t); document.removeEventListener('visibilitychange', hidden); ears.current?.cancel(); hush(); p?.destroy(); player.current = null; if (video.current) video.current.innerHTML = ''; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // she picks up, or the language changes during the call: English is Hannah on video, any other language goes on as an audio call
  const sayNow = useRef(say); sayNow.current = say;
  useEffect(() => {
    if (!live || !data) return;
    const p = player.current;
    if (quiet.current) { quiet.current = false; setAudio(!english); setNoVoice(false); if (!english) { hush(); p?.cancel(); setBlocked(false); } return; }
    if (english) {
      setAudio(false); setNoVoice(false);
      sayNow.current(all.current.length ? data.say.more : [data.say.welcome, data.say.hello].find((x) => p?.has(x)) || data.say.welcome);
      return;
    }
    let left = false;
    const over = () => { if (left || dead.current) return; left = true; window.clearTimeout(t); player.current?.cancel(); setBlocked(false); setAudio(true); sayNow.current(AUDIO_HELLO); };
    const own = !!p?.has(data.say.handover), t = window.setTimeout(over, own ? 9000 : 4200);
    hush(); p?.cancel();
    add({ who: 'bot', text: data.say.handover });
    if (own) { setState('talking'); void p!.speak(data.say.handover, { onBlocked: () => { /* shown in writing */ }, onEnd: () => window.setTimeout(over, 500) }); }
    return () => { left = true; window.clearTimeout(t); };
  }, [live, english, data, add]);
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight, behavior: 'smooth' }); }, [lines, state, topics]);
  useEffect(() => { mutedNow.current = muted; player.current?.setMuted(muted); if (muted) hush(); }, [muted]);

  const finish = useCallback(() => { ears.current?.cancel(); onClose(); }, [onClose]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.modal-backdrop')) { if (topics) setTopics(false); else if (full) setFull(false); else setMini(true); } };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [topics, full]);

  /* ---- a request for our team: what happened, booking reference, mobile number ---- */
  const toTeam = useCallback(() => {
    if (!data) return;
    offer.current = false;
    if (!issue.current) { stage.current = 'issue'; return say(data.say['ask-issue']); }
    stage.current = 'ref';
    say(data.say['ask-ref']);
  }, [data, say]);

  const send = useCallback(async (mobile: string) => {
    if (!data) return;
    stage.current = null;
    setState('thinking');
    const talk = all.current.slice(-24).map((l) => `${l.who === 'user' ? 'Customer' : 'Hannah'}: ${l.text}`).join('\n');
    try {
      await submitLead({ source: 'contact', name: String(client?.display_name || client?.name || '').trim() || 'Website customer', mobile, email: client?.email ? String(client.email) : undefined,
        notes: `SUPPORT REQUEST from the video call with Hannah\nProblem: ${issue.current}\nAbout: ${about.current || 'not known'}\nBooking reference: ${refNo.current || 'not given'}\nPage: ${window.location.pathname}\n\nThe call:\n${talk}`.slice(0, 6000) });
      sent.current = all.current.length;   // the whole call is in the request already
      say(data.say.sent, { done: true });
    } catch { say(data.say['send-fail'], { done: true }); }
    issue.current = ''; refNo.current = '';
  }, [client, data, say]);

  const answer = useCallback((item: SupportItem) => {
    about.current = item.q[0];
    stage.current = TEAM_NOW.has(item.id) ? 'issue' : null;
    offer.current = false;
    say(item.answer, { item, help: true });
  }, [say]);

  /** the language the caller speaks or types: the call goes on in it */
  const quiet = useRef(false), audioNow = useRef(false); audioNow.current = !english;
  const follow = (code: string): boolean => {
    const now = english ? 'en' : chosenLanguage();
    if (!code || code === now) return false;
    quiet.current = (code === 'en') !== english;   // the question comes first, no new greeting
    if (code === 'en') setVideoAnyway(true); else { setVideoAnyway(false); setLanguage(code); }
    return true;
  };
  const signIn = useRef<(start: 'signup' | 'otp') => void>(() => undefined); signIn.current = (start) => openSignIn(undefined, start);
  const heard = useCallback(async (words: string, english = '') => {
    const text = words.trim().slice(0, 400), b = brain.current;
    if (!text || !b || !data) return;
    setTopics(false); setNote('');
    add({ who: 'user', text, own: true });
    const meant = english.trim().slice(0, 400) || text;   // what was said, in English when it was spoken in another language
    const t = plain(meant), few = t.split(' ').length;
    const found = b.understand(meant);

    // signed in: we have the number already
    const askPhone = () => { const own = phoneOf(String(client?.mobile || '')); if (own) return void send(own); stage.current = 'phone'; say(data.say['ask-phone']); };

    if (stage.current === 'phone') {
      const n = phoneOf(meant);
      if (n) return void send(n);
      if ((isNo(text) || isNo(meant))) { stage.current = null; return say(data.say.more); }
      if (/\d/.test(t) || !found.item) return say(data.say['bad-phone']);
    } else if (stage.current === 'ref') {
      if (!found.item || /\d/.test(t) || (isNo(text) || isNo(meant))) {
        refNo.current = (isNo(text) || isNo(meant)) ? '' : (refOf(meant) || meant).slice(0, 80);
        return askPhone();
      }
    } else if (stage.current === 'issue') {
      const code = refOf(meant), more = plain(code ? meant.replace(code, '') : meant).split(' ').filter(Boolean);
      if (code) refNo.current = code;
      // only the reference so far: what happened is still missing
      if (code && more.length < 3) return say(data.say['ask-issue']);
      issue.current = meant === text ? text : `${meant} (said: ${text})`;
      return refNo.current ? askPhone() : (stage.current = 'ref', say(data.say['ask-ref']));
    }
    stage.current = null;

    if (offer.current && few <= 4) {
      if ((isYes(text) || isYes(meant))) return toTeam();
      if ((isNo(text) || isNo(meant))) { offer.current = false; return say(data.say.more); }
    }
    // a greeting without its own clip yet: the nearest one she can say aloud
    const near: Record<string, string> = { hi: data.say.hello, 'how-are-you': "I'm doing very well, thank you! How can I help you today?", kind: data.say.thanks };
    const spoken = (k: string) => (!audioNow.current && near[k] && !player.current?.has(data.say[k]) ? near[k] : data.say[k]);
    const talk = few <= 6 ? TALK.find(([re]) => re.test(t)) : undefined;
    if (talk) { say(spoken(talk[1])); if (talk[1] === 'bye') window.setTimeout(() => { if (!dead.current) finish(); }, 5500); return; }
    if (few <= 3 && (isNo(text) || isNo(meant))) return say(data.say.more);
    issue.current = meant === text ? text : `${meant} (said: ${text})`;
    // about the hotel, flights or tour on the page: from its own live data
    const h = pageNow.current, fits = h ? h.fits(meant) : 'no';
    // another page, by name: it opens while she says so; on a phone the call makes room for it
    const w = wanted(meant);
    if (leaves(w, fits)) {
      issue.current = ''; before.current = '';
      say(w.say, { aloud: true });
      setFull(false); if (window.innerWidth <= 760) setMini(true);
      return void goWanted(w, signIn.current);
    }
    if (h && (fits === 'yes' || (fits === 'maybe' && !found.item && !found.options.length))) {
      setState('thinking');
      const got: TalkReply[] = [], small = window.innerWidth <= 760;
      await h.ask(meant, before.current, (r) => got.push(r), () => { /* she is thinking already */ });
      if (dead.current) return;
      before.current = meant;
      const team = got.some((r) => r.team);
      if (got.some((r) => !r.team) || fits === 'yes') {
        const go = got.find((r) => r.go)?.go;
        about.current = h.record;
        offer.current = team;
        // the page moves along while she talks; on a phone the call covers it, so there it takes a tap
        if (go?.auto && !small && !full) go.run();
        if (got.some((r) => r.went)) { setFull(false); if (small) setMini(true); }
        return say(got.map((r) => r.text).join(' '), { help: team || undefined, page: { key: h.key, go, card: got.find((r) => r.card)?.card } });
      }
    }
    /** she says a ready answer; "open", "show me": its page opens at once too */
    const ready = (item: SupportItem) => {
      answer(item);
      if (item.page && SHOW.test(meant)) { setFull(false); if (window.innerWidth <= 760) setMini(true); navigate(item.page); }
    };
    // only when every word was understood and it clearly fits: the AI reads the rest and may still pick a ready answer
    if (found.item && ((found.whole && found.score >= 0.82) || found.score >= 1)) return ready(found.item);
    // not surely one of her answers: the AI with her guide book; the closest answers are offered only when it cannot
    setState('thinking');
    const g = await askGuide(meant, all.current.slice(-6).map((l) => ({ role: l.who === 'user' ? 'user' : 'assistant', content: l.text })), { path: window.location.pathname, title: 'Customer support', signed_in: !!client, cart: 0, flights_live: true, support: true, near: found.options.map((o) => o.id) }, audioNow.current ? languageName() : 'English');
    if (dead.current) return;
    const picked = g?.use ? b.byId(g.use) : null;
    if (picked) return ready(picked);
    if (g?.reply && !g.handoff) {
      const to = g.actions.find((a) => a.type === 'navigate');
      if (g.actions.length) { setFull(false); if (window.innerWidth <= 760) setMini(true); void runActions(g.actions, signIn.current); }
      return say(g.reply, { help: true, aloud: true, item: to && to.type === 'navigate' ? { id: 'ai', answer: g.reply, page: to.to, q: [text] } : undefined });
    }
    // no AI just now: her best match only when she understood every word, the closest ones when they are close; never a guess
    if (!g && found.item && found.whole) return ready(found.item);
    if (!g && found.options.length && (found.whole || found.score >= 0.6)) return say(data.say.pick, { options: found.options });
    offer.current = true;
    say(data.say.cannot, { help: true });
  }, [add, answer, client, data, finish, full, say, send, toTeam]);

  /* ---- listening ---- */
  const heardNow = useRef(heard); heardNow.current = heard;
  const ears = useRef<Listening | null>(null);
  /** a question, in any language: first follow the language, then answer (once the call has changed over) */
  const take = (h: Heard) => {
    const long = h.text.trim().length >= 8 || !!codeOfLetters(h.text);   // "ok" sounds the same everywhere
    const changed = long && follow(codeOfLetters(h.text) === h.language ? h.language : h.language || codeOfLetters(h.text));
    if (changed) window.setTimeout(() => { if (!dead.current) void heardNow.current(h.text, h.english); }, 120);
    else void heard(h.text, h.english);
  };
  const listen = () => {
    if (state === 'listening') { ears.current?.stop(); return; }
    if (!canHear()) { setNote('This browser cannot listen. Please type your question.'); field.current?.focus(); return; }
    player.current?.cancel(); hush(); setNote(''); setState('listening');
    void hearCaller({
      ready: () => { /* the button already shows it */ },
      busy: () => { if (!dead.current) setState('thinking'); },
      text: (h) => { ears.current = null; if (!dead.current) { setState('ready'); take(h); } },
      fail: (why) => { ears.current = null; if (!dead.current) { setState('ready'); setNote(why); } }
    }).then((l) => { if (dead.current) l?.cancel(); else ears.current = l; });
  };
  const open = (page: string) => { navigate(page); setFull(false); if (window.innerWidth < 760) setMini(true); };

  /** to a part of the page, or its checkout: the call steps aside when it covers the page */
  const aside = () => { setFull(false); if (window.innerWidth <= 760) setMini(true); };
  const goPage = (b: TalkButton) => { aside(); window.setTimeout(b.run, 60); };

  const wa = generateWhatsAppLink(tenant.whatsappNumber || tenant.contactPhone, 'Hi TripGalileo, I need help with my booking or account.');
  const status = failed ? 'Not connected' : { ringing: 'Calling…', ready: 'Ready to help', talking: 'Speaking', listening: 'Listening…', thinking: 'One moment…' }[state];
  const last = lines.length - 1;
  const greeted = live && (english || audio) && !lines.some((l) => l.who === 'user');
  const asked = [...lines].reverse().find((l) => l.who === 'user')?.text || '';
  const ringing = state === 'ringing';
  return (
    <section className={`sc${mini ? ' is-mini' : ''}${full && !mini ? ' is-full' : ''}`} ref={box} style={spot ? { '--sc-r': `${spot.r}px`, '--sc-b': `${spot.b}px` } as React.CSSProperties : undefined} role="dialog" aria-label={audio ? 'TripGalileo audio support' : 'Video call support with Hannah'} data-testid="support-call">
      <div className={`sc-video is-${state}${audio ? ' is-audio' : ''}`} onPointerDown={dragStart} onDragStart={(e) => e.preventDefault()}>
        <div className="sc-face" ref={video} />
        {audio && <div className={`sc-ring sc-audio${state === 'talking' ? ' is-on' : ''}`} data-testid="sc-audio"><span><Headphones size={34} /></span><b>TripGalileo audio support</b><div className="sc-wave" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /></div>
          {!mini && <button type="button" onClick={() => { hush(); setVideoAnyway(true); }} data-testid="sc-to-video"><Video size={14} /> English video with Hannah</button>}</div>}
        {own && !audio && state === 'talking' && <div className="sc-ring sc-audio sc-own is-on" data-testid="sc-own"><span><img src="/hannah-ai/video/profile.jpg" alt="" draggable={false} /></span><b>Hannah</b><div className="sc-wave" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /></div></div>}
        {state === 'ringing' && <div className="sc-ring" data-testid="sc-ring"><span><img src="/hannah-ai/video/profile.jpg" alt="" draggable={false} /></span><b>Hannah</b><small>TripGalileo support is ringing…</small></div>}
        <header className="sc-top">
          <div><b>{audio ? 'Audio support' : 'Hannah'}</b><small className={failed ? 'is-off' : ''}><i />{status}</small></div>
          <time hidden={ringing}>{`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`}</time>
          <button type="button" onClick={() => setFull(!full)} className="sc-fullbtn" aria-label={full ? 'Smaller window' : 'Full screen'} title={full ? 'Smaller window' : 'Full screen'}>{full ? <Minimize2 size={16} /> : <Maximize2 size={16} />}</button>
          <button type="button" onClick={() => setMini(true)} aria-label="Keep the call in a small window" title="Small window" data-testid="sc-mini"><Minus size={18} /></button>
        </header>
        {blocked && !muted && <button type="button" className="sc-tap" onClick={() => { player.current?.unblock(); setBlocked(false); }}><Volume2 size={16} /> Tap to hear Hannah</button>}
        <div className="sc-btns">
          <button type="button" onClick={() => setMuted(!muted)} disabled={ringing} aria-pressed={muted} aria-label={muted ? 'Turn the sound on' : 'Mute'} title={muted ? 'Sound on' : 'Mute'}>{muted ? <VolumeX size={19} /> : <Volume2 size={19} />}</button>
          <button type="button" className={state === 'listening' ? 'is-on' : ''} onClick={listen} disabled={!data || ringing || state === 'thinking'} aria-label={state === 'listening' ? 'Stop and send' : 'Talk to Hannah'} title={state === 'listening' ? 'Stop and send' : 'Talk'} data-testid="sc-mic">{canHear() ? <Mic size={21} /> : <MicOff size={21} />}</button>
          <button type="button" className="is-end" onClick={finish} aria-label="End call" title="End call" data-testid="sc-end"><PhoneOff size={20} /></button>
        </div>
        {mini && <button type="button" className="sc-back" onClick={() => { if (dragged.current) { dragged.current = false; return; } setMini(false); }} aria-label="Open the call again (drag to move)" title="Tap to open, drag to move" data-testid="sc-back" />}
      </div>

      <div className="sc-side">
        <div className="sc-log" ref={log} aria-live="polite">
          {failed && <div className="sc-line is-bot"><p className="sc-words">I could not connect just now. Please check your internet and call again, or message our team on WhatsApp.</p><span className="sc-acts"><a href={wa} target="_blank" rel="noopener noreferrer">WhatsApp <ArrowUpRight size={14} /></a><a href={supportMail(asked)}>{T('Email us')} <ArrowUpRight size={14} /></a></span></div>}
          {lines.map((l, i) => (
            <div key={i} className={`sc-line is-${l.who}`}>
              <p className={`sc-words${l.who === 'user' && l.own ? ' notranslate' : ''}`} translate={l.who === 'user' && l.own ? 'no' : undefined}>{l.own ? l.text : T(l.text)}</p>
              {l.page && page?.key === l.page.key && (l.page.card || l.page.go) && (
                <span className="sc-acts" data-testid="sc-hotel">
                  {l.page.card?.act && (l.page.card.act.alive?.() ?? true) && <button type="button" className="is-go" onClick={() => goPage(l.page!.card!.act!)} data-testid="sc-room">{l.page.card.act.label}, {l.page.card.price} {l.page.card.per}</button>}
                  {l.page.go && <button type="button" onClick={() => goPage(l.page!.go!)}>{l.page.go.label} <ArrowUpRight size={14} /></button>}
                </span>
              )}
              {l.options && <span className="sc-opts">{l.options.map((o) => <button key={o.id} type="button" onClick={() => { add({ who: 'user', text: ask(o) }); answer(o); }} data-testid="sc-option">{ask(o)}</button>)}{i === last && <button type="button" onClick={toTeam}>{T('None of these')}</button>}</span>}
              {(l.item?.page || (i === last && l.help && !stage.current)) && (
                <span className="sc-acts">
                  {l.item?.page && <button type="button" className="is-go" onClick={() => open(l.item!.page!)} data-testid="sc-open">{T('Open the page')} <ArrowUpRight size={14} /></button>}
                  {i === last && l.help && !stage.current && <>
                    {!offer.current && !(l.item && TEAM_OFFER.has(l.item.id)) && <button type="button" onClick={() => { issue.current = ''; add({ who: 'user', text: 'That solved it' }); say(data!.say.glad); }} data-testid="sc-solved"><Check size={14} /> {T('Solved')}</button>}
                    <button type="button" onClick={toTeam} data-testid="sc-team"><LifeBuoy size={14} /> {offer.current || (l.item && TEAM_OFFER.has(l.item.id)) ? T('Send to our team') : T('I still need help')}</button>
                    {(offer.current || !!l.item && (TEAM_NOW.has(l.item.id) || TEAM_OFFER.has(l.item.id) || ['contact', 'email-us'].includes(l.item.id))) && <a href={supportMail(asked)} data-testid="sc-email">{T('Email us')} <ArrowUpRight size={14} /></a>}
                  </>}
                </span>
              )}
              {l.done && i === last && <span className="sc-acts"><a href={wa} target="_blank" rel="noopener noreferrer">WhatsApp <ArrowUpRight size={14} /></a><a href={supportMail(asked)}>{T('Email us')} <ArrowUpRight size={14} /></a></span>}
            </div>
          ))}
          {state === 'thinking' && <div className="sc-line is-bot sc-dots"><i /><i /><i /></div>}
          {data && greeted && page && <><p className="sc-about" data-testid="sc-about">Ask me about {page.name}, or anything about TripGalileo:</p><span className="sc-opts">{page.starters.map((q) => <button key={q} type="button" onClick={() => void heard(q)} data-testid="sc-hotel-first">{q}</button>)}</span></>}
          {data && greeted && !page && <><p className="sc-about">I can open any page for you:</p><span className="sc-opts">{OPEN_FIRST.map((q) => <button key={q} type="button" onClick={() => void heard(q)} data-testid="sc-open-first">{q}</button>)}</span><p className="sc-about">Or ask for help:</p></>}
          {data && greeted && <span className="sc-opts">{(page ? FIRST.slice(0, 2) : FIRST).map((id) => brain.current?.byId(id)).filter((x): x is SupportItem => !!x).map((o) => <button key={o.id} type="button" onClick={() => { add({ who: 'user', text: ask(o) }); answer(o); }} data-testid="sc-first">{ask(o)}</button>)}</span>}
        </div>

        {topics && data && (
          <div className="sc-topics" data-testid="sc-topics">
            <header><b>What do you need help with?</b><button type="button" onClick={() => setTopics(false)} aria-label="Close the list"><X size={17} /></button></header>
            {data.groups.map((g) => <details key={g.title}><summary>{g.title}</summary>{g.items.map((o) => <button key={o.id} type="button" onClick={() => { setTopics(false); add({ who: 'user', text: ask(o) }); answer(o); }}>{ask(o)}</button>)}</details>)}
          </div>
        )}
        {audio && noVoice && !muted && <p className="sc-note is-info" data-testid="sc-novoice">This device has no voice for your language, so the answers are in writing.</p>}
        {note && <p className="sc-note" role="alert">{note}</p>}
        <form className="sc-in" onSubmit={(e) => { e.preventDefault(); const t = input; setInput(''); take({ text: t, language: codeOfLetters(t), english: '' }); }}>
          <button type="button" onClick={() => setTopics(!topics)} disabled={!data || ringing} aria-expanded={topics} aria-label="All support topics" title="All topics" data-testid="sc-all"><List size={18} /></button>
          <input ref={field} value={input} onChange={(e) => setInput(e.target.value)} maxLength={400} disabled={!data || ringing} placeholder={state === 'listening' ? 'Listening…' : 'Type your question'} aria-label="Your question" enterKeyHint="send" autoComplete="off" />
          <button type="submit" disabled={!input.trim() || !data || state === 'thinking' || state === 'listening'} aria-label="Send"><Send size={17} /></button>
        </form>
        <small className="sc-ai"><Sparkles size={11} /> {audio ? 'You are talking to an AI.' : 'Hannah is an AI.'} Never share a password or a code here.</small>
      </div>
    </section>
  );
};
export default SupportCall;
