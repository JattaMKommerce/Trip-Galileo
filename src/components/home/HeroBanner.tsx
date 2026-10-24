import React from 'react';
import { Sparkles, ArrowRight, ShieldCheck, Award, Star } from 'lucide-react';
import { TenantConfig } from '../../types/travel';
import { InstantTripEstimator } from './InstantTripEstimator';

interface HeroBannerProps {
  tenant: TenantConfig;
  onExplorePackages: () => void;
  onOpenVisaModal: () => void;
  onOpenLeadModal: () => void;
  onSelectMood: (mood: string) => void;
  onRequestEstimateQuote: (details: {
    destination: string;
    style: string;
    hotelTier: string;
    travellers: number;
    estimatedTotal: number;
  }) => void;
}

export const HeroBanner: React.FC<HeroBannerProps> = ({
  tenant,
  onExplorePackages,
  onOpenVisaModal,
  onOpenLeadModal,
  onSelectMood,
  onRequestEstimateQuote
}) => {
  const travelMoods = [
    { label: '🏖️ Tropical Beaches', query: 'beach' },
    { label: '🏔️ Snow & Valleys', query: 'snow' },
    { label: '💑 Honeymoon Escapes', query: 'honeymoon' },
    { label: '👨‍👩‍👧 Family Holidays', query: 'family' },
    { label: '🕌 Heritage & Culture', query: 'culture' }
  ];

  return (
    <div id="home" style={{
      position: 'relative',
      minHeight: '85vh',
      display: 'flex',
      alignItems: 'center',
      padding: '70px 0 60px 0',
      overflow: 'hidden',
      background: 'radial-gradient(ellipse at 50% 15%, rgba(30, 62, 98, 0.45) 0%, rgba(7, 15, 27, 0.98) 75%)'
    }}>
      {/* Ambient Lighting Orbs */}
      <div style={{
        position: 'absolute',
        top: '10%',
        left: '5%',
        width: '450px',
        height: '450px',
        background: 'radial-gradient(circle, rgba(255, 159, 28, 0.12) 0%, transparent 70%)',
        borderRadius: '50%',
        filter: 'blur(70px)',
        pointerEvents: 'none'
      }} />
      <div style={{
        position: 'absolute',
        bottom: '10%',
        right: '5%',
        width: '500px',
        height: '500px',
        background: 'radial-gradient(circle, rgba(30, 62, 98, 0.4) 0%, transparent 70%)',
        borderRadius: '50%',
        filter: 'blur(80px)',
        pointerEvents: 'none'
      }} />

      <div className="container" style={{ position: 'relative', zIndex: 2 }}>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
          gap: '48px',
          alignItems: 'center'
        }}>
          {/* Left Column: Hero Content */}
          <div>
            {/* Live Trust Pill */}
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              background: 'rgba(255, 159, 28, 0.12)',
              border: '1px solid rgba(255, 159, 28, 0.35)',
              color: 'var(--accent)',
              padding: '6px 16px',
              borderRadius: 'var(--radius-full)',
              fontSize: '0.84rem',
              fontWeight: 700,
              marginBottom: '20px',
              boxShadow: '0 0 20px rgba(255, 159, 28, 0.18)'
            }}>
              <Sparkles size={15} />
              <span>{tenant.agencyName} • Premier 2026 Holiday Collections</span>
            </div>

            {/* Single H1 for SEO */}
            <h1 style={{
              fontSize: 'clamp(2.4rem, 5vw, 3.8rem)',
              fontWeight: 800,
              lineHeight: 1.15,
              marginBottom: '20px',
              letterSpacing: '-0.03em'
            }}>
              Handpicked Holidays.{' '}
              <span style={{
                background: 'linear-gradient(135deg, var(--accent) 0%, #FFB703 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                display: 'inline-block'
              }}>
                Verified Pricing.
              </span>{' '}
              Unforgettable Moments.
            </h1>

            <p style={{
              fontSize: 'clamp(1rem, 1.8vw, 1.18rem)',
              color: 'var(--text-sub)',
              lineHeight: '1.6',
              marginBottom: '32px',
              maxWidth: '560px'
            }}>
              {tenant.tagline}. Discover luxury stays, transparent day-by-day itineraries, instant visa checklists, and 24/7 concierge guidance.
            </p>

            {/* CTAs */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '14px',
              marginBottom: '36px'
            }}>
              <button
                type="button"
                id="hero-explore-packages-btn"
                onClick={onExplorePackages}
                className="btn btn-primary btn-lg"
              >
                <span>Browse Curated Tours</span>
                <ArrowRight size={18} />
              </button>

              <button
                type="button"
                id="hero-custom-proposal-btn"
                onClick={onOpenLeadModal}
                className="btn btn-outline btn-lg"
                style={{ borderColor: 'var(--border-glass)', color: '#FFFFFF' }}
              >
                <span>Custom Proposal</span>
              </button>

              <button
                type="button"
                id="hero-visa-guide-btn"
                onClick={onOpenVisaModal}
                className="btn btn-outline btn-lg"
                style={{ borderColor: 'rgba(56, 189, 248, 0.4)', color: '#38BDF8' }}
              >
                <span>🛂 Visa Desk</span>
              </button>
            </div>

            {/* Travel Mood Quick Filters */}
            <div style={{ marginBottom: '32px' }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600, marginBottom: '10px' }}>
                Quick Filter by Travel Mood:
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {travelMoods.map((mood) => (
                  <button
                    key={mood.query}
                    type="button"
                    onClick={() => onSelectMood(mood.query)}
                    style={{
                      background: 'rgba(255, 255, 255, 0.05)',
                      border: '1px solid var(--border-glass)',
                      color: 'var(--text-sub)',
                      padding: '6px 12px',
                      borderRadius: 'var(--radius-full)',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      transition: 'all 0.2s ease',
                      cursor: 'pointer'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'rgba(255, 159, 28, 0.15)';
                      e.currentTarget.style.borderColor = 'var(--accent)';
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
            </div>

            {/* Trust Metrics Pill Strip */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '20px',
              paddingTop: '20px',
              borderTop: '1px solid rgba(255, 255, 255, 0.08)',
              flexWrap: 'wrap'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div style={{ display: 'flex', gap: '2px' }}>
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} size={14} style={{ color: 'var(--accent)', fill: 'var(--accent)' }} />
                  ))}
                </div>
                <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#FFFFFF' }}>
                  4.9★
                </span>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  (1,400+ Reviews)
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', color: 'var(--text-sub)' }}>
                <ShieldCheck size={16} style={{ color: '#34D399' }} />
                <span>Verified 4★/5★ Hotels</span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', color: 'var(--text-sub)' }}>
                <Award size={16} style={{ color: '#38BDF8' }} />
                <span>Zero Hidden Fees</span>
              </div>
            </div>
          </div>

          {/* Right Column: Interactive Instant Trip Estimator */}
          <div>
            <InstantTripEstimator
              tenant={tenant}
              onRequestQuote={onRequestEstimateQuote}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
