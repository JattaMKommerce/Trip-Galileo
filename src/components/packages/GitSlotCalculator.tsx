import React, { useState, useMemo } from 'react';
import { Calendar, Users, Plus, Minus, ArrowRight } from 'lucide-react';
import { GITSlot } from '../../types/travel';
import { formatPrice } from '../../utils/currency';
import { RangeField, type DayPrices } from '../explore/SuperSearch';
import '../../styles/search-glass.css';

/** the group departures' prices on their dates, for a calendar (the lowest price of each departure) */
export function slotPrices(slots: GITSlot[]): { prices: DayPrices; low: string[] } {
  const prices: DayPrices = {};
  const lows: Array<[string, number]> = [];
  slots.forEach((s) => {
    const a = s.prices.map((p) => p.amount).filter((x) => x > 0);
    if (!a.length) return;
    const m = Math.min(...a);
    prices[s.startDate] = formatPrice(m, s.currency);
    lows.push([s.startDate, m]);
  });
  const lo = lows.length ? Math.min(...lows.map((x) => x[1])) : 0;
  const hi = lows.length ? Math.max(...lows.map((x) => x[1])) : 0;
  return { prices, low: hi > lo ? lows.filter((x) => x[1] === lo).map((x) => x[0]) : [] };
}

/** one date field in the home page's style (a calendar opens from it) */
export const SoloDate: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <div className={`ss-inner pd-solo ${className}`}>
    <div className="ss is-inner"><div className="ss-body is-solo is-inner"><div className="ss-row ss-row-ex is-solo">{children}</div></div></div>
  </div>
);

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
      background: '#FFFFFF',
      border: '1px solid var(--border-light)',
      borderRadius: 'var(--radius-lg)',
      padding: '24px',
      marginTop: '8px'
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
            background: 'rgba(93, 86, 153, 0.15)',
            color: 'var(--accent)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <Calendar size={20} />
          </div>
          <div>
            <h4 style={{ fontSize: '1.05rem', color: 'var(--text-dark)', marginBottom: '2px' }}>
              Fixed Departure / Group Slots
            </h4>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Select a fixed travel departure date and configure passenger options
            </p>
          </div>
        </div>

        {activeSlot && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span className="badge badge-success">
              {activeSlot.remainingSeats} Seats Available
            </span>
          </div>
        )}
      </div>

      {/* Departure date: a calendar with each departure's price on its day (owner 2026-12-24: prices inside the calendar) */}
      <div className="form-group" style={{ marginBottom: '20px' }}>
        <span className="form-label">Departure date</span>
        <SoloDate>
          <RangeField single oneMonth start={activeSlot?.startDate || ''} end="" min={slots[0]?.startDate || ''} only={slots.map((s) => s.startDate)} label="Departure date"
            display={activeSlot ? `${activeSlot.startLabel} – ${activeSlot.endLabel} · ${activeSlot.remainingSeats} seats left` : 'Choose a departure'} testId="git-date"
            prices={slotPrices(slots).prices} low={slotPrices(slots).low} priceNote="Only the departure days can be chosen: price a person."
            onChange={(d) => { const s = slots.find((x) => x.startDate === d); if (s) { setSelectedSlotId(s.id); setQuantities({}); } }} />
        </SoloDate>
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
                  background: '#F2F1F9',
                  border: '1px solid var(--border-glass)',
                  borderRadius: 'var(--radius-md)'
                }}
              >
                <div>
                  <strong style={{ color: 'var(--text-dark)', fontSize: '0.92rem', display: 'block' }}>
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
                      background: qty > 0 ? '#FBF0D0' : '#F2F1F9',
                      color: qty > 0 ? 'var(--text-dark)' : 'var(--text-muted)',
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
                      background: 'rgba(93, 86, 153, 0.2)',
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
        borderTop: '1px solid var(--border-light)',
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
            color: 'var(--text-dark)'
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
          <span>Reserve these seats</span>
          <ArrowRight size={16} />
        </button>
      </div>
    </div>
  );
};
