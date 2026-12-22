import React, { useEffect, useRef, useState } from 'react';
import { Building2, Car, Compass, Palmtree, Plane, ScrollText, Sparkles, Ticket, type LucideIcon } from 'lucide-react';
import '../../styles/page-loader.css';

/**
 * The loader shown while a page opens: TripGalileo ··· and the section, over drifting clouds.
 * Flights: an aeroplane flying through the clouds; hotels: a hotel; holidays: a palm; and so on.
 * Medium size, colourful and short: it never blocks a page that is ready.
 */
type Theme = { key: string; label: string; Icon: LucideIcon };

export function themeOf(path: string): Theme {
  const p = path.toLowerCase();
  if (p.startsWith('/flights')) return { key: 'flights', label: 'Flights', Icon: Plane };
  if (p.startsWith('/hotels') || p.startsWith('/stay')) return { key: 'hotels', label: 'Hotels', Icon: Building2 };
  if (p.startsWith('/cabs')) return { key: 'cabs', label: 'Cabs', Icon: Car };
  if (p.startsWith('/visa')) return { key: 'visa', label: 'Visa', Icon: ScrollText };
  if (p.startsWith('/sightseeing')) return { key: 'sights', label: 'Sightseeing', Icon: Ticket };
  if (p.startsWith('/plan-my-trip') || p.startsWith('/make-your-own') || p.startsWith('/hannah')) return { key: 'ai', label: 'AI planner', Icon: Sparkles };
  if (/^\/(packages|holiday|domestic|international|group-tours|trip|explore|honeymoon)/.test(p)) return { key: 'holidays', label: 'Holidays', Icon: Palmtree };
  return { key: 'trip', label: 'Your trip', Icon: Compass };
}

const Cloud: React.FC<{ className: string }> = ({ className }) => (
  <svg className={className} viewBox="0 0 64 32" aria-hidden="true"><path d="M16 30h34a12 12 0 0 0 1-24 16 16 0 0 0-30 3A10 10 0 0 0 16 30z" /></svg>
);

export const PageLoader: React.FC<{ path?: string; text?: string; inline?: boolean }> = ({ path, text, inline }) => {
  const { key, label, Icon } = themeOf(path ?? (typeof window !== 'undefined' ? window.location.pathname : '/'));
  return (
    <div className={`pl pl-${key}${inline ? ' pl-inline' : ''}`} role="status" aria-live="polite" data-testid="page-loader">
      <div className="pl-card">
        <div className="pl-sky" aria-hidden="true">
          <Cloud className="pl-cl pl-cl1" />
          <Cloud className="pl-cl pl-cl2" />
          <Cloud className="pl-cl pl-cl3" />
          <span className="pl-ico"><Icon size={30} strokeWidth={2.2} /></span>
        </div>
        <div className="pl-row">
          <b className="pl-brand">TripGalileo</b>
          <span className="pl-dots" aria-hidden="true"><i /><i /><i /><i /><i /></span>
          <b className="pl-what">{label}</b>
        </div>
        <small className="pl-text">{text || 'Opening'}<span className="pl-ell" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span></small>
      </div>
    </div>
  );
};

/** pages still loading their code (the Suspense fallback below counts them) */
let pending = 0;
const subs = new Set<() => void>();
const ping = () => subs.forEach((f) => f());

/** the Suspense fallback: keeps the place and tells RouteLoader a page is still loading */
export const PageWait: React.FC = () => {
  useEffect(() => { pending += 1; ping(); return () => { pending -= 1; ping(); }; }, []);
  return <div className="page-chunk-loading" aria-busy="true" />;
};

/**
 * The one loader for opening a page: over the page each time a new page (path) opens, for a short
 * moment and for as long as the page's code is still loading (on the first visit, only while loading).
 */
export const RouteLoader: React.FC<{ path: string }> = ({ path }) => {
  const [timer, setTimer] = useState<string | null>(null);
  const [, force] = useState(0);
  const last = useRef(path);
  useEffect(() => { const f = () => force((n) => n + 1); subs.add(f); return () => { subs.delete(f); }; }, []);
  useEffect(() => {
    if (last.current === path) return;
    last.current = path;
    setTimer(path);
    const t = setTimeout(() => setTimer(null), 750);
    return () => clearTimeout(t);
  }, [path]);
  if (!timer && pending === 0) return null;
  return <div className={`pl-over${timer ? '' : ' is-hold'}`}><PageLoader path={path} /></div>;
};
