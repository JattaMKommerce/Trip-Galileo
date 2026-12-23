import React, { useState, useEffect } from 'react';
import { LocaleFields, LocaleSettings } from './LocalePicker';
import { CarsIcon, FlightsIcon, PackagesIcon, PlanAiIcon, StaysIcon, ThingsIcon } from './NavIcons';
import { 
  ChevronDown, X, Menu, UserRound, LogOut, Briefcase, Heart, Luggage, CarTaxiFront, Download, Smartphone, MessageSquareText, Building2, LifeBuoy
} from 'lucide-react';
import { TenantConfig, Destination } from '../../types/travel';
import { ShiningLogo } from './ShiningLogo';
import { DesktopMenus, MobileMenuSections } from './NavMenus';
import '../../styles/nav-menus.css';
import { useTripBoard, openTripBoard } from '../voyage/tripBoard';
import { navigate, useRoute } from '../../router';
import { useSite } from '../../context/SiteContext';
import { clientDisplayName } from '../../services/clientAuth';
import { MARKETPLACE_LIVE, marketplaceUrl } from '../../services/marketplace';
import { TesterAccess, useTester } from '../auth/TesterAccess';
import { useHolidayCart } from '../../services/holidayCart';

interface NavbarProps {
  tenant: TenantConfig;
  destinations: Destination[];
  onSelectDestination: (slug: string) => void;
  onOpenVisaModal: () => void;
  onOpenLeadModal: () => void;
  onOpenAgencyPortal: () => void;
  activeFilter: string;
  setActiveFilter: (filter: 'all' | 'domestic' | 'international') => void;
}

/** the travel categories under the menu bar (Expedia-style, with illustrated icons): each opens its existing page */
const CATEGORIES = [
  { key: 'stays', label: 'Stays', to: '/hotels', icon: StaysIcon, on: (p: string) => p.startsWith('/hotels') || p.startsWith('/stay') },
  { key: 'flights', label: 'Flights', to: '/flights', icon: FlightsIcon, on: (p: string) => p.startsWith('/flights') },
  { key: 'cars', label: 'Cars', to: '/cabs', icon: CarsIcon, on: (p: string) => p.startsWith('/cabs') },
  { key: 'packages', label: 'Holiday Packages', short: 'Packages', to: '/packages', icon: PackagesIcon, on: (p: string) => /^\/(packages|package\/|holidays|domestic|international)/.test(p) },
  { key: 'things', label: 'Things to Do', to: '/sightseeing', icon: ThingsIcon, on: (p: string) => p.startsWith('/sightseeing') },
  { key: 'ai', label: 'Plan with AI', to: '/make-your-own-package', icon: PlanAiIcon, on: (p: string) => p.startsWith('/make-your-own-package') }
] as const;

const CategoryBar: React.FC<{ path: string }> = ({ path }) => (
  <nav className="nav-cats" aria-label="Travel categories" data-testid="nav-cats">
    <div className="nav-cats-in">
      {CATEGORIES.map((c) => {
        const { key, label, to, icon: Icon, on } = c;
        const short = 'short' in c ? c.short : '';
        const active = on(path);
        return (
          <a key={key} href={to} className={`nav-cat${active ? ' is-active' : ''}`} aria-current={active ? 'page' : undefined} data-testid={`nav-cat-${key}`}
            data-guide={key === 'ai' ? 'nav-ai' : undefined}
            onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); navigate(to); }}>
            <Icon className="nav-cat-ic" />
            {short ? <><span className="nav-cat-long">{label}</span><span className="nav-cat-short" aria-hidden="true">{short}</span></> : <span>{label}</span>}
          </a>
        );
      })}
    </div>
  </nav>
);

