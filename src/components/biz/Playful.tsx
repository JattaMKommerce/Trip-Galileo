import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Store, Inbox, Sparkles, MessageCircle, Wallet, BarChart3, Plane, Bell, Check, RotateCcw, Wand2 } from 'lucide-react';
import { img, ImageKey } from '../../data/images';
import { useInView } from '../voyage/motion';

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ───────── Rotating word in the headline ───────── */
export const WordRotator: React.FC<{ words: string[]; ms?: number }> = ({ words, ms = 2200 }) => {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduced()) return;
    const t = window.setInterval(() => setI((x) => (x + 1) % words.length), ms);
    return () => window.clearInterval(t);
  }, [words.length, ms]);
  const longest = useMemo(() => words.reduce((a, b) => (b.length > a.length ? b : a), ''), [words]);
  return (
    <span className="wr" aria-live="polite">
      <span className="wr-sizer" aria-hidden>{longest}</span>
      {words.map((w, k) => (
        <span key={w} className={`wr-w ${k === i ? 'is-on' : k === (i + words.length - 1) % words.length ? 'is-out' : ''}`}>{w}</span>
      ))}
    </span>
  );
};

/* ───────── Mouse parallax: sets --mx / --my (-1..1) on the element ───────── */
export function useParallax<T extends HTMLElement>(): React.RefObject<T> {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced() || window.matchMedia('(hover: none)').matches) return;
    let raf = 0;
    const on = (e: MouseEvent) => {
      const r = el.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * 2 - 1;
      const y = ((e.clientY - r.top) / r.height) * 2 - 1;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        el.style.setProperty('--mx', x.toFixed(3));
        el.style.setProperty('--my', y.toFixed(3));
      });
    };
    el.addEventListener('mousemove', on);
    return () => { el.removeEventListener('mousemove', on); cancelAnimationFrame(raf); };
  }, []);
  return ref;
}

/* ───────── 3D tilt on hover ───────── */
export const Tilt: React.FC<{ className?: string; children: React.ReactNode; max?: number }> = ({ className = '', children, max = 10 }) => {
  const ref = useRef<HTMLDivElement>(null);
  const move = (e: React.MouseEvent) => {
    const el = ref.current;
    if (!el || reduced()) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty('--rx', `${(-y * max).toFixed(2)}deg`);
    el.style.setProperty('--ry', `${(x * max).toFixed(2)}deg`);
    el.style.setProperty('--gx', `${((x + 0.5) * 100).toFixed(1)}%`);
    el.style.setProperty('--gy', `${((y + 0.5) * 100).toFixed(1)}%`);
  };
  const leave = () => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
  };
  return <div ref={ref} className={`tilt ${className}`} onMouseMove={move} onMouseLeave={leave}>{children}</div>;
};

/* ───────── Floating stickers around the hero demo ───────── */
export const HeroStickers: React.FC = () => (
  <div className="stk" aria-hidden>
    <figure className="stk-photo s1"><img src={img('maldives2', 400)} alt="" /><figcaption>Maldives</figcaption></figure>
    <figure className="stk-photo s2"><img src={img('kashmir', 400)} alt="" /><figcaption>Kashmir</figcaption></figure>
    <div className="stk-pill s3"><Bell size={14} /> New lead · Bali, 2 adults</div>
    <div className="stk-bubble s4">Quote approved ✅</div>
    <div className="stk-pill s5 is-ai"><Sparkles size={14} /> Itinerary ready</div>
  </div>
);

/* ───────── Flight path drawn across the hero ───────── */
export const SkyRoute: React.FC = () => (
  <svg className="sky" viewBox="0 0 1440 420" preserveAspectRatio="none" aria-hidden>
    <path id="sky-path" d="M -40 360 C 260 120, 520 80, 760 180 S 1180 330, 1480 60" />
    <g className="sky-plane">
      <g transform="rotate(90) translate(-12 -12)">
        <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />
      </g>
      <animateMotion dur="16s" repeatCount="indefinite" rotate="auto">
        <mpath href="#sky-path" xlinkHref="#sky-path" />
      </animateMotion>
    </g>
  </svg>
);

