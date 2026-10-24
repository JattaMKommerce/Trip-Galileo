import React from 'react';
import { Calendar, MapPin, ArrowRight, MessageCircle } from 'lucide-react';
import { HolidayPackage, TenantConfig } from '../../types/travel';
import { formatPrice } from '../../utils/currency';
import { generateWhatsAppLink, createPackageWhatsAppMessage } from '../../utils/whatsapp';

interface PackageCardProps {
  pkg: HolidayPackage;
  tenant: TenantConfig;
  onViewDetails: (pkg: HolidayPackage) => void;
  onQuickEnquire: (pkg: HolidayPackage) => void;
}

export const PackageCard: React.FC<PackageCardProps> = ({
  pkg,
  tenant,
  onViewDetails,
  onQuickEnquire
}) => {
  const whatsappUrl = generateWhatsAppLink(
    tenant.whatsappNumber,
    createPackageWhatsAppMessage(
      tenant.agencyName,
      pkg.title,
      `${pkg.durationDays}D / ${pkg.durationNights}N`,
      undefined,
      formatPrice(pkg.startingPrice, pkg.currency)
    )
  );

  return (
    <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Thumbnail Banner */}
      <div style={{ position: 'relative', height: '220px', overflow: 'hidden' }}>
        <img
          src={pkg.imageUrl}
          alt={pkg.title}
          loading="lazy"
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            transition: 'transform 0.5s cubic-bezier(0.16, 1, 0.3, 1)'
          }}
          onMouseEnter={(e) => { e.currentTarget.style.transform = 'scale(1.08)'; }}
          onMouseLeave={(e) => { e.currentTarget.style.transform = 'scale(1)'; }}
        />
        
        {/* Gradient Overlay */}
        <div style={{
          position: 'absolute',
          inset: 0,
          background: 'linear-gradient(to top, rgba(7, 15, 27, 0.95) 0%, rgba(7, 15, 27, 0.2) 60%, transparent 100%)'
        }} />

        {/* Duration Pill */}
        <div style={{
          position: 'absolute',
          top: '14px',
          left: '14px',
          background: 'rgba(7, 15, 27, 0.85)',
          backdropFilter: 'blur(8px)',
          border: '1px solid var(--border-glass)',
          borderRadius: 'var(--radius-full)',
          padding: '4px 12px',
          fontSize: '0.78rem',
          fontWeight: 700,
          color: '#FFFFFF',
          display: 'flex',
          alignItems: 'center',
          gap: '5px'
        }}>
          <Calendar size={13} style={{ color: 'var(--accent)' }} />
          <span>{pkg.durationDays}D / {pkg.durationNights}N</span>
        </div>

        {/* Region / Category Pill */}
        <div style={{
          position: 'absolute',
          top: '14px',
          right: '14px'
        }}>
          <span className={`badge ${pkg.region === 'domestic' ? 'badge-blue' : 'badge-accent'}`}>
            {pkg.region === 'domestic' ? '🇮🇳 India' : '✈️ Overseas'}
          </span>
        </div>

        {/* Destination Pin */}
        <div style={{
          position: 'absolute',
          bottom: '12px',
          left: '14px',
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          color: '#FFFFFF',
          fontSize: '0.85rem',
          fontWeight: 600
        }}>
          <MapPin size={15} style={{ color: 'var(--accent)' }} />
          <span>{pkg.destinationName}</span>
        </div>
      </div>

      {/* Card Body */}
      <div style={{
        padding: '20px',
        display: 'flex',
        flexDirection: 'column',
        flexGrow: 1,
        justifyContent: 'space-between'
      }}>
        <div>
          {/* Badges list */}
          {pkg.badges && pkg.badges.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '10px' }}>
              {pkg.badges.map((b) => (
                <span
                  key={b}
                  style={{
                    fontSize: '0.7rem',
                    background: 'rgba(255, 255, 255, 0.06)',
                    border: '1px solid var(--border-glass)',
                    color: 'var(--text-muted)',
                    padding: '2px 8px',
                    borderRadius: '4px',
                    fontWeight: 600
                  }}
                >
                  {b}
                </span>
              ))}
            </div>
          )}

          <h3 style={{
            fontSize: '1.18rem',
            marginBottom: '10px',
            color: '#FFFFFF',
            lineHeight: 1.35
          }}>
            {pkg.title}
          </h3>

          <p style={{
            fontSize: '0.88rem',
            color: 'var(--text-muted)',
            lineHeight: 1.5,
            marginBottom: '18px',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden'
          }}>
            {pkg.overview}
          </p>
        </div>

        {/* Card Footer: Pricing and Actions */}
        <div style={{
          borderTop: '1px solid rgba(255, 255, 255, 0.08)',
          paddingTop: '16px'
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            marginBottom: '16px'
          }}>
            <div>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block' }}>
                Starting From
              </span>
              <span style={{
                fontFamily: 'var(--font-heading)',
                fontSize: '1.45rem',
                fontWeight: 800,
                color: 'var(--accent)'
              }}>
                {formatPrice(pkg.startingPrice, pkg.currency)}
              </span>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginLeft: '4px' }}>
                / person
              </span>
            </div>

            {/* Quick WhatsApp Quote */}
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-whatsapp btn-sm"
              style={{ borderRadius: 'var(--radius-full)', padding: '6px 12px' }}
              title="Chat on WhatsApp"
            >
              <MessageCircle size={15} />
              <span>WhatsApp</span>
            </a>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <button
              type="button"
              id={`pkg-view-details-${pkg.id}`}
              onClick={() => onViewDetails(pkg)}
              className="btn btn-outline btn-sm"
              style={{ width: '100%' }}
            >
              <span>View Itinerary</span>
            </button>
            <button
              type="button"
              id={`pkg-quick-enquire-${pkg.id}`}
              onClick={() => onQuickEnquire(pkg)}
              className="btn btn-primary btn-sm"
              style={{ width: '100%' }}
            >
              <span>Book Quote</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
