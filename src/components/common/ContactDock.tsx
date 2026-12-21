import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MessageCircle, Mail, Phone, Sparkles, X, Send, ArrowUpRight, RotateCcw } from 'lucide-react';
import { TenantConfig } from '../../types/travel';
import { generateWhatsAppLink } from '../../utils/whatsapp';
import { useRoute } from '../../router';

import { apiUrl, IS_APP } from '../../services/apiBase';
import { sendChatLog } from '../../services/chatLog';
import { submitLead, validateLead } from '../../services/leads';
/**
 * Bottom-right contact stack: Lexi, TripGalileo's AI chat assistant (plus WhatsApp, call and Gmail when SHOW_CONTACT is on).
 * Lexi's answers come from TripGalileo's trained bot on iamkratu.ai, through /api/lexi.php (which keeps
 * other brand names, phone numbers and emails out of replies). If that is down, /api/hannah.php (mode "text")
 * answers, then Hannah's knowledge base, and the visitor is offered the enquiry form.
 * Hannah hands questions over with the `tg:open-chat` event ({ question }).
 */
type Msg = { role: 'user' | 'assistant'; content: string; offer?: boolean; at?: string; logged?: boolean };
const STORE = 'tg.lexi.v1';
const SID = 'tg.lexi.sid';
const API = apiUrl('/api/hannah.php');
const LEXI = apiUrl('/api/lexi.php');
const CHAT_LOG = apiUrl('/api/chat-log.php');
const PART = 'tg.lexi.part';
const LEAD = 'tg.lexi.lead';
// the visitor wants a price, a booking or a person: Lexi offers to take their number right in the chat
const WANTS_TEAM = /\b(price|prices|pricing|cost|costs|how much|rate|rates|quote|quotation|book|booking|reserve|availab\w*|call me|call back|callback|contact|talk to|speak to|agent|human|person|someone|enquir\w*|inquir\w*|plan my|package for|budget|visa|visas)\b/i;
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
const WELCOME = "Hi, I'm Lexi 👋 Ask me about trips, visas or TripGalileo.";
const newSid = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
const sid = () => {
  try { let v = sessionStorage.getItem(SID); if (!v) { v = newSid(); sessionStorage.setItem(SID, v); } return v; } catch { return newSid(); }
};

