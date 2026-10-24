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
      background: 'rgba(11, 25, 44, 0.75)',
      backdropFilter: 'blur(24px)',
      WebkitBackdropFilter: 'blur(24px)',
      border: '1.5px solid rgba(255, 159, 28, 0.35)',
      borderRadius: 'var(--radius-xl)',
      padding: '28px 24px',
      boxShadow: '0 20px 50px rgba(0, 0, 0, 0.6), 0 0 30px rgba(255, 159, 28, 0.12)',
      position: 'relative'
    }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{
            width: '32px',
            height: '32px',
            borderRadius: '8px',
            background: 'rgba(255, 159, 28, 0.2)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--accent)'
          }}>
            <Sparkles size={16} />
          </div>
          <div>
            <h3 style={{ fontSize: '1.15rem', color: '#FFFFFF', fontWeight: 800 }}>
              Instant Trip Estimator
            </h3>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Live pricing calibrated with verified supplier rates
            </span>
          </div>
        </div>

        <span className="badge badge-accent" style={{ fontSize: '0.7rem' }}>
          Live Dynamic Quote
        </span>
      </div>

      {/* Step 1: Destination Selection */}
      <div className="form-group" style={{ marginBottom: '14px' }}>
        <label className="form-label" style={{ fontSize: '0.8rem' }} htmlFor="estimator-destination-select">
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
          style={{ background: '#0B192C', padding: '10px 14px', fontSize: '0.88rem' }}
        >
          {destinationsList.map((d) => (
            <option key={d.name} value={d.name}>
              {d.name} ({d.days} Days)
            </option>
          ))}
        </select>
      </div>

      {/* Step 2: Travel Style Pills */}
      <div className="form-group" style={{ marginBottom: '14px' }}>
        <label className="form-label" style={{ fontSize: '0.8rem' }}>
          <span>2. Travel Style</span>
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
          {travelStyles.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => setStyle(s.label)}
              style={{
                padding: '8px 10px',
                borderRadius: 'var(--radius-sm)',
                fontSize: '0.78rem',
                fontWeight: 600,
                textAlign: 'left',
                background: style === s.label ? 'rgba(255, 159, 28, 0.2)' : 'rgba(255, 255, 255, 0.04)',
                border: style === s.label ? '1px solid var(--accent)' : '1px solid var(--border-glass)',
                color: style === s.label ? '#FFFFFF' : 'var(--text-sub)',
                transition: 'all 0.15s'
              }}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Step 3: Hotel Tier & Travellers */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '12px', marginBottom: '18px' }}>
        <div className="form-group" style={{ margin: 0 }}>
          <label className="form-label" style={{ fontSize: '0.8rem' }} htmlFor="estimator-hotel-tier-select">
            <Hotel size={13} style={{ color: 'var(--accent)' }} />
            <span>Stay Tier</span>
          </label>
          <select
            id="estimator-hotel-tier-select"
            value={hotelTier}
            onChange={(e) => setHotelTier(e.target.value)}
            className="form-control"
            style={{ background: '#0B192C', padding: '10px 12px', fontSize: '0.85rem' }}
          >
            {hotelTiers.map((h) => (
              <option key={h.label} value={h.label}>{h.label}</option>
            ))}
          </select>
        </div>

        <div className="form-group" style={{ margin: 0 }}>
          <label className="form-label" style={{ fontSize: '0.8rem' }} htmlFor="estimator-travellers-select">
            <Users size={13} style={{ color: 'var(--accent)' }} />
            <span>Travellers</span>
          </label>
          <select
            id="estimator-travellers-select"
            value={travellers}
            onChange={(e) => setTravellers(Number(e.target.value))}
            className="form-control"
            style={{ background: '#0B192C', padding: '10px 12px', fontSize: '0.85rem' }}
          >
            {[1, 2, 3, 4, 5, 6, 8, 10].map((n) => (
              <option key={n} value={n}>{n} {n === 1 ? 'Person' : 'Persons'}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Live Total Display */}
      <div style={{
        background: 'rgba(255, 255, 255, 0.04)',
        border: '1px solid var(--border-glass)',
        borderRadius: 'var(--radius-md)',
        padding: '14px 18px',
        marginBottom: '18px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between'
      }}>
        <div>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'block' }}>
            Estimated Trip Cost ({travellers} Pax • {duration} Days)
          </span>
          <div style={{
            fontFamily: 'var(--font-heading)',
            fontSize: '1.55rem',
            fontWeight: 800,
            color: 'var(--accent)'
          }}>
            {formatPrice(calculatedEstimate.total, 'INR')}
          </div>
        </div>

        <div style={{ textAlign: 'right' }}>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'block' }}>
            Per Person Approx.
          </span>
          <span style={{ fontSize: '0.92rem', color: '#FFFFFF', fontWeight: 700 }}>
            {formatPrice(calculatedEstimate.perPerson, 'INR')}
          </span>
        </div>
      </div>

      {/* Action Buttons */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-whatsapp btn-sm"
          style={{ padding: '10px 12px', fontSize: '0.82rem' }}
        >
          <MessageCircle size={15} />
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
          className="btn btn-primary btn-sm"
          style={{ padding: '10px 12px', fontSize: '0.82rem' }}
        >
          <span>Request Proposal</span>
          <ArrowRight size={14} />
        </button>
      </div>
    </div>
  );
};
