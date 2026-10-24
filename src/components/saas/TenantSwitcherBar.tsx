import React from 'react';
import { Layers, Check, ExternalLink, Sparkles } from 'lucide-react';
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
  return (
    <aside
      aria-label="SaaS Multi-Tenant Live Demonstration"
      style={{
        background: 'linear-gradient(90deg, #050B14 0%, #0F2038 50%, #050B14 100%)',
        borderBottom: '1px solid rgba(255, 159, 28, 0.25)',
        padding: '6px 0',
        fontSize: '0.8rem',
        position: 'relative',
        zIndex: 102
      }}
    >
      <div className="container" style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '10px'
      }}>
        {/* Left: SaaS Multi-Tenant Badge */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
            background: 'rgba(255, 159, 28, 0.15)',
            border: '1px solid rgba(255, 159, 28, 0.4)',
            color: 'var(--accent)',
            padding: '2px 8px',
            borderRadius: 'var(--radius-full)',
            fontSize: '0.72rem',
            fontWeight: 800,
            letterSpacing: '0.04em'
          }}>
            <Sparkles size={11} />
            <span>SAAS MULTI-TENANT ENGINE</span>
          </span>
          <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>
            Switch agency to see instant real-time white-labeling:
          </span>
        </div>

        {/* Center: Tenant Buttons */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          {DEMO_TENANTS.map((tenant) => {
            const isSelected = tenant.id === currentTenant.id;
            return (
              <button
                key={tenant.id}
                type="button"
                id={`switch-tenant-${tenant.subdomain}`}
                onClick={() => onSelectTenant(tenant)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '3px 10px',
                  borderRadius: '6px',
                  fontSize: '0.75rem',
                  fontWeight: isSelected ? 700 : 500,
                  background: isSelected ? tenant.brandColors.accent : 'rgba(255, 255, 255, 0.06)',
                  color: isSelected ? '#070F1B' : '#E2E8F0',
                  border: isSelected ? 'none' : '1px solid rgba(255, 255, 255, 0.1)',
                  transition: 'all 0.2s ease',
                  cursor: 'pointer'
                }}
              >
                {isSelected && <Check size={12} />}
                <span>{tenant.agencyName}</span>
                <span style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  background: tenant.brandColors.accent,
                  border: '1px solid rgba(0,0,0,0.3)',
                  display: isSelected ? 'none' : 'inline-block'
                }} />
              </button>
            );
          })}
        </div>

        {/* Right: Agency B2B Portal Shortcut */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button
            type="button"
            id="open-agency-b2b-portal-btn"
            onClick={onOpenAgencyPortal}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              color: 'var(--accent)',
              fontSize: '0.75rem',
              fontWeight: 700,
              background: 'transparent',
              border: 'none',
              cursor: 'pointer'
            }}
          >
            <Layers size={13} />
            <span>Agency B2B CRM Portal</span>
            <ExternalLink size={12} />
          </button>
        </div>
      </div>
    </aside>
  );
};
