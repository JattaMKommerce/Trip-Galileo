import React, { useState, useMemo } from 'react';
import { Calendar, Users, Plus, Minus, ArrowRight } from 'lucide-react';
import { GITSlot } from '../../types/travel';
import { formatPrice } from '../../utils/currency';

interface GitSlotCalculatorProps {
  slots: GITSlot[];
  onBookSlot: (slot: GITSlot, quantities: Record<string, number>, totalAmount: number, summaryText: string) => void;
}

export const GitSlotCalculator: React.FC<GitSlotCalculatorProps> = ({ slots, onBookSlot }) => {
  const [selectedSlotId, setSelectedSlotId] = useState<string>(slots[0]?.id || '');
  const [quantities, setQuantities] = useState<Record<string, number>>({});

  const activeSlot = useMemo(() => {
    return slots.find((s) => s.id === selectedSlotId) || slots[0];
  }, [slots, selectedSlotId]);

  const handleQtyChange = (key: string, delta: number) => {
    const current = quantities[key] || 0;
    const nextVal = Math.max(0, current + delta);
    setQuantities((prev) => ({
      ...prev,
      [key]: nextVal
    }));
  };

  const { totalPax, totalAmount, summaryLines } = useMemo(() => {
    if (!activeSlot) return { totalPax: 0, totalAmount: 0, summaryLines: [] };
    let pax = 0;
    let sum = 0;
    const lines: string[] = [];

    activeSlot.prices.forEach((p) => {
      const q = quantities[p.key] || 0;
      if (q > 0) {
        pax += q;
        const lineTotal = q * p.amount;
        sum += lineTotal;
        lines.push(`${p.label}: ${q} × ${formatPrice(p.amount, activeSlot.currency)} = ${formatPrice(lineTotal, activeSlot.currency)}`);
      }
    });

    return { totalPax: pax, totalAmount: sum, summaryLines: lines };
  }, [activeSlot, quantities]);

  if (!slots || slots.length === 0) return null;

  return (
    <div style={{
      background: 'rgba(30, 62, 98, 0.25)',
      border: '1px solid rgba(255, 159, 28, 0.3)',
      borderRadius: 'var(--radius-lg)',
      padding: '24px',
      marginTop: '24px'
    }}>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px',
        marginBottom: '20px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{
            width: '36px',
            height: '36px',
            borderRadius: '8px',
            background: 'rgba(255, 159, 28, 0.15)',
            color: 'var(--accent)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <Calendar size={20} />
          </div>
          <div>
            <h4 style={{ fontSize: '1.05rem', color: '#FFFFFF', marginBottom: '2px' }}>
              Fixed Departure / Group Slots
            </h4>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Select a fixed travel departure date and configure passenger options
            </p>
          </div>
        </div>

        {activeSlot && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span className="badge badge-accent">
              Slot ID: {activeSlot.id}
            </span>
            <span className="badge badge-success">
              {activeSlot.remainingSeats} Seats Available
            </span>
          </div>
        )}
      </div>

      {/* Date Slot Selector */}
      <div className="form-group" style={{ marginBottom: '20px' }}>
        <label className="form-label" htmlFor="git-slot-selector">
          <span>Choose Departure Batch</span>
        </label>
        <select
          id="git-slot-selector"
          value={selectedSlotId}
          onChange={(e) => {
            setSelectedSlotId(e.target.value);
            setQuantities({});
          }}
          className="form-control"
          style={{ background: '#0B192C' }}
        >
          {slots.map((slot) => (
            <option key={slot.id} value={slot.id}>
              {slot.startLabel} - {slot.endLabel} ({slot.remainingSeats} seats remaining)
            </option>
          ))}
        </select>
      </div>

      {/* Pricing Rows Table */}
      {activeSlot && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '20px' }}>
          {activeSlot.prices.map((p) => {
            const qty = quantities[p.key] || 0;
            return (
              <div
                key={p.key}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px 16px',
                  background: 'rgba(255, 255, 255, 0.04)',
                  border: '1px solid var(--border-glass)',
                  borderRadius: 'var(--radius-md)'
                }}
              >
                <div>
                  <strong style={{ color: '#FFFFFF', fontSize: '0.92rem', display: 'block' }}>
                    {p.label}
                  </strong>
                  <span style={{ color: 'var(--accent)', fontSize: '0.88rem', fontWeight: 700 }}>
                    {formatPrice(p.amount, activeSlot.currency)} <small style={{ color: 'var(--text-muted)', fontWeight: 400 }}>/ person</small>
                  </span>
                </div>

                {/* Counter Buttons */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <button
                    type="button"
                    onClick={() => handleQtyChange(p.key, -1)}
                    disabled={qty === 0}
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '8px',
                      background: qty > 0 ? 'rgba(255, 255, 255, 0.12)' : 'rgba(255, 255, 255, 0.04)',
                      color: qty > 0 ? '#FFFFFF' : 'var(--text-muted)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: qty > 0 ? 'pointer' : 'not-allowed'
                    }}
                    aria-label={`Decrease ${p.label}`}
                  >
                    <Minus size={15} />
                  </button>

                  <span style={{
                    minWidth: '24px',
                    textAlign: 'center',
                    fontWeight: 700,
                    fontSize: '1rem',
                    color: qty > 0 ? 'var(--accent)' : 'var(--text-muted)'
                  }}>
                    {qty}
                  </span>

                  <button
                    type="button"
                    onClick={() => handleQtyChange(p.key, 1)}
                    disabled={totalPax >= activeSlot.remainingSeats}
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '8px',
                      background: 'rgba(255, 159, 28, 0.2)',
                      color: 'var(--accent)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                    aria-label={`Increase ${p.label}`}
                  >
                    <Plus size={15} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Live Total and Submission Row */}
      <div style={{
        paddingTop: '16px',
        borderTop: '1px solid rgba(255, 255, 255, 0.1)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '16px'
      }}>
        <div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            Calculated Live Estimate ({totalPax} Travellers):
          </div>
          <div style={{
            fontFamily: 'var(--font-heading)',
            fontSize: '1.6rem',
            fontWeight: 800,
            color: totalAmount > 0 ? 'var(--accent)' : '#FFFFFF'
          }}>
            {formatPrice(totalAmount, activeSlot?.currency || 'INR')}
          </div>
        </div>

        <button
          type="button"
          id="git-slot-reserve-btn"
          disabled={totalPax === 0}
          onClick={() => {
            if (activeSlot && totalPax > 0) {
              onBookSlot(activeSlot, quantities, totalAmount, summaryLines.join(' | '));
            }
          }}
          className="btn btn-primary"
          style={{
            opacity: totalPax > 0 ? 1 : 0.5,
            cursor: totalPax > 0 ? 'pointer' : 'not-allowed'
          }}
        >
          <Users size={16} />
          <span>Enquire with This Slot</span>
          <ArrowRight size={16} />
        </button>
      </div>
    </div>
  );
};
