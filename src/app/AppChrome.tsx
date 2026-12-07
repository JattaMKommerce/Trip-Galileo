import React from 'react';
import { ChevronLeft, Home, Compass, Heart, Briefcase, UserRound, Sparkles } from 'lucide-react';
import { navigate, matchPath } from '../router';
import { useTripBoard } from '../components/voyage/tripBoard';
import { findDestination } from '../data/catalog';
import { LOGO_SRC } from '../components/layout/ShiningLogo';

/**
 * The mobile app's frame: a slim top bar and a bottom tab bar, like any phone app.
 * Only used in the app build (IS_APP); the website keeps its own navbar and footer.
 */

type TabKey = 'home' | 'explore' | 'saved' | 'trips' | 'profile';

const TABS: Array<{ key: TabKey; label: string; to: string; icon: React.ElementType }> = [
  { key: 'home', label: 'Home', to: '/', icon: Home },
  { key: 'explore', label: 'Explore', to: '/packages', icon: Compass },
  { key: 'saved', label: 'Saved', to: '/saved', icon: Heart },
  { key: 'trips', label: 'Trips', to: '/account', icon: Briefcase },
  { key: 'profile', label: 'Account', to: '/profile', icon: UserRound }
];

const ROOTS = new Set(TABS.map((t) => t.to));

function tabFor(path: string): TabKey | null {
  if (path === '/') return 'home';
  if (/^\/(packages|domestic|international|package|group-tours)(\/|$)/.test(path)) return 'explore';
  if (path === '/saved') return 'saved';
  if (path === '/account') return 'trips';
  if (/^\/(profile|account\/profile|about|contact|terms|privacy|refund|blog|business)(\/|$)/.test(path)) return 'profile';
  return null;
}

const TITLES: Record<string, string> = {
  '/packages': 'Explore',
  '/domestic': 'Holidays in India',
  '/international': 'International holidays',
  '/group-tours': 'Group tours',
  '/visa': 'Visa',
  '/enquiry': 'Plan a trip',
  '/plan-my-trip': 'Plan a trip',
  '/saved': 'Saved',
  '/account': 'My trips',
  '/account/profile': 'Profile',
  '/profile': 'Account',
  '/about': 'About us',
  '/contact': 'Contact us',
  '/terms': 'Terms',
  '/privacy': 'Privacy',
  '/refund': 'Refunds',
  '/blog': 'Travel stories',
  '/corporate-mice': 'Corporate & MICE',
  '/business': 'For travel businesses',
  '/globe': 'The world, live',
  '/book/flights': 'Flights',
  '/book/hotels': 'Hotels',
  '/book/trains': 'Trains',
  '/book/buses': 'Buses',
  '/book/holidays': 'Holidays'
};

function titleFor(path: string): string {
  if (TITLES[path]) return TITLES[path];
  let m = matchPath('/package/:slug', path);
  if (m) return 'Holiday details';
  m = matchPath('/domestic/:slug', path) || matchPath('/international/:slug', path);
  if (m) return findDestination(m.slug)?.name || 'Holidays';
  if (path.startsWith('/blog/')) return 'Travel stories';
  if (path.startsWith('/visa/')) return 'Visa';
  return '';
}

/** Screens where the tab bar steps aside (they have their own bottom action bar). */
export function appHidesTabs(path: string) {
  return /^\/package\//.test(path);
}

function goBack() {
  // history.length is 1 when the app was just opened on this screen
  if (window.history.length > 1) window.history.back();
  else navigate('/');
}

const openLexi = () => window.dispatchEvent(new CustomEvent('tg:open-chat', { detail: {} }));

export const AppTopBar: React.FC<{ path: string }> = ({ path }) => {
  const root = ROOTS.has(path);
  const title = titleFor(path);
  return (
    <header className="app-top">
      {path === '/' ? (
        <button type="button" className="app-top-logo" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="TripGalileo">
          <img src={LOGO_SRC} alt="TripGalileo" />
        </button>
      ) : root ? (
        <h1 className="app-top-large">{title}</h1>
      ) : (
        <>
          <button type="button" className="app-icon-btn" onClick={goBack} aria-label="Back"><ChevronLeft size={26} strokeWidth={2.2} /></button>
          <h1 className="app-top-title">{title}</h1>
        </>
      )}
      <button type="button" className="app-icon-btn app-top-lexi" onClick={openLexi} aria-label="Ask Lexi, our AI assistant">
        <Sparkles size={21} strokeWidth={2} />
      </button>
    </header>
  );
};

export const AppTabBar: React.FC<{ path: string }> = ({ path }) => {
  const active = tabFor(path);
  const saved = useTripBoard().ids.length;
  return (
    <nav className="app-tabs" aria-label="Main">
      {TABS.map(({ key, label, to, icon: Icon }) => {
        const on = active === key;
        return (
          <button
            key={key}
            type="button"
            className={`app-tab${on ? ' is-on' : ''}`}
            aria-current={on ? 'page' : undefined}
            onClick={() => (on && path === to ? window.scrollTo({ top: 0, behavior: 'smooth' }) : navigate(to))}
          >
            <span className="app-tab-icon">
              <Icon size={24} strokeWidth={on ? 2.3 : 1.8} fill={on && key === 'saved' ? 'currentColor' : 'none'} />
              {key === 'saved' && saved > 0 && <b>{saved > 9 ? '9+' : saved}</b>}
            </span>
            <span className="app-tab-label">{label}</span>
          </button>
        );
      })}
    </nav>
  );
};
