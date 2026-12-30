import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MessageCircle, Mail, Phone, Sparkles, X, Send, ArrowUpRight, RotateCcw, Mic, Square, Video, Volume2, VolumeX } from 'lucide-react';
import { TenantConfig } from '../../types/travel';
import { generateWhatsAppLink } from '../../utils/whatsapp';
import { useRoute } from '../../router';

import { apiUrl, IS_APP } from '../../services/apiBase';
import { sendChatLog } from '../../services/chatLog';
import { submitLead, validateLead } from '../../services/leads';
import { useSite } from '../../context/SiteContext';
import { useHolidayCart } from '../../services/holidayCart';
import { MARKETPLACE_LIVE } from '../../services/marketplace';
import { flightOptions } from '../../services/flights';
import { chosenLanguage, languageName } from '../../utils/language';
import { askGuide, runActions, speak, stopSpeaking, canSpeak, langCode, record, Recording, GuideAction, GuideAsk } from '../../services/guide';
import { holidaySummary, localTrip, openLabel } from '../../services/lexiTrips';
import { lexiGreets, lexiKnows, type Known } from '../../services/lexiKnows';
import { supportMail } from '../../services/supportEmail';
import { openLine } from '../../services/supportVoice';
import { startRing } from '../../services/ringtone';
import { useSupportCall } from '../../services/tester';
import { ASK_LEXI_EVENT, type AskLexiDetail } from './AskLexi';
/**
 * Bottom-right contact stack: Lexi, TripGalileo's AI chat assistant (plus WhatsApp, call and Gmail when SHOW_CONTACT is on).
 * Lexi's answers come from TripGalileo's trained bot on iamkratu.ai, through /api/lexi.php (which keeps
 * other brand names, phone numbers and emails out of replies). If that is down, /api/hannah.php (mode "text")
 * answers, then Hannah's knowledge base, and the visitor is offered the enquiry form.
 * Hannah hands questions over with the `tg:open-chat` event ({ question }).
 *
 * Voice guide (traveller pages): every question first goes to /api/guide.php, which explains the platform and
 * takes the visitor to the right step (open a page, sign-up, a menu, fill the search, point at a button); questions
 * about TripGalileo itself are handed to Lexi's trained bot as before. The mic records the visitor (any language,
 * /api/voice.php) and the speaker reads replies aloud (the browser's own voices).
 */
type Msg = { role: 'user' | 'assistant'; content: string; offer?: boolean; at?: string; logged?: boolean; steps?: string[]; actions?: GuideAction[]; about?: string };

/** names of the pages the guide may open, for Ask Lexi's buttons ("Open Visa help") */
const PAGE_NAME: Record<string, string> = {
  '/': 'Home', '/packages': 'Holiday packages', '/domestic': 'India holidays', '/international': 'International holidays', '/group-tours': 'Group tours',
  '/make-your-own-package': 'the AI trip planner', '/flights': 'Flights', '/hotels': 'Hotels', '/cabs': 'Cabs', '/sightseeing': 'Things to do', '/cruises': 'Cruises', '/visa': 'Visa help',
  '/trip': 'your holiday cart', '/account': 'My bookings', '/account/profile': 'your profile', '/saved': 'your wishlist', '/enquiry': 'Plan my trip',
  '/contact': 'Contact us', '/about': 'About us', '/blog': 'the travel blog', '/refund': 'Cancellation & refunds', '/terms': 'Terms', '/privacy': 'Privacy policy', '/business': 'TripGalileo for Business',
  '/b2b': 'your business portal', '/b2b/login': 'the business sign-in', '/account/rewards': 'your rewards', '/pet-friendly': 'Pet travel', '/corporate-mice': 'Company trips', '/app': 'the Android app', '/quotes/new': 'Cab quotes'
};
const words = (slug: string) => slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
/** the button text for one of the guide's actions */
const actionLabel = (a: GuideAction): string => {
  if (a.type === 'navigate') {
    const path = a.to.split('?')[0];
    const deep = path.match(/^\/(domestic|international|package|visa)\/([a-z0-9-]+)$/);
    if (deep) return `Open ${words(deep[2])}${deep[1] === 'visa' ? ' visa' : ''}`;
    return `Open ${PAGE_NAME[path] || 'this page'}`;
  }
  if (a.type === 'open') return openLabel(a);
  if (a.type === 'signup') return 'Sign up free';
  if (a.type === 'signin') return 'Sign in';
  if (a.type === 'menu') return 'Show the menu';
  if (a.type === 'highlight') return 'Show me on the page';
  return '';
};
const VOICE = 'tg.lexi.voice';
const STORE = 'tg.lexi.v1';
const SID = 'tg.lexi.sid';
const API = apiUrl('/api/hannah.php');
const LEXI = apiUrl('/api/lexi.php');
const CHAT_LOG = apiUrl('/api/chat-log.php');
const PART = 'tg.lexi.part';
const LEAD = 'tg.lexi.lead';
// the visitor asks for a person: Lexi offers to take their number right in the chat. Never for a trip, a price or
// a booking (owner, 2026-12-26): those open the holidays, hotels or flights page, already searched
const WANTS_TEAM = /\b(call me|call back|callback|contact|talk to|speak to|human|real person|enquir\w*|inquir\w*)\b/i;
type ChatLead = { name: string; phone: string };
const savedLead = (): ChatLead | null => {
  try { return JSON.parse(sessionStorage.getItem(LEAD) || 'null') as ChatLead | null; } catch { return null; }
};
/* Lexi can be dragged anywhere on the screen (so she never sits on top of a button); the spot is remembered */
const POS = 'tg.lexi.pos';
type DockPos = { r: number; b: number };   // px from the right and bottom edges of the window
const BTN = 60;
const clampPos = (p: DockPos): DockPos => ({
  r: Math.round(Math.min(Math.max(8, p.r), Math.max(8, window.innerWidth - BTN - 8))),
  b: Math.round(Math.min(Math.max(8, p.b), Math.max(8, window.innerHeight - BTN - 8)))
});
const WELCOME = "Hello and welcome! I'm Lexi 👋 I'm so happy you're here. Ask me anything about trips, visas or TripGalileo.";
const WELCOME_GUIDE = "Hello and welcome! I'm Lexi 👋 So happy you're here. Tap the mic and just talk, in any language, or type. I can find trips, take you to the right page and walk you through signing up, booking and paying.";
const newSid = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
const sid = () => {
  try { let v = sessionStorage.getItem(SID); if (!v) { v = newSid(); sessionStorage.setItem(SID, v); } return v; } catch { return newSid(); }
};

