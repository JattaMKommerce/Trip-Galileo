import React, { useState, useEffect, useRef } from 'react';
import { 
  ArrowRight, ChevronLeft, ChevronRight, Play, Pause, 
  MapPin, Sparkles 
} from 'lucide-react';
import { TenantConfig } from '../../types/travel';

interface HeroBannerProps {
  tenant: TenantConfig;
  onExplorePackages: () => void;
  onOpenVisaModal: () => void;
  onOpenLeadModal: () => void;
  onSelectMood?: (mood: string) => void;
  onRequestEstimateQuote?: (details: {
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
  onSelectMood
}) => {
  const slides = [
    {
      id: 1,
      image: '/images/hero/slide-1-mountains.jpg',
      tagline: 'High Alpine Highlands & Nomadic Valleys',
      title: 'Where the Earth Touches the Heavens',
      location: 'Tien Shan & Himalayan High Meadow Expeditions',
      mood: 'snow'
    },
    {
      id: 2,
      image: '/images/hero/slide-2-beach.jpg',
      tagline: 'Private Atolls & Azure Solitude',
      title: 'Untouched Coastal Sanctuaries',
      location: 'Tropical Island Hideaways & Overwater Stays',
      mood: 'beach'
    },
    {
      id: 3,
      image: '/images/hero/slide-3-wildlife.jpg',
      tagline: 'Untamed Golden Savannas',
      title: 'The Raw Majesty of the Wild',
      location: 'Luxury Serengeti Safaris & Big Game Trails',
      mood: 'family'
    },
    {
      id: 4,
      image: '/images/hero/slide-4-tajmahal.jpg',
      tagline: 'Heritage & Imperial Wonders',
      title: 'An Ode to Timeless Grandeur',
      location: 'Royal Palaces & Golden Hour Marvels',
      mood: 'culture'
    },
    {
      id: 5,
      image: '/images/hero/slide-5-balloons.jpg',
      tagline: 'Dreamscapes from the Clouds',
      title: 'Ascend Above the Wondrous Earth',
      location: 'Cappadocia Sunrise Balloon Expeditions',
      mood: 'honeymoon'
    }
  ];

  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const timerRef = useRef<any>(null);

  useEffect(() => {
    if (!isPlaying) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    timerRef.current = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 7500);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isPlaying, slides.length]);

  const goToNext = () => {
    setCurrentSlide((prev) => (prev + 1) % slides.length);
  };

  const goToPrev = () => {
    setCurrentSlide((prev) => (prev - 1 + slides.length) % slides.length);
  };

