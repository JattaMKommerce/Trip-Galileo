import React, { useState } from 'react';
import { 
  X, Calendar, MapPin, CheckCircle2, XCircle, 
  Hotel, Utensils, Compass, MessageCircle, PhoneCall 
} from 'lucide-react';
import { HolidayPackage, TenantConfig, GITSlot } from '../../types/travel';
import { formatPrice } from '../../utils/currency';
import { GitSlotCalculator } from './GitSlotCalculator';
import { generateWhatsAppLink, createPackageWhatsAppMessage } from '../../utils/whatsapp';

interface PackageDetailModalProps {
  pkg: HolidayPackage;
  tenant: TenantConfig;
  onClose: () => void;
  onOpenEnquiry: (pkg: HolidayPackage, slotInfo?: { slot: GITSlot; summaryText: string; totalAmount: number }) => void;
}

export const PackageDetailModal: React.FC<PackageDetailModalProps> = ({
  pkg,
  tenant,
  onClose,
  onOpenEnquiry
}) => {
  const [activeTab, setActiveTab] = useState<'itinerary' | 'slots' | 'inclusions' | 'policies'>('itinerary');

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
    <div className="modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-dialog" style={{ maxWidth: '960px' }}>
        {/* Floating Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="modal-close-btn"
          aria-label="Close modal"
        >
          <X size={20} />
        </button>

        {/* Modal Hero Header */}
        <div style={{ position: 'relative', height: '280px', overflow: 'hidden' }}>
          <img
            src={pkg.imageUrl}
            alt={pkg.title}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
          <div style={{
            position: 'absolute',
            inset: 0,
            background: 'linear-gradient(to top, #0B192C 0%, rgba(11, 25, 44, 0.4) 60%, rgba(7, 15, 27, 0.8) 100%)'
          }} />

          <div style={{
            position: 'absolute',
            bottom: '24px',
            left: '24px',
            right: '24px'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
              <span className={`badge ${pkg.region === 'domestic' ? 'badge-blue' : 'badge-accent'}`}>
                {pkg.region === 'domestic' ? '🇮🇳 Domestic Tour' : '✈️ International Tour'}
              </span>
              <span className="badge" style={{ background: 'rgba(255, 255, 255, 0.1)', color: '#FFFFFF' }}>
                <Calendar size={12} style={{ marginRight: '4px' }} />
                {pkg.durationDays} Days / {pkg.durationNights} Nights
              </span>
              <span className="badge" style={{ background: 'rgba(255, 255, 255, 0.1)', color: '#FFFFFF' }}>
                <MapPin size={12} style={{ marginRight: '4px' }} />
                {pkg.destinationName}
              </span>
            </div>

            <h2 style={{
              fontSize: 'clamp(1.5rem, 3.5vw, 2.2rem)',
              color: '#FFFFFF',
              marginBottom: '6px'
            }}>
              {pkg.title}
            </h2>

            <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Starting from</span>
              <span style={{
                fontFamily: 'var(--font-heading)',
                fontSize: '1.6rem',
                fontWeight: 800,
                color: 'var(--accent)'
              }}>
                {formatPrice(pkg.startingPrice, pkg.currency)}
              </span>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>/ traveller</span>
            </div>
          </div>
        </div>

        {/* Modal Navigation Tabs */}
        <div style={{
          display: 'flex',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          background: 'rgba(7, 15, 27, 0.7)',
          padding: '0 24px',
          overflowX: 'auto'
        }}>
          <button
            type="button"
            id="modal-tab-itinerary"
            onClick={() => setActiveTab('itinerary')}
            style={{
              padding: '16px 20px',
              fontWeight: 700,
              fontSize: '0.92rem',
              color: activeTab === 'itinerary' ? 'var(--accent)' : 'var(--text-muted)',
              borderBottom: activeTab === 'itinerary' ? '2px solid var(--accent)' : '2px solid transparent',
              whiteSpace: 'nowrap'
            }}
          >
            🗓️ Day-by-Day Itinerary
          </button>

          {pkg.gitSlots && pkg.gitSlots.length > 0 && (
            <button
              type="button"
              id="modal-tab-slots"
              onClick={() => setActiveTab('slots')}
              style={{
                padding: '16px 20px',
                fontWeight: 700,
                fontSize: '0.92rem',
                color: activeTab === 'slots' ? 'var(--accent)' : 'var(--text-muted)',
                borderBottom: activeTab === 'slots' ? '2px solid var(--accent)' : '2px solid transparent',
                whiteSpace: 'nowrap'
              }}
            >
              ⚡ Group Departure Slots ({pkg.gitSlots.length})
            </button>
          )}

          <button
            type="button"
            id="modal-tab-inclusions"
            onClick={() => setActiveTab('inclusions')}
            style={{
              padding: '16px 20px',
              fontWeight: 700,
              fontSize: '0.92rem',
              color: activeTab === 'inclusions' ? 'var(--accent)' : 'var(--text-muted)',
              borderBottom: activeTab === 'inclusions' ? '2px solid var(--accent)' : '2px solid transparent',
              whiteSpace: 'nowrap'
            }}
          >
            📋 Inclusions & Exclusions
          </button>

          <button
            type="button"
            id="modal-tab-policies"
            onClick={() => setActiveTab('policies')}
            style={{
              padding: '16px 20px',
              fontWeight: 700,
              fontSize: '0.92rem',
              color: activeTab === 'policies' ? 'var(--accent)' : 'var(--text-muted)',
              borderBottom: activeTab === 'policies' ? '2px solid var(--accent)' : '2px solid transparent',
              whiteSpace: 'nowrap'
            }}
          >
            📜 Terms & Cancellation
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div style={{ padding: '28px', maxHeight: '55vh', overflowY: 'auto' }}>
          
          {/* TAB 1: Itinerary */}
          {activeTab === 'itinerary' && (
            <div>
              <p style={{ fontSize: '0.95rem', color: 'var(--text-sub)', lineHeight: '1.6', marginBottom: '24px' }}>
                {pkg.overview}
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                {pkg.dayItinerary.map((day) => (
                  <div
                    key={day.dayNumber}
                    style={{
                      background: 'rgba(255, 255, 255, 0.03)',
                      border: '1px solid var(--border-glass)',
                      borderRadius: 'var(--radius-md)',
                      padding: '20px',
                      position: 'relative'
                    }}
                  >
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '8px',
                      marginBottom: '10px'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <span style={{
                          background: 'var(--accent)',
                          color: '#070F1B',
                          fontWeight: 800,
                          fontSize: '0.82rem',
                          padding: '4px 10px',
                          borderRadius: '6px'
                        }}>
                          DAY {day.dayNumber}
                        </span>
                        <h4 style={{ fontSize: '1.1rem', color: '#FFFFFF' }}>
                          {day.title}
                        </h4>
                      </div>
                      <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <MapPin size={13} style={{ color: 'var(--accent)' }} />
                        {day.location}
                      </span>
                    </div>

                    <p style={{ fontSize: '0.9rem', color: 'var(--text-sub)', lineHeight: '1.6', marginBottom: '14px' }}>
                      {day.description}
                    </p>

                    {/* Metadata Pills: Hotel, Meals, Activities */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
                      {day.hotelRecommendation && (
                        <span style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          fontSize: '0.78rem',
                          color: '#38BDF8',
                          background: 'rgba(56, 189, 248, 0.1)',
                          border: '1px solid rgba(56, 189, 248, 0.25)',
                          padding: '4px 10px',
                          borderRadius: 'var(--radius-full)'
                        }}>
                          <Hotel size={13} />
                          <span>Stay: {day.hotelRecommendation}</span>
                        </span>
                      )}

                      {day.meals && day.meals.length > 0 && (
                        <span style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          fontSize: '0.78rem',
                          color: '#34D399',
                          background: 'rgba(52, 211, 153, 0.1)',
                          border: '1px solid rgba(52, 211, 153, 0.25)',
                          padding: '4px 10px',
                          borderRadius: 'var(--radius-full)'
                        }}>
                          <Utensils size={13} />
                          <span>Meals: {day.meals.join(', ')}</span>
                        </span>
                      )}

                      {day.activities && day.activities.length > 0 && (
                        <span style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          fontSize: '0.78rem',
                          color: 'var(--accent)',
                          background: 'rgba(255, 159, 28, 0.1)',
                          border: '1px solid rgba(255, 159, 28, 0.25)',
                          padding: '4px 10px',
                          borderRadius: 'var(--radius-full)'
                        }}>
                          <Compass size={13} />
                          <span>{day.activities.join(' • ')}</span>
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 2: Group Departure Slots */}
          {activeTab === 'slots' && pkg.gitSlots && (
            <div>
              <GitSlotCalculator
                slots={pkg.gitSlots}
                onBookSlot={(slot, _quantities, totalAmount, summaryText) => {
                  onOpenEnquiry(pkg, { slot, totalAmount, summaryText });
                }}
              />
            </div>
          )}

          {/* TAB 3: Inclusions & Exclusions */}
          {activeTab === 'inclusions' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '24px' }}>
              {/* Inclusions */}
              <div style={{
                background: 'rgba(16, 185, 129, 0.05)',
                border: '1px solid rgba(16, 185, 129, 0.2)',
                borderRadius: 'var(--radius-md)',
                padding: '20px'
              }}>
                <h4 style={{ color: '#34D399', fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
                  <CheckCircle2 size={18} />
                  <span>Package Inclusions</span>
                </h4>
                <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {pkg.inclusions.map((inc, i) => (
                    <li key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '0.88rem', color: 'var(--text-sub)' }}>
                      <CheckCircle2 size={15} style={{ color: '#34D399', flexShrink: 0, marginTop: '3px' }} />
                      <span>{inc}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Exclusions */}
              <div style={{
                background: 'rgba(239, 68, 68, 0.05)',
                border: '1px solid rgba(239, 68, 68, 0.2)',
                borderRadius: 'var(--radius-md)',
                padding: '20px'
              }}>
                <h4 style={{ color: '#F87171', fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
                  <XCircle size={18} />
                  <span>Package Exclusions</span>
                </h4>
                <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {pkg.exclusions.map((exc, i) => (
                    <li key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '0.88rem', color: 'var(--text-sub)' }}>
                      <XCircle size={15} style={{ color: '#F87171', flexShrink: 0, marginTop: '3px' }} />
                      <span>{exc}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* TAB 4: Policies */}
          {activeTab === 'policies' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '18px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-glass)' }}>
                <h4 style={{ fontSize: '1rem', color: '#FFFFFF', marginBottom: '10px' }}>💳 Payment Policy</h4>
                <ul style={{ paddingLeft: '20px', fontSize: '0.88rem', color: 'var(--text-sub)', lineHeight: '1.7' }}>
                  {pkg.policies.payment.map((p, i) => <li key={i}>{p}</li>)}
                </ul>
              </div>

              <div style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '18px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-glass)' }}>
                <h4 style={{ fontSize: '1rem', color: '#FFFFFF', marginBottom: '10px' }}>❌ Cancellation Policy</h4>
                <ul style={{ paddingLeft: '20px', fontSize: '0.88rem', color: 'var(--text-sub)', lineHeight: '1.7' }}>
                  {pkg.policies.cancellation.map((c, i) => <li key={i}>{c}</li>)}
                </ul>
              </div>

              <div style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '18px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-glass)' }}>
                <h4 style={{ fontSize: '1rem', color: '#FFFFFF', marginBottom: '10px' }}>📌 Important Notes</h4>
                <ul style={{ paddingLeft: '20px', fontSize: '0.88rem', color: 'var(--text-sub)', lineHeight: '1.7' }}>
                  {pkg.policies.notes.map((n, i) => <li key={i}>{n}</li>)}
                </ul>
              </div>
            </div>
          )}

        </div>

        {/* Modal Action Footer */}
        <div style={{
          borderTop: '1px solid rgba(255, 255, 255, 0.08)',
          background: 'rgba(7, 15, 27, 0.95)',
          padding: '16px 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '16px'
        }}>
          <div>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block' }}>Custom quotation for your group</span>
            <span style={{ fontWeight: 700, color: '#FFFFFF', fontSize: '0.95rem' }}>Talk to an assigned destination expert</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-whatsapp"
            >
              <MessageCircle size={16} />
              <span>WhatsApp Expert</span>
            </a>

            <button
              type="button"
              id="modal-request-quote-btn"
              onClick={() => onOpenEnquiry(pkg)}
              className="btn btn-primary"
            >
              <PhoneCall size={16} />
              <span>Request Detailed Proposal</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
