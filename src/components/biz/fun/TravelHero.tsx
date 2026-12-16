import React, { useEffect, useRef, useState } from 'react';
import { Inbox, Sparkles, MessageCircle, BadgeCheck } from 'lucide-react';
import { img, ImageKey } from '../../../data/images';
import type { ClayPlanet, Landmark, PlanetMark } from '../world/clayWorld';

/**
 * The business landing's hero pieces, made to feel like travel:
 * - PlanetHorizon: the clay Earth rising at the bottom like a little planet, the world's favourite
 *   places standing on its edge as it rolls by (three.js, loaded lazily; nothing shows without WebGL).
 * - Postcards: real destination photos as tilted postcards floating in the sky. Each carries a
 *   sticker that moves on by itself (new enquiry → AI itinerary → quote on WhatsApp → booked),
 *   which is what TripGalileo does for an agency. The trips are labelled as samples.
 */

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const webgl = () => {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
};

export const PlanetHorizon: React.FC = () => {
  const host = useRef<HTMLDivElement>(null);
  const planet = useRef<ClayPlanet | null>(null);
  const [ok, setOk] = useState(() => typeof window !== 'undefined' && webgl());
  const [ready, setReady] = useState(false);
  const [top, setTop] = useState<PlanetMark[]>([]);
  const [hover, setHover] = useState<{ l: Landmark; x: number; y: number } | null>(null);

  useEffect(() => {
    if (!ok || !host.current) return;
    let gone = false;
    let io: IntersectionObserver | null = null;
    import('../world/clayWorld').then(({ ClayPlanet: P }) => {
      if (gone || !host.current) return;
      try {
        const p = new P(host.current, { reducedMotion: reduced(), onHover: (l, x, y) => setHover(l ? { l, x, y } : null) });
        planet.current = p;
        io = new IntersectionObserver(([e]) => (e.isIntersecting && !document.hidden ? p.start() : p.stop()), { threshold: 0.02 });
        io.observe(host.current);
        setReady(true);
      } catch {
        setOk(false);
      }
    }).catch(() => setOk(false));
    const vis = () => { const p = planet.current; if (!p) return; if (document.hidden) p.stop(); else p.start(); };
    document.addEventListener('visibilitychange', vis);
    return () => {
      gone = true;
      io?.disconnect();
      document.removeEventListener('visibilitychange', vis);
      planet.current?.dispose();
      planet.current = null;
    };
  }, [ok]);

  // the name tag over the place at the top of the planet
  useEffect(() => {
    if (!ready) return;
    const id = window.setInterval(() => setTop(planet.current?.onTop() ?? []), 60);
    return () => clearInterval(id);
  }, [ready]);

  if (!ok) return <div className="tv-planet is-flat" aria-hidden />;
  return (
    <div className={`tv-planet ${ready ? 'is-ready' : ''}`}>
      <div ref={host} className="tv-planet-canvas" role="img" aria-label="A little clay planet rolling by, with Mount Fuji, the Eiffel Tower, the Taj Mahal, Santorini, the Pyramids and more standing on it" />
      {top.map((m) => (
        <span key={m.l.key} className="tv-tag" style={{ transform: `translate(${m.x}px, ${m.y}px)` }} aria-hidden>
          <b>{m.l.name}</b> {m.l.country}
        </span>
      ))}
      {hover && (
        <span className="tv-tag is-hover" style={{ transform: `translate(${hover.x}px, ${hover.y - 24}px)` }} aria-hidden>
          <b>{hover.l.name}</b> {hover.l.country}
        </span>
      )}
    </div>
  );
};

const STEPS = [
  { label: 'New enquiry', icon: Inbox },
  { label: 'AI itinerary ready', icon: Sparkles },
  { label: 'Quote on WhatsApp', icon: MessageCircle },
  { label: 'Advance paid', icon: BadgeCheck }
];

interface Card { photo: ImageKey; place: string; who: string; nights: number }
const LEFT: Card[] = [
  { photo: 'japan', place: 'Kyoto', who: 'Aarav & Meera', nights: 7 },
  { photo: 'greece', place: 'Santorini', who: 'Riya & Kabir', nights: 6 },
  { photo: 'balloons', place: 'Cappadocia', who: 'The Kapoors', nights: 5 }
];
const RIGHT: Card[] = [
  { photo: 'maldives', place: 'Maldives', who: 'Sara & Dev', nights: 4 },
  { photo: 'switzerland', place: 'Swiss Alps', who: 'Iyer family', nights: 8 },
  { photo: 'bali', place: 'Bali', who: '4 friends', nights: 6 }
];

const Postcard: React.FC<{ c: Card; i: number; step: number }> = ({ c, i, step }) => {
  const s = STEPS[step];
  const Icon = s.icon;
  const booked = step === STEPS.length - 1;
  return (
    <figure className={`tv-card c${i} ${booked ? 'is-booked' : ''}`}>
      <span className="tv-card-photo"><img src={img(c.photo, 420)} alt="" loading="eager" /></span>
      <figcaption><b>{c.place}</b><small>{c.who} · {c.nights} nights</small></figcaption>
      <span className={`tv-sticker s${step}`} key={step}><Icon size={13} /> {s.label}</span>
      {booked && <span className="tv-confetti" aria-hidden>{Array.from({ length: 10 }, (_, k) => <i key={k} style={{ ['--k' as string]: k } as React.CSSProperties} />)}</span>}
    </figure>
  );
};

/** six postcards, three each side; each walks through the steps at its own time */
export const Postcards: React.FC<{ side: 'left' | 'right' }> = ({ side }) => {
  const cards = side === 'left' ? LEFT : RIGHT;
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (reduced()) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 1600);
    return () => clearInterval(id);
  }, []);
  const base = side === 'left' ? 0 : 2;
  return (
    <div className={`tv-cards is-${side}`} aria-hidden>
      {cards.map((c, i) => {
        const at = (tick + base + i * 2) % 5; // 4 steps, then rest on "Booked" a moment
        return <Postcard key={c.place} c={c} i={i} step={reduced() ? 3 : Math.min(3, at)} />;
      })}
    </div>
  );
};