const CHIPS: Record<string, string[]> = {
  business: ['What is TripGalileo?', 'How does the AI itinerary work?', 'How do I list my packages?', 'How much does it cost?'],
  marketplace: ['How do I sign up?', 'Book a flight to Dubai', 'Show me honeymoon packages', 'Plan a 5-day Kerala trip with AI', 'What can I book on TripGalileo?'],
  customer: ['Where are my bookings?', 'How do I change my trip?', 'Do you help with visas?', 'What is TripGalileo?']
};

type BrainLike = { reply: (t: string) => { text?: string; fallback?: boolean } };
let brainPromise: Promise<BrainLike | null> | null = null;
const localBrain = () => {
  if (!brainPromise) {
    const make = (window as unknown as { NexoraHannahBrain?: (kb: unknown) => BrainLike }).NexoraHannahBrain;
    brainPromise = make
      ? fetch('/hannah-ai/hannah-knowledge.json').then((r) => r.json()).then((kb) => make(kb)).catch(() => null)
      : Promise.resolve(null);
  }
  return brainPromise;
};

/** Gmail's coloured envelope, drawn simply */
const GmailIcon: React.FC<{ size?: number }> = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>
    <path fill="#4285F4" d="M6 40h7V22.5L4 16v21a3 3 0 0 0 2 3z" />
    <path fill="#34A853" d="M35 40h7a3 3 0 0 0 2-3V16l-9 6.5z" />
    <path fill="#FBBC04" d="M35 12v10.5l9-6.5v-4c0-3.7-4.2-5.8-7.2-3.6z" />
    <path fill="#EA4335" d="M13 22.5V12l11 8.2L35 12v10.5L24 30.7z" />
    <path fill="#C5221F" d="M4 12v4l9 6.5V12l-1.8-1.6C8.2 8.2 4 10.3 4 12z" />
  </svg>
);
const TEASE = 'tg.chat.tease';
/**
 * WhatsApp, call and Gmail buttons (and every phone number / email in the chat) stay hidden
 * until TripGalileo confirms which contact details to publish. Set to true to bring them back.
 */
const SHOW_CONTACT = false;

/** short paragraphs and "-" lists, as plain text (never HTML) */
const Rich: React.FC<{ text: string }> = ({ text }) => {
  const blocks = text.split(/\n{2,}/);
  return (
    <>
      {blocks.map((b, i) => {
        const lines = b.split('\n').filter(Boolean);
        if (lines.length && lines.every((l) => /^\s*[-•]\s+/.test(l))) {
          return <ul key={i}>{lines.map((l, k) => <li key={k}>{l.replace(/^\s*[-•]\s+/, '')}</li>)}</ul>;
        }
        return <p key={i}>{lines.join(' ')}</p>;
      })}
    </>
  );
};

/* The enquiry form inside the chat: name and mobile, plus where and when if they like. It becomes a
   CRM enquiry with the conversation so far, and later messages are filed under the same customer. */
