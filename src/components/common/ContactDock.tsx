import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MessageCircle, Mail, Phone, Sparkles, X, Send, ArrowUpRight, RotateCcw } from 'lucide-react';
import { TenantConfig } from '../../types/travel';
import { generateWhatsAppLink } from '../../utils/whatsapp';
import { useRoute, navigate } from '../../router';

/**
 * Bottom-right contact stack: the AI chat assistant, WhatsApp, a phone call and Gmail.
 * The chat assistant writes answers about TripGalileo, tours and travel through /api/hannah.php (mode "text").
 * If the AI is not available it answers from Hannah's knowledge base, and always offers WhatsApp / email.
 * Hannah hands questions over with the `tg:open-chat` event ({ question }).
 *
 * The floating AI chat is TripGalileo's trained bot on iamkratu.ai, shown in an iframe inside our panel.
 * Set CHAT_FRAME to '' to go back to our own chat (below).
 */
type Msg = { role: 'user' | 'assistant'; content: string; offer?: boolean };
const STORE = 'tg.chat.v1';
const API = '/api/hannah.php';

const CHIPS: Record<string, string[]> = {
  business: ['What is TripGalileo?', 'How does the AI itinerary work?', 'How do I list my packages?', 'Book a demo'],
  marketplace: ['Best time to visit Bali?', 'Plan 5 days in Kashmir', 'Do I need a visa for Dubai?', 'Family trip ideas in India'],
  customer: ['Where are my bookings?', 'How do I change my trip?', 'Visa help', 'Talk to the team']
};

