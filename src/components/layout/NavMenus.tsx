import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronDown, ChevronRight, Compass, Dog, Globe2, LayoutGrid, MapPin, Stamp, Users } from 'lucide-react';
import { CarsIcon, CruisesIcon, FlightsIcon, PackagesIcon, PlanAiIcon, StaysIcon, ThingsIcon } from './NavIcons';
import { DOMESTIC_DESTINATIONS, INTERNATIONAL_DESTINATIONS } from '../../data/navDestinations';
import { THEMES } from '../../data/catalog';
import { PROMO } from '../../data/promo';
import { navigate } from '../../router';
import { useCruises, usePets } from '../../services/tester';

/**
 * The traveller site's "Shop travel" menu, the only menu in the bar. Each thing is in one place only:
 *  - All services: Stays, Flights, Cars, Holiday Packages, Things to Do, Plan with AI, Visa, Group tours
 *    (and pet-friendly travel for testers), with the illustrated icons (NavIcons.tsx);
 *  - Holiday ideas: every holiday type; India / International: every state and country we have holidays for.
 * The desktop menu opens on hover or click (Esc or a click elsewhere closes it); the phone drawer shows the
 * same sections as accordions (MobileMenuSections). The voice guide can open a section ('tg:guide-menu').
 */
export type MenuKey = 'holidays' | 'india' | 'intl' | 'book';
type Tab = 'services' | 'holidays' | 'india' | 'intl';

interface Service { label: string; sub: string; to: string; icon: React.ElementType; art?: boolean; pets?: boolean; cruises?: boolean }
/** every service, once (art: an illustrated icon from NavIcons.tsx, otherwise a line icon) */
export const SERVICES: Service[] = [
  { label: 'Stays', sub: 'Hotels worldwide and homestays', to: '/hotels', icon: StaysIcon, art: true },
  { label: 'Flights', sub: 'Fares from every airline', to: '/flights', icon: FlightsIcon, art: true },
  { label: 'Cars', sub: 'Airport transfers, day trips, outstation', to: '/cabs', icon: CarsIcon, art: true },
  { label: 'Holiday Packages', sub: 'Ready holidays you can change', to: '/packages', icon: PackagesIcon, art: true },
  { label: 'Things to Do', sub: 'Tours, tickets and experiences', to: '/sightseeing', icon: ThingsIcon, art: true },
  { label: 'Cruises', sub: 'Ocean and river cruises, boat trips', to: '/cruises', icon: CruisesIcon, art: true, cruises: true },
  { label: 'Plan with AI', sub: 'Your trip in your own words', to: '/make-your-own-package', icon: PlanAiIcon, art: true },
  { label: 'Visa', sub: 'Visa help for 100+ countries', to: '/visa', icon: Stamp },
  { label: 'Group tours', sub: 'Fixed dates, like-minded people', to: '/group-tours', icon: Users },
  // testers only until the owner turns pet-friendly travel on (services/tester.ts)
  { label: 'Pet-friendly travel', sub: 'Stays, food, rides and flights with your pet', to: '/pet-friendly', icon: Dog, pets: true }
];
const useServices = () => { const pets = usePets(), cruises = useCruises(); return SERVICES.filter((m) => (!m.pets || pets) && (!m.cruises || cruises)); };
const HOLIDAY_TYPES = [{ key: '', label: 'All holidays', blurb: 'Every package, cheapest first' }, ...THEMES.map((t) => ({ key: t.key, label: t.label, blurb: t.blurb }))];
const holidayLink = (key: string) => (key ? `/packages?theme=${key}` : '/packages');
const TABS: Array<{ key: Tab; label: string; sub: string; icon: React.ElementType }> = [
  { key: 'services', label: 'All services', sub: 'Stays, flights, cars and more', icon: LayoutGrid },
  { key: 'holidays', label: 'Holiday ideas', sub: 'Honeymoon, family, beaches…', icon: Compass },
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
  const [tab, setTab] = useState<Tab>(activeFilter === 'international' ? 'intl' : activeFilter === 'domestic' ? 'india' : 'services');
  const services = useServices();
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
  // the voice guide opens a section to show where something is ("book": all services)
  useEffect(() => {
    const onOpen = (e: Event) => {
      const k = (e as CustomEvent).detail as MenuKey;
      if (k === 'book') { setTab('services'); setOpen(true); }
      else if (k === 'holidays' || k === 'india' || k === 'intl') { setTab(k); setOpen(true); }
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
            {tab === 'services' && (
              <div className="nm-services" data-testid="shop-services">
                {services.map(({ label, sub, to, icon: Icon, art }) => (
                  <button key={to} type="button" role="menuitem" onClick={() => go(to)} data-guide={to === '/make-your-own-package' ? 'nav-ai' : undefined}>
                    {art ? <Icon className="nm-svc-art" /> : <span className="nm-svc-ic"><Icon size={20} /></span>}
                    <span><b>{label}</b><small>{sub}</small></span>
                  </button>
                ))}
              </div>
            )}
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
  const services = useServices();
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
      <div className="nm-m-services">
        {services.map(({ label, to, icon: Icon, art }) => (
          <button key={to} type="button" onClick={() => go(to)}>
            {art ? <Icon className="nm-svc-art" /> : <span className="nm-svc-ic"><Icon size={18} /></span>}
            <span>{label}</span>
          </button>
        ))}
      </div>
      {head('holidays', 'Holiday ideas')}
      {open === 'holidays' && (
        <div className="nm-m-list">
          {HOLIDAY_TYPES.map((t) => <button key={t.key || 'all'} type="button" onClick={() => go(holidayLink(t.key))}>{t.label}</button>)}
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
