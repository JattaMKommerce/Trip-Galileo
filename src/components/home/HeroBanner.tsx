import React, { useState, useEffect, useRef } from 'react';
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
  onExplorePackages
}) => {
  // All 9 User-Uploaded High-Res Slides with Screensaver Ken Burns Zoom
  const slides = [
    {
      id: 1,
      image: '/images/hero/slide-1-mountains.jpg',
      title: 'Travel',
      subtitle: 'With purpose. Book retreats, active tours, and boutique stays in one place.',
      buttonText: 'Explore Retreats'
    },
    {
      id: 2,
      image: '/images/hero/slide-2-beach.jpg',
      title: 'Escape',
      subtitle: 'Untouched coastal hideaways, private islands, and azure ocean sanctuaries.',
      buttonText: 'Explore Islands'
    },
    {
      id: 3,
      image: '/images/hero/slide-3-wildlife.jpg',
      title: 'Wild',
      subtitle: 'Raw majesty of the golden savannas, curated safaris, and wilderness luxury.',
      buttonText: 'Explore Safaris'
    },
    {
      id: 4,
      image: '/images/hero/slide-4-tajmahal.jpg',
      title: 'Heritage',
      subtitle: 'Imperial palaces, timeless monuments, and royal bespoke hospitality.',
      buttonText: 'Explore Heritage'
    },
    {
      id: 5,
      image: '/images/hero/slide-5-balloons.jpg',
      title: 'Journey',
      subtitle: 'Sunrise balloon expeditions, surreal landscapes, and unforgettable journeys.',
      buttonText: 'Explore Flights'
    },
    {
      id: 6,
      image: '/images/hero/slide-6-snow-town.jpg',
      title: 'Alpine',
      subtitle: 'Snow-capped peaks, pine-scented valleys, and cozy winter retreats.',
      buttonText: 'Explore Winter'
    },
    {
      id: 7,
      image: '/images/hero/slide-7-lake-boat.jpg',
      title: 'Serenity',
      subtitle: 'Hidden limestone coves, emerald waters, and untouched tropical wonders.',
      buttonText: 'Explore Waters'
    },
    {
      id: 8,
      image: '/images/hero/slide-8-paris.png',
      title: 'Wander',
      subtitle: 'Iconic European capitals, world-renowned architecture, and timeless romance.',
      buttonText: 'Explore Europe'
    },
    {
      id: 9,
      image: '/images/hero/slide-9-dubai.jpg',
      title: 'Luxury',
      subtitle: 'Ultra-modern skylines, desert glamour, and world-class luxury hospitality.',
      buttonText: 'Explore Dubai'
    }
  ];

  const [currentSlide, setCurrentSlide] = useState(0);
  const [cycleSpeed, setCycleSpeed] = useState<number>(3000); // 3000ms or 300ms
  const timerRef = useRef<any>(null);

  // Screensaver Auto-Cycle
  useEffect(() => {
    timerRef.current = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, cycleSpeed);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [cycleSpeed, slides.length]);

  return (
    <section id="home" className="vita-hero">
      
      {/* 1. Fullscreen Photographic Background with Ken Burns Screensaver Zoom */}
      {slides.map((slide, index) => {
        const isActive = index === currentSlide;
        return (
          <div
            key={slide.id}
            className="vita-hero-bg-layer"
            style={{
              opacity: isActive ? 1 : 0,
              // Snappy 0.3s crossfade transition
              transition: 'opacity 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
              zIndex: isActive ? 1 : 0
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

      {/* 2. Editorial Vignette Overlay (Vita Travel style: preserves pristine photography & enhances text) */}
      <div className="vita-hero-overlay" />

      {/* 3. Hero Centerpiece (Clear Fullscreen & Clean - Screenshot 1) */}
      <div className="vita-hero-content">
        {/* Massive Sans-serif Title ("Travel") */}
        <h1 className="vita-hero-title">
          {slides[currentSlide].title}
        </h1>

        {/* Clean Editorial Subtitle */}
        <p className="vita-hero-subtitle">
          {slides[currentSlide].subtitle}
        </p>

        {/* Single Pure White Pill Button (Vita Travel Screenshot 1) */}
        <div>
          <button
            type="button"
            id="hero-explore-retreats-btn"
            onClick={onExplorePackages}
            className="btn-vita-pill"
          >
            <span>{slides[currentSlide].buttonText}</span>
            <span className="icon-box" />
          </button>
        </div>
      </div>

      {/* 4. Minimalist Screensaver Controls (Bottom Center) */}
      <div style={{
        position: 'absolute',
        bottom: '28px',
        left: '50%',
        transform: 'translateX(-50%)',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        zIndex: 4,
        background: 'rgba(0, 0, 0, 0.35)',
        backdropFilter: 'blur(10px)',
        padding: '6px 16px',
        borderRadius: '9999px',
        border: '1px solid rgba(255, 255, 255, 0.18)'
      }}>
        {/* Dots for all 9 slides */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          {slides.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setCurrentSlide(i)}
              style={{
                width: i === currentSlide ? '18px' : '6px',
                height: '6px',
                borderRadius: '9999px',
                background: i === currentSlide ? '#FFFFFF' : 'rgba(255, 255, 255, 0.4)',
                transition: 'all 0.25s ease',
                padding: 0
              }}
              aria-label={`Jump to slide ${i + 1}`}
            />
          ))}
        </div>

        {/* Speed Switcher (allows toggling between 0.3s rapid reel and 3.0s standard) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', borderLeft: '1px solid rgba(255,255,255,0.2)', paddingLeft: '8px' }}>
          <button
            type="button"
            onClick={() => setCycleSpeed(300)}
            style={{
              fontSize: '0.68rem',
              fontWeight: 700,
              padding: '2px 6px',
              borderRadius: '4px',
              background: cycleSpeed === 300 ? '#FFFFFF' : 'transparent',
              color: cycleSpeed === 300 ? '#0D2E37' : 'rgba(255, 255, 255, 0.7)',
              transition: 'all 0.15s ease'
            }}
            title="0.3s rapid shutter reel"
          >
            0.3s
          </button>
          <button
            type="button"
            onClick={() => setCycleSpeed(3000)}
            style={{
              fontSize: '0.68rem',
              fontWeight: 700,
              padding: '2px 6px',
              borderRadius: '4px',
              background: cycleSpeed === 3000 ? '#FFFFFF' : 'transparent',
              color: cycleSpeed === 3000 ? '#0D2E37' : 'rgba(255, 255, 255, 0.7)',
              transition: 'all 0.15s ease'
            }}
            title="3.0s standard slide cycle"
          >
            3s
          </button>
        </div>
      </div>

    </section>
  );
};
