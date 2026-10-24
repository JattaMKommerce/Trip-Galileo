import React, { useState, useEffect } from 'react';
import { CheckCircle2, X } from 'lucide-react';

export const SocialProofToast: React.FC = () => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isVisible, setIsVisible] = useState(true);
  const [isDismissed, setIsDismissed] = useState(false);

  const notifications = [
    {
      name: 'Rahul & Priya',
      city: 'Bangalore',
      action: 'just booked',
      package: 'Kashmir Paradise Tour (6D/5N)',
      time: '4 mins ago',
      avatar: '🏔️'
    },
    {
      name: 'Siddharth M.',
      city: 'Mumbai',
      action: 'requested quote for',
      package: 'Thailand Bangkok & Phuket (7D/6N)',
      time: '9 mins ago',
      avatar: '🏖️'
    },
    {
      name: 'Ananya Verma',
      city: 'Delhi NCR',
      action: 'inquired for',
      package: 'Dubai Burj & Desert Safari',
      time: '14 mins ago',
      avatar: '🏙️'
    },
    {
      name: 'Karthik Rao',
      city: 'Hyderabad',
      action: 'applied for',
      package: 'Vietnam E-Visa & Halong Cruise',
      time: '21 mins ago',
      avatar: '✈️'
    }
  ];

  useEffect(() => {
    if (isDismissed) return;

    const interval = setInterval(() => {
      setIsVisible(false);
      setTimeout(() => {
        setCurrentIndex((prev) => (prev + 1) % notifications.length);
        setIsVisible(true);
      }, 500);
    }, 8500);

    return () => clearInterval(interval);
  }, [isDismissed, notifications.length]);

  if (isDismissed) return null;

  const current = notifications[currentIndex];

  return (
    <aside
      aria-label="Recent customer booking notification"
      style={{
        position: 'fixed',
        bottom: '24px',
        left: '24px',
        zIndex: 850,
        maxWidth: '380px',
        background: 'rgba(11, 25, 44, 0.92)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        border: '1px solid rgba(255, 159, 28, 0.35)',
        borderRadius: 'var(--radius-lg)',
        padding: '12px 16px',
        boxShadow: '0 12px 30px rgba(0, 0, 0, 0.6), 0 0 20px rgba(255, 159, 28, 0.1)',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        transition: 'all 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
        opacity: isVisible ? 1 : 0,
        transform: isVisible ? 'translateY(0) scale(1)' : 'translateY(16px) scale(0.96)',
        pointerEvents: isVisible ? 'auto' : 'none'
      }}
    >
      <div style={{
        width: '42px',
        height: '42px',
        borderRadius: '10px',
        background: 'rgba(255, 255, 255, 0.08)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: '1.3rem',
        flexShrink: 0
      }}>
        {current.avatar}
      </div>

      <div style={{ flexGrow: 1, overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '2px' }}>
          <span style={{ fontWeight: 700, color: '#FFFFFF', fontSize: '0.85rem' }}>
            {current.name}
          </span>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            ({current.city})
          </span>
        </div>
        <div style={{
          fontSize: '0.78rem',
          color: 'var(--text-sub)',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis'
        }}>
          {current.action} <strong style={{ color: 'var(--accent)' }}>{current.package}</strong>
        </div>
        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
          <CheckCircle2 size={11} style={{ color: '#34D399' }} />
          <span>Verified • {current.time}</span>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setIsDismissed(true)}
        style={{
          color: 'var(--text-muted)',
          padding: '4px',
          borderRadius: '50%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'color 0.2s'
        }}
        aria-label="Dismiss booking notification"
      >
        <X size={14} />
      </button>
    </aside>
  );
};
