import React from 'react';
import { ArrowRight, MapPin } from 'lucide-react';
import { Destination } from '../../types/travel';

interface DestinationShowcaseProps {
  destinations: Destination[];
  onSelectDestination: (slug: string) => void;
}

export const DestinationShowcase: React.FC<DestinationShowcaseProps> = ({
  destinations,
  onSelectDestination
}) => {
  return (
    <section className="section-wrapper" id="destinations-section">
      <div className="container">
        <div className="section-header">
          <div className="section-eyebrow">
            <MapPin size={14} />
            <span>Top Holiday Destinations</span>
          </div>
          <h2 className="section-title">
            Where Do You Want to Go Next?
          </h2>
          <p className="section-subtitle">
            Explore our most requested domestic getaways and breathtaking international escapes.
          </p>
        </div>

        {/* Destination Grid */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
          gap: '20px'
        }}>
          {destinations.map((dest) => (
            <div
              key={dest.id}
              className="glass-card"
              style={{
                position: 'relative',
                height: '240px',
                cursor: 'pointer'
              }}
              onClick={() => onSelectDestination(dest.slug)}
            >
              <img
                src={dest.imageUrl}
                alt={dest.name}
                loading="lazy"
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  transition: 'transform 0.5s cubic-bezier(0.16, 1, 0.3, 1)'
                }}
                onMouseEnter={(e) => { e.currentTarget.style.transform = 'scale(1.1)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.transform = 'scale(1)'; }}
              />

              <div style={{
                position: 'absolute',
                inset: 0,
                background: 'linear-gradient(to top, rgba(7, 15, 27, 0.95) 0%, rgba(7, 15, 27, 0.2) 60%, transparent 100%)'
              }} />

              {/* Tag / Badge */}
              <div style={{ position: 'absolute', top: '14px', right: '14px' }}>
                <span className={`badge ${dest.region === 'domestic' ? 'badge-blue' : 'badge-accent'}`}>
                  {dest.packageCount} {dest.packageCount === 1 ? 'Package' : 'Packages'}
                </span>
              </div>

              {/* Bottom Info */}
              <div style={{
                position: 'absolute',
                bottom: '16px',
                left: '16px',
                right: '16px',
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'space-between'
              }}>
                <div>
                  <span style={{ fontSize: '0.75rem', color: 'var(--accent)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    {dest.category}
                  </span>
                  <h3 style={{ fontSize: '1.25rem', color: '#FFFFFF', marginTop: '2px' }}>
                    {dest.name}
                  </h3>
                </div>

                <div style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  background: 'rgba(255, 255, 255, 0.1)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#FFFFFF'
                }}>
                  <ArrowRight size={16} />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
