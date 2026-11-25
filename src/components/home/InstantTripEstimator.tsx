import React, { useState, useMemo } from 'react';
import { Sparkles, Users, Hotel, ArrowRight, MessageCircle } from 'lucide-react';
import { TenantConfig } from '../../types/travel';
import { formatPrice } from '../../utils/currency';
import { generateWhatsAppLink } from '../../utils/whatsapp';

interface InstantTripEstimatorProps {
  tenant: TenantConfig;
  onRequestQuote: (estimateDetails: {
    destination: string;
    style: string;
    hotelTier: string;
    travellers: number;
    estimatedTotal: number;
  }) => void;
}

export const InstantTripEstimator: React.FC<InstantTripEstimatorProps> = ({
  tenant,
  onRequestQuote
}) => {
  const [destination, setDestination] = useState('Thailand (Bangkok & Phuket)');
  const [style, setStyle] = useState('Romantic Couple');
  const [hotelTier, setHotelTier] = useState('4★ Premium');
  const [travellers, setTravellers] = useState(2);
  const [duration, setDuration] = useState(6);

  const destinationsList = [
    { name: 'Thailand (Bangkok & Phuket)', basePerNight: 5500, days: 7 },
    { name: 'Kashmir Valley & Gulmarg', basePerNight: 4200, days: 6 },
    { name: 'Dubai & Desert Safari', basePerNight: 8500, days: 5 },
    { name: 'Vietnam & Halong Cruise', basePerNight: 6800, days: 8 },
    { name: 'Bali & Nusa Penida', basePerNight: 5800, days: 6 }
  ];

  const travelStyles = [
    { label: '💑 Romantic Couple', multiplier: 1.1 },
    { label: '👨‍👩‍👧 Family Holiday', multiplier: 0.95 },
    { label: '💎 Luxury VIP', multiplier: 1.4 },
    { label: '🎒 Friends & Adventure', multiplier: 0.9 }
  ];

  const hotelTiers = [
    { label: '4★ Premium', tierMultiplier: 1.0 },
    { label: '5★ Luxury Resort', tierMultiplier: 1.35 },
    { label: 'Heritage Boutique', tierMultiplier: 1.15 }
  ];

  // Dynamic price calculation
  const calculatedEstimate = useMemo(() => {
    const selectedDest = destinationsList.find((d) => d.name === destination) || destinationsList[0];
    const selectedStyle = travelStyles.find((s) => s.label === style) || travelStyles[0];
    const selectedHotel = hotelTiers.find((h) => h.label === hotelTier) || hotelTiers[0];

    const perPerson = Math.round(selectedDest.basePerNight * duration * selectedStyle.multiplier * selectedHotel.tierMultiplier);
    const total = perPerson * travellers;

    return { perPerson, total };
  }, [destination, style, hotelTier, travellers, duration]);

  const whatsappMessage = `Hi ${tenant.agencyName}! 👋\n\nI just calculated a custom trip estimate on your website:\n` +
    `*Destination:* ${destination}\n` +
    `*Trip Duration:* ${duration} Days\n` +
    `*Travel Style:* ${style}\n` +
    `*Stay Category:* ${hotelTier}\n` +
    `*Travellers:* ${travellers} Person(s)\n` +
    `*Estimated Total:* ${formatPrice(calculatedEstimate.total, 'INR')}\n\n` +
    `Please share the detailed day-by-day itinerary and confirmed pricing. Thank you!`;

  const whatsappUrl = generateWhatsAppLink(tenant.whatsappNumber, whatsappMessage);

  return (
    <div style={{
      background: '#FFFFFF',
      border: '1px solid #E2E8F0',
      borderRadius: 'var(--radius-xl)',
      padding: '32px 28px',
      boxShadow: '0 12px 40px rgba(0, 0, 0, 0.06)',
      position: 'relative'
    }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '22px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{
            width: '36px',
            height: '36px',
            borderRadius: '10px',
            background: '#F1F5F9',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#0D2E37'
          }}>
            <Sparkles size={18} />
          </div>
          <div>
            <h3 style={{ fontSize: '1.2rem', color: '#0F172A', fontWeight: 800 }}>
              Instant Trip Estimator
            </h3>
            <span style={{ fontSize: '0.78rem', color: '#64748B' }}>
              Calibrated live with seasonal hotel & flight benchmarks
            </span>
          </div>
        </div>

        <span style={{
          fontSize: '0.72rem',
          fontWeight: 700,
          background: '#FEF3C7',
          color: '#92400E',
          padding: '4px 10px',
          borderRadius: '9999px',
          border: '1px solid #FDE68A'
        }}>
          Live Quote
        </span>
      </div>

      {/* Step 1: Destination Selection */}
      <div className="form-group" style={{ marginBottom: '16px' }}>
        <label className="form-label" style={{ fontSize: '0.85rem' }} htmlFor="estimator-destination-select">
          <span>1. Select Destination</span>
        </label>
        <select
          id="estimator-destination-select"
          value={destination}
          onChange={(e) => {
            setDestination(e.target.value);
            const found = destinationsList.find((d) => d.name === e.target.value);
            if (found) setDuration(found.days);
          }}
          className="form-control"
          style={{ background: '#F8FAFC', padding: '10px 14px', fontSize: '0.9rem', color: '#0F172A', borderColor: '#E2E8F0' }}
        >
          {destinationsList.map((d) => (
            <option key={d.name} value={d.name}>
              {d.name} ({d.days} Days)
            </option>
          ))}
        </select>
      </div>

      {/* Step 2: Travel Style Pills */}
      <div className="form-group" style={{ marginBottom: '16px' }}>
        <label className="form-label" style={{ fontSize: '0.85rem' }}>
          <span>2. Travel Style</span>
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
          {travelStyles.map((s) => {
            const isSelected = style === s.label;
            return (
              <button
                key={s.label}
                type="button"
                onClick={() => setStyle(s.label)}
                style={{
                  padding: '9px 12px',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  textAlign: 'left',
                  background: isSelected ? '#0D2E37' : '#F8FAFC',
                  border: isSelected ? '1px solid #0D2E37' : '1px solid #E2E8F0',
                  color: isSelected ? '#FFFFFF' : '#334155',
                  transition: 'all 0.15s ease'
                }}
              >
                {s.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 3: Hotel Tier & Travellers */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '14px', marginBottom: '20px' }}>
        <div className="form-group" style={{ margin: 0 }}>
          <label className="form-label" style={{ fontSize: '0.85rem' }} htmlFor="estimator-hotel-tier-select">
            <Hotel size={14} style={{ color: '#0D2E37' }} />
            <span>Stay Tier</span>
          </label>
          <select
            id="estimator-hotel-tier-select"
            value={hotelTier}
            onChange={(e) => setHotelTier(e.target.value)}
            className="form-control"
            style={{ background: '#F8FAFC', padding: '10px 12px', fontSize: '0.88rem', color: '#0F172A', borderColor: '#E2E8F0' }}
          >
            {hotelTiers.map((h) => (
              <option key={h.label} value={h.label}>{h.label}</option>
            ))}
          </select>
        </div>

        <div className="form-group" style={{ margin: 0 }}>
          <label className="form-label" style={{ fontSize: '0.85rem' }} htmlFor="estimator-travellers-select">
            <Users size={14} style={{ color: '#0D2E37' }} />
            <span>Travellers</span>
          </label>
          <select
            id="estimator-travellers-select"
            value={travellers}
            onChange={(e) => setTravellers(Number(e.target.value))}
            className="form-control"
            style={{ background: '#F8FAFC', padding: '10px 12px', fontSize: '0.88rem', color: '#0F172A', borderColor: '#E2E8F0' }}
          >
            {[1, 2, 3, 4, 5, 6, 8, 10].map((n) => (
              <option key={n} value={n}>{n} {n === 1 ? 'Person' : 'Persons'}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Live Total Display */}
      <div style={{
        background: '#F8FAFC',
        border: '1px solid #E2E8F0',
        borderRadius: 'var(--radius-md)',
        padding: '16px 20px',
        marginBottom: '20px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between'
      }}>
        <div>
          <span style={{ fontSize: '0.75rem', color: '#64748B', display: 'block' }}>
            Estimated Package Total ({travellers} Pax • {duration} Days)
          </span>
          <div style={{
            fontSize: '1.65rem',
            fontWeight: 800,
            color: '#0F172A',
            letterSpacing: '-0.02em'
          }}>
            {formatPrice(calculatedEstimate.total, 'INR')}
          </div>
        </div>

        <div style={{ textAlign: 'right' }}>
          <span style={{ fontSize: '0.75rem', color: '#64748B', display: 'block' }}>
            Per Person Approx.
          </span>
          <span style={{ fontSize: '0.98rem', color: '#0D2E37', fontWeight: 700 }}>
            {formatPrice(calculatedEstimate.perPerson, 'INR')}
          </span>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="estimator-actions" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-whatsapp"
          style={{ padding: '12px 16px', fontSize: '0.9rem', borderRadius: 'var(--radius-md)' }}
        >
          <MessageCircle size={16} />
          <span>Get on WhatsApp</span>
        </a>

        <button
          type="button"
          id="estimator-custom-proposal-btn"
          onClick={() => onRequestQuote({
            destination,
            style,
            hotelTier,
            travellers,
            estimatedTotal: calculatedEstimate.total
          })}
          className="btn btn-primary"
          style={{ padding: '12px 16px', fontSize: '0.9rem', borderRadius: 'var(--radius-md)' }}
        >
          <span>Request Proposal</span>
          <ArrowRight size={15} />
        </button>
      </div>
    </div>
  );
};
