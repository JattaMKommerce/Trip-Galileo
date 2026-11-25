import React from 'react';
import { Compass, ShieldCheck, DollarSign, Headphones } from 'lucide-react';
import { TenantConfig } from '../../types/travel';

interface WhyChooseUsProps {
  tenant: TenantConfig;
}

export const WhyChooseUs: React.FC<WhyChooseUsProps> = ({ tenant }) => {
  const pillars = [
    {
      icon: <Compass size={28} style={{ color: '#0D2E37' }} />,
      title: 'Tailor-Made Itineraries',
      desc: 'No rigid packages. Customize day-by-day sightseeing, hotel categories, and activities to fit your exact pace and preferences.'
    },
    {
      icon: <ShieldCheck size={28} style={{ color: '#0284C7' }} />,
      title: 'Handpicked & Verified Stays',
      desc: 'We partner directly with pre-audited 4-star and 5-star properties ensuring hygienic rooms, great breakfasts, and central locations.'
    },
    {
      icon: <DollarSign size={28} style={{ color: '#059669' }} />,
      title: 'Transparent Pricing',
      desc: 'Everything is clearly listed—entry tickets, transfers, and taxes. Zero surprise expenses or undisclosed fees during your journey.'
    },
    {
      icon: <Headphones size={28} style={{ color: '#DB2777' }} />,
      title: '24/7 Dedicated Trip Concierge',
      desc: `From airport pickup to final return, your assigned ${tenant.agencyName} holiday manager is always a WhatsApp message or call away.`
    }
  ];

  return (
    <section className="section-wrapper section-wrapper-alt">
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
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(260px, 100%), 1fr))',
          gap: '24px'
        }}>
          {pillars.map((pillar, index) => (
            <div
              key={index}
              className="white-card"
              style={{
                padding: '32px 24px',
                textAlign: 'left'
              }}
            >
              <div style={{
                width: '56px',
                height: '56px',
                borderRadius: '14px',
                background: '#F1F5F9',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '20px'
              }}>
                {pillar.icon}
              </div>

              <h3 style={{
                fontSize: '1.25rem',
                fontWeight: 700,
                color: '#0F172A',
                marginBottom: '10px'
              }}>
                {pillar.title}
              </h3>

              <p style={{
                fontSize: '0.92rem',
                color: '#64748B',
                lineHeight: 1.6
              }}>
                {pillar.desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