export const Navbar: React.FC<NavbarProps> = ({
  tenant: _tenant,
  destinations: _destinations,
  onSelectDestination: _onSelectDestination,
  onOpenVisaModal: _onOpenVisaModal,
  onOpenLeadModal: _onOpenLeadModal,
  onOpenAgencyPortal,
  activeFilter,
  setActiveFilter
}) => {
  const [scrollTheme, setScrollTheme] = useState<'transparent' | 'hero' | 'white'>('transparent');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [cabAppOpen, setCabAppOpen] = useState(false);
  const { client, openSignIn, signOut, openAgencyPortal } = useSite();
  // people the owner added (Developer Portal): the test shortcuts, in the account menu
  const tester = useTester();
  const route = useRoute();
  // the category row makes the fixed header taller: pages and sticky bars move down by --cats-h (index.css)
  useEffect(() => {
    document.documentElement.classList.add('tg-cats');
    return () => document.documentElement.classList.remove('tg-cats', 'tg-cats-sm');
  }, []);
  const wishlist = useTripBoard();
  const cart = useHolidayCart();
  const showCart = MARKETPLACE_LIVE && cart.length > 0;
  const firstName = clientDisplayName(client).split(' ')[0];
  // List your property: the business (B2B) site, with partner sign-up open
  const listProperty = () => { navigate('/business'); window.setTimeout(() => openAgencyPortal('signup'), 60); };
  const openTrips = () => (client ? navigate('/account') : openSignIn(() => navigate('/account')));
  const openChat = () => window.dispatchEvent(new CustomEvent('tg:open-chat', { detail: {} }));

  useEffect(() => {
    if (!cabAppOpen) return;
    const close = () => setCabAppOpen(false);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [cabAppOpen]);

  useEffect(() => {
    if (!accountOpen) return;
    const close = () => setAccountOpen(false);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [accountOpen]);


  useEffect(() => {
    const handleScroll = () => {
      // the icon row folds to a slim row once the page scrolls (sticky bars follow --cats-h)
      const html = document.documentElement;
      if (window.scrollY > 140) html.classList.add('tg-cats-sm'); else if (window.scrollY < 60) html.classList.remove('tg-cats-sm');
      const hero = document.getElementById('home');
      if (!hero) {
        setScrollTheme('white');
        return;
      }
      const heroBottom = hero.offsetHeight - 72;
      const scrollY = window.scrollY;

      if (scrollY <= 20) {
        setScrollTheme('transparent');
      } else if (scrollY < heroBottom) {
        setScrollTheme('hero');
      } else {
        setScrollTheme('white');
      }
    };

    const onRoute = () => requestAnimationFrame(handleScroll);
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('tg:navigate', onRoute);
    window.addEventListener('popstate', onRoute);
    handleScroll();
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('tg:navigate', onRoute);
      window.removeEventListener('popstate', onRoute);
    };
  }, []);

  const isWhiteNav = scrollTheme === 'white';


  return (
    <header className={`vita-header ${scrollTheme === 'hero' ? 'is-scrolled-hero' : scrollTheme === 'white' ? 'is-scrolled-white' : ''}`}>
      <div className="vita-header-container">
        
        {/* Brand Logo */}
        <ShiningLogo to="/explore" height={52} className="vita-brand-box nav-logo" id="nav-brand-logo" />

        {/* Shop travel: holiday ideas, India, International (NavMenus.tsx) */}
        <DesktopMenus white={isWhiteNav} activeFilter={activeFilter} setActiveFilter={setActiveFilter} />

        {/* Right side: region/language/currency, partners, support, trips, chat, wishlist, account */}
        <div className="vita-explore-box">
          <LocaleSettings className={isWhiteNav ? 'is-white' : ''} />
          <button type="button" className={`nav-text ${isWhiteNav ? 'is-white' : ''}`} onClick={listProperty} data-testid="nav-list-property">List your property</button>
          <button type="button" className={`nav-text ${isWhiteNav ? 'is-white' : ''}`} onClick={() => navigate('/contact')} data-testid="nav-support">Support</button>
          <button type="button" className={`nav-text ${isWhiteNav ? 'is-white' : ''}`} onClick={openTrips} data-testid="nav-trips">Trips</button>
          <button type="button" className={`nav-wish nav-chat ${isWhiteNav ? 'is-white' : ''}`} onClick={openChat} aria-label="Chat with Lexi, our AI assistant" title="Chat with Lexi" data-testid="nav-chat">
            <MessageSquareText size={19} />
          </button>
          {showCart && (
            <button type="button" className={`nav-wish ${isWhiteNav ? 'is-white' : ''}`} onClick={() => navigate('/trip')} aria-label={`Holiday cart, ${cart.length} part${cart.length === 1 ? '' : 's'}`} title="Holiday cart" data-testid="nav-cart">
              <Luggage size={18} />
              <b>{cart.length}</b>
            </button>
          )}
          {tester && (
            // testers only for now: the TripGalileo cab app (drivers take rides, history, earnings)
            <div className="nav-cabapp" onClick={(e) => e.stopPropagation()}>
              <button type="button" className={`nav-wish nav-cabapp-btn ${isWhiteNav ? 'is-white' : ''}`} onClick={() => setCabAppOpen(!cabAppOpen)} aria-expanded={cabAppOpen} data-testid="nav-cabapp">
                <CarTaxiFront size={18} /><span>Cab app</span>
              </button>
              {cabAppOpen && (
                <div className="nav-cabapp-menu" role="menu">
                  <strong>TripGalileo Cab app</strong>
                  <p>For drivers: take rides, cancel, trip history and earnings.</p>
                  <a href="/download/TripGalileo-Driver.apk" download data-testid="nav-cabapp-apk"><Download size={15} /> Download for Android (APK)</a>
                  <a href={marketplaceUrl('/driver')} data-testid="nav-cabapp-web"><Smartphone size={15} /> Open in the browser</a>
                  <a href={marketplaceUrl('/drive/')} data-testid="nav-cabapp-join"><CarTaxiFront size={15} /> New driver? Sign up</a>
                </div>
              )}
            </div>
          )}
          <button type="button" className={`nav-wish ${isWhiteNav ? 'is-white' : ''}`} onClick={openTripBoard} aria-label={`Wishlist, ${wishlist.ids.length} saved`} title="Wishlist">
            <Heart size={18} fill={wishlist.ids.length ? 'currentColor' : 'none'} />
            {wishlist.ids.length > 0 && <b>{wishlist.ids.length}</b>}
          </button>
          {client ? (
            <div className="nav-account" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                id="nav-btn-account"
                className={`vita-explore-btn nav-account-btn ${isWhiteNav ? 'is-white' : ''}`}
                onClick={() => setAccountOpen(!accountOpen)}
                aria-expanded={accountOpen}
              >
                <span className="nav-avatar">{firstName.charAt(0).toUpperCase()}</span>
                <span>{firstName}</span>
                <ChevronDown size={14} />
              </button>
              {accountOpen && (
                <div className={`nav-account-menu${tester ? ' with-tester' : ''}`}>
                  <button type="button" onClick={() => { setAccountOpen(false); navigate('/account'); }}><Briefcase size={15} /> My bookings</button>
                  <button type="button" onClick={() => { setAccountOpen(false); navigate('/account/profile'); }}><UserRound size={15} /> Profile</button>
                  <button type="button" onClick={async () => { setAccountOpen(false); await signOut(); }}><LogOut size={15} /> Sign out</button>
                  {tester && <TesterAccess onClose={() => setAccountOpen(false)} />}
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              id="nav-btn-signin"
              data-guide="signin"
              onClick={() => openSignIn()}
              className={`vita-explore-btn nav-signin-btn ${isWhiteNav ? 'is-white' : ''}`}
            >
              <UserRound size={15} />
              <span>Sign in</span>
            </button>
          )}
        </div>

        {/* Mobile holiday cart */}
        {showCart && (
          <button type="button" className={`nav-wish nav-wish-m d-mobile-show ${isWhiteNav ? 'is-white' : ''}`} onClick={() => navigate('/trip')} aria-label={`Holiday cart, ${cart.length} part${cart.length === 1 ? '' : 's'}`}>
            <Luggage size={20} />
            <b>{cart.length}</b>
          </button>
        )}

        {/* Mobile wishlist */}
        <button type="button" className={`nav-wish nav-wish-m d-mobile-show ${isWhiteNav ? 'is-white' : ''}`} onClick={openTripBoard} aria-label={`Wishlist, ${wishlist.ids.length} saved`}>
          <Heart size={20} fill={wishlist.ids.length ? 'currentColor' : 'none'} />
          {wishlist.ids.length > 0 && <b>{wishlist.ids.length}</b>}
        </button>

        {/* Mobile Hamburger Toggle */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          style={{
            display: 'none',
            color: '#FFFFFF',
            padding: '8px'
          }}
          className="d-mobile-show"
          aria-label="Toggle Navigation Menu"
        >
          {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>

      </div>

      <CategoryBar path={route.path} />

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div style={{
          position: 'fixed',
          top: 'calc(68px + var(--cats-h, 0px))',
          left: 0,
          right: 0,
          background: '#FFFFFF',
          borderBottom: '1px solid #EDEDEF',
          padding: '24px 20px',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
          zIndex: 999,
          boxShadow: '0 20px 40px rgba(0, 0, 0, 0.1)',
          maxHeight: 'calc(100dvh - 68px - var(--cats-h, 0px))',
          overflowY: 'auto',
          overscrollBehavior: 'contain'
        }} className="nm-drawer">
          <MobileMenuSections onDone={() => setMobileMenuOpen(false)} setActiveFilter={setActiveFilter} />
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              if (client) navigate('/account');
              else openSignIn();
            }}
            style={{ textAlign: 'left', color: '#27243B', fontSize: '1.05rem', fontWeight: 500, padding: '8px 0' }}
          >
            {client ? `My account (${firstName})` : 'Sign in'}
          </button>
          <button type="button" className="nm-m-link" onClick={() => { setMobileMenuOpen(false); listProperty(); }} data-testid="menu-list-property"><Building2 size={18} /> List your property</button>
          <button type="button" className="nm-m-link" onClick={() => { setMobileMenuOpen(false); navigate('/contact'); }} data-testid="menu-support"><LifeBuoy size={18} /> Support</button>
          <button type="button" className="nm-m-link" onClick={() => { setMobileMenuOpen(false); openTrips(); }} data-testid="menu-trips"><Briefcase size={18} /> Trips</button>
          <button type="button" className="nm-m-link" onClick={() => { setMobileMenuOpen(false); openChat(); }} data-testid="menu-chat"><MessageSquareText size={18} /> Chat with Lexi</button>
          <div className="nm-m-locale">
            <p className="nm-m-title">Region, language and currency</p>
            <LocaleFields onLanguagePicked={() => setMobileMenuOpen(false)} />
          </div>
          {tester && (
            <a href="/download/TripGalileo-Driver.apk" download style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#27243B', fontSize: '1.05rem', fontWeight: 500, padding: '8px 0', textDecoration: 'none' }} data-testid="menu-cabapp">
              <CarTaxiFront size={18} /> Cab app (Android)
            </a>
          )}
          {client && tester && <TesterAccess onClose={() => setMobileMenuOpen(false)} />}
          <button
            type="button"
            onClick={() => {
              onOpenAgencyPortal();
              setMobileMenuOpen(false);
            }}
            style={{ textAlign: 'left', color: '#57508F', fontSize: '1.05rem', fontWeight: 800, padding: '8px 0' }}
          >
            Partner sign in
          </button>
        </div>
      )}
    </header>
  );
};
