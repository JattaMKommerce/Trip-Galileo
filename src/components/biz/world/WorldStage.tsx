import React, { useEffect, useRef, useState } from 'react';
import { Bot, CheckCheck, CreditCard, Inbox, MessageCircle, Sparkles } from 'lucide-react';
import type { ClayWorld, Landmark } from './clayWorld';

/**
 * The landing hero's world: the clay Earth with the world's favourite places (clayWorld.ts), and a phone
 * that shows TripGalileo running a trip by itself while the Earth turns to where the enquiry came from:
 * enquiry in → AI itinerary → quote on WhatsApp → advance paid. The trips are samples (marked so).
 * three.js loads only here, after the page; without WebGL the fallback (the earlier showcase) shows.
 */

interface Story { key: string; place: string; who: string; trip: string; price: string; from: string }
const STORIES: Story[] = [
  { key: 'fuji', place: 'Japan', who: 'Aarav & Meera', trip: 'Tokyo · Kyoto · Mt Fuji · 7N', price: '₹2,48,000', from: 'Website' },
  { key: 'santorini', place: 'Santorini', who: 'Riya & Kabir', trip: 'Athens · Santorini honeymoon · 6N', price: '₹2,10,000', from: 'Instagram' },
  { key: 'maldives', place: 'Maldives', who: 'The Shah family', trip: 'Water villa · all inclusive · 4N', price: '₹1,86,000', from: 'WhatsApp' },
  { key: 'eiffel', place: 'Paris', who: 'Neha & friends', trip: 'Paris · Swiss Alps · 8N', price: '₹3,12,000', from: 'Marketplace' },
  { key: 'burj', place: 'Dubai', who: 'Vikram S.', trip: 'Desert safari · Burj Khalifa · 5N', price: '₹96,000', from: 'Website' },
  { key: 'bali', place: 'Bali', who: 'Sneha & Arjun', trip: 'Ubud · Nusa Penida · 6N', price: '₹1,24,000', from: 'Marketplace' }
];
const STEPS = [
  { icon: Inbox, label: 'New enquiry' },
  { icon: Sparkles, label: 'AI itinerary ready' },
  { icon: MessageCircle, label: 'Quote sent on WhatsApp' },
  { icon: CreditCard, label: 'Advance paid' }
];
const STEP_MS = 1700;

const webgl = () => {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
};

