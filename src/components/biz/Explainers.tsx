import React, { useEffect, useState } from 'react';
import { Store, Inbox, Sparkles, MessageCircle, Wallet, BarChart3, Check, Plane, UserPlus, ListChecks, Rocket } from 'lucide-react';
import { useInView } from '../voyage/motion';

/** Cycles 0..n-1 while visible; clicking a step shows it longer before moving on. */
function useCycle(n: number, ms: number, active: boolean): [number, (i: number) => void] {
  const [state, setState] = useState({ i: 0, wait: ms });
  useEffect(() => {
    if (!active) return;
    const t = window.setTimeout(() => setState((s) => ({ i: (s.i + 1) % n, wait: ms })), state.wait);
    return () => window.clearTimeout(t);
  }, [state, active, n, ms]);
  return [state.i, (x: number) => setState({ i: x, wait: 9000 })];
}

/* ── 1. The product as one flow: a booking travels through every tool ── */
const FLOW = [
  { icon: Store, t: 'Marketplace', d: 'Travellers find your packages on TripGalileo.' },
  { icon: Inbox, t: 'CRM', d: 'Every enquiry lands in one pipeline, assigned to your team.' },
  { icon: Sparkles, t: 'AI', d: 'A day-by-day itinerary with hotels, drafted in seconds.' },
  { icon: MessageCircle, t: 'Quote', d: 'Sent on WhatsApp. The customer approves online.' },
  { icon: Wallet, t: 'Payment', d: 'Advance and instalments tracked, receipts sent.' },
  { icon: BarChart3, t: 'Dashboard', d: 'Bookings and money in, at a glance.' }
];

export const ProductFlow: React.FC = () => {
  const [ref, seen] = useInView<HTMLDivElement>(0.35);
  const [i, go] = useCycle(FLOW.length, 2600, seen);
  const pct = (i / (FLOW.length - 1)) * 100;
  return (
    <div ref={ref} className={`fl ${seen ? 'is-in' : ''}`}>
      <div className="fl-track" style={{ ['--pn' as string]: pct / 100 } as React.CSSProperties}>
        <span className="fl-line" />
        <span className="fl-fill" />
        <span className="fl-plane"><Plane size={16} /></span>
        {FLOW.map((f, k) => {
          const I = f.icon;
          return (
            <button key={f.t} type="button" className={`fl-node ${k === i ? 'is-on' : k < i ? 'is-done' : ''}`} onClick={() => go(k)} style={{ ['--k' as string]: k } as React.CSSProperties}>
              <span className="fl-dot"><I size={20} /></span>
              <span className="fl-t"><b>{f.t}</b>{k === i && <small className="fl-d">{f.d}</small>}</span>
            </button>
          );
        })}
      </div>
      <p className="fl-caption" key={i} aria-live="polite">{FLOW[i].d}</p>
    </div>
  );
};

/* ── 2. Platform fee only: enquiries flow past, only confirmed bookings carry a fee ── */
const ENQ = [
  { n: 'Bali · 2 adults', ok: true },
  { n: 'Goa · 4 friends', ok: false },
  { n: 'Dubai · family', ok: true },
  { n: 'Kerala · couple', ok: false },
  { n: 'Kashmir · 6 pax', ok: false },
  { n: 'Thailand · 2 adults', ok: true }
];

export const FeeFlow: React.FC = () => {
  const [ref, seen] = useInView<HTMLDivElement>(0.35);
  return (
    <div ref={ref} className={`ff ${seen ? 'is-in' : ''}`} aria-label="Only confirmed bookings carry a platform fee">
      <div className="ff-lanes">
        <span className="ff-gate"><i />Confirmed?</span>
        {ENQ.map((e, k) => (
          <div key={e.n} className={`ff-item ${e.ok ? 'ok' : 'no'}`} style={{ ['--k' as string]: k } as React.CSSProperties}>
            <span className="ff-chip">{e.n}</span>
            <span className="ff-out">{e.ok ? <><Check size={13} /> Booked · fee</> : 'No booking · ₹0'}</span>
          </div>
        ))}
      </div>
      <div className="ff-legend">
        <span><i className="ok" /> Confirmed booking: small platform fee</span>
        <span><i /> Enquiry only: you pay nothing</span>
      </div>
    </div>
  );
};

/* ── 3. Getting started: a line draws through three steps ── */
const STEPS = [
  { icon: UserPlus, t: 'Say hello', d: 'Book a demo or sign up as a partner.' },
  { icon: ListChecks, t: 'Add your packages', d: 'They go live on the marketplace after a quick review.' },
  { icon: Rocket, t: 'Start selling', d: 'Handle enquiries, quotes and bookings in one place.' }
];

export const StepsLine: React.FC = () => {
  const [ref, seen] = useInView<HTMLOListElement>(0.4);
  return (
    <ol ref={ref} className={`sl ${seen ? 'is-in' : ''}`}>
      {STEPS.map((s, k) => {
        const I = s.icon;
        return (
          <li key={s.t} style={{ ['--k' as string]: k } as React.CSSProperties}>
            <span className="sl-ic"><I size={22} /></span>
            <b>{s.t}</b>
            <p>{s.d}</p>
          </li>
        );
      })}
    </ol>
  );
};

/* ── 4. AI: a prompt types itself, then the itinerary builds day by day (loops) ── */
const PROMPTS = [
  { q: '6 nights Kashmir, family of 4, houseboat', days: ['Srinagar · Dal Lake shikara & houseboat', 'Gulmarg · gondola ride', 'Pahalgam · Betaab valley', 'Sonmarg day trip', 'Srinagar · Mughal gardens', 'Departure'] },
  { q: '5 nights Bali honeymoon, 4-star villa', days: ['Arrive · Seminyak sunset', 'Ubud · rice terraces', 'Kintamani volcano', 'Nusa Penida islands', 'Spa & free day', 'Departure'] },
  { q: '4 nights Dubai with kids', days: ['Arrive · Dubai Marina cruise', 'City tour & Burj Khalifa', 'Desert safari', 'Theme park day', 'Departure'] }
];

export const AiTyping: React.FC = () => {
  const [ref, seen] = useInView<HTMLDivElement>(0.35);
  const [i] = useCycle(PROMPTS.length, 7500, seen);
  const p = PROMPTS[i];
  return (
    <div ref={ref} className={`ai ${seen ? 'is-in' : ''}`}>
      <div className="ai-q" key={`q${i}`}>
        <Sparkles size={16} />
        <span className="ai-type" style={{ ['--n' as string]: p.q.length } as React.CSSProperties}>{p.q}</span>
      </div>
      <ol className="ai-days" key={`d${i}`}>
        {p.days.map((d, k) => (
          <li key={d} style={{ ['--k' as string]: k } as React.CSSProperties}><b>Day {k + 1}</b><span>{d}</span></li>
        ))}
      </ol>
      <div className="ai-done" key={`f${i}`}><Check size={14} /> Hotels and photos added · ready to quote</div>
    </div>
  );
};
