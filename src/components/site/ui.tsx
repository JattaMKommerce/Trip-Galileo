import React from 'react';
import { Sparkles } from 'lucide-react';
import { HolidayPackage } from '../../types/travel';
import { PackageCard } from '../packages/PackageCard';
import { useSite } from '../../context/SiteContext';
import { navigate } from '../../router';

export const SectionHeader: React.FC<{
  eyebrow?: string;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  align?: 'center' | 'left';
}> = ({ eyebrow, title, subtitle, icon, action, align = 'center' }) =>
  align === 'center' ? (
    <div className="section-header">
      {eyebrow && (
        <div className="section-eyebrow">
          {icon || <Sparkles size={14} />}
          <span>{eyebrow}</span>
        </div>
      )}
      <h2 className="section-title">{title}</h2>
      {subtitle && <p className="section-subtitle">{subtitle}</p>}
      {action && <div style={{ marginTop: 20 }}>{action}</div>}
    </div>
  ) : (
    <div className="section-header-left">
      <div>
        {eyebrow && (
          <div className="section-eyebrow">
            {icon || <Sparkles size={14} />}
            <span>{eyebrow}</span>
          </div>
        )}
        <h2 className="section-title">{title}</h2>
        {subtitle && <p className="section-subtitle">{subtitle}</p>}
      </div>
      {action}
    </div>
  );

/** Grid of the existing PackageCard; "View Itinerary" opens the package page, "Book Quote" opens the enquiry form. */
export const PackageGrid: React.FC<{ packages: HolidayPackage[] }> = ({ packages }) => {
  const { tenant, openLead } = useSite();
  return (
    <div className="package-grid">
      {packages.map((pkg) => (
        <PackageCard
          key={pkg.id}
          pkg={pkg}
          tenant={tenant}
          onViewDetails={(p) => navigate(`/package/${p.slug}`)}
          onQuickEnquire={(p) => openLead({ pkg: p })}
        />
      ))}
    </div>
  );
};

export const Tabs: React.FC<{
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (v: string) => void;
  ariaLabel: string;
}> = ({ value, options, onChange, ariaLabel }) => (
  <div className="pill-tabs" role="tablist" aria-label={ariaLabel}>
    {options.map((o) => (
      <button
        key={o.value}
        type="button"
        role="tab"
        aria-selected={value === o.value}
        className={`pill-tab ${value === o.value ? 'is-active' : ''}`}
        onClick={() => onChange(o.value)}
      >
        {o.label}
      </button>
    ))}
  </div>
);
