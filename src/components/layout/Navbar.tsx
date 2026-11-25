import React, { useState, useEffect, useRef } from 'react';
import { 
  ChevronDown, FileText, Building2, ShieldCheck, 
  Sparkles, X, Menu, UserRound, LogOut, Briefcase 
} from 'lucide-react';
import { TenantConfig, Destination } from '../../types/travel';
import { DOMESTIC_DESTINATIONS, INTERNATIONAL_DESTINATIONS } from '../../data/navDestinations';
import { Link, navigate } from '../../router';
import { useSite } from '../../context/SiteContext';
import { clientDisplayName } from '../../services/clientAuth';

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
  tenant,
  destinations: _destinations,
  onSelectDestination: _onSelectDestination,
  onOpenVisaModal,
  onOpenLeadModal,
  onOpenAgencyPortal,
  activeFilter,
  setActiveFilter
}) => {
  const [scrollTheme, setScrollTheme] = useState<'transparent' | 'hero' | 'white'>('transparent');
  const [domesticOpen, setDomesticOpen] = useState(false);
  const [intlOpen, setIntlOpen] = useState(false);
  const [servicesOpen, setServicesOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const { client, openSignIn, signOut } = useSite();
  const firstName = clientDisplayName(client).split(' ')[0];

  useEffect(() => {
    if (!accountOpen) return;
    const close = () => setAccountOpen(false);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [accountOpen]);

  const domesticTimeoutRef = useRef<any>(null);
  const intlTimeoutRef = useRef<any>(null);
  const servicesTimeoutRef = useRef<any>(null);

  useEffect(() => {
    const handleScroll = () => {
      const hero = document.getElementById('home');
      const heroBottom = hero ? hero.offsetHeight - 72 : window.innerHeight - 72;
      const scrollY = window.scrollY;

      if (scrollY <= 20) {
        setScrollTheme('transparent');
      } else if (scrollY < heroBottom) {
        setScrollTheme('hero');
      } else {
        setScrollTheme('white');
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const isWhiteNav = scrollTheme === 'white';
  const navTextColor = isWhiteNav ? '#1E293B' : '#FFFFFF';
  const navChevronColor = isWhiteNav ? '#64748B' : 'rgba(255, 255, 255, 0.75)';
  const brandTextColor = isWhiteNav ? '#0D2E37' : '#FFFFFF';
  const logoSvgFill = isWhiteNav ? '#0D2E37' : 'white';


  return (
    <header className={`vita-header ${scrollTheme === 'hero' ? 'is-scrolled-hero' : scrollTheme === 'white' ? 'is-scrolled-white' : ''}`}>
      <div className="vita-header-container">
        
        {/* Brand Logo */}
        <Link to="/" className="vita-brand-box" id="nav-brand-logo">
          <svg width="22" height="22" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M20 17.205L13.6095 13.6996C12.4133 12.9782 11.6823 11.6852 11.6823 10.2906L11.6823 9.70778C11.6823 8.31409 12.4124 7.02172 13.6074 6.30002C15.3397 5.25382 20 2.82159 20 2.82159L20 7.68382L16.3212 9.34147C16.0543 9.46172 15.8827 9.72688 15.8827 10.0191C15.8828 10.3084 16.051 10.5714 16.314 10.6933L20 12.4016L20 17.205Z" fill={logoSvgFill}/>
            <path d="M0 17.205L6.39049 13.6996C7.5867 12.9782 8.31769 11.6852 8.31769 10.2906L8.31769 9.70778C8.31769 8.31409 7.5876 7.02172 6.3926 6.30002C4.66027 5.25382 0 2.82159 0 2.82159L0 7.68382L3.67879 9.34147C3.94569 9.46172 4.11726 9.72688 4.11726 10.0191C4.11724 10.3084 3.94899 10.5714 3.68602 10.6933L0 12.4016L0 17.205Z" fill={logoSvgFill}/>
            <path d="M17.1936 0L13.6802 6.37594C12.9571 7.56942 11.6612 8.29875 10.2634 8.29876H9.67924C8.28237 8.29875 6.98705 7.57032 6.26371 6.37805C5.21512 4.64966 2.77734 0 2.77734 0H7.65067L9.31209 3.67042C9.43262 3.9367 9.69839 4.10788 9.99123 4.10788C10.2812 4.10787 10.5448 3.94 10.667 3.67763L12.3792 0H17.1936Z" fill={logoSvgFill}/>
            <path d="M2.75172 20L6.26513 13.6241C6.98819 12.4306 8.28413 11.7012 9.68189 11.7012L10.2661 11.7012C11.6629 11.7012 12.9583 12.4297 13.6816 13.622C14.7302 15.3503 17.168 20 17.168 20L12.2946 20L10.6332 16.3296C10.5127 16.0633 10.2469 15.8921 9.95408 15.8921C9.66412 15.8921 9.4005 16.06 9.27835 16.3224L7.56607 20L2.75172 20Z" fill={logoSvgFill}/>
          </svg>
          <span style={{
            fontSize: '1.24rem',
            fontWeight: 600,
            letterSpacing: '-0.02em',
            color: brandTextColor,
            fontFamily: 'var(--font-ios)'
          }}>
            {tenant.agencyName}
          </span>
        </Link>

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
              setServicesOpen(false);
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
                color: activeFilter === 'domestic' ? '#B48429' : navTextColor,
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
                color: activeFilter === 'domestic' ? '#B48429' : navChevronColor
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
                          color: '#0F172A',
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
                        <span style={{ color: '#0F172A', fontWeight: 400 }}>{dest.state}</span>
                        <span style={{ color: '#94A3B8', fontSize: '0.76rem' }}>—</span>
                        <span style={{ color: '#64748B', fontSize: '0.84rem' }}>{dest.name}</span>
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
              setServicesOpen(false);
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
                color: activeFilter === 'international' ? '#B48429' : navTextColor,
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
                color: activeFilter === 'international' ? '#B48429' : navChevronColor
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
                          color: '#0F172A',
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
                        <span style={{ color: '#0F172A', fontWeight: 400 }}>{dest.country}</span>
                        <span style={{ color: '#94A3B8', fontSize: '0.76rem' }}>—</span>
                        <span style={{ color: '#64748B', fontSize: '0.84rem' }}>{dest.name}</span>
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

          {/* 4. Services Dropdown */}
          <li
            className="vita-nav-item"
            style={{ position: 'relative' }}
            onMouseEnter={() => {
              if (servicesTimeoutRef.current) clearTimeout(servicesTimeoutRef.current);
              setServicesOpen(true);
              setDomesticOpen(false);
              setIntlOpen(false);
            }}
            onMouseLeave={() => {
              servicesTimeoutRef.current = setTimeout(() => setServicesOpen(false), 200);
            }}
          >
            <button
              type="button"
              id="nav-link-services"
              className="vita-nav-link"
              style={{
                color: navTextColor,
                fontWeight: 500,
                fontFamily: 'var(--font-ios)',
                letterSpacing: '-0.012em',
                fontSize: '1rem'
              }}
            >
              <span>Services</span>
              <ChevronDown size={14} style={{
                transform: servicesOpen ? 'rotate(180deg)' : 'none',
                transition: 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                color: navChevronColor
              }} />
            </button>

            {/* Services Dropdown in iOS Glassmorphism */}
            {servicesOpen && (
              <div style={{
                position: 'absolute',
                top: 'calc(100% + 8px)',
                left: '-40px',
                width: '360px',
                background: 'rgba(255, 255, 255, 0.88)',
                backdropFilter: 'blur(36px) saturate(210%)',
                WebkitBackdropFilter: 'blur(36px) saturate(210%)',
                border: '1px solid rgba(255, 255, 255, 0.8)',
                borderRadius: '22px',
                padding: '18px',
                boxShadow: '0 24px 60px rgba(0, 0, 0, 0.16), 0 4px 16px rgba(0, 0, 0, 0.04), inset 0 1px 1px rgba(255, 255, 255, 1)',
                zIndex: 1100,
                animation: 'fadeIn 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
              }}>
                <div style={{
                  fontSize: '0.74rem',
                  fontWeight: 600,
                  color: '#64748B',
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  marginBottom: '12px',
                  paddingLeft: '6px',
                  fontFamily: 'var(--font-ios)'
                }}>
                  Travel Concierge & SaaS Platform:
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <button
                    type="button"
                    onClick={() => {
                      onOpenLeadModal();
                      setServicesOpen(false);
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      padding: '10px 14px',
                      borderRadius: '12px',
                      background: 'transparent',
                      textAlign: 'left',
                      transition: 'background 0.15s ease'
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(0, 0, 0, 0.04)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                  >
                    <FileText size={18} style={{ color: '#0D2E37' }} />
                    <div>
                      <div style={{ fontSize: '0.92rem', fontWeight: 500, color: '#0A192F', fontFamily: 'var(--font-ios)' }}>Custom Itinerary Planning</div>
                      <div style={{ fontSize: '0.76rem', color: '#64748B', fontFamily: 'var(--font-ios)' }}>Bespoke private holiday proposals</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      navigate('/corporate-mice');
                      setServicesOpen(false);
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      padding: '10px 14px',
                      borderRadius: '12px',
                      background: 'transparent',
                      textAlign: 'left',
                      transition: 'background 0.15s ease'
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(0, 0, 0, 0.04)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                  >
                    <Building2 size={18} style={{ color: '#0284C7' }} />
                    <div>
                      <div style={{ fontSize: '0.92rem', fontWeight: 500, color: '#0A192F', fontFamily: 'var(--font-ios)' }}>Corporate MICE & Groups</div>
                      <div style={{ fontSize: '0.76rem', color: '#64748B', fontFamily: 'var(--font-ios)' }}>Conferences & team retreats</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onOpenVisaModal();
                      setServicesOpen(false);
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      padding: '10px 14px',
                      borderRadius: '12px',
                      background: 'transparent',
                      textAlign: 'left',
                      transition: 'background 0.15s ease'
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(0, 0, 0, 0.04)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                  >
                    <ShieldCheck size={18} style={{ color: '#059669' }} />
                    <div>
                      <div style={{ fontSize: '0.92rem', fontWeight: 500, color: '#0A192F', fontFamily: 'var(--font-ios)' }}>E-Visa Processing Desk</div>
                      <div style={{ fontSize: '0.76rem', color: '#64748B', fontFamily: 'var(--font-ios)' }}>Express tourist visa verification</div>
                    </div>
                  </button>

                  {/* Travel Agency SaaS Engine */}
                  <div style={{ borderTop: '1px solid rgba(0, 0, 0, 0.06)', paddingTop: '10px', marginTop: '4px' }}>
                    <button
                      type="button"
                      onClick={() => {
                        onOpenAgencyPortal();
                        setServicesOpen(false);
                      }}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                        padding: '10px 14px',
                        borderRadius: '12px',
                        background: 'rgba(254, 243, 199, 0.8)',
                        border: '1px solid rgba(253, 230, 138, 0.6)',
                        textAlign: 'left',
                        backdropFilter: 'blur(8px)'
                      }}
                    >
                      <Sparkles size={18} style={{ color: '#D97706' }} />
                      <div>
                        <div style={{ fontSize: '0.92rem', fontWeight: 600, color: '#92400E', fontFamily: 'var(--font-ios)' }}>Agency B2B SaaS Portal</div>
                        <div style={{ fontSize: '0.74rem', color: '#B45309', fontFamily: 'var(--font-ios)' }}>White-label travel engine & CRM</div>
                      </div>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </li>

          {/* 5. Visa Desk */}
          <li className="vita-nav-item">
            <button
              type="button"
              id="nav-link-visa"
              onClick={onOpenVisaModal}
              className="vita-nav-link"
              style={{
                color: navTextColor,
                fontWeight: 500,
                fontFamily: 'var(--font-ios)',
                letterSpacing: '-0.012em',
                fontSize: '1rem'
              }}
            >
              <span>Visa Desk</span>
            </button>
          </li>

        </ul>

        {/* Right CTA Button: "Explore" */}
        <div className="vita-explore-box">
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
                <div className="nav-account-menu">
                  <button type="button" onClick={() => { setAccountOpen(false); navigate('/account'); }}><Briefcase size={15} /> My bookings</button>
                  <button type="button" onClick={() => { setAccountOpen(false); navigate('/account/profile'); }}><UserRound size={15} /> Profile</button>
                  <button type="button" onClick={async () => { setAccountOpen(false); await signOut(); }}><LogOut size={15} /> Sign out</button>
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
          borderBottom: '1px solid #EDEFEF',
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
            style={{ textAlign: 'left', color: '#0F172A', fontSize: '1.05rem', fontWeight: 500, padding: '8px 0' }}
          >
            🇮🇳 Domestic Packages ({DOMESTIC_DESTINATIONS.length} Destinations across 28 States & 8 UTs)
          </button>
          <button
            type="button"
            onClick={() => {
              navigate('/international');
              setMobileMenuOpen(false);
            }}
            style={{ textAlign: 'left', color: '#0F172A', fontSize: '1.05rem', fontWeight: 500, padding: '8px 0' }}
          >
            ✈️ International Holidays ({INTERNATIONAL_DESTINATIONS.length} Destinations across 36 Countries)
          </button>
          <button
            type="button"
            onClick={() => {
              navigate('/group-tours');
              setMobileMenuOpen(false);
            }}
            style={{ textAlign: 'left', color: '#0F172A', fontSize: '1.05rem', fontWeight: 500, padding: '8px 0' }}
          >
            👥 Group Tours
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenVisaModal();
              setMobileMenuOpen(false);
            }}
            style={{ textAlign: 'left', color: '#0F172A', fontSize: '1.05rem', fontWeight: 500, padding: '8px 0' }}
          >
            🛂 Visa Desk
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              if (client) navigate('/account');
              else openSignIn();
            }}
            style={{ textAlign: 'left', color: '#0F172A', fontSize: '1.05rem', fontWeight: 500, padding: '8px 0' }}
          >
            👤 {client ? `My account (${firstName})` : 'Sign in'}
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenAgencyPortal();
              setMobileMenuOpen(false);
            }}
            style={{ textAlign: 'left', color: '#D97706', fontSize: '1.05rem', fontWeight: 800, padding: '8px 0' }}
          >
            ⚡ Agency B2B SaaS Portal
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
