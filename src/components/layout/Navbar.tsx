import React, { useState, useEffect } from 'react';
import { LocaleFields, LocaleSettings } from './LocalePicker';
import { 
  X, Menu, Briefcase, Heart, Luggage, Building2, LifeBuoy
} from 'lucide-react';
import { TenantConfig, Destination } from '../../types/travel';
import { ShiningLogo } from './ShiningLogo';
import { DesktopMenus, MobileMenuSections } from './NavMenus';
import '../../styles/nav-menus.css';
import { useTripBoard, openTripBoard } from '../voyage/tripBoard';
import { navigate } from '../../router';
import { useSite } from '../../context/SiteContext';
import { clientDisplayName } from '../../services/clientAuth';
import { MARKETPLACE_LIVE } from '../../services/marketplace';
import { useB2bOpen } from '../../services/b2b';
import { TesterAccess, useTester } from '../auth/TesterAccess';
import { useHolidayCart } from '../../services/holidayCart';
import { AccountMenu } from './AccountMenu';
import { useRewards } from '../../services/rewards';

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
  const [tripsOpen, setTripsOpen] = useState(false);
  const { client, openSignIn, signOut, openAgencyPortal } = useSite();
  // people the owner added (Developer Portal): the test shortcuts, in the account menu
  const tester = useTester();
  const wishlist = useTripBoard();
  const cart = useHolidayCart();
  const showCart = MARKETPLACE_LIVE && cart.length > 0;
  const firstName = clientDisplayName(client).split(' ')[0];
  // TripGalileo Rewards (testers until the owner says ready): the tier under the name, cash in the menu
  const { data: rewards } = useRewards(client ? String(client.id || client.email || client.mobile || '') : '');
  // List your business: the B2B sign-up; until it is open to everyone, the business site with the partner request form
  const b2bOpen = useB2bOpen();
  const listLabel = b2bOpen ? 'List your business' : 'List your property';
  const listProperty = () => { if (b2bOpen) { navigate('/b2b/join'); return; } navigate('/business'); window.setTimeout(() => openAgencyPortal('signup'), 60); };
  // Trips: the saved trips (wishlist) and the bookings, in one place
  const openBookings = () => (client ? navigate('/account') : openSignIn(() => navigate('/account')));
  const saved = wishlist.ids.length;

  useEffect(() => {
    if (!tripsOpen) return;
    const close = () => setTripsOpen(false);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [tripsOpen]);

  useEffect(() => {
    if (!accountOpen) return;
    const close = () => setAccountOpen(false);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [accountOpen]);


  useEffect(() => {
    const handleScroll = () => {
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

        {/* Shop travel: every service, holiday ideas, India, International (NavMenus.tsx) */}
        <DesktopMenus white={isWhiteNav} activeFilter={activeFilter} setActiveFilter={setActiveFilter} />

        {/* Right side: region/language/currency, partners, support, trips (saved + bookings), account */}
        <div className="vita-explore-box">
          <LocaleSettings className={isWhiteNav ? 'is-white' : ''} />
          <button type="button" className={`nav-text ${isWhiteNav ? 'is-white' : ''}`} onClick={listProperty} data-testid="nav-list-property">{listLabel}</button>
          <button type="button" className={`nav-text ${isWhiteNav ? 'is-white' : ''}`} onClick={() => navigate('/contact')} data-testid="nav-support">Support</button>
          <div className="nav-trips" onClick={(e) => e.stopPropagation()}>
            <button type="button" className={`nav-text ${isWhiteNav ? 'is-white' : ''}`} onClick={() => setTripsOpen(!tripsOpen)} aria-expanded={tripsOpen} aria-haspopup="menu" data-testid="nav-trips"
              aria-label={`Trips: ${saved} saved`}>
              Trips{saved > 0 && <b className="nav-trips-n">{saved}</b>}
            </button>
            {tripsOpen && (
              <div className="nav-trips-menu" role="menu" data-testid="nav-trips-menu">
                <button type="button" role="menuitem" onClick={() => { setTripsOpen(false); openTripBoard(); }} data-testid="trips-saved">
                  <Heart size={16} /><span><b>Saved trips</b><small>{saved ? `${saved} saved` : 'Tap the heart on a trip or hotel to save it'}</small></span>
                </button>
                <button type="button" role="menuitem" onClick={() => { setTripsOpen(false); openBookings(); }} data-testid="trips-bookings">
                  <Briefcase size={16} /><span><b>My bookings</b><small>{client ? 'Hotels, holidays, cabs and quotes' : 'Sign in to see your bookings'}</small></span>
                </button>
              </div>
            )}
          </div>
          {showCart && (
            <button type="button" className={`nav-wish ${isWhiteNav ? 'is-white' : ''}`} onClick={() => navigate('/trip')} aria-label={`Holiday cart, ${cart.length} part${cart.length === 1 ? '' : 's'}`} title="Holiday cart" data-testid="nav-cart">
              <Luggage size={18} />
              <b>{cart.length}</b>
            </button>
          )}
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
                <span className="nav-account-who"><b>{firstName}</b><small>{rewards?.enabled && rewards.tier ? `${rewards.tier.name} tier` : 'My account'}</small></span>
              </button>
              {accountOpen && <AccountMenu client={client} firstName={firstName} rewards={rewards} tester={tester} onClose={() => setAccountOpen(false)} signOut={signOut} />}
            </div>
          ) : (
            <button
              type="button"
              id="nav-btn-signin"
              data-guide="signin"
              onClick={() => openSignIn()}
              className={`vita-explore-btn nav-signin-btn ${isWhiteNav ? 'is-white' : ''}`}
            >
              <span>Sign in</span>
            </button>
          )}
        </div>

        {/* phones: currency and Sign in stay in the bar, like on a computer */}
        <div className="nav-phone">
          <LocaleSettings className={isWhiteNav ? 'is-white' : ''} />
          <button type="button" className={`nav-text ${isWhiteNav ? 'is-white' : ''}`} onClick={() => (client ? navigate('/account') : openSignIn())} data-testid="nav-phone-account">{client ? <span className="nav-avatar" aria-label="My account">{firstName.charAt(0).toUpperCase()}</span> : 'Sign in'}</button>
        </div>

        {/* Mobile holiday cart */}
        {showCart && (
          <button type="button" className={`nav-wish nav-wish-m d-mobile-show ${isWhiteNav ? 'is-white' : ''}`} onClick={() => navigate('/trip')} aria-label={`Holiday cart, ${cart.length} part${cart.length === 1 ? '' : 's'}`}>
            <Luggage size={20} />
            <b>{cart.length}</b>
          </button>
        )}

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

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div style={{
          position: 'fixed',
          top: '68px',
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
          maxHeight: 'calc(100dvh - 68px)',
          overflowY: 'auto',
          overscrollBehavior: 'contain'
        }} className="nm-drawer">
          <MobileMenuSections onDone={() => setMobileMenuOpen(false)} setActiveFilter={setActiveFilter} />
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              if (client) navigate('/account/profile');
              else openSignIn();
            }}
            style={{ textAlign: 'left', color: 'var(--sm-navy)', fontSize: '1.05rem', fontWeight: 500, padding: '8px 0' }}
          >
            {client ? `Profile (${firstName})` : 'Sign in'}
          </button>
          <button type="button" className="nm-m-link" onClick={() => { setMobileMenuOpen(false); listProperty(); }} data-testid="menu-list-property"><Building2 size={18} /> {listLabel}</button>
          <button type="button" className="nm-m-link" onClick={() => { setMobileMenuOpen(false); navigate('/contact'); }} data-testid="menu-support"><LifeBuoy size={18} /> Support</button>
          <p className="nm-m-title">Trips</p>
          <button type="button" className="nm-m-link" onClick={() => { setMobileMenuOpen(false); openTripBoard(); }} data-testid="menu-saved"><Heart size={18} /> Saved trips{saved > 0 && <b className="nav-trips-n">{saved}</b>}</button>
          <button type="button" className="nm-m-link" onClick={() => { setMobileMenuOpen(false); openBookings(); }} data-testid="menu-trips"><Briefcase size={18} /> My bookings</button>
          <div className="nm-m-locale">
            <p className="nm-m-title">Region, language and currency</p>
            <LocaleFields onLanguagePicked={() => setMobileMenuOpen(false)} />
          </div>
          {client && tester && <TesterAccess onClose={() => setMobileMenuOpen(false)} />}
          <button
            type="button"
            onClick={() => {
              onOpenAgencyPortal();
              setMobileMenuOpen(false);
            }}
            style={{ textAlign: 'left', color: 'var(--sm-blue)', fontSize: '1.05rem', fontWeight: 800, padding: '8px 0' }}
          >
            Partner sign in
          </button>
        </div>
      )}
    </header>
  );
};
