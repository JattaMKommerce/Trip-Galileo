import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronDown, ChevronRight, Compass, Dog, Globe2, MapPin, Stamp, Users } from 'lucide-react';
import { DOMESTIC_DESTINATIONS, INTERNATIONAL_DESTINATIONS } from '../../data/navDestinations';
import { THEMES } from '../../data/catalog';
import { PROMO } from '../../data/promo';
import { navigate } from '../../router';
import { usePets } from '../../services/tester';

/**
 * The traveller site's "Shop travel" menu. Each thing is in one place only:
 *  - the category row under the bar (Navbar.tsx) has Stays, Flights, Cars, Holiday Packages, Things to Do and Plan with AI;
 *  - Shop travel has the rest: holiday ideas (every holiday type), group tours, visa, pet-friendly travel,
 *    and every state (India) and country (International) we have holidays for.
 * The desktop menu opens on hover or click (Esc or a click elsewhere closes it); the phone drawer shows the
 * same sections as accordions (MobileMenuSections). The voice guide can open a section ('tg:guide-menu').
 */
export type MenuKey = 'holidays' | 'india' | 'intl' | 'book';
type Tab = 'holidays' | 'india' | 'intl';

interface MoreItem { label: string; sub: string; to: string; icon: React.ElementType; pets?: boolean }
const MORE: MoreItem[] = [
  { label: 'Group tours', sub: 'Fixed dates, travel with like-minded people', to: '/group-tours', icon: Users },
  { label: 'Visa', sub: 'Visa help for 100+ countries', to: '/visa', icon: Stamp },
  // testers only until the owner turns pet-friendly travel on (services/tester.ts)
  { label: 'Pet-friendly travel', sub: 'Stays, food, rides and flights with your pet', to: '/pet-friendly', icon: Dog, pets: true }
];
const useMore = () => { const pets = usePets(); return MORE.filter((m) => !m.pets || pets); };
const HOLIDAY_TYPES = [{ key: '', label: 'All holidays', blurb: 'Every package, cheapest first' }, ...THEMES.map((t) => ({ key: t.key, label: t.label, blurb: t.blurb }))];
const holidayLink = (key: string) => (key ? `/packages?theme=${key}` : '/packages');
const TABS: Array<{ key: Tab; label: string; sub: string; icon: React.ElementType }> = [
  { key: 'holidays', label: 'Holiday ideas', sub: 'Types, group tours, visa', icon: Compass },
  { key: 'india', label: 'India', sub: `${DOMESTIC_DESTINATIONS.length} states and territories`, icon: MapPin },
  { key: 'intl', label: 'International', sub: `${INTERNATIONAL_DESTINATIONS.length} countries`, icon: Globe2 }
];

interface Props {
  white: boolean;
  setActiveFilter: (f: 'all' | 'domestic' | 'international') => void;
  activeFilter: string;
}

