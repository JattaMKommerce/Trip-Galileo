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
      pkg.startingPrice > 0 ? formatPrice(pkg.startingPrice, pkg.currency) : undefined
    )
  );

  return (
    <div className="white-card" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Thumbnail Banner with badges */}
      <div style={{ position: 'relative', height: '230px', overflow: 'hidden' }}>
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
          onMouseEnter={(e) => { e.currentTarget.style.transform = 'scale(1.06)'; }}
          onMouseLeave={(e) => { e.currentTarget.style.transform = 'scale(1)'; }}
        />
        
        {/* Soft Image Gradient */}
        <div style={{
          position: 'absolute',
          inset: 0,
          background: 'linear-gradient(to top, rgba(0, 0, 0, 0.6) 0%, rgba(0, 0, 0, 0.1) 50%, transparent 100%)'
        }} />

        {/* Top Badges Row */}
        <div style={{
          position: 'absolute',
          top: '12px',
          left: '12px',
          right: '12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}>
          {/* Duration Pill */}
          <div style={{
            background: 'rgba(255, 255, 255, 0.92)',
            backdropFilter: 'blur(8px)',
            borderRadius: 'var(--radius-full)',
            padding: '4px 12px',
            fontSize: '0.78rem',
            fontWeight: 700,
            color: '#0F172A',
            display: 'flex',
            alignItems: 'center',
            gap: '5px',
            boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
          }}>
            <Calendar size={13} style={{ color: '#0D2E37' }} />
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
              background: 'rgba(255, 255, 255, 0.92)',
              color: isSaved ? '#F43F5E' : '#475569',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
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
          left: '12px',
          right: '12px',
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', color: '#FFFFFF', fontSize: '0.85rem', fontWeight: 600 }}>
            <MapPin size={14} style={{ color: '#38BDF8' }} />
            <span>{pkg.destinationName}</span>
          </div>

          <span style={{
            background: pkg.region === 'domestic' ? 'rgba(56, 189, 248, 0.25)' : 'rgba(255, 159, 28, 0.3)',
            backdropFilter: 'blur(4px)',
            color: '#FFFFFF',
            fontSize: '0.72rem',
            fontWeight: 700,
            padding: '3px 8px',
            borderRadius: '4px'
          }}>
            {pkg.region === 'domestic' ? '🇮🇳 India' : '✈️ Overseas'}
          </span>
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
          {/* Badges / Highlights */}
          {pkg.badges && pkg.badges.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '10px' }}>
              {pkg.badges.map((b) => (
                <span
                  key={b}
                  style={{
                    fontSize: '0.72rem',
                    background: '#FEF3C7',
                    border: '1px solid #FDE68A',
                    color: '#92400E',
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
            fontSize: '1.18rem',
            marginBottom: '8px',
            color: '#0F172A',
            lineHeight: 1.35,
            fontWeight: 700
          }}>
            {pkg.title}
          </h3>

          <p style={{
            fontSize: '0.88rem',
            color: '#64748B',
            lineHeight: 1.5,
            marginBottom: '14px',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden'
          }}>
            {pkg.overview}
          </p>

          {/* Day-by-Day Mini Route Snapshot */}
          {pkg.dayItinerary.length > 0 && <div style={{
            background: '#F8FAFC',
            border: '1px solid #E2E8F0',
            borderRadius: 'var(--radius-md)',
            padding: '10px 12px',
            marginBottom: '16px'
          }}>
            <div style={{ fontSize: '0.72rem', color: '#64748B', marginBottom: '6px', fontWeight: 600 }}>
              Route & Itinerary Snapshot:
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
                    background: '#FFFFFF',
                    border: '1px solid #E2E8F0',
                    color: '#334155',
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
                <span style={{ fontSize: '0.72rem', color: '#0D2E37', fontWeight: 700, whiteSpace: 'nowrap' }}>
                  +{pkg.dayItinerary.length - 4} Days
                </span>
              )}
            </div>
          </div>}

          {/* Quick Inclusions Bar */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            fontSize: '0.78rem',
            color: '#475569',
            marginBottom: '18px',
            flexWrap: 'wrap'
          }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Hotel size={13} style={{ color: '#0284C7' }} /> Stays
            </span>
            <span>•</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Car size={13} style={{ color: '#059669' }} /> Transfers
            </span>
            <span>•</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Utensils size={13} style={{ color: '#D97706' }} /> Meals
            </span>
            <span>•</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Check size={13} style={{ color: '#DB2777' }} /> Tours
            </span>
          </div>
        </div>

        {/* Card Footer: Pricing and Actions */}
        <div style={{
          borderTop: '1px solid #F1F5F9',
          paddingTop: '16px'
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            marginBottom: '14px'
          }}>
            <div>
              <span style={{ fontSize: '0.72rem', color: '#64748B', display: 'block' }}>
                {pkg.startingPrice > 0 ? 'All Inclusive Starting At' : 'Best price'}
              </span>
              <span style={{
                fontSize: pkg.startingPrice > 0 ? '1.45rem' : '1.15rem',
                fontWeight: 800,
                color: '#0F172A',
                letterSpacing: '-0.02em'
              }}>
                {pkg.startingPrice > 0 ? formatPrice(pkg.startingPrice, pkg.currency) : 'On request'}
              </span>
              {pkg.startingPrice > 0 && (
                <span style={{ fontSize: '0.72rem', color: '#64748B', marginLeft: '4px' }}>
                  / person
                </span>
              )}
            </div>

            {/* Quick WhatsApp Quote */}
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-whatsapp"
              style={{ borderRadius: 'var(--radius-full)', padding: '6px 14px', fontSize: '0.82rem' }}
              title="Chat on WhatsApp"
            >
              <MessageCircle size={14} />
              <span>WhatsApp</span>
            </a>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <button
              type="button"
              id={`pkg-view-details-${pkg.id}`}
              onClick={() => onViewDetails(pkg)}
              className="btn btn-outline"
              style={{ width: '100%', padding: '9px 12px', fontSize: '0.88rem' }}
            >
              <span>View Itinerary</span>
            </button>
            <button
              type="button"
              id={`pkg-quick-enquire-${pkg.id}`}
              onClick={() => onQuickEnquire(pkg)}
              className="btn btn-primary"
              style={{ width: '100%', padding: '9px 12px', fontSize: '0.88rem' }}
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
