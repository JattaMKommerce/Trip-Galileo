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
  // All 9 User-Uploaded High-Res Slides - All standardized to exact 1024x576 (16:9)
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
  const timerRef = useRef<any>(null);

  // Smooth Automatic Slide Cycle - Continuous and seamless
  useEffect(() => {
    timerRef.current = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 4000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [slides.length]);

  return (
    <section id="home" className="vita-hero">
      
      {/* 1. Continuous Attached Slide Track (Zero gap, zero flicker, seamlessly attached) */}
      <div style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        width: '100%',
        height: '100%',
        pointerEvents: 'none'
      }}>
        <div style={{
          display: 'flex',
          width: `${slides.length * 100}%`,
          height: '100%',
          transform: `translate3d(-${currentSlide * (100 / slides.length)}%, 0, 0)`,
          transition: 'transform 1.2s cubic-bezier(0.25, 1, 0.35, 1)',
          willChange: 'transform'
        }}>
          {slides.map((slide, index) => {
            const isActive = index === currentSlide;
            return (
              <div
                key={slide.id}
                style={{
                  width: `${100 / slides.length}%`,
                  height: '100%',
                  flex: `0 0 ${100 / slides.length}%`,
                  position: 'relative',
                  overflow: 'hidden'
                }}
              >
                <img
                  src={slide.image}
                  alt={slide.title}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    transform: isActive ? 'scale(1.06)' : 'scale(1.0)',
                    transition: 'transform 6s cubic-bezier(0.25, 1, 0.5, 1)',
                    willChange: 'transform',
                    display: 'block'
                  }}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Editorial Vignette Overlay (Vita Travel style: preserves pristine photography & enhances text) */}
      <div className="vita-hero-overlay" />

      {/* 3. Hero Centerpiece (Clear Fullscreen & Clean - Vita Travel Screenshot 1) */}
      <div className="vita-hero-content">
        {/* Massive Sans-serif Title ("Travel") */}
        <h1 className="vita-hero-title" style={{
          transition: 'opacity 0.5s ease',
          animation: 'fadeIn 0.6s ease-out'
        }}>
          {slides[currentSlide].title}
        </h1>

        {/* Clean Editorial Subtitle */}
        <p className="vita-hero-subtitle" style={{
          transition: 'opacity 0.5s ease'
        }}>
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

      {/* 4. Minimalist Attached Slide Indicator Dots (Discreet bottom counter - NO words) */}
      <div style={{
        position: 'absolute',
        bottom: '28px',
        left: '50%',
        transform: 'translateX(-50%)',
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        zIndex: 4,
        background: 'rgba(0, 0, 0, 0.28)',
        backdropFilter: 'blur(10px)',
        padding: '7px 18px',
        borderRadius: '9999px',
        border: '1px solid rgba(255, 255, 255, 0.16)'
      }}>
        {slides.map((_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setCurrentSlide(i)}
            style={{
              width: i === currentSlide ? '22px' : '6px',
              height: '6px',
              borderRadius: '9999px',
              background: i === currentSlide ? '#FFFFFF' : 'rgba(255, 255, 255, 0.45)',
              transition: 'all 0.35s cubic-bezier(0.25, 1, 0.5, 1)',
              padding: 0,
              cursor: 'pointer'
            }}
            aria-label={`Jump to slide ${i + 1}`}
          />
        ))}
      </div>

    </section>
  );
};
