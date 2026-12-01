import React from 'react';
import { Phone, Mail, Clock } from 'lucide-react';
import { TenantConfig } from '../../types/travel';

interface TopbarProps {
  tenant: TenantConfig;
  onOpenVisaModal: () => void;
  onOpenLeadModal: () => void;
}

export const Topbar: React.FC<TopbarProps> = ({ tenant, onOpenVisaModal, onOpenLeadModal }) => {
  return (
    <div style={{
      background: 'rgba(37, 34, 56, 0.95)',
      borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
      fontSize: '0.82rem',
      color: 'var(--text-muted)',
      padding: '8px 0',
      position: 'relative',
      zIndex: 101
    }}>
      <div className="container" style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px'
      }}>
        {/* Left: Contact Info */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flexWrap: 'wrap' }}>
          <a
            href={`tel:${tenant.contactPhone}`}
            id="topbar-phone-link"
            style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-sub)' }}
          >
            <Phone size={13} style={{ color: 'var(--accent)' }} />
            <span>{tenant.contactPhone}</span>
          </a>
          <a
            href={`mailto:${tenant.contactEmail}`}
            id="topbar-email-link"
            style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-sub)' }}
          >
            <Mail size={13} style={{ color: 'var(--accent)' }} />
            <span>{tenant.contactEmail}</span>
          </a>
          <span style={{ display: 'none', alignItems: 'center', gap: '6px' }} className="d-md-flex">
            <Clock size={13} style={{ color: 'var(--text-muted)' }} />
            <span>Mon - Sat: 9:30 AM - 7:30 PM IST</span>
          </span>
        </div>

        {/* Right: Quick Service Links */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <button
            type="button"
            onClick={onOpenVisaModal}
            id="topbar-visa-assistance-btn"
            style={{
              color: 'var(--accent)',
              fontWeight: 600,
              fontSize: '0.82rem',
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            <span>🛂 Visa Assistance</span>
          </button>
          <span style={{ color: 'rgba(255, 255, 255, 0.15)' }}>|</span>
          <button
            type="button"
            onClick={onOpenLeadModal}
            id="topbar-custom-quote-btn"
            style={{
              color: 'var(--text-sub)',
              fontSize: '0.82rem',
              fontWeight: 500
            }}
          >
            <span>Request Custom Itinerary</span>
          </button>
        </div>
      </div>
    </div>
  );
};
