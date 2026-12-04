import React, { useEffect, useRef, useState } from 'react';
import { Sparkles, Plus, Globe, MessageCircle, Store, Check, Wallet, Send, BadgeCheck, type LucideIcon } from 'lucide-react';
import { useInView } from '../voyage/motion';
import { img } from '../../data/images';

/**
 * Hero showcase, "two sides of one trip": the traveller's phone and the agency's pipeline tell the same story at once.
 *   1 Enquiry   the traveller asks Hannah; the lead drops into New
 *   2 AI quote  AI drafts the trip; the card moves to Quoted and the quote lands on the phone
 *   3 Confirmed the traveller replies yes; the card moves to Confirmed
 *   4 Paid      the advance arrives and the receipt goes out
 * Drawn on a fixed 640×620 stage and scaled to fit, so it never crops. Sample data only.
 */
const W = 640, H = 620, LOOP = 12000;
const PHASES = [
  { t: 0, label: 'Enquiry' },
  { t: 3000, label: 'AI quote' },
  { t: 6000, label: 'Confirmed' },
  { t: 9000, label: 'Paid' }
];

const on = (t: number, at: number) => t >= at;
const fade = (t: number, at: number, dur = 400): React.CSSProperties => {
  const k = Math.max(0, Math.min(1, (t - at) / dur));
  return { opacity: k, transform: `translateY(${(1 - k) * 10}px)` };
};

const STATIC: Record<number, Array<[string, string, string, string?]>> = {
  0: [['Arjun M.', 'Kerala · Family · 6N', 'WhatsApp'], ['Neha K.', 'Dubai · 4N', 'Website']],
  1: [['Vikram S.', 'Goa · 3N', 'Marketplace', '₹48,000'], ['Meera J.', 'Thailand · 5N', 'Website', '₹96,500']],
  2: [['Sneha R.', 'Maldives · 4N', 'Website', '₹2,10,000'], ['Kavya I.', 'Switzerland · 7N', 'Marketplace', '₹3,40,000']]
};
const SRC_IC: Record<string, LucideIcon> = { WhatsApp: MessageCircle, Website: Globe, Marketplace: Store, 'Hannah AI': Sparkles };

