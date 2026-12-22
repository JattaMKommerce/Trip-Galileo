import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, BedDouble, Car, ChevronDown, Compass, Dog, Plane, Sparkles, Stamp, Users } from 'lucide-react';
import { DOMESTIC_DESTINATIONS, INTERNATIONAL_DESTINATIONS } from '../../data/navDestinations';
import { THEMES } from '../../data/catalog';
import { PROMO } from '../../data/promo';
import { navigate } from '../../router';
import { MARKETPLACE_LIVE } from '../../services/marketplace';
import { usePets } from '../../services/tester';

/**
 * The traveller site's menus. Four menus and one link, each thing in one place only:
 *  - Holidays: every kind of holiday (honeymoon, family, beaches…) and group tours;
 *  - India / International: every state and country we have holidays for;
 *  - Book: the services you book on their own (flights, hotels, cabs, sightseeing, visa);
 *  - Plan with AI: the AI package builder.
 * The desktop bar opens a menu on hover or click (Esc or a click elsewhere closes it); the phone
 * drawer shows the same sections as accordions (MobileMenuSections).
 */
export type MenuKey = 'holidays' | 'india' | 'intl' | 'book';

export interface BookItem { label: string; sub: string; to: string; icon: React.ElementType; guide: string; pets?: boolean }
export const BOOK_ITEMS: BookItem[] = [
  { label: 'Flights', sub: 'Fares from every airline', to: '/flights', icon: Plane, guide: 'flights' },
  ...(MARKETPLACE_LIVE
    ? [
        { label: 'Hotels', sub: 'Hotels worldwide and local homestays', to: '/hotels', icon: BedDouble, guide: 'hotels' },
        { label: 'Cabs', sub: 'Airport transfers, day trips, outstation', to: '/cabs', icon: Car, guide: 'cabs' }
      ]
    : []),
  { label: 'Sightseeing & activities', sub: 'Tours, tickets and experiences', to: '/sightseeing', icon: Compass, guide: 'sightseeing' },
  { label: 'Visa', sub: 'Visa help for 100+ countries', to: '/visa', icon: Stamp, guide: 'visa' },
  // testers only until the owner turns pet-friendly travel on (services/tester.ts)
  { label: 'Pet-friendly travel', sub: 'Stays, food, rides and flights with your pet', to: '/pet-friendly', icon: Dog, guide: 'pets', pets: true }
];
/** the Book menu for this visitor */
const useBookItems = () => { const pets = usePets(); return BOOK_ITEMS.filter((b) => !b.pets || pets); };
const HOLIDAY_TYPES = [{ key: '', label: 'All holidays', blurb: 'Every package, cheapest first' }, ...THEMES.map((t) => ({ key: t.key, label: t.label, blurb: t.blurb }))];
const holidayLink = (key: string) => (key ? `/packages?theme=${key}` : '/packages');

interface Props {
  white: boolean;
  setActiveFilter: (f: 'all' | 'domestic' | 'international') => void;
  activeFilter: string;
}

