import React, { useState } from 'react';
import { X, CheckCircle, Clock, ShieldAlert, MessageCircle, FileText, ArrowRight } from 'lucide-react';
import { VisaCountryGuide, TenantConfig } from '../../types/travel';
import { VISA_GUIDES } from '../../data/visaGuides';
import { formatPrice } from '../../utils/currency';
import { generateWhatsAppLink, createVisaWhatsAppMessage } from '../../utils/whatsapp';

interface VisaAssistanceModalProps {
  tenant: TenantConfig;
  onClose: () => void;
  onEnquireVisa: (guide: VisaCountryGuide) => void;
}

export const VisaAssistanceModal: React.FC<VisaAssistanceModalProps> = ({
  tenant,
  onClose,
  onEnquireVisa
}) => {
  const [selectedGuideId, setSelectedGuideId] = useState<string>(VISA_GUIDES[0].id);

  const activeGuide = VISA_GUIDES.find((g) => g.id === selectedGuideId) || VISA_GUIDES[0];

  const whatsappUrl = generateWhatsAppLink(
    tenant.whatsappNumber,
    createVisaWhatsAppMessage(tenant.agencyName, activeGuide.country, activeGuide.entryType)
  );

  return (
    <div className="modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-dialog" style={{ maxWidth: '920px' }}>
        <button
          type="button"
          onClick={onClose}
          className="modal-close-btn"
          aria-label="Close modal"
        >
          <X size={20} />
        </button>

        {/* Modal Header */}
        <div style={{
          padding: '28px 28px 20px 28px',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          background: 'rgba(7, 15, 27, 0.6)'
        }}>
          <div className="section-eyebrow" style={{ marginBottom: '10px' }}>
            <span>Hassle-Free Visa Processing</span>
          </div>
          <h2 style={{ fontSize: '1.6rem', color: '#FFFFFF', marginBottom: '6px' }}>
            International Visa Assistance & Documentation
          </h2>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
            Transparent guidance, VFS appointment coordination, and fast-track E-Visa approvals for Indian travellers.
          </p>

          {/* Country Selector Pills */}
          <div style={{
            display: 'flex',
            gap: '8px',
            overflowX: 'auto',
            paddingTop: '16px'
          }}>
            {VISA_GUIDES.map((guide) => (
              <button
                key={guide.id}
                type="button"
                id={`visa-country-tab-${guide.slug}`}
                onClick={() => setSelectedGuideId(guide.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '8px 16px',
                  borderRadius: 'var(--radius-full)',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  background: selectedGuideId === guide.id ? 'var(--accent)' : 'rgba(255, 255, 255, 0.05)',
                  color: selectedGuideId === guide.id ? '#070F1B' : 'var(--text-sub)',
                  border: '1px solid var(--border-glass)',
                  whiteSpace: 'nowrap',
                  transition: 'all 0.2s ease'
                }}
              >
                <span>{guide.flag}</span>
                <span>{guide.country}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Modal Content */}
        <div style={{ padding: '28px', maxHeight: '55vh', overflowY: 'auto' }}>
          {/* Quick Metrics Bar */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '16px',
            marginBottom: '24px'
          }}>
            <div style={{
              background: 'rgba(255, 255, 255, 0.04)',
              border: '1px solid var(--border-glass)',
              borderRadius: 'var(--radius-md)',
              padding: '16px'
            }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '4px' }}>Visa Category</div>
              <div style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--accent)' }}>
                {activeGuide.entryType}
              </div>
            </div>

            <div style={{
              background: 'rgba(255, 255, 255, 0.04)',
              border: '1px solid var(--border-glass)',
              borderRadius: 'var(--radius-md)',
              padding: '16px'
            }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '4px' }}>Estimated Processing</div>
              <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#38BDF8', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Clock size={16} />
                <span>{activeGuide.processingDays}</span>
              </div>
            </div>

            <div style={{
              background: 'rgba(255, 255, 255, 0.04)',
              border: '1px solid var(--border-glass)',
              borderRadius: 'var(--radius-md)',
              padding: '16px'
            }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '4px' }}>Assistance Fee From</div>
              <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#34D399' }}>
                {activeGuide.feeStarting > 0 ? formatPrice(activeGuide.feeStarting, activeGuide.currency) : 'Zero Fee (Visa Free)'}
              </div>
            </div>
          </div>

          <p style={{ fontSize: '0.95rem', color: 'var(--text-sub)', lineHeight: '1.6', marginBottom: '24px' }}>
            {activeGuide.overview}
          </p>

          {/* Mandatory Documents Checklist */}
          <div style={{
            background: 'rgba(255, 255, 255, 0.03)',
            border: '1px solid var(--border-glass)',
            borderRadius: 'var(--radius-lg)',
            padding: '24px',
            marginBottom: '24px'
          }}>
            <h4 style={{ fontSize: '1.05rem', color: '#FFFFFF', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
              <FileText size={18} style={{ color: 'var(--accent)' }} />
              <span>Mandatory Documents Required</span>
            </h4>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px' }}>
              {activeGuide.mandatoryDocuments.map((doc, idx) => (
                <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '0.88rem', color: 'var(--text-sub)' }}>
                  <CheckCircle size={16} style={{ color: '#34D399', flexShrink: 0, marginTop: '2px' }} />
                  <span>{doc}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Expert Notes */}
          <div style={{
            background: 'rgba(255, 159, 28, 0.08)',
            border: '1px solid rgba(255, 159, 28, 0.25)',
            borderRadius: 'var(--radius-md)',
            padding: '16px',
            display: 'flex',
            gap: '12px',
            alignItems: 'flex-start'
          }}>
            <ShieldAlert size={20} style={{ color: 'var(--accent)', flexShrink: 0, marginTop: '2px' }} />
            <div style={{ fontSize: '0.85rem', color: 'var(--text-sub)', lineHeight: '1.5' }}>
              <strong style={{ color: '#FFFFFF', display: 'block', marginBottom: '4px' }}>Important Embassy Guideline:</strong>
              {activeGuide.eligibilityNotes.join(' ')}
            </div>
          </div>
        </div>

        {/* Modal Footer */}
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
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block' }}>Dedicated Visa Desk</span>
            <span style={{ fontWeight: 700, color: '#FFFFFF', fontSize: '0.92rem' }}>{tenant.contactPhone}</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-whatsapp"
            >
              <MessageCircle size={16} />
              <span>WhatsApp Visa Desk</span>
            </a>

            <button
              type="button"
              id="visa-modal-apply-btn"
              onClick={() => onEnquireVisa(activeGuide)}
              className="btn btn-primary"
            >
              <span>Apply for {activeGuide.country} Visa</span>
              <ArrowRight size={16} />
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
