import React, { useState, useEffect, useRef } from 'react';
import { 
  ChevronDown, MapPin, Globe, FileText, 
  Building2, ShieldCheck, Sparkles, X, Menu, ArrowRight 
} from 'lucide-react';
import { TenantConfig, Destination } from '../../types/travel';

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
  destinations,
  onSelectDestination,
  onOpenVisaModal,
  onOpenLeadModal,
  onOpenAgencyPortal,
  activeFilter,
  setActiveFilter
}) => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [domesticOpen, setDomesticOpen] = useState(false);
  const [intlOpen, setIntlOpen] = useState(false);
  const [servicesOpen, setServicesOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const domesticTimeoutRef = useRef<any>(null);
  const intlTimeoutRef = useRef<any>(null);
  const servicesTimeoutRef = useRef<any>(null);

  // Track window scroll for glassmorphism
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 25);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToPackages = () => {
    const el = document.getElementById('packages-section');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  const domesticDests = destinations.filter((d) => d.region === 'domestic');
  const intlDests = destinations.filter((d) => d.region === 'international');

  return (
    <header className={`vita-header ${isScrolled ? 'is-scrolled' : ''}`}>
      <div className="vita-header-container">
        
        {/* Brand Logo */}
        <a href="#home" className="vita-brand-box" id="nav-brand-logo">
          <svg width="22" height="22" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M20 17.205L13.6095 13.6996C12.4133 12.9782 11.6823 11.6852 11.6823 10.2906L11.6823 9.70778C11.6823 8.31409 12.4124 7.02172 13.6074 6.30002C15.3397 5.25382 20 2.82159 20 2.82159L20 7.68382L16.3212 9.34147C16.0543 9.46172 15.8827 9.72688 15.8827 10.0191C15.8828 10.3084 16.051 10.5714 16.314 10.6933L20 12.4016L20 17.205Z" fill="white"/>
            <path d="M0 17.205L6.39049 13.6996C7.5867 12.9782 8.31769 11.6852 8.31769 10.2906L8.31769 9.70778C8.31769 8.31409 7.5876 7.02172 6.3926 6.30002C4.66027 5.25382 0 2.82159 0 2.82159L0 7.68382L3.67879 9.34147C3.94569 9.46172 4.11726 9.72688 4.11726 10.0191C4.11724 10.3084 3.94899 10.5714 3.68602 10.6933L0 12.4016L0 17.205Z" fill="white"/>
            <path d="M17.1936 0L13.6802 6.37594C12.9571 7.56942 11.6612 8.29875 10.2634 8.29876H9.67924C8.28237 8.29875 6.98705 7.57032 6.26371 6.37805C5.21512 4.64966 2.77734 0 2.77734 0H7.65067L9.31209 3.67042C9.43262 3.9367 9.69839 4.10788 9.99123 4.10788C10.2812 4.10787 10.5448 3.94 10.667 3.67763L12.3792 0H17.1936Z" fill="white"/>
            <path d="M2.75172 20L6.26513 13.6241C6.98819 12.4306 8.28413 11.7012 9.68189 11.7012L10.2661 11.7012C11.6629 11.7012 12.9583 12.4297 13.6816 13.622C14.7302 15.3503 17.168 20 17.168 20L12.2946 20L10.6332 16.3296C10.5127 16.0633 10.2469 15.8921 9.95408 15.8921C9.66412 15.8921 9.4005 16.06 9.27835 16.3224L7.56607 20L2.75172 20Z" fill="white"/>
          </svg>
          <span style={{
            fontSize: '1.25rem',
            fontWeight: 700,
            letterSpacing: '-0.02em',
            color: '#FFFFFF'
          }}>
            {tenant.agencyName}
          </span>
        </a>

        {/* Desktop Navigation Links */}
        <ul className="vita-nav-links">
          
          {/* 1. Domestic Dropdown (All Indian Cities & Getaways) */}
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
                scrollToPackages();
              }}
              className="vita-nav-link"
              style={{
                color: activeFilter === 'domestic' ? 'var(--accent)' : '#FFFFFF',
                fontWeight: 600,
                borderBottom: activeFilter === 'domestic' ? '2.5px solid var(--accent)' : 'none',
                paddingBottom: activeFilter === 'domestic' ? '2px' : 0
              }}
            >
              <span>Domestic</span>
              <ChevronDown size={14} style={{
                transform: domesticOpen ? 'rotate(180deg)' : 'none',
                transition: 'transform 0.2s ease',
                color: activeFilter === 'domestic' ? 'var(--accent)' : 'rgba(255, 255, 255, 0.7)'
              }} />
            </button>

            {/* Domestic Mega Dropdown Menu */}
            {domesticOpen && (
              <div style={{
                position: 'absolute',
                top: '100%',
                left: '-20px',
                width: '460px',
                background: 'rgba(11, 25, 44, 0.96)',
                backdropFilter: 'blur(24px)',
                WebkitBackdropFilter: 'blur(24px)',
                border: '1px solid rgba(255, 255, 255, 0.16)',
                borderRadius: '14px',
                padding: '20px',
                boxShadow: '0 20px 50px rgba(0, 0, 0, 0.45)',
                zIndex: 1100,
                animation: 'fadeIn 0.2s ease-out'
              }}>
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingBottom: '12px',
                  marginBottom: '12px',
                  borderBottom: '1px solid rgba(255, 255, 255, 0.1)'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <MapPin size={15} style={{ color: 'var(--accent)' }} />
                    <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#FFFFFF', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                      Domestic Holidays & Cities
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveFilter('domestic');
                      scrollToPackages();
                      setDomesticOpen(false);
                    }}
                    style={{ fontSize: '0.78rem', color: 'var(--accent)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}
                  >
                    <span>View All</span>
                    <ArrowRight size={12} />
                  </button>
                </div>

                <div style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '6px'
                }}>
                  {domesticDests.map((dest) => (
                    <button
                      key={dest.id}
                      type="button"
                      onClick={() => {
                        onSelectDestination(dest.slug);
                        setDomesticOpen(false);
                      }}
                      style={{
                        padding: '10px 12px',
                        borderRadius: '8px',
                        background: 'transparent',
                        textAlign: 'left',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '2px',
                        transition: 'background 0.15s ease'
                      }}
                      onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255, 255, 255, 0.08)'; }}
                      onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                    >
                      <span style={{ fontSize: '0.9rem', color: '#FFFFFF', fontWeight: 600 }}>
                        {dest.name}
                      </span>
                      <span style={{ fontSize: '0.72rem', color: 'rgba(255, 255, 255, 0.5)' }}>
                        {dest.category} • {dest.packageCount} tours
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </li>

          {/* 2. International Dropdown (All Global Cities & Countries) */}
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
                scrollToPackages();
              }}
              className="vita-nav-link"
              style={{
                color: activeFilter === 'international' ? 'var(--accent)' : '#FFFFFF',
                fontWeight: 600,
                borderBottom: activeFilter === 'international' ? '2.5px solid var(--accent)' : 'none',
                paddingBottom: activeFilter === 'international' ? '2px' : 0
              }}
            >
              <span>International</span>
              <ChevronDown size={14} style={{
                transform: intlOpen ? 'rotate(180deg)' : 'none',
                transition: 'transform 0.2s ease',
                color: activeFilter === 'international' ? 'var(--accent)' : 'rgba(255, 255, 255, 0.7)'
              }} />
            </button>

            {/* International Mega Dropdown Menu */}
            {intlOpen && (
              <div style={{
                position: 'absolute',
                top: '100%',
                left: '-40px',
                width: '480px',
                background: 'rgba(11, 25, 44, 0.96)',
                backdropFilter: 'blur(24px)',
                WebkitBackdropFilter: 'blur(24px)',
                border: '1px solid rgba(255, 255, 255, 0.16)',
                borderRadius: '14px',
                padding: '20px',
                boxShadow: '0 20px 50px rgba(0, 0, 0, 0.45)',
                zIndex: 1100,
                animation: 'fadeIn 0.2s ease-out'
              }}>
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingBottom: '12px',
                  marginBottom: '12px',
                  borderBottom: '1px solid rgba(255, 255, 255, 0.1)'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Globe size={15} style={{ color: 'var(--accent)' }} />
                    <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#FFFFFF', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                      Worldwide Getaways & Capitals
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveFilter('international');
                      scrollToPackages();
                      setIntlOpen(false);
                    }}
                    style={{ fontSize: '0.78rem', color: 'var(--accent)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}
                  >
                    <span>View All</span>
                    <ArrowRight size={12} />
                  </button>
                </div>

                <div style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '6px'
                }}>
                  {intlDests.map((dest) => (
                    <button
                      key={dest.id}
                      type="button"
                      onClick={() => {
                        onSelectDestination(dest.slug);
                        setIntlOpen(false);
                      }}
                      style={{
                        padding: '10px 12px',
                        borderRadius: '8px',
                        background: 'transparent',
                        textAlign: 'left',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '2px',
                        transition: 'background 0.15s ease'
                      }}
                      onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255, 255, 255, 0.08)'; }}
                      onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                    >
                      <span style={{ fontSize: '0.9rem', color: '#FFFFFF', fontWeight: 600 }}>
                        {dest.name}
                      </span>
                      <span style={{ fontSize: '0.72rem', color: 'rgba(255, 255, 255, 0.5)' }}>
                        {dest.category} • {dest.packageCount} tours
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
              onClick={() => {
                setActiveFilter('all');
                scrollToPackages();
              }}
              className="vita-nav-link"
              style={{
                color: '#FFFFFF',
                fontWeight: 600
              }}
            >
              <span>Group Tours</span>
            </button>
          </li>

          {/* 4. Services Dropdown (SaaS & Agency Concierge) */}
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
                color: '#FFFFFF',
                fontWeight: 600
              }}
            >
              <span>Services</span>
              <ChevronDown size={14} style={{
                transform: servicesOpen ? 'rotate(180deg)' : 'none',
                transition: 'transform 0.2s ease',
                color: 'rgba(255, 255, 255, 0.7)'
              }} />
            </button>

            {/* Services Dropdown */}
            {servicesOpen && (
              <div style={{
                position: 'absolute',
                top: '100%',
                left: '-30px',
                width: '320px',
                background: 'rgba(11, 25, 44, 0.96)',
                backdropFilter: 'blur(24px)',
                WebkitBackdropFilter: 'blur(24px)',
                border: '1px solid rgba(255, 255, 255, 0.16)',
                borderRadius: '14px',
                padding: '16px',
                boxShadow: '0 20px 50px rgba(0, 0, 0, 0.45)',
                zIndex: 1100,
                animation: 'fadeIn 0.2s ease-out'
              }}>
                <div style={{
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  color: 'rgba(255, 255, 255, 0.5)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  marginBottom: '10px'
                }}>
                  Travel Concierge & SaaS Solutions:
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
                      padding: '10px 12px',
                      borderRadius: '8px',
                      background: 'transparent',
                      textAlign: 'left',
                      color: '#FFFFFF',
                      transition: 'background 0.15s ease'
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255, 255, 255, 0.08)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                  >
                    <FileText size={18} style={{ color: 'var(--accent)' }} />
                    <div>
                      <div style={{ fontSize: '0.88rem', fontWeight: 600 }}>Custom Itinerary Planning</div>
                      <div style={{ fontSize: '0.72rem', color: 'rgba(255, 255, 255, 0.5)' }}>Bespoke private holiday proposals</div>
                    </div>
                  </button>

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
                      padding: '10px 12px',
                      borderRadius: '8px',
                      background: 'transparent',
                      textAlign: 'left',
                      color: '#FFFFFF',
                      transition: 'background 0.15s ease'
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255, 255, 255, 0.08)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                  >
                    <Building2 size={18} style={{ color: '#38BDF8' }} />
                    <div>
                      <div style={{ fontSize: '0.88rem', fontWeight: 600 }}>Corporate MICE & Groups</div>
                      <div style={{ fontSize: '0.72rem', color: 'rgba(255, 255, 255, 0.5)' }}>Conferences & team retreats</div>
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
                      padding: '10px 12px',
                      borderRadius: '8px',
                      background: 'transparent',
                      textAlign: 'left',
                      color: '#FFFFFF',
                      transition: 'background 0.15s ease'
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255, 255, 255, 0.08)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                  >
                    <ShieldCheck size={18} style={{ color: '#34D399' }} />
                    <div>
                      <div style={{ fontSize: '0.88rem', fontWeight: 600 }}>E-Visa Processing Desk</div>
                      <div style={{ fontSize: '0.72rem', color: 'rgba(255, 255, 255, 0.5)' }}>Express tourist visa verification</div>
                    </div>
                  </button>

                  {/* Travel SaaS Platform Highlight */}
                  <div style={{ borderTop: '1px solid rgba(255, 255, 255, 0.12)', paddingTop: '8px', marginTop: '4px' }}>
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
                        gap: '10px',
                        padding: '10px 12px',
                        borderRadius: '8px',
                        background: 'linear-gradient(135deg, rgba(255, 159, 28, 0.2) 0%, rgba(255, 159, 28, 0.05) 100%)',
                        border: '1px solid rgba(255, 159, 28, 0.3)',
                        textAlign: 'left',
                        color: 'var(--accent)'
                      }}
                    >
                      <Sparkles size={18} />
                      <div>
                        <div style={{ fontSize: '0.88rem', fontWeight: 700 }}>Agency B2B SaaS Portal</div>
                        <div style={{ fontSize: '0.72rem', color: 'rgba(255, 255, 255, 0.7)' }}>White-label travel engine & CRM</div>
                      </div>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </li>

          {/* 5. Visa Desk (User: "keep visa desk") */}
          <li className="vita-nav-item">
            <button
              type="button"
              id="nav-link-visa"
              onClick={onOpenVisaModal}
              className="vita-nav-link"
              style={{
                color: '#FFFFFF',
                fontWeight: 600
              }}
            >
              <span>Visa Desk</span>
            </button>
          </li>

        </ul>

        {/* Right CTA Button: "Explore" */}
        <div className="vita-explore-box">
          <button
            type="button"
            id="nav-btn-explore"
            onClick={scrollToPackages}
            className="vita-explore-btn"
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
          background: 'rgba(11, 25, 44, 0.98)',
          backdropFilter: 'blur(24px)',
          WebkitBackdropFilter: 'blur(24px)',
          borderBottom: '1px solid rgba(255, 255, 255, 0.15)',
          padding: '24px 20px',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
          zIndex: 999
        }}>
          <button
            type="button"
            onClick={() => {
              setActiveFilter('domestic');
              scrollToPackages();
              setMobileMenuOpen(false);
            }}
            style={{ textAlign: 'left', color: '#FFFFFF', fontSize: '1.1rem', fontWeight: 600, padding: '8px 0' }}
          >
            🇮🇳 Domestic Packages
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveFilter('international');
              scrollToPackages();
              setMobileMenuOpen(false);
            }}
            style={{ textAlign: 'left', color: '#FFFFFF', fontSize: '1.1rem', fontWeight: 600, padding: '8px 0' }}
          >
            ✈️ International Holidays
          </button>
          <button
            type="button"
            onClick={() => {
              scrollToPackages();
              setMobileMenuOpen(false);
            }}
            style={{ textAlign: 'left', color: '#FFFFFF', fontSize: '1.1rem', fontWeight: 600, padding: '8px 0' }}
          >
            👥 Group Tours
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenVisaModal();
              setMobileMenuOpen(false);
            }}
            style={{ textAlign: 'left', color: '#FFFFFF', fontSize: '1.1rem', fontWeight: 600, padding: '8px 0' }}
          >
            🛂 Visa Desk
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenAgencyPortal();
              setMobileMenuOpen(false);
            }}
            style={{ textAlign: 'left', color: 'var(--accent)', fontSize: '1.1rem', fontWeight: 700, padding: '8px 0' }}
          >
            ⚡ Agency B2B SaaS Portal
          </button>
          <button
            type="button"
            onClick={() => {
              scrollToPackages();
              setMobileMenuOpen(false);
            }}
            className="btn btn-vita-pill"
            style={{ marginTop: '12px', justifyContent: 'center' }}
          >
            <span>Explore Packages</span>
            <span className="icon-box" />
          </button>
        </div>
      )}
    </header>
  );
};