export const DesktopMenus: React.FC<Props> = ({ white, setActiveFilter, activeFilter }) => {
  const [open, setOpen] = useState<MenuKey | null>(null);
  const bookItems = useBookItems();
  const timer = useRef<number | null>(null);
  const bar = useRef<HTMLUListElement>(null);
  const clear = () => { if (timer.current) window.clearTimeout(timer.current); timer.current = null; };
  const later = (k: MenuKey | null, ms: number) => { clear(); timer.current = window.setTimeout(() => setOpen(k), ms); };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(null); };
    const onClick = (e: MouseEvent) => { if (bar.current && !bar.current.contains(e.target as Node)) setOpen(null); };
    const onRoute = () => setOpen(null);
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
  // the voice guide can open a menu to show where something is
  useEffect(() => {
    const onOpen = (e: Event) => setOpen(((e as CustomEvent).detail as MenuKey) || null);
    window.addEventListener('tg:guide-menu', onOpen);
    return () => window.removeEventListener('tg:guide-menu', onOpen);
  }, []);
  useEffect(() => clear, []);

  const go = (to: string, filter?: 'domestic' | 'international') => {
    if (filter) setActiveFilter(filter);
    setOpen(null);
    navigate(to);
  };
  const item = (k: MenuKey, label: string, active = false) => ({
    li: {
      className: `vita-nav-item nm-item${open === k ? ' is-open' : ''}`,
      onMouseEnter: () => later(k, open ? 0 : 90),
      onMouseLeave: () => later(null, 220)
    },
    button: (
      <button
        type="button"
        className={`vita-nav-link nm-link${white ? ' is-white' : ''}${active ? ' is-active' : ''}`}
        aria-expanded={open === k}
        aria-haspopup="true"
        data-guide={`nav-${k}`}
        onClick={() => { clear(); setOpen(open === k ? null : k); }}
      >
        <span>{label}</span>
        <ChevronDown size={14} className="nm-chev" />
      </button>
    )
  });

  const holidays = item('holidays', 'Holidays');
  const india = item('india', 'India', activeFilter === 'domestic');
  const intl = item('intl', 'International', activeFilter === 'international');
  const book = item('book', 'Book');

  const places = (list: { id: string; slug: string; name: string; state?: string; country?: string }[], base: string, filter: 'domestic' | 'international') => (
    <div className="nm-places">
      {list.map((d) => (
        <button key={d.id} type="button" id={`nav-dest-${d.slug}`} onClick={() => go(`${base}/${d.slug}`, filter)}>
          <b>{d.state || d.country}</b>
          <small>{d.name}</small>
        </button>
      ))}
    </div>
  );

  return (
    <ul className="vita-nav-links nm-bar" ref={bar}>
      <li {...holidays.li}>
        {holidays.button}
        {open === 'holidays' && (
          <div className="nm-panel nm-mega" role="menu" aria-label="Holidays">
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
              <button type="button" role="menuitem" className="nm-feature" onClick={() => go('/group-tours')}>
                <Users size={20} />
                <span><b>Group tours</b><small>Fixed dates, travel with like-minded people</small></span>
                <ArrowRight size={16} />
              </button>
              <div className="nm-promo">
                <span>New to TripGalileo?</span>
                <b>{PROMO.short}</b>
                <small>with code <em translate="no">{PROMO.code}</em></small>
              </div>
            </div>
          </div>
        )}
      </li>

      <li {...india.li}>
        {india.button}
        {open === 'india' && (
          <div className="nm-panel nm-mega is-wide" role="menu" aria-label="Holidays in India">
            <div className="nm-top">
              <p className="nm-head">Holidays in India <span>{DOMESTIC_DESTINATIONS.length} states and union territories</span></p>
              <button type="button" className="nm-all" onClick={() => go('/domestic', 'domestic')}>All India holidays <ArrowRight size={15} /></button>
            </div>
            {places(DOMESTIC_DESTINATIONS, '/domestic', 'domestic')}
          </div>
        )}
      </li>

      <li {...intl.li}>
        {intl.button}
        {open === 'intl' && (
          <div className="nm-panel nm-mega is-wide" role="menu" aria-label="International holidays">
            <div className="nm-top">
              <p className="nm-head">International holidays <span>{INTERNATIONAL_DESTINATIONS.length} countries</span></p>
              <button type="button" className="nm-all" onClick={() => go('/international', 'international')}>All international holidays <ArrowRight size={15} /></button>
            </div>
            {places(INTERNATIONAL_DESTINATIONS, '/international', 'international')}
          </div>
        )}
      </li>

      <li {...book.li}>
        {book.button}
        {open === 'book' && (
          <div className="nm-panel nm-book" role="menu" aria-label="Book">
            {bookItems.map(({ label, sub, to, icon: Icon, guide }) => (
              <button key={to} type="button" role="menuitem" data-guide={`book-${guide}`} onClick={() => go(to)}>
                <span className="nm-ico"><Icon size={19} /></span>
                <span><b>{label}</b><small>{sub}</small></span>
              </button>
            ))}
          </div>
        )}
      </li>

      <li className="vita-nav-item">
        <button type="button" className={`vita-nav-link nm-link nm-ai${white ? ' is-white' : ''}`} data-guide="nav-ai" onClick={() => go('/make-your-own-package')}>
          <Sparkles size={15} />
          <span>Plan with AI</span>
        </button>
      </li>
    </ul>
  );
};

/** the phone menu: the same sections, as accordions */
export const MobileMenuSections: React.FC<{ onDone: () => void; setActiveFilter: Props['setActiveFilter'] }> = ({ onDone, setActiveFilter }) => {
  const [open, setOpen] = useState<MenuKey | null>(null);
  const bookItems = useBookItems();
  const go = (to: string, filter?: 'domestic' | 'international') => {
    if (filter) setActiveFilter(filter);
    onDone();
    navigate(to);
  };
  const head = (k: MenuKey, label: string) => (
    <button type="button" className={`nm-m-head${open === k ? ' is-open' : ''}`} aria-expanded={open === k} onClick={() => setOpen(open === k ? null : k)}>
      {label}<ChevronDown size={18} />
    </button>
  );
  return (
    <div className="nm-m">
      {head('holidays', 'Holidays')}
      {open === 'holidays' && (
        <div className="nm-m-list">
          {HOLIDAY_TYPES.map((t) => <button key={t.key || 'all'} type="button" onClick={() => go(holidayLink(t.key))}>{t.label}</button>)}
          <button type="button" onClick={() => go('/group-tours')}>Group tours</button>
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
      {head('book', 'Book')}
      {open === 'book' && (
        <div className="nm-m-list">
          {bookItems.map(({ label, to, icon: Icon }) => <button key={to} type="button" onClick={() => go(to)}><Icon size={16} /> {label}</button>)}
        </div>
      )}
      <button type="button" className="nm-m-head nm-m-ai" onClick={() => go('/make-your-own-package')}><span><Sparkles size={16} /> Plan with AI</span></button>
    </div>
  );
};
