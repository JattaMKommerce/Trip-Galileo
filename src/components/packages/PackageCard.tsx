import React, { useState } from 'react';
import { 
  Calendar, MapPin, ArrowRight, MessageCircle, Heart, 
  Hotel, Utensils, Car, Sparkles, Check 
} from 'lucide-react';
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
  const [isSaved, setIsSaved] = useState(false);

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
      {/* Thumbnail Banner with badges */}
      <div style={{ position: 'relative', height: '240px', overflow: 'hidden' }}>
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
        
        {/* Dark Gradient Overlay */}
        <div style={{
          position: 'absolute',
          inset: 0,
          background: 'linear-gradient(to top, rgba(7, 15, 27, 0.98) 0%, rgba(7, 15, 27, 0.25) 55%, transparent 100%)'
        }} />

        {/* Top Badges Row */}
        <div style={{
          position: 'absolute',
          top: '14px',
          left: '14px',
          right: '14px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}>
          {/* Duration Pill */}
          <div style={{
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

          {/* Wishlist Heart Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsSaved(!isSaved);
            }}
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '50%',
              background: 'rgba(7, 15, 27, 0.75)',
              backdropFilter: 'blur(8px)',
              border: '1px solid var(--border-glass)',
              color: isSaved ? '#F43F5E' : '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.2s ease'
            }}
            aria-label="Save to Wishlist"
            title={isSaved ? 'Saved to Wishlist' : 'Save to Wishlist'}
          >
            <Heart size={16} fill={isSaved ? '#F43F5E' : 'none'} />
          </button>
        </div>

        {/* Bottom Destination & Badges */}
        <div style={{
          position: 'absolute',
          bottom: '12px',
          left: '14px',
          right: '14px',
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#FFFFFF', fontSize: '0.85rem', fontWeight: 700 }}>
            <MapPin size={15} style={{ color: 'var(--accent)' }} />
            <span>{pkg.destinationName}</span>
          </div>

          <span className={`badge ${pkg.region === 'domestic' ? 'badge-blue' : 'badge-accent'}`}>
            {pkg.region === 'domestic' ? '🇮🇳 India' : '✈️ Overseas'}
          </span>
        </div>
      </div>

      {/* Card Body */}
      <div style={{
        padding: '22px 20px',
        display: 'flex',
        flexDirection: 'column',
        flexGrow: 1,
        justifyContent: 'space-between'
      }}>
        <div>
          {/* Badges / Highlights */}
          {pkg.badges && pkg.badges.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '12px' }}>
              {pkg.badges.map((b) => (
                <span
                  key={b}
                  style={{
                    fontSize: '0.72rem',
                    background: 'rgba(255, 159, 28, 0.12)',
                    border: '1px solid rgba(255, 159, 28, 0.28)',
                    color: 'var(--accent)',
                    padding: '2px 8px',
                    borderRadius: '4px',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}
                >
                  <Sparkles size={11} />
                  <span>{b}</span>
                </span>
              ))}
            </div>
          )}

          <h3 style={{
            fontSize: '1.2rem',
            marginBottom: '10px',
            color: '#FFFFFF',
            lineHeight: 1.35,
            fontWeight: 800
          }}>
            {pkg.title}
          </h3>

          <p style={{
            fontSize: '0.88rem',
            color: 'var(--text-muted)',
            lineHeight: 1.5,
            marginBottom: '16px',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden'
          }}>
            {pkg.overview}
          </p>

          {/* Day-by-Day Mini Route Timeline Strip */}
          <div style={{
            background: 'rgba(255, 255, 255, 0.03)',
            border: '1px solid var(--border-glass)',
            borderRadius: 'var(--radius-md)',
            padding: '10px 12px',
            marginBottom: '16px'
          }}>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '6px', fontWeight: 600 }}>
              Route & Highlights Snapshot:
            </div>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              overflowX: 'auto',
              paddingBottom: '2px'
            }}>
              {pkg.dayItinerary.slice(0, 4).map((day) => (
                <span
                  key={day.dayNumber}
                  style={{
                    fontSize: '0.72rem',
                    background: 'rgba(255, 255, 255, 0.06)',
                    color: 'var(--text-sub)',
                    padding: '2px 8px',
                    borderRadius: 'var(--radius-full)',
                    whiteSpace: 'nowrap'
                  }}
                  title={day.title}
                >
                  D{day.dayNumber}: {day.location.split(' ')[0]}
                </span>
              ))}
              {pkg.dayItinerary.length > 4 && (
                <span style={{ fontSize: '0.72rem', color: 'var(--accent)', fontWeight: 700, whiteSpace: 'nowrap' }}>
                  +{pkg.dayItinerary.length - 4} Days
                </span>
              )}
            </div>
          </div>

          {/* Quick Inclusions Bar */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            fontSize: '0.78rem',
            color: 'var(--text-sub)',
            marginBottom: '18px',
            flexWrap: 'wrap'
          }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Hotel size={13} style={{ color: '#38BDF8' }} /> Stays
            </span>
            <span>•</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Car size={13} style={{ color: '#34D399' }} /> Transfers
            </span>
            <span>•</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Utensils size={13} style={{ color: 'var(--accent)' }} /> Breakfast
            </span>
            <span>•</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Check size={13} style={{ color: '#F472B6' }} /> Sightseeing
            </span>
          </div>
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
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'block' }}>
                All Inclusive Starting At
              </span>
              <span style={{
                fontFamily: 'var(--font-heading)',
                fontSize: '1.5rem',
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

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <button
              type="button"
              id={`pkg-view-details-${pkg.id}`}
              onClick={() => onViewDetails(pkg)}
              className="btn btn-outline btn-sm"
              style={{ width: '100%', padding: '10px 14px' }}
            >
              <span>View Itinerary</span>
            </button>
            <button
              type="button"
              id={`pkg-quick-enquire-${pkg.id}`}
              onClick={() => onQuickEnquire(pkg)}
              className="btn btn-primary btn-sm"
              style={{ width: '100%', padding: '10px 14px' }}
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
