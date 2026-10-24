import React, { useState } from 'react';
import { Compass, Menu, X, ChevronDown, PhoneCall } from 'lucide-react';
import { TenantConfig, Destination } from '../../types/travel';

interface NavbarProps {
  tenant: TenantConfig;
  destinations: Destination[];
  onSelectDestination: (slug: string) => void;
  onOpenVisaModal: () => void;
  onOpenLeadModal: () => void;
  activeFilter: string;
  setActiveFilter: (filter: 'all' | 'domestic' | 'international') => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  tenant,
  destinations,
  onSelectDestination,
  onOpenVisaModal,
  onOpenLeadModal,
  activeFilter,
  setActiveFilter
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [domesticDropdownOpen, setDomesticDropdownOpen] = useState(false);
  const [intlDropdownOpen, setIntlDropdownOpen] = useState(false);

  const domesticDests = destinations.filter((d) => d.region === 'domestic');
  const intlDests = destinations.filter((d) => d.region === 'international');

  return (
    <nav style={{
      position: 'sticky',
      top: 0,
      zIndex: 100,
      background: 'rgba(11, 25, 44, 0.88)',
      backdropFilter: 'blur(16px)',
      WebkitBackdropFilter: 'blur(16px)',
      borderBottom: '1px solid var(--border-glass)',
      padding: '14px 0',
      transition: 'all var(--transition-normal)'
    }}>
      <div className="container" style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '24px'
      }}>
        {/* Brand Logo */}
        <a
          href="/"
          id="nav-brand-logo"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            textDecoration: 'none'
          }}
        >
          <div style={{
            width: '42px',
            height: '42px',
            borderRadius: '12px',
            background: 'linear-gradient(135deg, #1E3E62 0%, #0B192C 100%)',
            border: '1.5px solid var(--accent)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 4px 12px rgba(255, 159, 28, 0.25)'
          }}>
            <Compass size={24} style={{ color: 'var(--accent)' }} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{
              fontFamily: 'var(--font-heading)',
              fontSize: '1.45rem',
              fontWeight: 800,
              letterSpacing: '-0.02em',
              background: 'linear-gradient(135deg, #FFFFFF 40%, #FF9F1C 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent'
            }}>
              {tenant.agencyName}
            </span>
            <span style={{
              fontSize: '0.65rem',
              fontWeight: 700,
              letterSpacing: '0.14em',
              textTransform: 'uppercase',
              color: 'var(--text-muted)'
            }}>
              Holiday Concierge
            </span>
          </div>
        </a>

        {/* Desktop Navigation Links */}
        <div style={{ display: 'none', alignItems: 'center', gap: '8px' }} className="d-lg-flex">
          <a
            href="#home"
            id="nav-link-home"
            onClick={() => { setActiveFilter('all'); }}
            style={{
              padding: '8px 14px',
              borderRadius: 'var(--radius-sm)',
              fontWeight: 600,
              fontSize: '0.92rem',
              color: activeFilter === 'all' ? 'var(--accent)' : 'var(--text-sub)'
            }}
          >
            Home
          </a>

          {/* Domestic Dropdown */}
          <div
            style={{ position: 'relative' }}
            onMouseEnter={() => setDomesticDropdownOpen(true)}
            onMouseLeave={() => setDomesticDropdownOpen(false)}
          >
            <button
              type="button"
              id="nav-dropdown-domestic-btn"
              onClick={() => {
                setActiveFilter('domestic');
                const el = document.getElementById('packages-section');
                el?.scrollIntoView({ behavior: 'smooth' });
              }}
              style={{
                padding: '8px 14px',
                borderRadius: 'var(--radius-sm)',
                fontWeight: 600,
                fontSize: '0.92rem',
                color: activeFilter === 'domestic' ? 'var(--accent)' : 'var(--text-sub)',
                display: 'flex',
                alignItems: 'center',
                gap: '5px'
              }}
            >
              <span>Domestic</span>
              <ChevronDown size={14} style={{
                transform: domesticDropdownOpen ? 'rotate(180deg)' : 'none',
                transition: 'transform 0.2s ease'
              }} />
            </button>

            {domesticDropdownOpen && (
              <div style={{
                position: 'absolute',
                top: '100%',
                left: 0,
                width: '240px',
                background: 'rgba(11, 25, 44, 0.96)',
                backdropFilter: 'blur(20px)',
                border: '1px solid var(--border-glass)',
                borderRadius: 'var(--radius-md)',
                boxShadow: 'var(--shadow-lg)',
                padding: '8px',
                zIndex: 200,
                animation: 'fadeIn 0.2s ease-out'
              }}>
                <div style={{
                  padding: '6px 12px',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  color: 'var(--accent)',
                  letterSpacing: '0.08em',
                  borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
                  marginBottom: '4px'
                }}>
                  Explore India
                </div>
                {domesticDests.map((dest) => (
                  <button
                    key={dest.id}
                    type="button"
                    onClick={() => {
                      onSelectDestination(dest.slug);
                      setDomesticDropdownOpen(false);
                    }}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 12px',
                      borderRadius: 'var(--radius-sm)',
                      color: 'var(--text-sub)',
                      fontSize: '0.88rem',
                      textAlign: 'left',
                      transition: 'background var(--transition-fast)'
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255, 255, 255, 0.08)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                  >
                    <span>{dest.name}</span>
                    <span className="badge badge-accent" style={{ fontSize: '0.68rem', padding: '2px 6px' }}>
                      {dest.packageCount}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* International Dropdown */}
          <div
            style={{ position: 'relative' }}
            onMouseEnter={() => setIntlDropdownOpen(true)}
            onMouseLeave={() => setIntlDropdownOpen(false)}
          >
            <button
              type="button"
              id="nav-dropdown-intl-btn"
              onClick={() => {
                setActiveFilter('international');
                const el = document.getElementById('packages-section');
                el?.scrollIntoView({ behavior: 'smooth' });
              }}
              style={{
                padding: '8px 14px',
                borderRadius: 'var(--radius-sm)',
                fontWeight: 600,
                fontSize: '0.92rem',
                color: activeFilter === 'international' ? 'var(--accent)' : 'var(--text-sub)',
                display: 'flex',
                alignItems: 'center',
                gap: '5px'
              }}
            >
              <span>International</span>
              <ChevronDown size={14} style={{
                transform: intlDropdownOpen ? 'rotate(180deg)' : 'none',
                transition: 'transform 0.2s ease'
              }} />
            </button>

            {intlDropdownOpen && (
              <div style={{
                position: 'absolute',
                top: '100%',
                left: 0,
                width: '260px',
                background: 'rgba(11, 25, 44, 0.96)',
                backdropFilter: 'blur(20px)',
                border: '1px solid var(--border-glass)',
                borderRadius: 'var(--radius-md)',
                boxShadow: 'var(--shadow-lg)',
                padding: '8px',
                zIndex: 200,
                animation: 'fadeIn 0.2s ease-out'
              }}>
                <div style={{
                  padding: '6px 12px',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  color: 'var(--accent)',
                  letterSpacing: '0.08em',
                  borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
                  marginBottom: '4px'
                }}>
                  Worldwide Escapes
                </div>
                {intlDests.map((dest) => (
                  <button
                    key={dest.id}
                    type="button"
                    onClick={() => {
                      onSelectDestination(dest.slug);
                      setIntlDropdownOpen(false);
                    }}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 12px',
                      borderRadius: 'var(--radius-sm)',
                      color: 'var(--text-sub)',
                      fontSize: '0.88rem',
                      textAlign: 'left',
                      transition: 'background var(--transition-fast)'
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255, 255, 255, 0.08)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                  >
                    <span>{dest.name}</span>
                    <span className="badge badge-accent" style={{ fontSize: '0.68rem', padding: '2px 6px' }}>
                      {dest.packageCount}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Visa Assistance (Fixed 404 endpoint) */}
          <button
            type="button"
            id="nav-link-visa"
            onClick={onOpenVisaModal}
            style={{
              padding: '8px 14px',
              borderRadius: 'var(--radius-sm)',
              fontWeight: 600,
              fontSize: '0.92rem',
              color: 'var(--text-sub)'
            }}
          >
            Visa Assistance
          </button>

          {/* Contact */}
          <a
            href="#contact"
            id="nav-link-contact"
            style={{
              padding: '8px 14px',
              borderRadius: 'var(--radius-sm)',
              fontWeight: 600,
              fontSize: '0.92rem',
              color: 'var(--text-sub)'
            }}
          >
            Contact
          </a>
        </div>

        {/* Right CTA */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <button
            type="button"
            onClick={onOpenLeadModal}
            id="nav-plan-trip-cta-btn"
            className="btn btn-primary btn-sm"
            style={{ fontWeight: 700 }}
          >
            <PhoneCall size={15} />
            <span style={{ display: 'none' }} className="d-sm-inline">Plan My Trip</span>
            <span className="d-sm-none">Enquire</span>
          </button>

          {/* Mobile Hamburger Toggle */}
          <button
            type="button"
            id="nav-mobile-toggle-btn"
            className="d-lg-none"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            style={{
              width: '40px',
              height: '40px',
              borderRadius: 'var(--radius-md)',
              background: 'rgba(255, 255, 255, 0.06)',
              border: '1px solid var(--border-glass)',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
            aria-label="Toggle Navigation Menu"
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div style={{
          background: 'rgba(7, 15, 27, 0.98)',
          backdropFilter: 'blur(20px)',
          borderTop: '1px solid var(--border-glass)',
          padding: '20px',
          animation: 'fadeIn 0.2s ease-out'
        }} className="d-lg-none">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <button
              type="button"
              onClick={() => { setActiveFilter('all'); setMobileMenuOpen(false); }}
              style={{ padding: '12px', textAlign: 'left', fontWeight: 600, color: 'var(--text-main)', borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}
            >
              All Packages
            </button>
            <button
              type="button"
              onClick={() => { setActiveFilter('domestic'); setMobileMenuOpen(false); }}
              style={{ padding: '12px', textAlign: 'left', fontWeight: 600, color: 'var(--text-main)', borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}
            >
              🇮🇳 Domestic Tours
            </button>
            <button
              type="button"
              onClick={() => { setActiveFilter('international'); setMobileMenuOpen(false); }}
              style={{ padding: '12px', textAlign: 'left', fontWeight: 600, color: 'var(--text-main)', borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}
            >
              ✈️ International Holidays
            </button>
            <button
              type="button"
              onClick={() => { onOpenVisaModal(); setMobileMenuOpen(false); }}
              style={{ padding: '12px', textAlign: 'left', fontWeight: 600, color: 'var(--accent)', borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}
            >
              🛂 Visa Assistance Guide
            </button>
            <a
              href="#contact"
              onClick={() => setMobileMenuOpen(false)}
              style={{ padding: '12px', textAlign: 'left', fontWeight: 600, color: 'var(--text-main)' }}
            >
              📍 Office & Support
            </a>
          </div>
        </div>
      )}

      {/* Helper Responsive Visibility Styles */}
      <style>{`
        @media (min-width: 992px) {
          .d-lg-flex { display: flex !important; }
          .d-lg-none { display: none !important; }
        }
        @media (min-width: 768px) {
          .d-md-flex { display: flex !important; }
        }
        @media (min-width: 576px) {
          .d-sm-inline { display: inline !important; }
          .d-sm-none { display: none !important; }
        }
      `}</style>
    </nav>
  );
};
