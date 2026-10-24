import React, { useState } from 'react';
import { ChevronDown, HelpCircle } from 'lucide-react';

export const FaqAccordion: React.FC = () => {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const faqs = [
    {
      q: 'How do I submit an enquiry and receive a customized quotation?',
      a: 'You can submit the enquiry form with your desired destination, tentative travel date, number of nights, and traveller count. Our specialist travel consultant will prepare a tailor-made proposal with live rates and contact you within 2 business hours.'
    },
    {
      q: 'Can I customize the day-by-day itinerary and hotels in a package?',
      a: 'Yes, 100%! All our packages serve as customizable templates. You can upgrade hotel categories (3-Star, 4-Star, 5-Star Deluxe), add or remove specific sightseeing days, or include private vehicle transfers as per your group needs.'
    },
    {
      q: 'How does visa assistance work for international travel?',
      a: 'Our dedicated Visa Desk guides you through the exact embassy document requirements, prepares covering letters, schedules biometrics/VFS appointments where required, and submits online E-Visas (e.g. Dubai, Vietnam, Thailand, Singapore) with tracking updates.'
    },
    {
      q: 'What is your payment and booking confirmation policy?',
      a: 'Typically, a 25% to 35% advance deposit confirms your land package and hotel reservations. The balance is split into scheduled milestones before departure. Full payment details and receipts are shared upfront with clear terms.'
    },
    {
      q: 'Are airport transfers and sightseeing conducted on a private or sharing basis?',
      a: 'Most of our flagship family and honeymoon packages include dedicated private vehicles (Sedans, SUVs, or luxury tempo travellers) exclusively for your party, ensuring comfort and schedule flexibility.'
    }
  ];

  return (
    <section className="section-wrapper" id="faq-section" style={{ background: 'rgba(7, 15, 27, 0.6)' }}>
      <div className="container" style={{ maxWidth: '860px' }}>
        <div className="section-header">
          <div className="section-eyebrow">
            <HelpCircle size={14} />
            <span>Got Questions?</span>
          </div>
          <h2 className="section-title">
            Frequently Asked Questions
          </h2>
          <p className="section-subtitle">
            Everything you need to know about holiday planning, customizations, and our booking process.
          </p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {faqs.map((faq, index) => {
            const isOpen = openIndex === index;
            return (
              <div
                key={index}
                style={{
                  background: 'rgba(255, 255, 255, 0.03)',
                  border: '1px solid var(--border-glass)',
                  borderRadius: 'var(--radius-md)',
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
                    color: '#FFFFFF',
                    fontWeight: 600,
                    fontSize: '1rem',
                    textAlign: 'left'
                  }}
                >
                  <span>{faq.q}</span>
                  <ChevronDown size={18} style={{
                    transform: isOpen ? 'rotate(180deg)' : 'none',
                    transition: 'transform 0.25s ease',
                    color: 'var(--accent)',
                    flexShrink: 0
                  }} />
                </button>

                {isOpen && (
                  <div style={{
                    padding: '0 24px 20px 24px',
                    fontSize: '0.92rem',
                    color: 'var(--text-sub)',
                    lineHeight: '1.6',
                    borderTop: '1px solid rgba(255, 255, 255, 0.04)',
                    paddingTop: '16px',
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