/* ───────── Scroll-driven journey: a plane flies through the six product stops ───────── */
const STOPS = [
  { icon: Store, t: 'Marketplace', d: 'Travellers discover your packages on TripGalileo.', c: '#5D5699' },
  { icon: Inbox, t: 'CRM', d: 'Every enquiry lands in one pipeline and reaches the right person.', c: '#5D5699' },
  { icon: Sparkles, t: 'AI', d: 'A day-by-day itinerary with hotels, drafted in seconds.', c: '#5D5699' },
  { icon: MessageCircle, t: 'Quote', d: 'Shared on WhatsApp. Your customer approves it online.', c: '#12A26B' },
  { icon: Wallet, t: 'Payments', d: 'Instalments, reminders and receipts in one place.', c: '#5D5699' },
  { icon: BarChart3, t: 'Dashboard', d: 'See leads, bookings and collections at a glance.', c: '#5D5699' }
];
const ROUTE_D = 'M 40 230 C 160 60, 300 60, 380 160 S 560 300, 660 180 S 860 40, 960 140 S 1120 280, 1200 120';

/** `head` is drawn inside the pinned frame, so the title and the route are seen together. */
export const JourneyScroll: React.FC<{ head?: React.ReactNode }> = ({ head }) => {
  const outer = useRef<HTMLDivElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const [p, setP] = useState(0);
  const [pts, setPts] = useState<Array<{ x: number; y: number }>>([]);
  const [plane, setPlane] = useState({ x: 40, y: 230, a: 0 });

  useLayoutEffect(() => {
    const path = pathRef.current;
    if (!path) return;
    const L = path.getTotalLength();
    setPts(STOPS.map((_, k) => { const q = path.getPointAtLength((k / (STOPS.length - 1)) * L); return { x: q.x, y: q.y }; }));
  }, []);

  useEffect(() => {
    const on = () => {
      const el = outer.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      const v = Math.min(1, Math.max(0, -r.top / (span || 1)));
      setP(v);
    };
    on();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => { window.removeEventListener('scroll', on); window.removeEventListener('resize', on); };
  }, []);

  useEffect(() => {
    const path = pathRef.current;
    if (!path) return;
    const L = path.getTotalLength();
    const at = Math.min(L, Math.max(0, p * L));
    const a = path.getPointAtLength(at);
    const b = path.getPointAtLength(Math.min(L, at + 2));
    setPlane({ x: a.x, y: a.y, a: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI });
  }, [p]);

  const active = Math.min(STOPS.length - 1, Math.round(p * (STOPS.length - 1)));
  const s = STOPS[active];
  const Icon = s.icon;

  return (
    <div ref={outer} className="js" style={{ ['--stops' as string]: STOPS.length } as React.CSSProperties}>
      <div className="js-sticky">
        {head}
        <svg className="js-svg" viewBox="0 0 1240 300" aria-hidden>
          <path d={ROUTE_D} className="js-base" />
          <path ref={pathRef} d={ROUTE_D} className="js-draw" pathLength={1} style={{ strokeDashoffset: 1 - p }} />
          {pts.map((q, k) => {
            const I = STOPS[k].icon;
            return (
              <g key={k} className={`js-stop ${k <= active ? 'is-past' : ''} ${k === active ? 'is-on' : ''}`} transform={`translate(${q.x} ${q.y})`}>
                <circle r="26" style={{ ['--c' as string]: STOPS[k].c } as React.CSSProperties} />
                <foreignObject x="-12" y="-12" width="24" height="24"><I size={24} /></foreignObject>
                <text y="52" textAnchor="middle">{STOPS[k].t}</text>
              </g>
            );
          })}
          <g transform={`translate(${plane.x} ${plane.y}) rotate(${plane.a + 45})`} className="js-plane">
            <g transform="translate(-12 -12)">
              <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />
            </g>
          </g>
        </svg>
        <div className="js-caption" key={active}>
          <span className="js-blob" style={{ background: s.c }}><Icon size={26} /></span>
          <div>
            <small>Stop {active + 1} of {STOPS.length}</small>
            <h3>{s.t}</h3>
            <p>{s.d}</p>
          </div>
        </div>
        <div className="js-hint">Keep scrolling <Plane size={14} /></div>
      </div>
    </div>
  );
};