const ChatEnquiry: React.FC<{ onSend: (d: { name: string; mobile: string; trip: string }) => Promise<string | null>; onClose: () => void }> = ({ onSend, onClose }) => {
  const [d, setD] = useState({ name: '', mobile: '', trip: '' });
  const [err, setErr] = useState('');
  const [sending, setSending] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad = validateLead({ name: d.name, mobile: d.mobile });
    if (bad) { setErr(bad); return; }
    setSending(true);
    const fail = await onSend(d);
    setSending(false);
    if (fail) setErr(fail);
  };
  return (
    <form className="cdock-enq" onSubmit={submit} noValidate>
      <div className="cdock-enq-h"><b>Talk to our travel team</b><button type="button" onClick={onClose} aria-label="Close the form"><X size={14} /></button></div>
      <input value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} placeholder="Your name" autoComplete="name" aria-label="Your name" maxLength={80} />
      <input value={d.mobile} onChange={(e) => setD({ ...d, mobile: e.target.value })} placeholder="Mobile number" type="tel" inputMode="tel" autoComplete="tel" aria-label="Mobile number" maxLength={20} />
      <input value={d.trip} onChange={(e) => setD({ ...d, trip: e.target.value })} placeholder="Where & when? (optional)" aria-label="Where and when (optional)" maxLength={120} />
      {err && <small className="cdock-enq-err" role="alert">{err}</small>}
      <button type="submit" disabled={sending}>{sending ? 'Sending…' : 'Request a call back'}</button>
    </form>
  );
};

const WhatsAppIcon: React.FC<{ size: number }> = ({ size }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z" /></svg>
);

