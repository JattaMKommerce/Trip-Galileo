import React, { useState, useEffect, useRef } from 'react';
import { 
  ChevronDown, FileText, Building2, ShieldCheck, 
  Sparkles, X, Menu 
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

interface DomesticDestinationItem {
  id: string;
  state: string;
  name: string;
  slug: string;
}

const DOMESTIC_DESTINATIONS: DomesticDestinationItem[] = [
  { id: 'andaman', state: 'Andaman & Nicobar', name: 'Havelock Island', slug: 'andaman' },
  { id: 'andhra', state: 'Andhra Pradesh', name: 'Araku & Vizag', slug: 'andhra' },
  { id: 'arunachal', state: 'Arunachal Pradesh', name: 'Tawang', slug: 'arunachal' },
  { id: 'assam', state: 'Assam', name: 'Kaziranga', slug: 'assam' },
  { id: 'bihar', state: 'Bihar', name: 'Bodh Gaya', slug: 'bihar' },
  { id: 'chandigarh', state: 'Chandigarh', name: 'Rock Garden', slug: 'chandigarh' },
  { id: 'chhattisgarh', state: 'Chhattisgarh', name: 'Chitrakote Falls', slug: 'chhattisgarh' },
  { id: 'dadra-daman', state: 'Dadra & Daman', name: 'Diu Island', slug: 'daman-diu' },
  { id: 'delhi', state: 'Delhi NCR', name: 'New Delhi', slug: 'delhi' },
  { id: 'goa', state: 'Goa', name: 'Calangute & Panaji', slug: 'goa' },
  { id: 'gujarat', state: 'Gujarat', name: 'Rann of Kutch', slug: 'gujarat' },
  { id: 'haryana', state: 'Haryana', name: 'Kurukshetra', slug: 'haryana' },
  { id: 'himachal', state: 'Himachal Pradesh', name: 'Manali', slug: 'manali' },
  { id: 'jammu-kashmir', state: 'Jammu & Kashmir', name: 'Srinagar & Gulmarg', slug: 'kashmir' },
  { id: 'jharkhand', state: 'Jharkhand', name: 'Netarhat', slug: 'jharkhand' },
  { id: 'karnataka', state: 'Karnataka', name: 'Coorg', slug: 'karnataka' },
  { id: 'kerala', state: 'Kerala', name: 'Munnar', slug: 'munnar' },
  { id: 'ladakh', state: 'Ladakh', name: 'Leh & Pangong', slug: 'ladak' },
  { id: 'lakshadweep', state: 'Lakshadweep', name: 'Agatti Island', slug: 'lakshadweep' },
  { id: 'madhya-pradesh', state: 'Madhya Pradesh', name: 'Khajuraho', slug: 'madhyapradesh' },
  { id: 'maharashtra', state: 'Maharashtra', name: 'Mahabaleshwar', slug: 'maharashtra' },
  { id: 'manipur', state: 'Manipur', name: 'Loktak Lake', slug: 'manipur' },
  { id: 'meghalaya', state: 'Meghalaya', name: 'Shillong', slug: 'meghalaya' },
  { id: 'mizoram', state: 'Mizoram', name: 'Aizawl', slug: 'mizoram' },
  { id: 'nagaland', state: 'Nagaland', name: 'Dzukou Valley', slug: 'nagaland' },
  { id: 'odisha', state: 'Odisha', name: 'Puri', slug: 'odisha' },
  { id: 'puducherry', state: 'Puducherry', name: 'French Quarter', slug: 'puducherry' },
  { id: 'punjab', state: 'Punjab', name: 'Amritsar', slug: 'punjab' },
  { id: 'rajasthan', state: 'Rajasthan', name: 'Jaipur', slug: 'rajasthan' },
  { id: 'sikkim', state: 'Sikkim', name: 'Gangtok', slug: 'sikkim' },
  { id: 'tamil-nadu', state: 'Tamil Nadu', name: 'Ooty', slug: 'tamilnadu' },
  { id: 'telangana', state: 'Telangana', name: 'Hyderabad', slug: 'telangana' },
  { id: 'tripura', state: 'Tripura', name: 'Unakoti', slug: 'tripura' },
  { id: 'uttar-pradesh', state: 'Uttar Pradesh', name: 'Varanasi', slug: 'uttarpradesh' },
  { id: 'uttarakhand', state: 'Uttarakhand', name: 'Rishikesh', slug: 'uttarakhand' },
  { id: 'west-bengal', state: 'West Bengal', name: 'Darjeeling', slug: 'westbengal' }
];

interface InternationalDestinationItem {
  id: string;
  country: string;
  name: string;
  slug: string;
}

const INTERNATIONAL_DESTINATIONS: InternationalDestinationItem[] = [
  { id: 'australia', country: 'Australia', name: 'Sydney & Melbourne', slug: 'australia' },
  { id: 'austria', country: 'Austria', name: 'Vienna & Salzburg', slug: 'austria' },
  { id: 'azerbaijan', country: 'Azerbaijan', name: 'Baku & Caspian', slug: 'azerbaijan' },
  { id: 'bhutan', country: 'Bhutan', name: 'Paro & Thimphu', slug: 'bhutan' },
  { id: 'egypt', country: 'Egypt', name: 'Cairo & Nile', slug: 'egypt' },
  { id: 'france', country: 'France', name: 'Paris & Riviera', slug: 'france' },
  { id: 'georgia', country: 'Georgia', name: 'Tbilisi & Batumi', slug: 'batumi' },
  { id: 'germany', country: 'Germany', name: 'Munich & Bavaria', slug: 'germany' },
  { id: 'greece', country: 'Greece', name: 'Santorini & Athens', slug: 'greece' },
  { id: 'hong-kong', country: 'Hong Kong', name: 'Victoria Peak', slug: 'hongkong' },
  { id: 'indonesia', country: 'Indonesia', name: 'Bali & Ubud', slug: 'bali' },
  { id: 'italy', country: 'Italy', name: 'Rome & Venice', slug: 'italy' },
  { id: 'japan', country: 'Japan', name: 'Tokyo & Kyoto', slug: 'japan' },
  { id: 'kenya', country: 'Kenya', name: 'Masai Mara Safari', slug: 'kenya' },
  { id: 'malaysia', country: 'Malaysia', name: 'Kuala Lumpur', slug: 'malaysia' },
  { id: 'maldives', country: 'Maldives', name: 'Overwater Villas', slug: 'maldives' },
  { id: 'mauritius', country: 'Mauritius', name: 'Belle Mare & Coast', slug: 'mauritius' },
  { id: 'nepal', country: 'Nepal', name: 'Kathmandu & Pokhara', slug: 'nepal' },
  { id: 'netherlands', country: 'Netherlands', name: 'Amsterdam & Canals', slug: 'netherlands' },
  { id: 'new-zealand', country: 'New Zealand', name: 'Queenstown', slug: 'newzealand' },
  { id: 'oman', country: 'Oman', name: 'Muscat & Wahiba', slug: 'oman' },
  { id: 'philippines', country: 'Philippines', name: 'Boracay & Palawan', slug: 'philippines' },
  { id: 'saudi-arabia', country: 'Saudi Arabia', name: 'Riyadh & AlUla', slug: 'saudi' },
  { id: 'seychelles', country: 'Seychelles', name: 'Mahe Island', slug: 'seychelles' },
  { id: 'singapore', country: 'Singapore', name: 'Marina Bay & Sentosa', slug: 'singapore' },
  { id: 'south-africa', country: 'South Africa', name: 'Cape Town & Kruger', slug: 'southafrica' },
  { id: 'south-korea', country: 'South Korea', name: 'Seoul & Busan', slug: 'seoul' },
  { id: 'spain', country: 'Spain', name: 'Barcelona & Madrid', slug: 'spain' },
  { id: 'sri-lanka', country: 'Sri Lanka', name: 'Colombo & Bentota', slug: 'srilanka' },
  { id: 'switzerland', country: 'Switzerland', name: 'Zurich & Interlaken', slug: 'switzerland' },
  { id: 'thailand', country: 'Thailand', name: 'Bangkok & Phuket', slug: 'thailand' },
  { id: 'turkey', country: 'Turkey', name: 'Istanbul & Cappadocia', slug: 'turkey' },
  { id: 'uae', country: 'UAE', name: 'Dubai & Abu Dhabi', slug: 'dubai' },
  { id: 'united-kingdom', country: 'United Kingdom', name: 'London & Edinburgh', slug: 'uk' },
  { id: 'united-states', country: 'United States', name: 'New York & California', slug: 'usa' },
  { id: 'vietnam', country: 'Vietnam', name: 'Da Nang & Halong', slug: 'vietnam' }
];

export const Navbar: React.FC<NavbarProps> = ({
  tenant,
  destinations: _destinations,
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
            fontSize: '1.24rem',
            fontWeight: 600,
            letterSpacing: '-0.02em',
            color: '#FFFFFF',
            fontFamily: 'var(--font-ios)'
          }}>
            {tenant.agencyName}
          </span>
        </a>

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
                scrollToPackages();
              }}
              className="vita-nav-link"
              style={{
                color: activeFilter === 'domestic' ? '#B48429' : '#FFFFFF',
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
                color: activeFilter === 'domestic' ? '#B48429' : 'rgba(255, 255, 255, 0.75)'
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
                        onSelectDestination(dest.slug);
                        scrollToPackages();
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
                scrollToPackages();
              }}
              className="vita-nav-link"
              style={{
                color: activeFilter === 'international' ? '#B48429' : '#FFFFFF',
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
                color: activeFilter === 'international' ? '#B48429' : 'rgba(255, 255, 255, 0.75)'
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
                        onSelectDestination(dest.slug);
                        scrollToPackages();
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
              onClick={() => {
                setActiveFilter('all');
                scrollToPackages();
              }}
              className="vita-nav-link"
              style={{
                color: '#FFFFFF',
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
                color: '#FFFFFF',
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
                color: 'rgba(255, 255, 255, 0.75)'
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
                color: '#FFFFFF',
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
              setActiveFilter('domestic');
              scrollToPackages();
              setMobileMenuOpen(false);
            }}
            style={{ textAlign: 'left', color: '#0F172A', fontSize: '1.05rem', fontWeight: 500, padding: '8px 0' }}
          >
            🇮🇳 Domestic Packages ({DOMESTIC_DESTINATIONS.length} Destinations across 28 States & 8 UTs)
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveFilter('international');
              scrollToPackages();
              setMobileMenuOpen(false);
            }}
            style={{ textAlign: 'left', color: '#0F172A', fontSize: '1.05rem', fontWeight: 500, padding: '8px 0' }}
          >
            ✈️ International Holidays ({INTERNATIONAL_DESTINATIONS.length} Destinations across 36 Countries)
          </button>
          <button
            type="button"
            onClick={() => {
              scrollToPackages();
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
              scrollToPackages();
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