/* Phones: the same journey as a tap-through list */
export const JourneyList: React.FC = () => {
  const [ref, seen] = useInView<HTMLDivElement>(0.3);
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!seen) return;
    const t = window.setTimeout(() => setI((x) => (x + 1) % STOPS.length), 2600);
    return () => window.clearTimeout(t);
  }, [i, seen]);
  return (
    <div ref={ref} className="jl">
      {STOPS.map((s, k) => {
        const I = s.icon;
        return (
          <button key={s.t} type="button" className={`jl-row ${k === i ? 'is-on' : ''}`} onClick={() => setI(k)} style={{ ['--c' as string]: s.c } as React.CSSProperties}>
            <span className="jl-dot"><I size={20} /></span>
            <span><b>{s.t}</b>{k === i && <small>{s.d}</small>}</span>
          </button>
        );
      })}
    </div>
  );
};

/* ───────── AI playground: the visitor picks, the AI "builds" a sample trip ───────── */
const DESTS: Array<{ k: string; l: string; im: ImageKey; days: string[] }> = [
  { k: 'bali', l: 'Bali', im: 'bali', days: ['Arrive · Seminyak sunset', 'Ubud · rice terraces', 'Kintamani volcano & coffee', 'Nusa Penida islands', 'Spa & free day', 'Departure'] },
  { k: 'kashmir', l: 'Kashmir', im: 'kashmir', days: ['Srinagar · Dal Lake shikara', 'Gulmarg · gondola ride', 'Pahalgam · Betaab valley', 'Sonmarg day trip', 'Mughal gardens', 'Departure'] },
  { k: 'dubai', l: 'Dubai', im: 'dubai', days: ['Arrive · Marina dhow cruise', 'City tour & Burj Khalifa', 'Desert safari', 'Abu Dhabi day trip', 'Departure'] },
  { k: 'kerala', l: 'Kerala', im: 'keralaHouseboat', days: ['Kochi · Fort Kochi walk', 'Munnar · tea gardens', 'Thekkady · spice trail', 'Alleppey · houseboat', 'Departure'] }
];
const WHO = [['couple', 'Couple'], ['family', 'Family'], ['friends', 'Friends']] as const;
const WHO_NOTE: Record<string, string> = { couple: 'Romantic stays, private transfers', family: 'Easy pace, family rooms', friends: 'Adventure & nightlife picks' };

export const AiPlayground: React.FC = () => {
  const [ref, seen] = useInView<HTMLDivElement>(0.35);
  const [dest, setDest] = useState(DESTS[0]);
  const [who, setWho] = useState<string>('couple');
  const [run, setRun] = useState(0);
  useEffect(() => { if (seen && run === 0) setRun(1); }, [seen, run]);
  const prompt = `${dest.days.length - 1} nights ${dest.l} for a ${who === 'couple' ? 'couple' : who === 'family' ? 'family' : 'group of friends'}`;

  return (
    <div ref={ref} className="pg">
      <div className="pg-controls">
        <span className="pg-label">Where to?</span>
        <div className="pg-chips">
          {DESTS.map((d) => (
            <button key={d.k} type="button" className={d.k === dest.k ? 'is-on' : ''} onClick={() => { setDest(d); setRun((r) => r + 1); }}>
              <img src={img(d.im, 120)} alt="" /> {d.l}
            </button>
          ))}
        </div>
        <span className="pg-label">Who's going?</span>
        <div className="pg-chips">
          {WHO.map(([k, l]) => <button key={k} type="button" className={k === who ? 'is-on' : ''} onClick={() => { setWho(k); setRun((r) => r + 1); }}>{l}</button>)}
        </div>
        <button type="button" className="bz-btn is-primary pg-go" onClick={() => setRun((r) => r + 1)}>
          {run > 1 ? <RotateCcw size={16} /> : <Wand2 size={16} />} {run > 1 ? 'Generate again' : 'Generate with AI'}
        </button>
      </div>

      <div className="pg-out" key={`${dest.k}-${who}-${run}`}>
        {run > 0 && (
          <>
            <div className="pg-q"><Sparkles size={16} /><span className="pg-type" style={{ ['--n' as string]: prompt.length } as React.CSSProperties}>{prompt}</span></div>
            <div className="pg-hero"><img src={img(dest.im, 900)} alt="" /><span>{dest.l} · {WHO_NOTE[who]}</span></div>
            <ol className="pg-days">
              {dest.days.map((d, k) => (
                <li key={d} style={{ ['--k' as string]: k } as React.CSSProperties}><b>Day {k + 1}</b><span>{d}</span></li>
              ))}
            </ol>
            <div className="pg-done"><Check size={14} /> Draft ready to edit and send · sample</div>
          </>
        )}
      </div>
    </div>
  );
};
