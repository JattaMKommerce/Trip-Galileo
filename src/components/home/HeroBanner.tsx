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
  // 5 User-uploaded hero slide images with Screensaver Ken Burns Zoom
  // Slide 1 is Tien Shan Mountain with yurt tents & horse (Exact match to Vita Travel Screenshot 1!)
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
    }
  ];

  const [currentSlide, setCurrentSlide] = useState(0);
  const timerRef = useRef<any>(null);

  // Screensaver Auto-Cycle (Ken Burns Zoom + Crossfade)
  useEffect(() => {
    timerRef.current = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 8500);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [slides.length]);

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
              transition: 'opacity 1.8s cubic-bezier(0.4, 0, 0.2, 1)',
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

      {/* 4. Minimalist Screensaver Dots (Discreet bottom counter) */}
      <div style={{
        position: 'absolute',
        bottom: '28px',
        left: '50%',
        transform: 'translateX(-50%)',
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        zIndex: 4,
        background: 'rgba(0, 0, 0, 0.25)',
        backdropFilter: 'blur(8px)',
        padding: '6px 14px',
        borderRadius: '9999px',
        border: '1px solid rgba(255, 255, 255, 0.15)'
      }}>
        {slides.map((_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setCurrentSlide(i)}
            style={{
              width: i === currentSlide ? '22px' : '7px',
              height: '7px',
              borderRadius: '9999px',
              background: i === currentSlide ? '#FFFFFF' : 'rgba(255, 255, 255, 0.4)',
              transition: 'all 0.3s ease',
              padding: 0
            }}
            aria-label={`Jump to slide ${i + 1}`}
          />
        ))}
      </div>

    </section>
  );
};