export const DesktopMenus: React.FC<Props> = ({ white, setActiveFilter, activeFilter }) => {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>(activeFilter === 'international' ? 'intl' : activeFilter === 'domestic' ? 'india' : 'holidays');
  const more = useMore();
  const timer = useRef<number | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  const clear = () => { if (timer.current) window.clearTimeout(timer.current); timer.current = null; };
  const later = (v: boolean, ms: number) => { clear(); timer.current = window.setTimeout(() => setOpen(v), ms); };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    const onClick = (e: MouseEvent) => { if (bar.current && !bar.current.contains(e.target as Node)) setOpen(false); };
    const onRoute = () => setOpen(false);
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onClick);
    window.addEventListener('tg:navigate', onRoute);
    window.addEventListener('tg:guide-menu-close', onRoute);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onClick);
      window.removeEventListener('tg:navigate', onRoute);
      window.removeEventListener('tg:guide-menu-close', onRoute);
    };
  }, [open]);
  // the voice guide opens a section to show where something is; "book" points at the category row
  useEffect(() => {
    const onOpen = (e: Event) => {
      const k = (e as CustomEvent).detail as MenuKey;
      if (k === 'book') {
        setOpen(false);
        const row = document.querySelector<HTMLElement>('.nav-cats');
        if (row) { row.classList.remove('tg-guide-spot'); void row.offsetWidth; row.classList.add('tg-guide-spot'); window.setTimeout(() => row.classList.remove('tg-guide-spot'), 4200); }
        return;
      }
      if (k === 'holidays' || k === 'india' || k === 'intl') { setTab(k); setOpen(true); }
    };
    window.addEventListener('tg:guide-menu', onOpen);
    return () => window.removeEventListener('tg:guide-menu', onOpen);
  }, []);
  useEffect(() => clear, []);

  const go = (to: string, filter?: 'domestic' | 'international') => {
    if (filter) setActiveFilter(filter);
    setOpen(false);
    navigate(to);
  };

  const places = (list: { id: string; slug: string; name: string; state?: string; country?: string }[], base: string, filter: 'domestic' | 'international') => (
    <div className="nm-places">
      {list.map((d) => (
        <button key={d.id} type="button" role="menuitem" id={`nav-dest-${d.slug}`} onClick={() => go(`${base}/${d.slug}`, filter)}>
          <b>{d.state || d.country}</b>
          <small>{d.name}</small>
        </button>
      ))}
    </div>
  );

  return (
    <div className={`nm-shop${open ? ' is-open' : ''}`} ref={bar} onMouseEnter={() => later(true, open ? 0 : 120)} onMouseLeave={() => later(false, 240)}>
      <button
        type="button"
        className={`vita-nav-link nm-link nm-shop-btn${white ? ' is-white' : ''}`}
        aria-expanded={open}
        aria-haspopup="true"
        data-guide="nav-shop"
        data-testid="nav-shop"
        onClick={() => { clear(); setOpen(!open); }}
      >
        <span>Shop travel</span>
        <ChevronDown size={15} className="nm-chev" />
      </button>
      {open && (
        <div className="nm-panel nm-mega nm-shop-panel" role="menu" aria-label="Shop travel" data-testid="nav-shop-panel">
          <div className="nm-tabs" role="tablist" aria-label="Shop travel">
            {TABS.map(({ key, label, sub, icon: Icon }) => (
              <button key={key} type="button" role="tab" aria-selected={tab === key} className={tab === key ? 'is-on' : ''} data-guide={`nav-${key}`} data-testid={`shop-tab-${key}`}
                onMouseEnter={() => setTab(key)} onFocus={() => setTab(key)} onClick={() => setTab(key)}>
                <Icon size={18} />
                <span><b>{label}</b><small>{sub}</small></span>
                <ChevronRight size={16} className="nm-tab-go" />
              </button>
            ))}
          </div>
          <div className="nm-tab-body">
            {tab === 'holidays' && (
              <div className="nm-holidays">
                <div className="nm-col">
                  <p className="nm-head">Holiday types</p>
                  <div className="nm-types">
                    {HOLIDAY_TYPES.map((t) => (
                      <button key={t.key || 'all'} type="button" role="menuitem" onClick={() => go(holidayLink(t.key))}>
                        <b>{t.label}</b><small>{t.blurb}</small>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="nm-col nm-side">
                  {more.map(({ label, sub, to, icon: Icon }) => (
                    <button key={to} type="button" role="menuitem" className="nm-feature" onClick={() => go(to)}>
                      <Icon size={20} />
                      <span><b>{label}</b><small>{sub}</small></span>
                      <ArrowRight size={16} />
                    </button>
                  ))}
                  <div className="nm-promo">
                    <span>New to TripGalileo?</span>
                    <b>{PROMO.short}</b>
                    <small>with code <em translate="no">{PROMO.code}</em></small>
                  </div>
                </div>
              </div>
            )}
            {tab === 'india' && (
              <>
                <div className="nm-top">
                  <p className="nm-head">Holidays in India <span>{DOMESTIC_DESTINATIONS.length} states and union territories</span></p>
                  <button type="button" className="nm-all" onClick={() => go('/domestic', 'domestic')}>All India holidays <ArrowRight size={15} /></button>
                </div>
                {places(DOMESTIC_DESTINATIONS, '/domestic', 'domestic')}
              </>
            )}
            {tab === 'intl' && (
              <>
                <div className="nm-top">
                  <p className="nm-head">International holidays <span>{INTERNATIONAL_DESTINATIONS.length} countries</span></p>
                  <button type="button" className="nm-all" onClick={() => go('/international', 'international')}>All international holidays <ArrowRight size={15} /></button>
                </div>
                {places(INTERNATIONAL_DESTINATIONS, '/international', 'international')}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

/** the phone menu: the same Shop travel sections, as accordions */
export const MobileMenuSections: React.FC<{ onDone: () => void; setActiveFilter: Props['setActiveFilter'] }> = ({ onDone, setActiveFilter }) => {
  const [open, setOpen] = useState<Tab | null>(null);
  const more = useMore();
  const go = (to: string, filter?: 'domestic' | 'international') => {
    if (filter) setActiveFilter(filter);
    onDone();
    navigate(to);
  };
  const head = (k: Tab, label: string) => (
    <button type="button" className={`nm-m-head${open === k ? ' is-open' : ''}`} aria-expanded={open === k} onClick={() => setOpen(open === k ? null : k)} data-testid={`menu-${k}`}>
      {label}<ChevronDown size={18} />
    </button>
  );
  return (
    <div className="nm-m">
      <p className="nm-m-title">Shop travel</p>
      {head('holidays', 'Holiday ideas')}
      {open === 'holidays' && (
        <div className="nm-m-list">
          {HOLIDAY_TYPES.map((t) => <button key={t.key || 'all'} type="button" onClick={() => go(holidayLink(t.key))}>{t.label}</button>)}
          {more.map(({ label, to, icon: Icon }) => <button key={to} type="button" onClick={() => go(to)}><Icon size={16} /> {label}</button>)}
        </div>
      )}
      {head('india', 'India')}
      {open === 'india' && (
        <div className="nm-m-list is-two">
          <button type="button" className="is-all" onClick={() => go('/domestic', 'domestic')}>All India holidays</button>
          {DOMESTIC_DESTINATIONS.map((d) => <button key={d.id} type="button" onClick={() => go(`/domestic/${d.slug}`, 'domestic')}>{d.state}</button>)}
        </div>
      )}
      {head('intl', 'International')}
      {open === 'intl' && (
        <div className="nm-m-list is-two">
          <button type="button" className="is-all" onClick={() => go('/international', 'international')}>All international holidays</button>
          {INTERNATIONAL_DESTINATIONS.map((d) => <button key={d.id} type="button" onClick={() => go(`/international/${d.slug}`, 'international')}>{d.country}</button>)}
        </div>
      )}
    </div>
  );
};