type BrainLike = { reply: (t: string) => { text?: string; fallback?: boolean } };
let brainPromise: Promise<BrainLike | null> | null = null;
const localBrain = () => {
  if (!brainPromise) {
    const make = (window as unknown as { NexoraHannahBrain?: (kb: unknown) => BrainLike }).NexoraHannahBrain;
    brainPromise = make
      ? fetch('/hannah/hannah-knowledge.json').then((r) => r.json()).then((kb) => make(kb)).catch(() => null)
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

/** TripGalileo's trained bot on iamkratu.ai (its hosted chat page, in an iframe). The key is a public embed key. */
const CHAT_FRAME = 'https://iamkratu.ai/customer-chat/?key=3b381ebe07ec22f42ee075e82e45e330';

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

export const ContactDock: React.FC<{ tenant: TenantConfig }> = ({ tenant }) => {
  const { path } = useRoute();
  const page = path === '/' ? 'business' : path.startsWith('/account') ? 'customer' : 'marketplace';
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>(() => {
    try { return JSON.parse(sessionStorage.getItem(STORE) || '[]') as Msg[]; } catch { return []; }
  });
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const aiDown = useRef(false);

  const email = tenant.contactEmail || 'ops.tripgalileo@gmail.com';
  const phone = (tenant.contactPhone || '+91 8884700008').trim();
  const mailto = `mailto:${email}?subject=${encodeURIComponent('Enquiry from tripgalileo.com')}`;
  const gmail = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email)}&su=${encodeURIComponent('Enquiry from tripgalileo.com')}`;
  // computers: Gmail in a new tab; phones: the mail app (Gmail on most phones)
  const openMail = (e: React.MouseEvent) => {
    if (window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) { e.preventDefault(); window.open(gmail, '_blank', 'noopener'); }
  };
  const [tease, setTease] = useState(false);
  // the iframe loads the first time the chat opens, then stays (so the conversation survives closing it)
  const [framed, setFramed] = useState(false);
  const [frameReady, setFrameReady] = useState(false);
  useEffect(() => { if (open && CHAT_FRAME) setFramed(true); }, [open]);
  const wa = generateWhatsAppLink(tenant.whatsappNumber, `Hi ${tenant.agencyName}! I'm on tripgalileo.com and would like some help.`);

  useEffect(() => { try { sessionStorage.setItem(STORE, JSON.stringify(msgs.slice(-30))); } catch { /* private mode */ } }, [msgs]);
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight, behavior: 'smooth' }); }, [msgs, busy, open]);
  useEffect(() => { if (open) setTimeout(() => field.current?.focus(), 250); }, [open]);

  // a small "ask our AI" note, once per visit (not on the business page, where Hannah greets)
  useEffect(() => {
    if (page === 'business' || open) { setTease(false); return; }
    try { if (sessionStorage.getItem(TEASE)) return; } catch { return; }
    const show = window.setTimeout(() => { setTease(true); try { sessionStorage.setItem(TEASE, '1'); } catch { /* ignore */ } }, 6000);
    return () => window.clearTimeout(show);
  }, [page, open]);
  useEffect(() => {
    if (!tease) return;
    const hide = window.setTimeout(() => setTease(false), 12000);
    return () => window.clearTimeout(hide);
  }, [tease]);

  const ask = useCallback(async (q: string) => {
    const text = q.trim();
    if (!text || busy) return;
    const history = msgs.slice(-8).map(({ role, content }) => ({ role, content }));
    setMsgs((m) => [...m, { role: 'user', content: text }]);
    setInput('');
    setBusy(true);
    let answer = '';
    let offer = false;
    if (!aiDown.current) {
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
    if (!answer) {
      const brain = await localBrain();
      const r = brain?.reply(text);
      if (r?.text && !r.fallback) answer = r.text;
      else {
        answer = SHOW_CONTACT
          ? "I couldn't find a good answer to that right now. Our travel team will happily help on WhatsApp or by email."
          : "I couldn't find a good answer to that right now. Send us an enquiry and our travel team will get back to you.";
        offer = true;
      }
    }
    setMsgs((m) => [...m, { role: 'assistant', content: answer, offer }]);
    setBusy(false);
  }, [busy, msgs, page]);

  // Hannah hands a question over
  useEffect(() => {
    const on = (e: Event) => {
      const q = ((e as CustomEvent).detail || {}).question as string | undefined;
      setOpen(true);
      // the iframe chat can't be typed into from here, so the visitor asks it again there
      if (q && !CHAT_FRAME) setTimeout(() => ask(q), 300);
    };
    window.addEventListener('tg:open-chat', on);
    return () => window.removeEventListener('tg:open-chat', on);
  }, [ask]);

  if (path.startsWith('/interactive-demo') || path.startsWith('/crm')) return null;
  return (
    <div className={`cdock ${open ? 'is-open' : ''}`}>
      {CHAT_FRAME && framed && (
        <section className="cdock-panel is-frame" role="dialog" aria-label="TripGalileo chat assistant" style={open ? undefined : { display: 'none' }}>
          {!frameReady && <span className="cdock-frame-load">Loading chat…</span>}
          <iframe src={CHAT_FRAME} title="TripGalileo AI chat" allow="microphone; autoplay" onLoad={() => setFrameReady(true)} />
        </section>
      )}
      {open && !CHAT_FRAME && (
        <section className="cdock-panel" role="dialog" aria-label="TripGalileo chat assistant">
          <header className="cdock-head">
            <span className="cdock-ic"><Sparkles size={18} /></span>
            <div><b>TripGalileo Assistant</b><small><i /> AI · TripGalileo &amp; travel</small></div>
            {msgs.length > 0 && <button type="button" onClick={() => setMsgs([])} aria-label="New chat" title="New chat"><RotateCcw size={16} /></button>}
            <button type="button" onClick={() => setOpen(false)} aria-label="Close chat"><X size={18} /></button>
          </header>
          <div className="cdock-log" ref={log}>
            <div className="cdock-msg is-a"><Rich text={"Hi! I'm TripGalileo's chat assistant. Ask me about TripGalileo, or anything about tours and travel: destinations, visas, best seasons, trip ideas."} /></div>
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
                      <button type="button" onClick={() => { setOpen(false); navigate('/enquiry'); }}>Send an enquiry <ArrowUpRight size={13} /></button>
                    )}
                  </span>
                )}
              </div>
            ))}
            {busy && <div className="cdock-msg is-a cdock-typing"><i /><i /><i /></div>}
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
              placeholder="Ask about TripGalileo or travel…"
              aria-label="Your message"
            />
            <button type="submit" disabled={!input.trim() || busy} aria-label="Send"><Send size={17} /></button>
          </form>
          <footer className="cdock-foot">
            {SHOW_CONTACT
              ? <a href={wa} target="_blank" rel="noopener noreferrer">Talk to a person on WhatsApp <ArrowUpRight size={13} /></a>
              : <small>AI answers can make mistakes. Please check important details with our team.</small>}
          </footer>
        </section>
      )}

      {tease && !open && (
        <div className="cdock-tease" role="status">
          <button type="button" className="cdock-tease-x" onClick={() => setTease(false)} aria-label="Dismiss"><X size={13} /></button>
          <button type="button" className="cdock-tease-b" onClick={() => { setTease(false); setOpen(true); }}>
            <b>Questions about a trip?</b>
            <span>Ask our AI about destinations, visas, seasons or TripGalileo.</span>
          </button>
        </div>
      )}

      <div className="cdock-stack">
        <button type="button" className="cdock-btn is-ai" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? 'Close chat assistant' : 'Open AI chat assistant'}>
          {open ? <X size={24} /> : <Sparkles size={24} />}
          <span className="cdock-tip">{open ? 'Close chat' : 'Chat with AI'}</span>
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
      </div>
    </div>
  );
};