export const HeroShowcase: React.FC = () => {
  const [ref, seen] = useInView<HTMLDivElement>(0.2);
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [t, setT] = useState(PHASES[2].t + 1600); // a good still frame before it starts
  const [run, setRun] = useState(true);

  // scale the fixed stage to its column
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setScale(Math.min(1, el.clientWidth / W));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // the story clock (only while on screen, never with reduced motion)
  useEffect(() => {
    if (!seen || !run || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0, last = 0;
    const tick = (now: number) => {
      if (last) { const dt = Math.min(64, now - last); setT((x) => (x + dt) % LOOP); }
      last = now;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [seen, run]);

  const phase = t >= 9000 ? 3 : t >= 6000 ? 2 : t >= 3000 ? 1 : 0;
  const col = t < 4200 ? 0 : t < 7400 ? 1 : 2;           // where the trip card sits on the board
  const dropped = on(t, 1600);
  const drafting = t >= 3000 && t < 4200;
  const approved = on(t, 7000);
  const ending = t > 11500;                               // soft fade before the loop restarts
  const counts = [3 + (dropped && col === 0 ? 1 : 0), 2 + (col === 1 ? 1 : 0), 4 + (col === 2 ? 1 : 0)];

  return (
    <div className="hx" ref={ref}>
      <div className="hx-fit" ref={box} style={{ height: H * scale }}>
        <div className="hx-stage" style={{ width: W, height: H, transform: `scale(${scale})`, opacity: ending ? 0.35 : 1 }}>

          {/* ── your team: the pipeline ── */}
          <span className="hx-tag is-team">Your team</span>
          <div className="hx-board">
            <div className="hx-bhead">
              <div><b>Pipeline</b><small>This week · sample data</small></div>
              <span className="hx-avs"><i>P</i><i>A</i><i>R</i></span>
              <span className="hx-add"><Plus size={14} /> Query</span>
            </div>
            <div className="hx-chan">
              {['Website', 'WhatsApp', 'Marketplace', 'Hannah AI'].map((c) => {
                const I = SRC_IC[c];
                return <span key={c} className={c === 'Hannah AI' && t > 300 && t < 1800 ? 'is-live' : ''}><I size={13} /> {c}</span>;
              })}
            </div>
            <div className="hx-cols">
              {['New', 'Quoted', 'Confirmed'].map((name, ci) => (
                <div key={name} className="hx-col">
                  <div className="hx-colh"><b>{name}</b><em className={ci === col && dropped ? 'is-bump' : ''} key={`${name}-${counts[ci]}`}>{counts[ci]}</em></div>
                  <div className="hx-slot" />
                  {STATIC[ci].map(([n, d, s, v]) => {
                    const I = SRC_IC[s];
                    return (
                      <div key={n} className="hx-card">
                        <b>{n}</b><small>{d}</small>
                        <span className="hx-meta"><span className="hx-src is-ic" title={s}><I size={11} /></span>{v ? <strong>{v}</strong> : <span className="hx-srcname">{s}</span>}{ci === 2 && <Check size={13} className="hx-ok" />}</span>
                      </div>
                    );
                  })}
                </div>
              ))}
              {/* the trip we follow */}
              <div className={`hx-card is-hero ${dropped ? 'is-in' : ''} ${drafting ? 'is-drafting' : ''} ${col === 2 ? 'is-won' : ''}`} style={{ ['--c' as string]: col }}>
                <span className="hx-thumb" style={{ backgroundImage: `url(${img('bali', 200)})` }} />
                <span className="hx-hero-txt">
                  <b>Riya &amp; Kabir</b>
                  <small>{drafting ? 'AI is drafting the trip…' : 'Bali · Honeymoon · 5N'}</small>
                  <span className="hx-meta">
                    {col === 0 ? <span className="hx-src is-ai"><Sparkles size={11} /> Hannah AI</span> : <strong className="is-l">₹1,24,000</strong>}
                    {col === 2 && <BadgeCheck size={14} className="hx-ok" />}
                  </span>
                </span>
              </div>
            </div>
          </div>

          {/* ── your business at a glance ── */}
          <div className="hx-week">
            {([['Enquiries', 11 + (dropped ? 1 : 0)], ['Quotes sent', 7 + (col >= 1 ? 1 : 0)], ['Confirmed', 4 + (col === 2 ? 1 : 0)]] as Array<[string, number]>).map(([l, v]) => (
              <div key={l}><small>{l}</small><b key={v}>{v}</b></div>
            ))}
          </div>

          {/* ── your traveller: the phone ── */}
          <span className="hx-tag is-trav">Your traveller</span>
          <div className="hx-phone">
            <i className="hx-notch" />
            <div className="hx-pbar"><img src="/hannah-ai/video/profile.jpg" alt="" /><span><b>Hannah</b><small>TripGalileo · online</small></span></div>
            <div className="hx-chat">
              {on(t, 300) && <div className="hx-msg is-me" style={fade(t, 300)}>Bali honeymoon in June? 5 nights 🌴</div>}
              {t > 900 && t < 1500 && <div className="hx-typing"><i /><i /><i /></div>}
              {on(t, 1500) && <div className="hx-msg" style={fade(t, 1500)}>Lovely! Planning it for you now ✨</div>}
              {on(t, 4600) && (
                <div className="hx-quote" style={fade(t, 4600, 500)}>
                  <span className="hx-qimg" style={{ backgroundImage: `url(${img('bali', 500)})` }}><em>5N / 6D</em></span>
                  <b>Bali Honeymoon</b>
                  <small><Check size={11} /> Villa with private pool</small>
                  <small><Check size={11} /> Transfers & sightseeing</small>
                  <span className="hx-qrow"><strong>₹1,24,000</strong><small>for 2</small></span>
                  <span className={`hx-approve ${approved ? 'is-done' : ''}`}>{approved ? <><Check size={13} /> Yes, let's book!</> : 'Reply "Yes" to book'}{t > 6700 && t < 7200 && <i className="hx-tap" />}</span>
                </div>
              )}
              {on(t, 9400) && <div className="hx-msg is-pay" style={fade(t, 9400)}><Wallet size={13} /> Advance ₹37,200 paid · receipt sent</div>}
            </div>
            <div className="hx-pin"><span>Message</span><Send size={13} /></div>
          </div>

          {/* ── moments ── */}
          {t >= 3500 && t < 6400 && <span className="hx-chip is-ai" style={fade(t, 3500)}><Sparkles size={14} /> AI drafted a 6-day itinerary</span>}
          {t >= 7300 && t < 9600 && <span className="hx-chip is-ok" style={fade(t, 7300)}><BadgeCheck size={14} /> Riya said yes · trip confirmed</span>}
          {t >= 9700 && <span className="hx-chip is-pay" style={fade(t, 9700)}><Wallet size={14} /> ₹37,200 advance received</span>}
          {t >= 7000 && t < 8800 && (
            <div className="hx-confetti" aria-hidden>
              {Array.from({ length: 14 }, (_, k) => <i key={k} style={{ ['--k' as string]: k }} />)}
            </div>
          )}
        </div>
      </div>

      {/* the four steps, clickable */}
      <div className="hx-steps">
        <button type="button" className="hx-play" onClick={() => setRun(!run)} aria-label={run ? 'Pause' : 'Play'}>{run ? '❚❚' : '▶'}</button>
        {PHASES.map((p, k) => {
          const fill = k < phase ? 1 : k === phase ? (t - p.t) / 3000 : 0;
          return (
            <button key={p.label} type="button" className={k === phase ? 'is-on' : ''} onClick={() => setT(p.t + 50)}>
              <i><b style={{ transform: `scaleX(${Math.max(0, Math.min(1, fill))})` }} /></i>{k + 1}. {p.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};