/** launcher={false}: no floating button or greeting; the chat opens only when Hannah hands a question over (her tour page). */
export const ContactDock: React.FC<{ tenant: TenantConfig; launcher?: boolean }> = ({ tenant, launcher = true }) => {
  const supportCall = useSupportCall();
  const { path } = useRoute();
  const page = path === '/business' && !IS_APP ? 'business' : path.startsWith('/account') ? 'customer' : 'marketplace';
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>(() => {
    try { return JSON.parse(sessionStorage.getItem(STORE) || '[]') as Msg[]; } catch { return []; }
  });
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [enquiry, setEnquiry] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const aiDown = useRef(false);
  const guideOn = page !== 'business';
  const guideDown = useRef(false);
  const { client, openSignIn, catalogStatus } = useSite();
  const cart = useHolidayCart();
  const flightsLive = useRef<boolean | null>(null);
  // speak replies aloud: on by default once the visitor talks with the mic; the speaker button turns it off
  const [voice, setVoice] = useState(() => { try { return sessionStorage.getItem(VOICE) === '1'; } catch { return false; } });
  const voiceRef = useRef(voice);
  voiceRef.current = voice;
  const setVoiceOn = (on: boolean) => { setVoice(on); voiceRef.current = on; try { sessionStorage.setItem(VOICE, on ? '1' : '0'); } catch { /* private mode */ } if (!on) stopSpeaking(); };
  const [mic, setMic] = useState<'off' | 'on' | 'busy'>('off');
  const [micErr, setMicErr] = useState('');
  const rec = useRef<Recording | null>(null);
  const spokeIn = useRef('');   // the language the visitor last spoke in
  /** Ask Lexi: the selected text and its page context, kept for follow-up questions until cleared or the page changes */
  const [about, setAbout] = useState<(GuideAsk & { path: string }) | null>(null);
  const aboutRef = useRef(about);
  aboutRef.current = about;

  // drag to move: a press that travels more than a few pixels moves Lexi instead of opening her
  const [pos, setPos] = useState<DockPos | null>(() => {
    try { const p = JSON.parse(localStorage.getItem(POS) || 'null') as DockPos | null; return p && Number.isFinite(p.r) && Number.isFinite(p.b) ? clampPos(p) : null; } catch { return null; }
  });
  const [, setVp] = useState(0);
  const drag = useRef<{ x: number; y: number; r: number; b: number; moved: boolean } | null>(null);
  const dragged = useRef(false);
  useEffect(() => {
    const onResize = () => { setPos((p) => (p ? clampPos(p) : p)); setVp((n) => n + 1); };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const onDragStart = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    const r = e.currentTarget.getBoundingClientRect();
    drag.current = { x: e.clientX, y: e.clientY, r: window.innerWidth - r.right, b: window.innerHeight - r.bottom, moved: false };
  };
  const onDragMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.moved) {
      if (Math.hypot(dx, dy) < 6) return;
      d.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      setTease(false);
    }
    setPos(clampPos({ r: d.r - dx, b: d.b - dy }));
  };
  const onDragEnd = () => {
    const d = drag.current;
    drag.current = null;
    if (!d?.moved) return;
    dragged.current = true;   // the click that follows the drag is not a tap
    setPos((p) => { if (p) { try { localStorage.setItem(POS, JSON.stringify(p)); } catch { /* private mode */ } } return p; });
  };
  // the chat window opens towards the side of the screen with more room
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const onLeft = !!pos && vw - pos.r - BTN / 2 < vw / 2;
  const onTop = !!pos && vh - pos.b - BTN / 2 < vh / 2;
  const room = pos ? Math.round((onTop ? pos.b - 14 : vh - pos.b - BTN - 14) - 14) : 0;
  const dockStyle = pos ? ({ right: pos.r, bottom: pos.b, '--cdock-room': `${Math.max(260, room)}px` } as React.CSSProperties) : undefined;

  const email = tenant.contactEmail || 'ops.tripgalileo@gmail.com';
  const phone = (tenant.contactPhone || '+91 8884700008').trim();
  const mailto = `mailto:${email}?subject=${encodeURIComponent('Enquiry from tripgalileo.com')}`;
  const gmail = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email)}&su=${encodeURIComponent('Enquiry from tripgalileo.com')}`;
  // computers: Gmail in a new tab; phones: the mail app (Gmail on most phones)
  const openMail = (e: React.MouseEvent) => {
    if (window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) { e.preventDefault(); window.open(gmail, '_blank', 'noopener'); }
  };
  const [tease, setTease] = useState(false);
  const wa = generateWhatsAppLink(tenant.whatsappNumber, `Hi ${tenant.agencyName}! I'm on tripgalileo.com and would like some help.`);

  useEffect(() => { try { sessionStorage.setItem(STORE, JSON.stringify(msgs.slice(-30))); } catch { /* private mode */ } }, [msgs]);

  // Every conversation goes to the CRM as an enquiry with its transcript: sent after 2 quiet minutes,
  // when the chat is closed or cleared, or when the visitor leaves; later messages follow as the next part.
  const msgsRef = useRef(msgs);
  msgsRef.current = msgs;
  const flushLog = useCallback(() => {
    const fresh = msgsRef.current.filter((m) => !m.logged);
    if (!fresh.some((m) => m.role === 'user')) return;
    let part = 1;
    const id = sid();
    try { const p = JSON.parse(sessionStorage.getItem(PART) || 'null'); if (p && p.id === id) part = Number(p.part) || 1; } catch { /* ignore */ }
    sendChatLog(CHAT_LOG, {
      bot: 'lexi', id, part, page: window.location.pathname,
      lead: savedLead() || undefined,
      turns: fresh.map((m) => ({ who: m.role === 'user' ? 'user' : 'bot', text: m.content, at: m.at }))
    });
    try { sessionStorage.setItem(PART, JSON.stringify({ id, part: part + 1 })); } catch { /* private mode */ }
    const done = msgsRef.current.map((m) => (m.logged ? m : { ...m, logged: true }));
    msgsRef.current = done;
    setMsgs(done);
    try { sessionStorage.setItem(STORE, JSON.stringify(done.slice(-30))); } catch { /* private mode */ }
  }, []);
  // the in-chat enquiry: a CRM enquiry with the conversation so far (those messages are then not sent again)
  const sendEnquiry = useCallback(async (d: { name: string; mobile: string; trip: string }) => {
    const convo = msgsRef.current.filter((m) => !m.logged).slice(-30)
      .map((m) => `${m.role === 'user' ? 'Visitor' : 'Lexi'}: ${m.content.replace(/\s+/g, ' ').slice(0, 600)}`).join('\n');
    try {
      await submitLead({
        source: 'general',
        name: d.name.trim(),
        mobile: d.mobile.trim(),
        destination: d.trip.trim() || undefined,
        notes: `CALL BACK REQUEST from the Lexi chat${d.trip.trim() ? ` · Trip: ${d.trip.trim()}` : ''}${convo ? `\nConversation so far:\n${convo}` : ''}`
      });
    } catch (e) {
      return (e as Error).message || 'Could not send. Please try again.';
    }
    try { sessionStorage.setItem(LEAD, JSON.stringify({ name: d.name.trim(), phone: d.mobile.trim() })); } catch { /* private mode */ }
    const first = d.name.trim().split(/\s+/)[0];
    const done = [...msgsRef.current.map((m) => (m.logged ? m : { ...m, logged: true })),
      { role: 'assistant' as const, content: `Thank you, ${first}! Our travel team will call you on ${d.mobile.trim()} soon.`, at: new Date().toISOString(), logged: true }];
    msgsRef.current = done;
    setMsgs(done);
    setEnquiry(false);
    return null;
  }, []);

  useEffect(() => {
    if (!msgs.some((m) => !m.logged && m.role === 'user')) return;
    const t = window.setTimeout(flushLog, 120000);
    return () => window.clearTimeout(t);
  }, [msgs, flushLog]);
  useEffect(() => {
    const hidden = () => { if (document.visibilityState === 'hidden') flushLog(); };
    window.addEventListener('pagehide', flushLog);
    document.addEventListener('visibilitychange', hidden);
    return () => { window.removeEventListener('pagehide', flushLog); document.removeEventListener('visibilitychange', hidden); };
  }, [flushLog]);
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight, behavior: 'smooth' }); }, [msgs, busy, open, enquiry]);
  // on a phone the keyboard would cover half the chat and WhatsApp: it opens when the visitor taps the field
  useEffect(() => { if (open && window.matchMedia('(hover: hover)').matches) setTimeout(() => field.current?.focus(), 250); }, [open]);

  // a small "ask our AI" note, once per visit (not on the business page, where Hannah greets)
  useEffect(() => {
    if (page === 'business' || open || !launcher) { setTease(false); return; }
    try { if (sessionStorage.getItem(TEASE)) return; } catch { return; }
    const show = window.setTimeout(() => { setTease(true); try { sessionStorage.setItem(TEASE, '1'); } catch { /* ignore */ } }, 6000);
    return () => window.clearTimeout(show);
  }, [page, open, launcher]);
  useEffect(() => {
    if (!tease) return;
    const hide = window.setTimeout(() => setTease(false), 12000);
    return () => window.clearTimeout(hide);
  }, [tease]);

  const say = useCallback((text: string) => {
    if (voiceRef.current && canSpeak()) speak(text, spokeIn.current || chosenLanguage());
  }, []);

  const ask = useCallback(async (q: string, spoken?: { language: string }, selected?: GuideAsk & { path: string }) => {
    const text = q.trim();
    if (!text || busy) return;
    const history = msgs.slice(-8).map(({ role, content }) => ({ role, content }));
    // Ask Lexi: the selection goes with this question and the follow-ups asked on the same page
    const sel = selected || (aboutRef.current && aboutRef.current.path === window.location.pathname + window.location.search ? aboutRef.current : null);
    setMsgs((m) => [...m, { role: 'user', content: text, at: new Date().toISOString(), about: selected ? selected.selection : undefined }]);
    setInput('');
    setBusy(true);
    stopSpeaking();
    spokeIn.current = spoken?.language ? langCode(spoken.language) : '';
    // a trip or stay request always opens its page, also when the guide is busy or named no page
    const openOwn = async (reply: string): Promise<boolean> => {
      const own = guideOn ? localTrip(text) : null;
      if (!own) return false;
      const words = reply || (own.kind === 'stays' ? `Here are stays in ${own.place}.` : `Here is what we have for ${own.place}.`);
      setMsgs((m) => [...m, { role: 'assistant', content: words, actions: [own], at: new Date().toISOString() }]);
      setBusy(false);
      say(words);
      if (window.innerWidth < 700) setOpen(false);
      await runActions([own], (start) => openSignIn(undefined, start));
      return true;
    };
    // what she knows by heart: TripGalileo's own answers, at once and without the AI
    const tell = (k: Known) => {
      const go: GuideAction[] = k.page && k.page.split('?')[0] !== window.location.pathname ? [{ type: 'navigate', to: k.page }] : [];
      setMsgs((m) => [...m, { role: 'assistant', content: k.answer, actions: go.length ? go : undefined, offer: k.team || undefined, at: new Date().toISOString() }]);
      setBusy(false);
      say(k.answer);
      if (k.team && !savedLead()) setEnquiry(true);
    };
    const inEnglish = !spokeIn.current || spokeIn.current.startsWith('en');
    if (!sel && inEnglish) { const k = lexiGreets(text, String(client?.display_name || client?.name || '')) || await lexiKnows(text, guideOn && !guideDown.current); if (k) return tell(k); }
    // 0. the voice guide: explains the platform and takes the next step with the visitor
    // (a selection always asks the guide: known words and saved answers come even when the AI is busy)
    if (guideOn && (!guideDown.current || sel)) {
      if (flightsLive.current === null) flightsLive.current = MARKETPLACE_LIVE ? await flightOptions().then((o) => !!o.on).catch(() => false) : false;
      const g = await askGuide(text, history, {
        path: window.location.pathname + window.location.search, title: document.title, signed_in: !!client, cart: cart.length, flights_live: !!flightsLive.current,
        holidays: catalogStatus === 'crm' ? holidaySummary() : []
      }, spoken?.language || languageName(), sel ? { selection: sel.selection, context: sel.context, heading: sel.heading } : null);
      const moves = (g?.actions || []).some((a: GuideAction) => ['open', 'navigate', 'search'].includes(a.type));
      if (!sel && !moves && await openOwn(g && !g.handoff ? g.reply : '')) return;
      // busy (or away): the backup answers for a minute, then the guide is asked again
      if (!g) { guideDown.current = true; window.setTimeout(() => { guideDown.current = false; }, 60000); }
      else if (!g.handoff && g.reply) {
        // Ask Lexi never moves the visitor by itself: its suggested pages become buttons they tap
        const offered = sel ? g.actions.filter((a: GuideAction) => actionLabel(a) !== '' && !(a.type === 'navigate' && a.to.split('?')[0] === window.location.pathname)) : g.actions.filter((a: GuideAction) => a.type === 'open');
        setMsgs((m) => [...m, { role: 'assistant', content: g.reply, steps: g.steps.length ? g.steps : undefined, actions: offered.length ? offered : undefined, at: new Date().toISOString() }]);
        setBusy(false);
        say(g.reply);
        if (g.actions.length && !sel) {
          // on a phone the chat covers the page: get out of the way while Lexi shows the step
          const covers = window.innerWidth < 700 && g.actions.some((a: GuideAction) => a.type !== 'signup' && a.type !== 'signin');
          if (covers) setOpen(false);
          await runActions(g.actions, (start) => openSignIn(undefined, start));
        }
        return;
      }
    }
    if (guideDown.current && !sel && await openOwn('')) return;
    // the guide was busy just now, or passed it on: her best match before the backup bot
    if (!sel && inEnglish && guideOn) { const k = await lexiKnows(text, false); if (k) return tell(k); }
    let answer = '';
    let offer = false;
    let lexiOff = false;   // Lexi said it's not something she can answer
    // 1. Lexi (TripGalileo's trained bot)
    try {
      const ctrl = new AbortController();
      const timer = window.setTimeout(() => ctrl.abort(), 55000);
      const r = await fetch(LEXI, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: (sel ? `${text} (about “${sel.selection.slice(0, 200)}” on the page ${sel.heading || sel.path})` : text).slice(0, 1000), session: sid() }),
        signal: ctrl.signal
      });
      window.clearTimeout(timer);
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.text) answer = String(j.text);
      else if (r.ok && j.fallback) { offer = true; lexiOff = true; }
    } catch { /* network: fall back below */ }
    // 2. our own assistant, if Lexi couldn't answer at all
    if (!answer && !offer && !aiDown.current) {
      try {
        const ctrl = new AbortController();
        const timer = window.setTimeout(() => ctrl.abort(), 20000);
        const r = await fetch(API, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'chat', mode: 'text', message: text, history, context: { page } }),
          signal: ctrl.signal
        });
        window.clearTimeout(timer);
        const j = await r.json().catch(() => ({}));
        if (r.ok && j.text) answer = String(j.text);
        else if ([403, 404, 405].includes(r.status) || j.error === 'not_configured') aiDown.current = true;
      } catch { /* network: fall back below */ }
    }
    if (!answer && !offer) {
      const brain = await localBrain();
      const r = brain?.reply(text);
      if (r?.text && !r.fallback) answer = r.text;
      else offer = true;
    }
    if (!answer) {
      // a selection the guide could not explain just now (busy): never "I only answer about TripGalileo"
      answer = sel
        ? 'So many travellers are asking me right now. Please select it again in a few minutes and I will explain it.'
        : lexiOff
        ? 'Sorry, I can only help with questions about TripGalileo. For anything else, email us with your details at support.tripgalileo@gmail.com and our team will get back to you.'
        : SHOW_CONTACT
          ? "I couldn't find a good answer to that right now. Our travel team will happily help on WhatsApp or by email."
          : "I couldn't find a good answer to that right now. Please email us with your details at support.tripgalileo@gmail.com, or leave your number here, and our team will get back to you.";
      offer = true;
    }
    setMsgs((m) => [...m, { role: 'assistant', content: answer, offer, at: new Date().toISOString() }]);
    setBusy(false);
    say(answer);
    if (!savedLead() && ((offer && !sel) || WANTS_TEAM.test(text))) setEnquiry(true);
  }, [busy, msgs, page, guideOn, client, cart.length, openSignIn, say, catalogStatus]);

  // the mic: tap to talk, tap again to send (stops by itself after 30 seconds)
  const toggleMic = async () => {
    setMicErr('');
    if (mic === 'on') { rec.current?.stop(); return; }
    if (mic === 'busy') return;
    stopSpeaking();
    const r = await record(
      (t, language) => { setMic('off'); if (!voiceRef.current) setVoiceOn(true); void ask(t, { language }); },
      (msg) => { setMic('off'); setMicErr(msg); },
      () => setMic('busy')
    );
    rec.current = r;
    if (r) setMic('on');
  };
  useEffect(() => () => { rec.current?.stop(); stopSpeaking(); }, []);
  // the guide can open Lexi with the mic on: window.dispatchEvent(new Event('tg:talk'))
  useEffect(() => {
    const on = () => { setOpen(true); if (mic === 'off') void toggleMic(); };
    window.addEventListener('tg:talk', on);
    return () => window.removeEventListener('tg:talk', on);
  });

  // Ask Lexi: text selected on the page (AskLexi.tsx) opens the chat about it
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<AskLexiDetail>).detail;
      if (!d || !d.selection) return;
      const ctx = { selection: d.selection, context: d.context, heading: d.heading, path: d.path };
      setAbout(ctx);
      setOpen(true);
      const short = d.selection.length > 120 ? `${d.selection.slice(0, 117)}…` : d.selection;
      window.setTimeout(() => ask(`What does “${short}” mean here?`, undefined, ctx), 120);
    };
    window.addEventListener(ASK_LEXI_EVENT, on);
    return () => window.removeEventListener(ASK_LEXI_EVENT, on);
  }, [ask]);
  // a new page: the selection was about the old one
  useEffect(() => { if (aboutRef.current && aboutRef.current.path.split('?')[0] !== path) setAbout(null); }, [path]);

  // Hannah hands a question over
  useEffect(() => {
    const on = (e: Event) => {
      const q = ((e as CustomEvent).detail || {}).question as string | undefined;
      setOpen(true);
      if (q) setTimeout(() => ask(q), 300);
    };
    window.addEventListener('tg:open-chat', on);
    return () => window.removeEventListener('tg:open-chat', on);
  }, [ask]);

  // video call support (SupportCall, opened in App)
  const startCall = () => { startRing(); stopSpeaking(); openLine(); flushLog(); setOpen(false); setTease(false); window.dispatchEvent(new Event('tg:support-call')); };

  if (path.startsWith('/interactive-demo') || path.startsWith('/crm')) return null;
  return (
    <div className={`cdock ${open ? 'is-open' : ''} ${pos ? 'is-moved' : ''} ${onLeft ? 'is-left' : ''} ${onTop ? 'is-top' : ''}`} style={dockStyle}>
      {open && (
        <section className="cdock-panel" role="dialog" aria-label="Lexi, TripGalileo's chat assistant">
          <header className="cdock-head">
            <span className="cdock-ic"><Sparkles size={18} /></span>
            <div><b>Lexi</b><small><i /> TripGalileo · {guideOn ? 'AI voice guide' : 'AI assistant'}</small></div>
            {guideOn && canSpeak() && <button type="button" className={voice ? 'is-on' : ''} onClick={() => setVoiceOn(!voice)} aria-pressed={voice} aria-label={voice ? 'Stop reading replies aloud' : 'Read replies aloud'} title={voice ? 'Voice on' : 'Voice off'} data-testid="lexi-voice">{voice ? <Volume2 size={16} /> : <VolumeX size={16} />}</button>}
            {msgs.length > 0 && <button type="button" onClick={() => { flushLog(); setMsgs([]); setAbout(null); try { sessionStorage.setItem(SID, newSid()); } catch { /* ignore */ } }} aria-label="New chat" title="New chat"><RotateCcw size={16} /></button>}
            <button type="button" onClick={() => { flushLog(); setOpen(false); }} aria-label="Close chat"><X size={18} /></button>
          </header>
          <div className="cdock-log" ref={log}>
            <div className="cdock-msg is-a"><Rich text={guideOn ? WELCOME_GUIDE : WELCOME} /></div>
            {msgs.map((m, i) => (
              <div key={i} className={`cdock-msg ${m.role === 'user' ? 'is-u' : 'is-a'}`}>
                <Rich text={m.content} />
                {m.about && <span className="cdock-about-q"><Sparkles size={11} /> Asked about the selected text</span>}
                {m.steps && <ol className="cdock-steps">{m.steps.map((x, k) => <li key={k}>{x}</li>)}</ol>}
                {m.actions && (
                  <span className="cdock-acts">
                    {m.actions.map((a, k) => (
                      <button key={k} type="button" data-testid="lexi-action" onClick={() => {
                        if (window.innerWidth < 700 && a.type !== 'signup' && a.type !== 'signin') setOpen(false);
                        void runActions([a], (start) => openSignIn(undefined, start));
                      }}>{actionLabel(a)} <ArrowUpRight size={13} /></button>
                    ))}
                  </span>
                )}
                {m.offer && (
                  <span className="cdock-offer">
                    {SHOW_CONTACT ? (
                      <>
                        <a href={wa} target="_blank" rel="noopener noreferrer"><MessageCircle size={14} /> WhatsApp</a>
                        <a href={mailto} onClick={openMail}><Mail size={14} /> {email}</a>
                      </>
                    ) : (
                      <>
                        {!savedLead() && <button type="button" onClick={() => setEnquiry(true)}>Request a call back <ArrowUpRight size={13} /></button>}
                        <a href={supportMail(msgs[i - 1]?.role === 'user' ? msgs[i - 1].content : '')}><Mail size={14} /> Email us</a>
                      </>
                    )}
                  </span>
                )}
              </div>
            ))}
            {(busy || mic === 'busy') && <div className="cdock-msg is-a cdock-typing"><i /><i /><i /></div>}
            {micErr && <div className="cdock-msg is-a cdock-mic-err" role="alert">{micErr}</div>}
            {enquiry && !busy && <ChatEnquiry onSend={sendEnquiry} onClose={() => setEnquiry(false)} />}
            {msgs.length === 0 && (
              <div className="cdock-chips">
                {(CHIPS[page] || CHIPS.business).map((c) => <button key={c} type="button" onClick={() => ask(c)}>{c}</button>)}
              </div>
            )}
          </div>
          {about && (
            <div className="cdock-about" data-testid="lexi-about">
              <Sparkles size={12} /><span>About: “{about.selection.length > 70 ? `${about.selection.slice(0, 67)}…` : about.selection}”</span>
              <button type="button" onClick={() => setAbout(null)} aria-label="Stop asking about the selected text"><X size={13} /></button>
            </div>
          )}
          <form className="cdock-in" onSubmit={(e) => { e.preventDefault(); ask(input); }}>
            <textarea
              ref={field}
              rows={1}
              value={input}
              maxLength={500}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(input); } }}
              placeholder={mic === 'on' ? 'Listening… tap ■ when you finish' : about ? 'Ask a follow-up about it…' : guideOn ? 'Ask or tell Lexi what you need…' : 'Ask Lexi about TripGalileo…'}
              aria-label="Your message"
            />
            {guideOn && !input.trim() ? (
              <button type="button" className={`cdock-mic is-${mic}`} onClick={toggleMic} disabled={busy || mic === 'busy'} aria-label={mic === 'on' ? 'Stop and send' : 'Talk to Lexi'} title={mic === 'on' ? 'Stop and send' : 'Talk to Lexi'} data-testid="lexi-mic">
                {mic === 'on' ? <Square size={15} fill="currentColor" /> : <Mic size={18} />}
              </button>
            ) : (
              <button type="submit" disabled={!input.trim() || busy} aria-label="Send"><Send size={17} /></button>
            )}
          </form>
          <footer className="cdock-foot">
            {supportCall && <button type="button" className="cdock-foot-call" onClick={startCall} data-testid="lexi-video-call-chat"><Video size={15} /> Video call support <ArrowUpRight size={13} /></button>}
            <a className="is-wa" href={wa} target="_blank" rel="noopener noreferrer" data-testid="lexi-whatsapp-chat"><WhatsAppIcon size={15} /> Chat with our team on WhatsApp <ArrowUpRight size={13} /></a>
            <small>AI can make mistakes. Check important details with our team.</small>
          </footer>
        </section>
      )}

      {tease && !open && (
        <div className="cdock-tease" role="status">
          <button type="button" className="cdock-tease-x" onClick={() => setTease(false)} aria-label="Dismiss"><X size={13} /></button>
          <button type="button" className="cdock-tease-b" onClick={() => { setTease(false); setOpen(true); }}>
            <b>Hi, I'm Lexi 👋</b>
            <span>{guideOn ? 'Tap and talk: I can find trips and guide you through booking.' : 'Ask me anything about TripGalileo.'}</span>
          </button>
        </div>
      )}

      {launcher && <div className="cdock-stack">
        <button
          type="button"
          className="cdock-btn is-ai"
          onClick={() => { if (dragged.current) { dragged.current = false; return; } setOpen(!open); }}
          onPointerDown={onDragStart}
          onPointerMove={onDragMove}
          onPointerUp={onDragEnd}
          onPointerCancel={onDragEnd}
          aria-expanded={open}
          aria-label={open ? 'Close chat with Lexi' : 'Chat with Lexi, TripGalileo AI assistant (drag to move)'}
        >
          {open ? <X size={24} /> : <Sparkles size={24} />}
          <span className="cdock-tip">{open ? 'Close chat' : 'Chat with Lexi · drag to move'}</span>
        </button>
        {/* comes out when the cursor (or keyboard focus) is on Lexi; on touch screens a tap on Lexi brings it out beside her */}
        {<span className={`cdock-wa ${open ? 'is-open' : ''}`}>
          {supportCall && <button type="button" className="cdock-btn is-video" onClick={startCall} aria-label="Video call support with Hannah" data-testid="lexi-video-call">
            <Video size={22} />
            <span className="cdock-tip">Video call support</span>
          </button>}
          <a className="cdock-btn is-wa" href={wa} target="_blank" rel="noopener noreferrer" aria-label={`Chat with us on WhatsApp, ${phone}`} data-testid="lexi-whatsapp">
            <WhatsAppIcon size={26} />
            <span className="cdock-tip">WhatsApp · {phone}</span>
          </a>
        </span>}
        {SHOW_CONTACT && <>
        <a className="cdock-btn is-call" href={`tel:${phone.replace(/[^\d+]/g, '')}`} aria-label={`Call us on ${phone}`}>
          <Phone size={20} />
          <span className="cdock-tip">Call {phone}</span>
        </a>
        <a className="cdock-btn is-mail" href={mailto} onClick={openMail} aria-label={`Email us at ${email}`}>
          <GmailIcon size={23} />
          <span className="cdock-tip">Gmail · {email}</span>
        </a>
        </>}
      </div>}
    </div>
  );
};
