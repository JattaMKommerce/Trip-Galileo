import React, { useState } from 'react';
import { Check, ExternalLink, Sparkles, ChevronUp, ChevronDown } from 'lucide-react';
import { TenantConfig } from '../../types/travel';
import { DEMO_TENANTS } from '../../data/tenants';

interface TenantSwitcherBarProps {
  currentTenant: TenantConfig;
  onSelectTenant: (tenant: TenantConfig) => void;
  onOpenAgencyPortal: () => void;
}

export const TenantSwitcherBar: React.FC<TenantSwitcherBarProps> = ({
  currentTenant,
  onSelectTenant,
  onOpenAgencyPortal
}) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="saas-floating-widget" aria-label="SaaS Multi-Tenant Live Switcher">
      {/* Floating Toggle Button */}
      <button
        type="button"
        id="saas-switcher-toggle"
        onClick={() => setIsOpen(!isOpen)}
        className="saas-toggle-pill"
        title="Switch Tenant / Preview Multi-Tenant Engine"
      >
        <Sparkles size={14} style={{ color: 'var(--accent)' }} />
        <span>Agency: {currentTenant.agencyName}</span>
        {isOpen ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
      </button>

      {/* Expanded Popover */}
      {isOpen && (
        <div className="saas-dropdown-menu">
          <div style={{
            fontSize: '0.72rem',
            fontWeight: 700,
            color: 'rgba(255, 255, 255, 0.5)',
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
            marginBottom: '10px'
          }}>
            Switch Multi-Tenant Brand:
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {DEMO_TENANTS.map((tenant) => {
              const isSelected = tenant.id === currentTenant.id;
              return (
                <button
                  key={tenant.id}
                  type="button"
                  id={`switch-tenant-${tenant.subdomain}`}
                  onClick={() => {
                    onSelectTenant(tenant);
                    setIsOpen(false);
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    fontSize: '0.85rem',
                    background: isSelected ? 'rgba(255, 255, 255, 0.12)' : 'transparent',
                    color: '#FFFFFF',
                    border: 'none',
                    textAlign: 'left',
                    transition: 'background 0.15s ease'
                  }}
                  onMouseEnter={(e) => {
                    if (!isSelected) e.currentTarget.style.background = 'rgba(255, 255, 255, 0.06)';
                  }}
                  onMouseLeave={(e) => {
                    if (!isSelected) e.currentTarget.style.background = 'transparent';
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div style={{
                      width: '10px',
                      height: '10px',
                      borderRadius: '50%',
                      background: tenant.brandColors.accent
                    }} />
                    <span>{tenant.agencyName}</span>
                  </div>
                  {isSelected && <Check size={14} style={{ color: tenant.brandColors.accent }} />}
                </button>
              );
            })}
          </div>

          <div style={{
            borderTop: '1px solid rgba(255, 255, 255, 0.12)',
            marginTop: '10px',
            paddingTop: '8px'
          }}>
            <button
              type="button"
              id="open-agency-crm-portal-btn"
              onClick={() => {
                onOpenAgencyPortal();
                setIsOpen(false);
              }}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                padding: '8px 12px',
                borderRadius: '8px',
                background: 'linear-gradient(135deg, rgba(255, 159, 28, 0.2) 0%, rgba(255, 159, 28, 0.05) 100%)',
                border: '1px solid rgba(255, 159, 28, 0.3)',
                color: 'var(--accent)',
                fontSize: '0.8rem',
                fontWeight: 700
              }}
            >
              <span>Agency B2B CRM Portal</span>
              <ExternalLink size={12} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
