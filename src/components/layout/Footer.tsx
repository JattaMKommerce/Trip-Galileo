import React from 'react';
import { Compass, Phone, Mail, MapPin, ArrowUp, ShieldCheck, HeartHandshake, Award } from 'lucide-react';
import { TenantConfig, Destination } from '../../types/travel';
import { Link, navigate } from '../../router';

interface FooterProps {
  tenant: TenantConfig;
  destinations: Destination[];
  onSelectDestination: (slug: string) => void;
  onOpenVisaModal: () => void;
  onOpenLeadModal: () => void;
}

export const Footer: React.FC<FooterProps> = ({
  tenant,
  destinations,
  onSelectDestination,
  onOpenVisaModal,
  onOpenLeadModal: _onOpenLeadModal
}) => {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const domesticDests = destinations.filter((d) => d.region === 'domestic').slice(0, 6);
  const intlDests = destinations.filter((d) => d.region === 'international').slice(0, 6);

  return (
    <footer id="contact" style={{
      background: '#040910',
      borderTop: '1px solid rgba(255, 255, 255, 0.08)',
      padding: '70px 0 30px 0',
      color: 'var(--text-muted)',
      position: 'relative'
    }}>
      <div className="container">
        {/* Trust Badges Bar */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(240px, 100%), 1fr))',
          gap: '24px',
          paddingBottom: '48px',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          marginBottom: '50px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div style={{
              width: '50px',
              height: '50px',
              borderRadius: 'var(--radius-md)',
              background: 'rgba(255, 159, 28, 0.12)',
              border: '1px solid rgba(255, 159, 28, 0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--accent)',
              flexShrink: 0
            }}>
              <ShieldCheck size={26} />
            </div>
            <div>
              <h4 style={{ fontSize: '1rem', color: '#FFFFFF', marginBottom: '4px' }}>100% Verified Stays</h4>
              <p style={{ fontSize: '0.85rem' }}>Inspected 4 & 5 star properties with authentic reviews</p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div style={{
              width: '50px',
              height: '50px',
              borderRadius: 'var(--radius-md)',
              background: 'rgba(56, 189, 248, 0.12)',
              border: '1px solid rgba(56, 189, 248, 0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#38BDF8',
              flexShrink: 0
            }}>
              <Award size={26} />
            </div>
            <div>
              <h4 style={{ fontSize: '1rem', color: '#FFFFFF', marginBottom: '4px' }}>Transparent Pricing</h4>
              <p style={{ fontSize: '0.85rem' }}>No hidden charges. Clear day-wise inclusions & policies</p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div style={{
              width: '50px',
              height: '50px',
              borderRadius: 'var(--radius-md)',
              background: 'rgba(52, 211, 153, 0.12)',
              border: '1px solid rgba(52, 211, 153, 0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#34D399',
              flexShrink: 0
            }}>
              <HeartHandshake size={26} />
            </div>
            <div>
              <h4 style={{ fontSize: '1rem', color: '#FFFFFF', marginBottom: '4px' }}>24/7 Trip Support</h4>
              <p style={{ fontSize: '0.85rem' }}>Dedicated on-ground concierge throughout your journey</p>
            </div>
          </div>
        </div>

        {/* Multi-Column Links */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))',
          gap: '40px',
          marginBottom: '50px'
        }}>
          {/* Brand Info */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
              <div style={{
                width: '36px',
                height: '36px',
                borderRadius: '10px',
                background: 'linear-gradient(135deg, #1E3E62 0%, #0B192C 100%)',
                border: '1px solid var(--accent)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <Compass size={20} style={{ color: 'var(--accent)' }} />
              </div>
              <span style={{ fontFamily: 'var(--font-heading)', fontSize: '1.3rem', fontWeight: 800, color: '#FFFFFF' }}>
                {tenant.agencyName}
              </span>
            </div>
            <p style={{ fontSize: '0.88rem', lineHeight: '1.6', marginBottom: '20px' }}>
              {tenant.tagline}. Transforming your travel dreams into curated, stress-free holiday experiences across India and the world.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.88rem' }}>
              <a href={`tel:${tenant.contactPhone}`} style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-sub)' }}>
                <Phone size={15} style={{ color: 'var(--accent)' }} />
                <span>{tenant.contactPhone}</span>
              </a>
              <a href={`mailto:${tenant.contactEmail}`} style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-sub)' }}>
                <Mail size={15} style={{ color: 'var(--accent)' }} />
                <span>{tenant.contactEmail}</span>
              </a>
            </div>
          </div>

          {/* Domestic Destinations */}
          <div>
            <h4 style={{ color: '#FFFFFF', fontSize: '1.05rem', marginBottom: '20px', position: 'relative' }}>
              Popular India Holidays
            </h4>
            <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.9rem' }}>
              {domesticDests.map((dest) => (
                <li key={dest.id}>
                  <button
                    type="button"
                    onClick={() => onSelectDestination(dest.slug)}
                    style={{ color: 'var(--text-sub)', textAlign: 'left', transition: 'color 0.2s' }}
                    onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--accent)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--text-sub)'; }}
                  >
                    {dest.name} Tour Packages
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* International Holidays */}
          <div>
            <h4 style={{ color: '#FFFFFF', fontSize: '1.05rem', marginBottom: '20px', position: 'relative' }}>
              International Escapes
            </h4>
            <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.9rem' }}>
              {intlDests.map((dest) => (
                <li key={dest.id}>
                  <button
                    type="button"
                    onClick={() => onSelectDestination(dest.slug)}
                    style={{ color: 'var(--text-sub)', textAlign: 'left', transition: 'color 0.2s' }}
                    onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--accent)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--text-sub)'; }}
                  >
                    {dest.name} Holiday Packages
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Office Address & Services */}
          <div>
            <h4 style={{ color: '#FFFFFF', fontSize: '1.05rem', marginBottom: '20px' }}>
              Registered Office
            </h4>
            <div style={{ display: 'flex', gap: '10px', fontSize: '0.88rem', lineHeight: '1.6', marginBottom: '20px' }}>
              <MapPin size={24} style={{ color: 'var(--accent)', flexShrink: 0, marginTop: '2px' }} />
              <span>{tenant.officeAddress}</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <button
                type="button"
                onClick={onOpenVisaModal}
                style={{
                  color: 'var(--accent)',
                  fontSize: '0.88rem',
                  fontWeight: 600,
                  textAlign: 'left'
                }}
              >
                🛂 Fast-Track Visa Consultation
              </button>
              <button
                type="button"
                onClick={() => navigate('/corporate-mice')}
                style={{
                  color: 'var(--text-sub)',
                  fontSize: '0.88rem',
                  textAlign: 'left'
                }}
              >
                💼 Corporate & MICE Group Bookings
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div style={{
          paddingTop: '24px',
          borderTop: '1px solid rgba(255, 255, 255, 0.08)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '16px',
          fontSize: '0.82rem'
        }}>
          <div>
            {tenant.agencyName} Copyright © {new Date().getFullYear()} All Rights Reserved. Built on TripGalileo SaaS Platform.
          </div>
          <div className="footer-legal" style={{ display: 'flex', alignItems: 'center', gap: '10px 18px', flexWrap: 'wrap' }}>
            <Link to="/about" className="footer-legal-link">About</Link>
            <Link to="/blog" className="footer-legal-link">Travel Guides</Link>
            <Link to="/contact" className="footer-legal-link">Contact</Link>
            <Link to="/terms" className="footer-legal-link">Terms & Conditions</Link>
            <Link to="/privacy" className="footer-legal-link">Privacy Policy</Link>
            <Link to="/refund" className="footer-legal-link">Refund Policy</Link>
            <button
              type="button"
              id="footer-back-to-top-btn"
              onClick={scrollToTop}
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '50%',
                background: 'rgba(255, 255, 255, 0.08)',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '1px solid var(--border-glass)',
                marginLeft: '8px',
                transition: 'all 0.2s'
              }}
              aria-label="Back to top"
            >
              <ArrowUp size={16} />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
