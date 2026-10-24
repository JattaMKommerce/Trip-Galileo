import React from 'react';
import { Compass, ShieldCheck, DollarSign, Headphones } from 'lucide-react';
import { TenantConfig } from '../../types/travel';

interface WhyChooseUsProps {
  tenant: TenantConfig;
}

export const WhyChooseUs: React.FC<WhyChooseUsProps> = ({ tenant }) => {
  const pillars = [
    {
      icon: <Compass size={28} style={{ color: 'var(--accent)' }} />,
      title: 'Tailor-Made Itineraries',
      desc: 'No rigid packages. Customize day-by-day sightseeing, hotel categories, and activities to fit your pace and preferences.'
    },
    {
      icon: <ShieldCheck size={28} style={{ color: '#38BDF8' }} />,
      title: 'Handpicked & Verified Stays',
      desc: 'We partner directly with pre-audited 4-star and 5-star properties ensuring hygienic rooms, great breakfasts, and central locations.'
    },
    {
      icon: <DollarSign size={28} style={{ color: '#34D399' }} />,
      title: 'Transparent Pricing',
      desc: 'Everything is clearly listed—entry tickets, transfers, and taxes. Zero surprise expenses or undisclosed fees during your journey.'
    },
    {
      icon: <Headphones size={28} style={{ color: '#F472B6' }} />,
      title: '24/7 Dedicated Trip Concierge',
      desc: `From airport pickup to final return, your assigned ${tenant.agencyName} holiday manager is always a WhatsApp message or call away.`
    }
  ];

  return (
    <section className="section-wrapper" style={{ background: 'rgba(7, 15, 27, 0.4)' }}>
      <div className="container">
        <div className="section-header">
          <div className="section-eyebrow">
            <span>The {tenant.agencyName} Advantage</span>
          </div>
          <h2 className="section-title">
            Why Discerning Travellers Choose Us
          </h2>
          <p className="section-subtitle">
            We don’t just book packages—we craft seamless holiday memories backed by verified logistics and continuous care.
          </p>
        </div>

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: '24px'
        }}>
          {pillars.map((pillar, index) => (
            <div
              key={index}
              className="glass-card"
              style={{
                padding: '32px 24px',
                textAlign: 'left'
              }}
            >
              <div style={{
                width: '56px',
                height: '56px',
                borderRadius: 'var(--radius-md)',
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid var(--border-glass)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '20px'
              }}>
                {pillar.icon}
              </div>

              <h3 style={{ fontSize: '1.2rem', color: '#FFFFFF', marginBottom: '10px' }}>
                {pillar.title}
              </h3>

              <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', lineHeight: '1.6' }}>
                {pillar.desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
