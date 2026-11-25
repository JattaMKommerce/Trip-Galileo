import React, { useState } from 'react';
import { X, CheckCircle2, Send, MessageCircle, Calendar, Users, MapPin, Sparkles } from 'lucide-react';
import { TenantConfig, HolidayPackage, GITSlot } from '../../types/travel';
import { generateWhatsAppLink } from '../../utils/whatsapp';
import { submitLead, validateLead } from '../../services/leads';

interface LeadEnquiryModalProps {
  tenant: TenantConfig;
  initialPackage?: HolidayPackage | null;
  initialSlotInfo?: { slot: GITSlot; totalAmount: number; summaryText: string } | null;
  initialDestination?: string;
  initialTravelDate?: string;
  initialAdults?: number;
  initialChildren?: number;
  initialNotes?: string;
  onClose: () => void;
}

export const LeadEnquiryModal: React.FC<LeadEnquiryModalProps> = ({
  tenant,
  initialPackage,
  initialSlotInfo,
  initialDestination,
  initialTravelDate,
  initialAdults,
  initialChildren,
  initialNotes,
  onClose
}) => {
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [destination, setDestination] = useState(initialPackage?.destinationName || initialDestination || '');
  const [travelDate, setTravelDate] = useState(initialSlotInfo?.slot.startDate || initialTravelDate || '');
  const [adults, setAdults] = useState(initialAdults ?? 2);
  const [children, setChildren] = useState(initialChildren ?? 0);
  const [notes, setNotes] = useState(initialSlotInfo?.summaryText ? `Group departure ${initialSlotInfo.slot.startLabel}: ${initialSlotInfo.summaryText}` : initialNotes || '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const invalid = validateLead({ name, mobile, email });
    if (invalid) {
      setErrorMessage(invalid);
      return;
    }

    setIsSubmitting(true);
    try {
      await submitLead(
        {
          source: initialSlotInfo ? 'group-departure' : initialPackage ? 'package' : 'general',
          name,
          mobile,
          email,
          destination,
          travelDate,
          adults,
          children,
          notes,
          packageSlug: initialPackage?.slug,
          packageTitle: initialPackage?.title,
          slotId: initialSlotInfo?.slot.id,
          estimatedAmount: initialSlotInfo?.totalAmount
        },
        tenant.subdomain
      );
      setIsSuccess(true);
    } catch (err) {
      setErrorMessage((err as Error).message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const whatsappMessage = `Hi ${tenant.agencyName}! 👋\n\nI have submitted an enquiry:\n` +
    `*Name:* ${name || 'Traveller'}\n` +
    `*Destination:* ${destination || initialPackage?.title || 'Custom Tour'}\n` +
    `*Travel Date:* ${travelDate || 'Flexible'}\n` +
    `*Travellers:* ${adults} Adults, ${children} Children\n` +
    (notes ? `*Notes:* ${notes}\n` : '') +
    `\nPlease share the best proposal and quote. Thank you!`;

  const directWhatsAppUrl = generateWhatsAppLink(tenant.whatsappNumber, whatsappMessage);

  return (
    <div className="modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-dialog" style={{ maxWidth: '640px' }}>
        <button
          type="button"
          onClick={onClose}
          className="modal-close-btn"
          aria-label="Close modal"
        >
          <X size={20} />
        </button>

        {!isSuccess ? (
          <div style={{ padding: '36px 32px' }}>
            {/* Header */}
            <div style={{ marginBottom: '24px' }}>
              <div className="section-eyebrow" style={{ marginBottom: '8px' }}>
                <Sparkles size={14} />
                <span>Personalized Concierge Proposal</span>
              </div>
              <h2 style={{ fontSize: '1.65rem', color: 'var(--text-dark)', marginBottom: '6px' }}>
                {initialPackage ? `Plan Trip: ${initialPackage.title}` : `Plan Your Dream Holiday with ${tenant.agencyName}`}
              </h2>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                Tell us your travel preferences. Our certified destination specialist will curate a custom quotation within 2 business hours.
              </p>
            </div>

            {/* Error Banner */}
            {errorMessage && (
              <div style={{
                background: '#FEF2F2',
                border: '1px solid rgba(239, 68, 68, 0.4)',
                borderRadius: 'var(--radius-sm)',
                padding: '10px 14px',
                color: '#B91C1C',
                fontSize: '0.88rem',
                marginBottom: '18px'
              }}>
                {errorMessage}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="lead-name">
                    <span>Full Name *</span>
                  </label>
                  <input
                    type="text"
                    id="lead-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Rahul Sharma"
                    className="form-control"
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="lead-mobile">
                    <span>Mobile / WhatsApp *</span>
                  </label>
                  <input
                    type="tel"
                    id="lead-mobile"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="form-control"
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="lead-email">
                  <span>Email Address *</span>
                </label>
                <input
                  type="email"
                  id="lead-email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="form-control"
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="lead-destination">
                    <MapPin size={13} style={{ color: 'var(--accent)' }} />
                    <span>Destination</span>
                  </label>
                  <input
                    type="text"
                    id="lead-destination"
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    placeholder="e.g. Kashmir, Thailand"
                    className="form-control"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="lead-travel-date">
                    <Calendar size={13} style={{ color: 'var(--accent)' }} />
                    <span>Travel Date</span>
                  </label>
                  <input
                    type="date"
                    id="lead-travel-date"
                    value={travelDate}
                    min={new Date().toISOString().slice(0, 10)}
                    onChange={(e) => setTravelDate(e.target.value)}
                    className="form-control"
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="lead-adults">
                    <Users size={13} style={{ color: 'var(--accent)' }} />
                    <span>Adults (12+ Yrs)</span>
                  </label>
                  <select
                    id="lead-adults"
                    value={adults}
                    onChange={(e) => setAdults(Number(e.target.value))}
                    className="form-control"
                    
                  >
                    {Array.from({ length: 20 }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>{n} {n === 1 ? 'Adult' : 'Adults'}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="lead-children">
                    <span>Children (0-11 Yrs)</span>
                  </label>
                  <select
                    id="lead-children"
                    value={children}
                    onChange={(e) => setChildren(Number(e.target.value))}
                    className="form-control"
                    
                  >
                    {Array.from({ length: 11 }, (_, i) => i).map((n) => (
                      <option key={n} value={n}>{n} Children</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="lead-notes">
                  <span>Special Requirements / Hotel Category / Flight Preference</span>
                </label>
                <textarea
                  id="lead-notes"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Need 4-star stays, vegetarian meals, flight from Bangalore..."
                  className="form-control"
                  style={{ resize: 'vertical' }}
                />
              </div>

              <button
                type="submit"
                id="lead-submit-btn"
                disabled={isSubmitting}
                className="btn btn-primary btn-lg"
                style={{ width: '100%', marginTop: '8px' }}
              >
                {isSubmitting ? (
                  <span>Submitting Enquiry...</span>
                ) : (
                  <>
                    <Send size={18} />
                    <span>Submit & Request Quote</span>
                  </>
                )}
              </button>
            </form>
          </div>
        ) : (
          /* Success Screen */
          <div style={{ padding: '48px 32px', textAlign: 'center' }}>
            <div style={{
              width: '72px',
              height: '72px',
              borderRadius: '50%',
              background: 'rgba(52, 211, 153, 0.15)',
              border: '2px solid #10B981',
              color: '#059669',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 24px auto'
            }}>
              <CheckCircle2 size={40} />
            </div>

            <h3 style={{ fontSize: '1.8rem', color: 'var(--text-dark)', marginBottom: '12px' }}>
              Enquiry Submitted Successfully!
            </h3>

            <p style={{ fontSize: '0.95rem', color: 'var(--text-sub)', lineHeight: '1.6', maxWidth: '460px', margin: '0 auto 28px auto' }}>
              Thank you, <strong style={{ color: 'var(--text-dark)' }}>{name}</strong>! Your inquiry for{' '}
              <strong style={{ color: 'var(--accent)' }}>{destination || initialPackage?.title || 'your holiday'}</strong> has been assigned to our senior travel consultant.
            </p>

            <div style={{
              background: '#F8FAFC',
              border: '1px solid var(--border-glass)',
              borderRadius: 'var(--radius-lg)',
              padding: '20px',
              marginBottom: '28px',
              textAlign: 'left'
            }}>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '8px', fontWeight: 600 }}>
                Next Steps:
              </div>
              <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.88rem', color: 'var(--text-sub)' }}>
                <li>✅ We will verify hotel room availability and updated flight rates.</li>
                <li>✅ A customized PDF proposal will be shared via Email and WhatsApp.</li>
                <li>✅ Dedicated concierge will call on <strong style={{ color: 'var(--text-dark)' }}>{mobile}</strong>.</li>
              </ul>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <a
                href={directWhatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-whatsapp"
                style={{ padding: '12px 24px' }}
              >
                <MessageCircle size={18} />
                <span>Chat Instantly on WhatsApp</span>
              </a>

              <button
                type="button"
                onClick={onClose}
                className="btn btn-outline"
                style={{ padding: '12px 24px' }}
              >
                <span>Close</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
