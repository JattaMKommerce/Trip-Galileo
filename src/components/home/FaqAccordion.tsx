import React, { useState } from 'react';
import { ChevronDown, HelpCircle } from 'lucide-react';

export const FaqAccordion: React.FC = () => {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const faqs = [
    {
      q: 'How does booking a customized holiday package work?',
      a: 'After you browse our curated packages or submit an enquiry, our assigned travel specialist will connect with you via WhatsApp or phone. We understand your preferences, adjust daily sightseeing, recommend vetted 4-star/5-star hotels, and provide a transparent, itemized quotation.'
    },
    {
      q: 'Are flights and visas included in the package cost?',
      a: 'All our quoted package rates clearly demarcate inclusions. By default, domestic & international packages include premium hotel stays, private transfers, daily breakfast, and sightseeing entry tickets. Flight tickets and visa processing can be bundled seamlessly into your single itinerary quote.'
    },
    {
      q: 'What is your booking cancellation and refund policy?',
      a: 'We offer flexible booking terms. Flights and hotel cancellations follow the respective airline and hotel tier policies. Our standard packages offer partial or full credit shells if cancelled with sufficient advance notice. Detailed terms are provided prior to booking token payments.'
    },
    {
      q: 'Will I receive on-ground assistance during the trip?',
      a: 'Yes, 100%. Every booking comes with a dedicated 24/7 WhatsApp concierge manager. Additionally, our local chauffeur guides and transfer partners are on standby at your destination from your airport arrival until your return flight.'
    },
    {
      q: 'Can I split payments or pay in installments?',
      a: 'Yes! For advance bookings (more than 30 days prior to travel), we accept an initial booking deposit (typically 25% to 40%), with the balance payable in scheduled milestone installments before departure vouchers are issued.'
    }
  ];

  return (
    <section className="section-wrapper section-wrapper-alt" id="faq-section">
      <div className="container" style={{ maxWidth: '860px' }}>
        <div className="section-header">
          <div className="section-eyebrow">
            <HelpCircle size={14} />
            <span>Frequently Asked Questions</span>
          </div>
          <h2 className="section-title">
            Everything You Need to Know
          </h2>
          <p className="section-subtitle">
            Transparent answers regarding quotes, inclusions, payment schedules, and concierge care.
          </p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {faqs.map((faq, index) => {
            const isOpen = openIndex === index;
            return (
              <div
                key={index}
                style={{
                  background: '#FFFFFF',
                  border: isOpen ? '1px solid #CBD5E1' : '1px solid #E2E8F0',
                  borderRadius: 'var(--radius-md)',
                  boxShadow: isOpen ? '0 6px 20px rgba(0,0,0,0.05)' : '0 2px 8px rgba(0,0,0,0.02)',
                  overflow: 'hidden',
                  transition: 'all 0.2s ease'
                }}
              >
                <button
                  type="button"
                  id={`faq-accordion-btn-${index}`}
                  onClick={() => setOpenIndex(isOpen ? null : index)}
                  style={{
                    width: '100%',
                    padding: '20px 24px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '16px',
                    color: '#0F172A',
                    fontWeight: 600,
                    fontSize: '1rem',
                    textAlign: 'left',
                    background: isOpen ? '#F8FAFC' : '#FFFFFF'
                  }}
                >
                  <span>{faq.q}</span>
                  <ChevronDown size={18} style={{
                    transform: isOpen ? 'rotate(180deg)' : 'none',
                    transition: 'transform 0.25s ease',
                    color: '#0D2E37',
                    flexShrink: 0
                  }} />
                </button>

                {isOpen && (
                  <div style={{
                    padding: '16px 24px 20px 24px',
                    fontSize: '0.92rem',
                    color: '#475569',
                    lineHeight: '1.65',
                    borderTop: '1px solid #F1F5F9',
                    background: '#FFFFFF',
                    animation: 'fadeIn 0.2s ease'
                  }}>
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
