import React from 'react';
import { Sparkles, ArrowRight, Shield, Award, Users } from 'lucide-react';
import { TenantConfig } from '../../types/travel';

interface HeroBannerProps {
  tenant: TenantConfig;
  onExplorePackages: () => void;
  onOpenVisaModal: () => void;
  onOpenLeadModal: () => void;
  onSelectMood: (mood: string) => void;
}

export const HeroBanner: React.FC<HeroBannerProps> = ({
  tenant,
  onExplorePackages,
  onOpenVisaModal,
  onOpenLeadModal,
  onSelectMood
}) => {
  const travelMoods = [
    { label: '🏖️ Tropical Beaches', query: 'beach' },
    { label: '🏔️ Snow & Mountains', query: 'snow' },
    { label: '💑 Honeymoon Escapes', query: 'honeymoon' },
    { label: '👨‍👩‍👧 Family Holidays', query: 'family' },
    { label: '🕌 Heritage & Culture', query: 'culture' }
  ];

  return (
    <div id="home" style={{
      position: 'relative',
      minHeight: '75vh',
      display: 'flex',
      alignItems: 'center',
      padding: '80px 0 60px 0',
      overflow: 'hidden',
      background: 'radial-gradient(ellipse at 50% 20%, rgba(30, 62, 98, 0.45) 0%, rgba(7, 15, 27, 0.95) 75%)'
    }}>
      {/* Ambient Glow Orbs */}
      <div style={{
        position: 'absolute',
        top: '15%',
        left: '10%',
        width: '380px',
        height: '380px',
        background: 'radial-gradient(circle, rgba(255, 159, 28, 0.12) 0%, transparent 70%)',
        borderRadius: '50%',
        filter: 'blur(50px)',
        pointerEvents: 'none'
      }} />
      <div style={{
        position: 'absolute',
        bottom: '10%',
        right: '10%',
        width: '420px',
        height: '420px',
        background: 'radial-gradient(circle, rgba(30, 62, 98, 0.35) 0%, transparent 70%)',
        borderRadius: '50%',
        filter: 'blur(60px)',
        pointerEvents: 'none'
      }} />

      <div className="container" style={{ position: 'relative', zIndex: 2 }}>
        <div style={{ maxWidth: '840px', margin: '0 auto', textAlign: 'center' }}>
          
          {/* Eyebrow Badge */}
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            background: 'rgba(255, 159, 28, 0.1)',
            border: '1px solid rgba(255, 159, 28, 0.3)',
            color: 'var(--accent)',
            padding: '8px 18px',
            borderRadius: 'var(--radius-full)',
            fontSize: '0.88rem',
            fontWeight: 700,
            marginBottom: '24px',
            boxShadow: '0 0 20px rgba(255, 159, 28, 0.15)'
          }}>
            <Sparkles size={16} />
            <span>Curated by {tenant.agencyName} Experts • Season 2026</span>
          </div>

          {/* Single H1 for SEO as required by guidelines */}
          <h1 style={{
            fontSize: 'clamp(2.4rem, 5.5vw, 4rem)',
            fontWeight: 800,
            lineHeight: 1.15,
            marginBottom: '24px',
            letterSpacing: '-0.03em'
          }}>
            Handpicked Holidays.{' '}
            <span style={{
              background: 'linear-gradient(135deg, #FF9F1C 0%, #FFB703 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              display: 'inline-block'
            }}>
              Transparent Pricing.
            </span>{' '}
            Lifetime Memories.
          </h1>

          <p style={{
            fontSize: 'clamp(1.05rem, 2vw, 1.25rem)',
            color: 'var(--text-sub)',
            lineHeight: '1.6',
            marginBottom: '36px',
            maxWidth: '680px',
            marginRight: 'auto',
            marginLeft: 'auto'
          }}>
            From snow peaks in Kashmir and Ladakh to pristine islands in Thailand and Vietnam—explore verified day-by-day itineraries with clear pricing and personalized concierge support.
          </p>

          {/* Action Buttons */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexWrap: 'wrap',
            gap: '16px',
            marginBottom: '40px'
          }}>
            <button
              type="button"
              id="hero-explore-packages-btn"
              onClick={onExplorePackages}
              className="btn btn-primary btn-lg"
            >
              <span>Explore Holiday Packages</span>
              <ArrowRight size={18} />
            </button>

            <button
              type="button"
              id="hero-custom-proposal-btn"
              onClick={onOpenLeadModal}
              className="btn btn-outline btn-lg"
              style={{
                borderColor: 'var(--accent)',
                color: '#FFFFFF'
              }}
            >
              <span>Request Custom Proposal</span>
            </button>

            <button
              type="button"
              id="hero-visa-guide-btn"
              onClick={onOpenVisaModal}
              className="btn btn-outline btn-lg"
            >
              <span>Check Visa Requirements</span>
            </button>
          </div>

          {/* Travel Mood Quick Filters */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexWrap: 'wrap',
            gap: '10px',
            marginBottom: '48px'
          }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 600 }}>
              Trending Moods:
            </span>
            {travelMoods.map((mood) => (
              <button
                key={mood.query}
                type="button"
                onClick={() => onSelectMood(mood.query)}
                style={{
                  background: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid var(--border-glass)',
                  color: 'var(--text-sub)',
                  padding: '6px 14px',
                  borderRadius: 'var(--radius-full)',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  transition: 'all 0.2s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'rgba(255, 159, 28, 0.15)';
                  e.currentTarget.style.borderColor = 'rgba(255, 159, 28, 0.4)';
                  e.currentTarget.style.color = '#FFFFFF';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)';
                  e.currentTarget.style.borderColor = 'var(--border-glass)';
                  e.currentTarget.style.color = 'var(--text-sub)';
                }}
              >
                {mood.label}
              </button>
            ))}
          </div>

          {/* Stat Pillars */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: '16px',
            background: 'rgba(11, 25, 44, 0.6)',
            backdropFilter: 'blur(12px)',
            border: '1px solid var(--border-glass)',
            borderRadius: 'var(--radius-lg)',
            padding: '20px 24px'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px' }}>
              <div style={{ color: 'var(--accent)' }}>
                <Users size={24} />
              </div>
              <div style={{ textAlign: 'left' }}>
                <div style={{ fontFamily: 'var(--font-heading)', fontSize: '1.25rem', fontWeight: 800, color: '#FFFFFF' }}>
                  15,000+
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Happy Travelers
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px', borderLeft: '1px solid rgba(255, 255, 255, 0.08)', borderRight: '1px solid rgba(255, 255, 255, 0.08)' }}>
              <div style={{ color: '#38BDF8' }}>
                <Award size={24} />
              </div>
              <div style={{ textAlign: 'left' }}>
                <div style={{ fontFamily: 'var(--font-heading)', fontSize: '1.25rem', fontWeight: 800, color: '#FFFFFF' }}>
                  4.9 / 5.0
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Verified Reviews
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px' }}>
              <div style={{ color: '#34D399' }}>
                <Shield size={24} />
              </div>
              <div style={{ textAlign: 'left' }}>
                <div style={{ fontFamily: 'var(--font-heading)', fontSize: '1.25rem', fontWeight: 800, color: '#FFFFFF' }}>
                  100% Safe
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Verified Suppliers
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};