export const WorldStage: React.FC<{ fallback: React.ReactNode }> = ({ fallback }) => {
  const host = useRef<HTMLDivElement>(null);
  const worldRef = useRef<ClayWorld | null>(null);
  const [ok, setOk] = useState(() => typeof window !== 'undefined' && webgl());
  const [ready, setReady] = useState(false);
  const [hover, setHover] = useState<{ l: Landmark; x: number; y: number } | null>(null);
  const [story, setStory] = useState(0);
  const [step, setStep] = useState(0);
  const [pin, setPin] = useState<{ x: number; y: number; dx: number } | null>(null);
  const card = useRef<HTMLSpanElement | null>(null);
  const s = STORIES[story];

  // the world itself
  useEffect(() => {
    if (!ok || !host.current) return;
    let gone = false;
    let io: IntersectionObserver | null = null;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    import('./clayWorld').then(({ ClayWorld: W }) => {
      if (gone || !host.current) return;
      try {
        const w = new W(host.current, { reducedMotion: reduced, onHover: (l, x, y) => setHover(l ? { l, x, y } : null) });
        worldRef.current = w;
        w.focus(STORIES[0].key);
        io = new IntersectionObserver(([e]) => (e.isIntersecting && !document.hidden ? w.start() : w.stop()), { threshold: 0.05 });
        io.observe(host.current);
        setReady(true);
      } catch {
        setOk(false);
      }
    }).catch(() => setOk(false));
    const vis = () => { const w = worldRef.current; if (!w) return; if (document.hidden) w.stop(); else w.start(); };
    document.addEventListener('visibilitychange', vis);
    return () => {
      gone = true;
      io?.disconnect();
      document.removeEventListener('visibilitychange', vis);
      worldRef.current?.dispose();
      worldRef.current = null;
    };
  }, [ok]);

  // the story: each place goes enquiry → paid, then the Earth turns to the next one
  useEffect(() => {
    if (!ready) return;
    const t = window.setTimeout(() => {
      if (step < STEPS.length - 1) setStep(step + 1);
      else {
        const next = (story + 1) % STORIES.length;
        setStory(next);
        setStep(0);
        worldRef.current?.focus(STORIES[next].key);
      }
    }, step === STEPS.length - 1 ? STEP_MS * 1.6 : STEP_MS);
    return () => clearTimeout(t);
  }, [ready, step, story]);

  // the callout follows the place on screen as the Earth turns
  useEffect(() => {
    if (!ready) return;
    const id = window.setInterval(() => {
      const at = worldRef.current?.screenOf(s.key);
      const box = host.current?.getBoundingClientRect();
      if (!at || !box) return setPin(null);
      // the callout opens to the right of the place, slid back so it always stays on screen
      const w = card.current?.offsetWidth ?? 200;
      const lo = Math.max(0, -box.left) + 8, hi = Math.min(box.width, window.innerWidth - box.left) - 8;
      let dx = 14;
      if (at.x + dx + w > hi) dx = hi - w - at.x;
      if (at.x + dx < lo) dx = lo - at.x;
      setPin({ x: at.x, y: at.y, dx });
    }, 80);
    return () => clearInterval(id);
  }, [ready, s.key]);

  if (!ok) return <>{fallback}</>;
  const Icon = STEPS[step].icon;
  return (
    <div className={`bz-world ${ready ? 'is-ready' : ''}`}>
      <div className="bz-world-sky" aria-hidden />
      <div ref={host} className="bz-world-canvas" role="img" aria-label="A clay globe with the Eiffel Tower, the Taj Mahal, Mount Fuji, Santorini and more, and paper planes flying between them" />

      {pin && (
        <div className="bz-world-pin" style={{ transform: `translate(${pin.x}px, ${pin.y}px)` }} aria-hidden>
          <i className="bz-world-pin-dot" />
          <span ref={card} className={`bz-world-pin-card step-${step}`} style={{ left: pin.dx }} key={`${story}-${step}`}>
            <Icon size={14} /> {STEPS[step].label} · {s.place}
          </span>
        </div>
      )}
      {hover && (
        <div className="bz-world-tip" style={{ transform: `translate(${hover.x}px, ${hover.y}px)` }} aria-hidden>
          <b>{hover.l.name}</b><span>{hover.l.country}</span>
        </div>
      )}

      {/* the phone: TripGalileo doing the work */}
      <div className="bz-wphone" aria-label={`Sample: ${s.who}, ${s.trip}`}>
        <div className="bz-wphone-notch" />
        <div className="bz-wphone-head">
          <span className="bz-wphone-logo"><Bot size={14} /></span>
          <div><b>TripGalileo</b><small>Automation · live demo</small></div>
        </div>
        <div className="bz-wphone-trip" key={story}>
          <small>{s.from} · sample trip</small>
          <b>{s.who}</b>
          <span>{s.trip}</span>
          <strong>{s.price}</strong>
        </div>
        <ol className="bz-wphone-steps">
          {STEPS.map((x, i) => {
            const I = x.icon;
            return (
              <li key={x.label} className={i < step ? 'is-done' : i === step ? 'is-now' : ''}>
                <span className="bz-wphone-dot">{i < step ? <CheckCheck size={12} /> : <I size={12} />}</span>
                {x.label}
              </li>
            );
          })}
        </ol>
        <div className="bz-wphone-foot">No one typed a thing.</div>
      </div>

      <p className="bz-world-hint" aria-hidden>Drag to spin the world</p>
    </div>
  );
};