  return (
    <div id="home" style={{
      position: 'relative',
      minHeight: '92vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
      color: '#FFFFFF'
    }}>
      {/* 5 Background Image Slides with Ken Burns Screensaver Zoom */}
      {slides.map((slide, index) => {
        const isActive = index === currentSlide;
        return (
          <div
            key={slide.id}
            style={{
              position: 'absolute',
              inset: 0,
              opacity: isActive ? 1 : 0,
              transition: 'opacity 1.6s cubic-bezier(0.4, 0, 0.2, 1)',
              zIndex: isActive ? 1 : 0,
              pointerEvents: 'none',
              overflow: 'hidden'
            }}
          >
            <img
              src={slide.image}
              alt={slide.title}
              className={isActive ? (index % 2 === 0 ? 'ken-burns-active' : 'ken-burns-alt-active') : ''}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                transformOrigin: index % 2 === 0 ? 'center center' : 'top right',
                willChange: 'transform'
              }}
            />
          </div>
        );
      })}

      {/* Subtle Luxury Gradient Overlay (Vita Travel clean aesthetic: lets photo breathe while keeping text ultra-readable) */}
      <div style={{
        position: 'absolute',
        inset: 0,
        background: 'linear-gradient(to bottom, rgba(7, 15, 27, 0.65) 0%, rgba(7, 15, 27, 0.3) 40%, rgba(7, 15, 27, 0.75) 85%, #070F1B 100%)',
        zIndex: 2,
        pointerEvents: 'none'
      }} />

      {/* Subtle Radial Vignette for Cinematic Depth */}
      <div style={{
        position: 'absolute',
        inset: 0,
        background: 'radial-gradient(circle at center, transparent 35%, rgba(4, 9, 16, 0.65) 100%)',
        zIndex: 3,
        pointerEvents: 'none'
      }} />

      {/* Main Content Shell */}
      <div className="container" style={{ position: 'relative', zIndex: 4, padding: '100px 20px 80px 20px', textAlign: 'center' }}>
        <div style={{ maxWidth: '920px', margin: '0 auto' }}>
          
          {/* Subtle Clean Eyebrow */}
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '10px',
            background: 'rgba(255, 255, 255, 0.08)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            border: '1px solid rgba(255, 255, 255, 0.16)',
            padding: '8px 22px',
            borderRadius: 'var(--radius-full)',
            fontSize: '0.8rem',
            fontWeight: 700,
            letterSpacing: '0.18em',
            textTransform: 'uppercase',
            color: 'var(--accent)',
            marginBottom: '24px',
            animation: 'fadeIn 0.6s ease-out'
          }}>
            <Sparkles size={14} />
            <span>{slides[currentSlide].tagline}</span>
          </div>

          {/* Majestic Editorial Title (Cormorant Garamond Serif + Outfit) */}
          <h1 style={{
            fontFamily: 'var(--font-serif)',
            fontSize: 'clamp(2.8rem, 6.5vw, 5.2rem)',
            fontWeight: 600,
            lineHeight: 1.08,
            marginBottom: '20px',
            letterSpacing: '-0.01em',
            textShadow: '0 4px 28px rgba(0, 0, 0, 0.7)',
            color: '#FFFFFF'
          }}>
            {slides[currentSlide].title}
          </h1>

          {/* Subtitle with Destination Tag */}
          <p style={{
            fontFamily: 'var(--font-body)',
            fontSize: 'clamp(1.05rem, 2vw, 1.3rem)',
            color: 'rgba(255, 255, 255, 0.92)',
            fontWeight: 400,
            lineHeight: 1.6,
            marginBottom: '36px',
            maxWidth: '680px',
            marginRight: 'auto',
            marginLeft: 'auto',
            textShadow: '0 2px 14px rgba(0, 0, 0, 0.6)'
          }}>
            Curated private travel, bespoke itineraries, and seamless concierge care by <strong style={{ color: 'var(--accent)', fontWeight: 700 }}>{tenant.agencyName}</strong>.
          </p>

          {/* Clean Vita-Style CTA Buttons */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexWrap: 'wrap',
            gap: '16px',
            marginBottom: '48px'
          }}>
            <button
              type="button"
              id="hero-explore-packages-btn"
              onClick={onExplorePackages}
              className="btn btn-primary btn-lg"
              style={{
                padding: '16px 36px',
                fontSize: '1.02rem',
                borderRadius: 'var(--radius-full)',
                boxShadow: '0 8px 30px rgba(255, 159, 28, 0.35)'
              }}
            >
              <span>Explore Curated Collections</span>
              <ArrowRight size={18} />
            </button>

            <button
              type="button"
              id="hero-custom-proposal-btn"
              onClick={onOpenLeadModal}
              className="btn btn-outline btn-lg"
              style={{
                padding: '16px 32px',
                fontSize: '1.02rem',
                borderRadius: 'var(--radius-full)',
                background: 'rgba(7, 15, 27, 0.55)',
                backdropFilter: 'blur(16px)',
                borderColor: 'rgba(255, 255, 255, 0.3)',
                color: '#FFFFFF'
              }}
            >
              <span>Curate Custom Itinerary</span>
            </button>

            <button
              type="button"
              id="hero-visa-guide-btn"
              onClick={onOpenVisaModal}
              className="btn btn-outline btn-lg"
              style={{
                padding: '16px 28px',
                fontSize: '1.02rem',
                borderRadius: 'var(--radius-full)',
                background: 'rgba(7, 15, 27, 0.55)',
                backdropFilter: 'blur(16px)',
                borderColor: 'rgba(56, 189, 248, 0.4)',
                color: '#38BDF8'
              }}
            >
              <span>🛂 Visa Desk</span>
            </button>
          </div>

          {/* Slide Indicator Bar & Play/Pause (Screensaver controls) */}
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '16px',
            background: 'rgba(7, 15, 27, 0.6)',
            backdropFilter: 'blur(16px)',
            border: '1px solid rgba(255, 255, 255, 0.15)',
            borderRadius: 'var(--radius-full)',
            padding: '10px 20px'
          }}>
            {/* Prev */}
            <button
              type="button"
              onClick={goToPrev}
              style={{ color: '#FFFFFF', padding: '4px', cursor: 'pointer', display: 'flex' }}
              aria-label="Previous destination slide"
            >
              <ChevronLeft size={18} />
            </button>

            {/* Slide Index Counter */}
            <span style={{ fontSize: '0.85rem', fontWeight: 700, letterSpacing: '0.1em' }}>
              0{currentSlide + 1} <span style={{ color: 'var(--text-muted)' }}>/ 0{slides.length}</span>
            </span>

            {/* Slide Indicators */}
            <div style={{ display: 'flex', gap: '6px' }}>
              {slides.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setCurrentSlide(idx)}
                  style={{
                    width: idx === currentSlide ? '28px' : '8px',
                    height: '6px',
                    borderRadius: '4px',
                    background: idx === currentSlide ? 'var(--accent)' : 'rgba(255, 255, 255, 0.3)',
                    border: 'none',
                    cursor: 'pointer',
                    transition: 'all 0.3s ease'
                  }}
                  aria-label={`Jump to slide ${idx + 1}`}
                />
              ))}
            </div>

            {/* Play / Pause Toggle */}
            <button
              type="button"
              onClick={() => setIsPlaying(!isPlaying)}
              style={{ color: '#FFFFFF', padding: '4px', cursor: 'pointer', display: 'flex' }}
              aria-label={isPlaying ? 'Pause screensaver zoom' : 'Play screensaver zoom'}
              title={isPlaying ? 'Pause Screensaver' : 'Resume Screensaver'}
            >
              {isPlaying ? <Pause size={14} /> : <Play size={14} />}
            </button>

            {/* Next */}
            <button
              type="button"
              onClick={goToNext}
              style={{ color: '#FFFFFF', padding: '4px', cursor: 'pointer', display: 'flex' }}
              aria-label="Next destination slide"
            >
              <ChevronRight size={18} />
            </button>
          </div>

          {/* Current Location Caption */}
          <div>
            <button
              type="button"
              onClick={() => onSelectMood?.(slides[currentSlide].mood)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                marginTop: '16px',
                fontSize: '0.82rem',
                color: 'rgba(255, 255, 255, 0.85)',
                background: 'rgba(255, 255, 255, 0.05)',
                padding: '4px 14px',
                borderRadius: 'var(--radius-full)',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                cursor: 'pointer'
              }}
              title="Click to filter packages for this destination"
            >
              <MapPin size={13} style={{ color: 'var(--accent)' }} />
              <span>{slides[currentSlide].location}</span>
            </button>
          </div>

        </div>
      </div>
    </div>
  );
};