const CHIPS: Record<string, string[]> = {
  business: ['What is TripGalileo?', 'How does the AI itinerary work?', 'How do I list my packages?', 'How much does it cost?'],
  marketplace: ['What can I book on TripGalileo?', 'How do I send an enquiry?', 'Do you help with visas?', 'What is TripGalileo?'],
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

/** launcher={false}: no floating button or greeting; the chat opens only when Hannah hands a question over (her tour page). */
export const ContactDock: React.FC<{ tenant: TenantConfig; launcher?: boolean }> = ({ tenant, launcher = true }) => {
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
  useEffect(() => { if (open) setTimeout(() => field.current?.focus(), 250); }, [open]);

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

  const ask = useCallback(async (q: string) => {
    const text = q.trim();
    if (!text || busy) return;
    const history = msgs.slice(-8).map(({ role, content }) => ({ role, content }));
    setMsgs((m) => [...m, { role: 'user', content: text, at: new Date().toISOString() }]);
    setInput('');
    setBusy(true);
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
        body: JSON.stringify({ message: text.slice(0, 1000), session: sid() }),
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
      answer = lexiOff
        ? 'Sorry, I can only help with questions about TripGalileo. For anything else, send us an enquiry and our team will get back to you.'
        : SHOW_CONTACT
          ? "I couldn't find a good answer to that right now. Our travel team will happily help on WhatsApp or by email."
          : "I couldn't find a good answer to that right now. Send us an enquiry and our travel team will get back to you.";
      offer = true;
    }
    setMsgs((m) => [...m, { role: 'assistant', content: answer, offer, at: new Date().toISOString() }]);
    setBusy(false);
    if (!savedLead() && (offer || WANTS_TEAM.test(text))) setEnquiry(true);
  }, [busy, msgs, page]);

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

  if (path.startsWith('/interactive-demo') || path.startsWith('/crm')) return null;
  return (
    <div className={`cdock ${open ? 'is-open' : ''} ${pos ? 'is-moved' : ''} ${onLeft ? 'is-left' : ''} ${onTop ? 'is-top' : ''}`} style={dockStyle}>
      {open && (
        <section className="cdock-panel" role="dialog" aria-label="Lexi, TripGalileo's chat assistant">
          <header className="cdock-head">
            <span className="cdock-ic"><Sparkles size={18} /></span>
            <div><b>Lexi</b><small><i /> TripGalileo · AI assistant</small></div>
            {msgs.length > 0 && <button type="button" onClick={() => { flushLog(); setMsgs([]); try { sessionStorage.setItem(SID, newSid()); } catch { /* ignore */ } }} aria-label="New chat" title="New chat"><RotateCcw size={16} /></button>}
            <button type="button" onClick={() => { flushLog(); setOpen(false); }} aria-label="Close chat"><X size={18} /></button>
          </header>
          <div className="cdock-log" ref={log}>
            <div className="cdock-msg is-a"><Rich text={WELCOME} /></div>
            {msgs.map((m, i) => (
              <div key={i} className={`cdock-msg ${m.role === 'user' ? 'is-u' : 'is-a'}`}>
                <Rich text={m.content} />
                {m.offer && (
                  <span className="cdock-offer">
                    {SHOW_CONTACT ? (
                      <>
                        <a href={wa} target="_blank" rel="noopener noreferrer"><MessageCircle size={14} /> WhatsApp</a>
                        <a href={mailto} onClick={openMail}><Mail size={14} /> {email}</a>
                      </>
                    ) : (
                      !savedLead() && <button type="button" onClick={() => setEnquiry(true)}>Request a call back <ArrowUpRight size={13} /></button>
                    )}
                  </span>
                )}
              </div>
            ))}
            {busy && <div className="cdock-msg is-a cdock-typing"><i /><i /><i /></div>}
            {enquiry && !busy && <ChatEnquiry onSend={sendEnquiry} onClose={() => setEnquiry(false)} />}
            {msgs.length === 0 && (
              <div className="cdock-chips">
                {(CHIPS[page] || CHIPS.business).map((c) => <button key={c} type="button" onClick={() => ask(c)}>{c}</button>)}
              </div>
            )}
          </div>
          <form className="cdock-in" onSubmit={(e) => { e.preventDefault(); ask(input); }}>
            <textarea
              ref={field}
              rows={1}
              value={input}
              maxLength={500}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(input); } }}
              placeholder="Ask Lexi about TripGalileo…"
              aria-label="Your message"
            />
            <button type="submit" disabled={!input.trim() || busy} aria-label="Send"><Send size={17} /></button>
          </form>
          <footer className="cdock-foot">
            {SHOW_CONTACT
              ? <a href={wa} target="_blank" rel="noopener noreferrer">Talk to a person on WhatsApp <ArrowUpRight size={13} /></a>
              : <small>AI can make mistakes. Check important details with our team.</small>}
          </footer>
        </section>
      )}

      {tease && !open && (
        <div className="cdock-tease" role="status">
          <button type="button" className="cdock-tease-x" onClick={() => setTease(false)} aria-label="Dismiss"><X size={13} /></button>
          <button type="button" className="cdock-tease-b" onClick={() => { setTease(false); setOpen(true); }}>
            <b>Hi, I'm Lexi 👋</b>
            <span>Ask me anything about TripGalileo.</span>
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
        {SHOW_CONTACT && <>
        <a className="cdock-btn is-wa floating-whatsapp-alt" href={wa} target="_blank" rel="noopener noreferrer" aria-label="Chat with us on WhatsApp">
          <MessageCircle size={24} />
          <span className="cdock-tip">WhatsApp</span>
        </a>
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
