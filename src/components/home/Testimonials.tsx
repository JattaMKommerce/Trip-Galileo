import React from 'react';
import { Star, Quote, CheckCircle } from 'lucide-react';

export const Testimonials: React.FC = () => {
  const reviews = [
    {
      author: 'Mohd. Dillnawaj',
      trip: 'Dubai Adventure & Desert Safari',
      rating: 5,
      comment: 'Dubai package was planned perfectly. Hotel location, transfers and sightseeing were very well managed. Our family felt completely safe throughout.'
    },
    {
      author: 'Najam Naqvi',
      trip: 'Kashmir Paradise Tour',
      rating: 5,
      comment: 'The houseboat and resort suggestion was excellent. All booking vouchers and Gondola slots were shared on time without any delay.'
    },
    {
      author: 'Mohit Singh',
      trip: 'Thailand Highlights (Bangkok & Phuket)',
      rating: 5,
      comment: 'Family trip was smooth with good hotels and clear day-wise plan. Speedboat to Phi Phi Island was unforgettable.'
    },
    {
      author: 'Avanish Singh',
      trip: 'Vietnam Discovery & Halong Cruise',
      rating: 5,
      comment: 'Beautiful itinerary and quick support during the complete journey. Halong Bay overnight cruise was luxury at its finest.'
    },
    {
      author: 'Ratan Srivastava',
      trip: 'Shimla & Manali Family Escape',
      rating: 5,
      comment: 'Flight, hotel and private cab driver were coordinated professionally. Will definitely book our next international holiday with TripGalileo!'
    }
  ];

  return (
    <section className="section-wrapper" id="testimonials-section">
      <div className="container">
        <div className="section-header">
          <div className="section-eyebrow">
            <span>Customer Experiences</span>
          </div>
          <h2 className="section-title">
            Trusted by Happy Travellers Worldwide
          </h2>
          <p className="section-subtitle">
            Read real stories from vacationers who booked their domestic and international holidays with us.
          </p>
        </div>

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(320px, 100%), 1fr))',
          gap: '24px'
        }}>
          {reviews.map((rev, index) => (
            <div
              key={index}
              className="white-card"
              style={{
                padding: '28px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between'
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                  <div style={{ display: 'flex', gap: '3px' }}>
                    {[...Array(rev.rating)].map((_, i) => (
                      <Star key={i} size={16} style={{ color: '#5D5699', fill: '#5D5699' }} />
                    ))}
                  </div>
                  <Quote size={24} style={{ color: '#D1CFDD' }} />
                </div>

                <p style={{
                  fontSize: '0.95rem',
                  color: '#514E62',
                  lineHeight: '1.6',
                  fontStyle: 'italic',
                  marginBottom: '20px'
                }}>
                  "{rev.comment}"
                </p>
              </div>

              <div style={{
                borderTop: '1px solid #F2F1F9',
                paddingTop: '16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}>
                <div>
                  <h4 style={{ fontSize: '1rem', color: '#27243B', marginBottom: '2px', fontWeight: 700 }}>
                    {rev.author}
                  </h4>
                  <span style={{ fontSize: '0.78rem', color: '#6F6C83' }}>
                    {rev.trip}
                  </span>
                </div>
                <span style={{
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  background: '#ECFDF5',
                  color: '#065F46',
                  padding: '3px 8px',
                  borderRadius: '9999px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px'
                }}>
                  <CheckCircle size={11} />
                  Verified Trip
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
