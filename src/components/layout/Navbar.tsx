import React, { useState, useEffect } from 'react';
import { Menu, X, ChevronDown } from 'lucide-react';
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
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [destDropdownOpen, setDestDropdownOpen] = useState(false);

  // Track window scroll for Vita Travel glassmorphism transition (Screenshot 3)
  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 25) {
        setIsScrolled(true);
      } else {
        setIsScrolled(false);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToPackages = () => {
    const el = document.getElementById('packages-section');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <header className={`vita-header ${isScrolled ? 'is-scrolled' : ''}`}>
      <div className="vita-header-container">
        
        {/* 1. Left Brand Box with hairline vertical divider (Screenshot 1) */}
        <a href="#home" className="vita-brand-box" id="nav-brand-logo">
          {/* Subtle stylized asterisk / snowflake / compass logo */}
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

        {/* 2. Desktop Nav Links (Screenshot 1 & 3: Retreats, Coaches/Destinations, Contacts) */}
        <ul className="vita-nav-links">
          <li className="vita-nav-item">
            <button
              type="button"
              id="nav-link-retreats"
              onClick={() => {
                setActiveFilter('all');
                scrollToPackages();
              }}
              className="vita-nav-link"
              style={{
                color: activeFilter === 'all' ? '#FFFFFF' : 'rgba(255, 255, 255, 0.8)',
                fontWeight: activeFilter === 'all' ? 600 : 500
              }}
            >
              Retreats
            </button>
          </li>

          {/* Destinations Dropdown */}
          <li
            className="vita-nav-item"
            style={{ position: 'relative' }}
            onMouseEnter={() => setDestDropdownOpen(true)}
            onMouseLeave={() => setDestDropdownOpen(false)}
          >
            <button
              type="button"
              id="nav-link-destinations"
              onClick={() => {
                const el = document.getElementById('destinations-section');
                el?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="vita-nav-link"
              style={{ display: 'flex', alignItems: 'center', gap: '4px' }}
            >
              <span>Destinations</span>
              <ChevronDown size={14} style={{ opacity: 0.7 }} />
            </button>

            {/* Dropdown Menu */}
            {destDropdownOpen && (
              <div style={{
                position: 'absolute',
                top: '100%',
                left: 0,
                minWidth: '220px',
                background: 'rgba(13, 46, 55, 0.95)',
                backdropFilter: 'blur(20px)',
                WebkitBackdropFilter: 'blur(20px)',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                borderRadius: '8px',
                padding: '8px 0',
                boxShadow: '0 16px 36px rgba(0, 0, 0, 0.35)',
                zIndex: 1050
              }}>
                <div style={{ padding: '6px 16px', fontSize: '0.72rem', color: 'rgba(255, 255, 255, 0.5)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                  Curated Regions
                </div>
                {destinations.slice(0, 6).map((dest) => (
                  <button
                    key={dest.id}
                    type="button"
                    onClick={() => {
                      onSelectDestination(dest.slug);
                      setDestDropdownOpen(false);
                    }}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      padding: '8px 16px',
                      fontSize: '0.88rem',
                      color: '#FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      transition: 'background 0.15s ease'
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                  >
                    <span>{dest.name}</span>
                    <span style={{ fontSize: '0.72rem', color: 'rgba(255, 255, 255, 0.5)' }}>
                      {dest.packageCount} tours
                    </span>
                  </button>
                ))}
              </div>
            )}
          </li>

          <li className="vita-nav-item">
            <button
              type="button"
              id="nav-link-visa"
              onClick={onOpenVisaModal}
              className="vita-nav-link"
            >
              Visa Desk
            </button>
          </li>

          <li className="vita-nav-item">
            <button
              type="button"
              id="nav-link-contacts"
              onClick={onOpenLeadModal}
              className="vita-nav-link"
            >
              Contacts
            </button>
          </li>
        </ul>

        {/* 3. Right Box Button: "Explore" with vertical hairline divider (Screenshot 1 & 3) */}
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
          background: 'rgba(13, 46, 55, 0.98)',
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
              setActiveFilter('all');
              scrollToPackages();
              setMobileMenuOpen(false);
            }}
            style={{ textAlign: 'left', color: '#FFFFFF', fontSize: '1.1rem', fontWeight: 600, padding: '8px 0' }}
          >
            + Retreats
          </button>
          <button
            type="button"
            onClick={() => {
              const el = document.getElementById('destinations-section');
              el?.scrollIntoView({ behavior: 'smooth' });
              setMobileMenuOpen(false);
            }}
            style={{ textAlign: 'left', color: '#FFFFFF', fontSize: '1.1rem', fontWeight: 600, padding: '8px 0' }}
          >
            + Destinations
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenVisaModal();
              setMobileMenuOpen(false);
            }}
            style={{ textAlign: 'left', color: '#FFFFFF', fontSize: '1.1rem', fontWeight: 600, padding: '8px 0' }}
          >
            + Visa Desk
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenLeadModal();
              setMobileMenuOpen(false);
            }}
            style={{ textAlign: 'left', color: '#FFFFFF', fontSize: '1.1rem', fontWeight: 600, padding: '8px 0' }}
          >
            + Contacts & Custom Itinerary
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
            <span>Explore Retreats</span>
            <span className="icon-box" />
          </button>
        </div>
      )}
    </header>
  );
};
