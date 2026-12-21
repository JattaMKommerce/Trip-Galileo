import React, { useState, useEffect, useRef } from 'react';
import { CurrencyPicker, LanguagePicker } from './LocalePicker';
import { 
  ChevronDown, X, Menu, UserRound, LogOut, Briefcase, Heart, Luggage
} from 'lucide-react';
import { TenantConfig, Destination } from '../../types/travel';
import { DOMESTIC_DESTINATIONS, INTERNATIONAL_DESTINATIONS } from '../../data/navDestinations';
import { ShiningLogo } from './ShiningLogo';
import { useTripBoard, openTripBoard } from '../voyage/tripBoard';
import { navigate } from '../../router';
import { useSite } from '../../context/SiteContext';
import { clientDisplayName } from '../../services/clientAuth';
import { MARKETPLACE_LIVE } from '../../services/marketplace';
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
  const [domesticOpen, setDomesticOpen] = useState(false);
  const [intlOpen, setIntlOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const { client, openSignIn, signOut } = useSite();
  // people the owner added (Developer Portal): the test shortcuts, in the account menu
  const tester = useTester();
  const wishlist = useTripBoard();
  const cart = useHolidayCart();
  const showCart = MARKETPLACE_LIVE && cart.length > 0;
  const firstName = clientDisplayName(client).split(' ')[0];

  useEffect(() => {
    if (!accountOpen) return;
    const close = () => setAccountOpen(false);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [accountOpen]);

  const domesticTimeoutRef = useRef<any>(null);
  const intlTimeoutRef = useRef<any>(null);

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
  const navTextColor = isWhiteNav ? '#2A2740' : '#FFFFFF';
  const navChevronColor = isWhiteNav ? '#6F6C83' : 'rgba(255, 255, 255, 0.75)';


  return (
    <header className={`vita-header ${scrollTheme === 'hero' ? 'is-scrolled-hero' : scrollTheme === 'white' ? 'is-scrolled-white' : ''}`}>
      <div className="vita-header-container">
        
        {/* Brand Logo */}
        <ShiningLogo to="/explore" height={40} className="vita-brand-box nav-logo" id="nav-brand-logo" />

        {/* Navigation Links */}
        <ul className="vita-nav-links">
          
          {/* 1. Domestic Dropdown (All 28 States & 8 UTs Organized State-Wise) */}
          <li
            className="vita-nav-item"
            style={{ position: 'relative' }}
            onMouseEnter={() => {
              if (domesticTimeoutRef.current) clearTimeout(domesticTimeoutRef.current);
              setDomesticOpen(true);
              setIntlOpen(false);
            }}
            onMouseLeave={() => {
              domesticTimeoutRef.current = setTimeout(() => setDomesticOpen(false), 200);
            }}
          >
            <button
              type="button"
              id="nav-link-domestic"
              onClick={() => {
                setActiveFilter('domestic');
                navigate('/domestic');
                setDomesticOpen(false);
              }}
              className="vita-nav-link"
              style={{
                color: activeFilter === 'domestic' ? '#BA8823' : navTextColor,
                fontWeight: 500,
                fontFamily: 'var(--font-ios)',
                letterSpacing: '-0.012em',
                fontSize: '1rem',
                position: 'relative'
              }}
            >
              <span>Domestic</span>
              <ChevronDown size={14} style={{
                transform: domesticOpen ? 'rotate(180deg)' : 'none',
                transition: 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                color: activeFilter === 'domestic' ? '#BA8823' : navChevronColor
              }} />
            </button>

            {/* Clean Dropdown Menu covering 28 States and 8 UTs */}
            {domesticOpen && (
              <div
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 8px)',
                  left: '-20px',
                  width: '780px',
                  maxWidth: '95vw',
                  background: 'rgba(255, 255, 255, 0.95)',
                  backdropFilter: 'blur(32px) saturate(190%)',
                  WebkitBackdropFilter: 'blur(32px) saturate(190%)',
                  borderRadius: '20px',
                  padding: '18px 22px',
                  boxShadow: '0 20px 50px rgba(0, 0, 0, 0.14), 0 4px 14px rgba(0, 0, 0, 0.04)',
                  border: '1px solid rgba(255, 255, 255, 0.85)',
                  zIndex: 1100,
                  animation: 'fadeIn 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
                }}
              >
                {/* 3-Column Grid */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, 1fr)',
                    columnGap: '16px',
                    rowGap: '3px',
                    maxHeight: '460px',
                    overflowY: 'auto',
                    paddingRight: '4px'
                  }}
                >
                  {DOMESTIC_DESTINATIONS.map((dest) => (
                    <button
                      key={dest.id}
                      type="button"
                      id={`nav-dest-${dest.slug}`}
                      onClick={() => {
                        setActiveFilter('domestic');
                        navigate(`/domestic/${dest.slug}`);
                        setDomesticOpen(false);
                      }}
                      style={{
                        padding: '6px 9px',
                        borderRadius: '8px',
                        background: 'transparent',
                        textAlign: 'left',
                        display: 'block',
                        width: '100%',
                        cursor: 'pointer',
                        transition: 'background 0.15s ease, color 0.15s ease'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'rgba(0, 0, 0, 0.04)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'transparent';
                      }}
                    >
                      <span
                        style={{
                          fontSize: '0.88rem',
                          color: '#27243B',
                          fontWeight: 400,
                          letterSpacing: '-0.01em',
                          whiteSpace: 'nowrap',
                          textOverflow: 'ellipsis',
                          overflow: 'hidden',
                          fontFamily: 'var(--font-ios)',
                          display: 'flex',
                          alignItems: 'baseline',
                          gap: '5px'
                        }}
                      >
                        <span style={{ color: '#27243B', fontWeight: 400 }}>{dest.state}</span>
                        <span style={{ color: '#9E9BB1', fontSize: '0.76rem' }}>—</span>
                        <span style={{ color: '#6F6C83', fontSize: '0.84rem' }}>{dest.name}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </li>

          {/* 2. International Dropdown (Clean normal text, no symbol, no 1 pill) */}
          <li
            className="vita-nav-item"
            style={{ position: 'relative' }}
            onMouseEnter={() => {
              if (intlTimeoutRef.current) clearTimeout(intlTimeoutRef.current);
              setIntlOpen(true);
              setDomesticOpen(false);
            }}
            onMouseLeave={() => {
              intlTimeoutRef.current = setTimeout(() => setIntlOpen(false), 200);
            }}
          >
            <button
              type="button"
              id="nav-link-international"
              onClick={() => {
                setActiveFilter('international');
                navigate('/international');
                setIntlOpen(false);
              }}
              className="vita-nav-link"
              style={{
                color: activeFilter === 'international' ? '#BA8823' : navTextColor,
                fontWeight: 500,
                fontFamily: 'var(--font-ios)',
                letterSpacing: '-0.012em',
                fontSize: '1rem',
                position: 'relative'
              }}
            >
              <span>International</span>
              <ChevronDown size={14} style={{
                transform: intlOpen ? 'rotate(180deg)' : 'none',
                transition: 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                color: activeFilter === 'international' ? '#BA8823' : navChevronColor
              }} />
            </button>

            {/* Clean Dropdown Menu covering 36 International Countries */}
            {intlOpen && (
              <div
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 8px)',
                  left: '-100px',
                  width: '780px',
                  maxWidth: '95vw',
                  background: 'rgba(255, 255, 255, 0.95)',
                  backdropFilter: 'blur(32px) saturate(190%)',
                  WebkitBackdropFilter: 'blur(32px) saturate(190%)',
                  borderRadius: '20px',
                  padding: '18px 22px',
                  boxShadow: '0 20px 50px rgba(0, 0, 0, 0.14), 0 4px 14px rgba(0, 0, 0, 0.04)',
                  border: '1px solid rgba(255, 255, 255, 0.85)',
                  zIndex: 1100,
                  animation: 'fadeIn 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
                }}
              >
                {/* 3-Column Grid */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, 1fr)',
                    columnGap: '16px',
                    rowGap: '3px',
                    maxHeight: '460px',
                    overflowY: 'auto',
                    paddingRight: '4px'
                  }}
                >
                  {INTERNATIONAL_DESTINATIONS.map((dest) => (
                    <button
                      key={dest.id}
                      type="button"
                      id={`nav-dest-${dest.slug}`}
                      onClick={() => {
                        setActiveFilter('international');
                        navigate(`/international/${dest.slug}`);
                        setIntlOpen(false);
                      }}
                      style={{
                        padding: '6px 9px',
                        borderRadius: '8px',
                        background: 'transparent',
                        textAlign: 'left',
                        display: 'block',
                        width: '100%',
                        cursor: 'pointer',
                        transition: 'background 0.15s ease, color 0.15s ease'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'rgba(0, 0, 0, 0.04)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'transparent';
                      }}
                    >
                      <span
                        style={{
                          fontSize: '0.88rem',
                          color: '#27243B',
                          fontWeight: 400,
                          letterSpacing: '-0.01em',
                          whiteSpace: 'nowrap',
                          textOverflow: 'ellipsis',
                          overflow: 'hidden',
                          fontFamily: 'var(--font-ios)',
                          display: 'flex',
                          alignItems: 'baseline',
                          gap: '5px'
                        }}
                      >
                        <span style={{ color: '#27243B', fontWeight: 400 }}>{dest.country}</span>
                        <span style={{ color: '#9E9BB1', fontSize: '0.76rem' }}>—</span>
                        <span style={{ color: '#6F6C83', fontSize: '0.84rem' }}>{dest.name}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </li>

          {/* 3. Group Tours */}
          <li className="vita-nav-item">
            <button
              type="button"
              id="nav-link-group-tours"
              onClick={() => navigate('/group-tours')}
              className="vita-nav-link"
              style={{
                color: navTextColor,
                fontWeight: 500,
                fontFamily: 'var(--font-ios)',
                letterSpacing: '-0.012em',
                fontSize: '1rem'
              }}
            >
              <span>Group Tours</span>
            </button>
          </li>

          {/* 4. Honeymoon */}
          <li className="vita-nav-item">
            <button
              type="button"
              id="nav-link-honeymoon"
              onClick={() => navigate('/packages?theme=honeymoon')}
              className="vita-nav-link"
              style={{
                color: navTextColor,
                fontWeight: 500,
                fontFamily: 'var(--font-ios)',
                letterSpacing: '-0.012em',
                fontSize: '1rem'
              }}
            >
              <span>Honeymoon</span>
            </button>
          </li>

          {MARKETPLACE_LIVE && (
          <>
          {/* Cabs: airport transfers, sightseeing days, outstation (cab partners) */}
          <li className="vita-nav-item">
            <button
              type="button"
              id="nav-link-cabs"
              onClick={() => navigate('/cabs')}
              className="vita-nav-link"
              style={{
                color: navTextColor,
                fontWeight: 500,
                fontFamily: 'var(--font-ios)',
                letterSpacing: '-0.012em',
                fontSize: '1rem'
              }}
            >
              <span>Cabs</span>
            </button>
          </li>

          {/* Hotels and homestays (stay partners) */}
          <li className="vita-nav-item">
            <button
              type="button"
              id="nav-link-hotels"
              onClick={() => navigate('/hotels')}
              className="vita-nav-link"
              style={{
                color: navTextColor,
                fontWeight: 500,
                fontFamily: 'var(--font-ios)',
                letterSpacing: '-0.012em',
                fontSize: '1rem'
              }}
            >
              <span>Hotels</span>
            </button>
          </li>
          </>
          )}

          {/* 4. Visa */}
          <li className="vita-nav-item">
            <button
              type="button"
              id="nav-link-visa"
              onClick={() => navigate('/visa')}
              className="vita-nav-link"
              style={{
                color: navTextColor,
                fontWeight: 500,
                fontFamily: 'var(--font-ios)',
                letterSpacing: '-0.012em',
                fontSize: '1rem'
              }}
            >
              <span>Visa</span>
            </button>
          </li>



        </ul>

        {/* Right CTA Button: "Explore" */}
        <div className="vita-explore-box">
          <LanguagePicker className={isWhiteNav ? 'is-white' : ''} />
          <CurrencyPicker className={isWhiteNav ? 'is-white' : ''} />
          {showCart && (
            <button type="button" className={`nav-wish ${isWhiteNav ? 'is-white' : ''}`} onClick={() => navigate('/trip')} aria-label={`Holiday cart, ${cart.length} part${cart.length === 1 ? '' : 's'}`} title="Holiday cart" data-testid="nav-cart">
              <Luggage size={18} />
              <b>{cart.length}</b>
            </button>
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
              onClick={() => openSignIn()}
              className={`vita-explore-btn nav-signin-btn ${isWhiteNav ? 'is-white' : ''}`}
            >
              <UserRound size={15} />
              <span>Sign in</span>
            </button>
          )}
          <button
            type="button"
            id="nav-btn-explore"
            onClick={() => navigate('/packages')}
            className={`vita-explore-btn ${isWhiteNav ? 'is-white' : ''}`}
          >
            Explore
          </button>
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
          boxShadow: '0 20px 40px rgba(0, 0, 0, 0.1)'
        }}>
          <button
            type="button"
            onClick={() => {
              navigate('/domestic');
              setMobileMenuOpen(false);
            }}
            style={{ textAlign: 'left', color: '#27243B', fontSize: '1.05rem', fontWeight: 500, padding: '8px 0' }}
          >
            Domestic
          </button>
          <button
            type="button"
            onClick={() => {
              navigate('/international');
              setMobileMenuOpen(false);
            }}
            style={{ textAlign: 'left', color: '#27243B', fontSize: '1.05rem', fontWeight: 500, padding: '8px 0' }}
          >
            International
          </button>
          <button
            type="button"
            onClick={() => {
              navigate('/group-tours');
              setMobileMenuOpen(false);
            }}
            style={{ textAlign: 'left', color: '#27243B', fontSize: '1.05rem', fontWeight: 500, padding: '8px 0' }}
          >
            Group Tours
          </button>
          <button
            type="button"
            onClick={() => {
              navigate('/packages?theme=honeymoon');
              setMobileMenuOpen(false);
            }}
            style={{ textAlign: 'left', color: '#27243B', fontSize: '1.05rem', fontWeight: 500, padding: '8px 0' }}
          >
            Honeymoon
          </button>
          {MARKETPLACE_LIVE && (
          <>
          <button
            type="button"
            onClick={() => {
              navigate('/cabs');
              setMobileMenuOpen(false);
            }}
            style={{ textAlign: 'left', color: '#27243B', fontSize: '1.05rem', fontWeight: 500, padding: '8px 0' }}
          >
            Cabs
          </button>
          <button
            type="button"
            onClick={() => {
              navigate('/hotels');
              setMobileMenuOpen(false);
            }}
            style={{ textAlign: 'left', color: '#27243B', fontSize: '1.05rem', fontWeight: 500, padding: '8px 0' }}
          >
            Hotels
          </button>
          </>
          )}
          <button
            type="button"
            onClick={() => {
              navigate('/visa');
              setMobileMenuOpen(false);
            }}
            style={{ textAlign: 'left', color: '#27243B', fontSize: '1.05rem', fontWeight: 500, padding: '8px 0' }}
          >
            Visa
          </button>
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
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', color: '#27243B' }}>
            <span style={{ fontSize: '1.05rem', fontWeight: 500 }}>Language</span>
            <LanguagePicker className="is-menu" long onPicked={() => setMobileMenuOpen(false)} />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', color: '#27243B' }}>
            <span style={{ fontSize: '1.05rem', fontWeight: 500 }}>Show prices in</span>
            <CurrencyPicker className="is-menu" long />
          </div>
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
          <button
            type="button"
            onClick={() => {
              navigate('/packages');
              setMobileMenuOpen(false);
            }}
            className="btn btn-primary"
            style={{ marginTop: '12px', justifyContent: 'center' }}
          >
            <span>Explore All Packages</span>
          </button>
        </div>
      )}
    </header>
  );
};
