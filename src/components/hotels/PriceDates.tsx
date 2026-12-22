import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { stayApi } from '../../services/cabApi';

/**
 * Price by date: a strip of days, each with the cheapest price our hotel partner has for that check-in (same number
 * of nights and guests). For one hotel it is that hotel's price; for a list it is the cheapest hotel on it.
 * Tapping a day moves the stay to it. Days are asked two at a time; each fills in as it comes.
 */

interface Props {
  hotelIds: string[];
  checkIn: string;
  nights: number;
  rooms: string;
  adults: string;
  childrenAges: string;
  onPick: (day: string) => void;
  /** 'hotel': one hotel's price; 'list': the cheapest of the hotels */
  mode: 'hotel' | 'list';
}

const DAYS = 14;
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86400_000).toISOString().slice(0, 10);
const today = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

export const PriceDates: React.FC<Props> = ({ hotelIds, checkIn, nights, rooms, adults, childrenAges, onPick, mode }) => {
  const n = Math.max(1, nights || 1);
  // the strip starts a few days before the chosen check-in (never before today)
  const [start, setStart] = useState(() => {
    const back = addDays(checkIn, -3);
    return back < today() ? today() : back;
  });
  useEffect(() => {
    if (checkIn < start || checkIn >= addDays(start, DAYS)) {
      const back = addDays(checkIn, -3);
      setStart(back < today() ? today() : back);
    }
  }, [checkIn]); // eslint-disable-line react-hooks/exhaustive-deps
  const days = useMemo(() => Array.from({ length: DAYS }, (_, i) => addDays(start, i)), [start]);
  const [prices, setPrices] = useState<Record<string, number | null>>({});
  const ids = hotelIds.slice(0, 30).join(',');
  const run = useRef(0);

  useEffect(() => {
    if (!ids) return;
    const me = ++run.current;
    setPrices({});
    let i = 0;
    const one = async () => {
      while (i < days.length && me === run.current) {
        const d = days[i++]!;
        try {
          const r = await stayApi<{ prices: Record<string, { total: number }> }>('/world/day-prices', { hotel_ids: ids, date: d, nights: String(n), rooms, adults, children_ages: childrenAges });
          const all = Object.values(r.prices).map((p) => p.total).filter((x) => x > 0);
          if (me === run.current) setPrices((p) => ({ ...p, [d]: all.length ? Math.min(...all) / n : null }));
        } catch {
          if (me === run.current) setPrices((p) => ({ ...p, [d]: null }));
        }
      }
    };
    void Promise.all([one(), one()]);
  }, [ids, days, n, rooms, adults, childrenAges]);

  const known = Object.values(prices).filter((x): x is number => typeof x === 'number');
  const low = known.length ? Math.min(...known) : 0;
  const high = known.length ? Math.max(...known) : 0;
  const canBack = start > today();

  return (
    <div className="pd" data-testid="price-dates">
      <div className="pd-head">
        <b>{mode === 'hotel' ? 'Price by date' : 'Cheapest night by date'}</b>
        <small>{mode === 'hotel' ? `per night for ${n} ${n === 1 ? 'night' : 'nights'} from each day` : `the lowest price per night among these hotels, ${n} ${n === 1 ? 'night' : 'nights'}`}</small>
      </div>
      <div className="pd-row">
        <button type="button" className="pd-nav" disabled={!canBack} onClick={() => { const b = addDays(start, -7); setStart(b < today() ? today() : b); }} aria-label="Earlier dates"><ChevronLeft size={16} /></button>
        <div className="pd-days">
          {days.map((d) => {
            const p = prices[d];
            const dt = new Date(`${d}T12:00:00Z`);
            const on = d === checkIn;
            return (
              <button key={d} type="button" className={`pd-day${on ? ' is-on' : ''}${typeof p === 'number' && p === low && high > low ? ' is-low' : ''}`} onClick={() => onPick(d)} aria-pressed={on} data-testid="pd-day">
                <small>{dt.toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'UTC' })}</small>
                <b>{dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' })}</b>
                <em>{p === undefined ? <span className="pd-wait" /> : p === null ? 'Sold out' : inr(p)}</em>
              </button>
            );
          })}
        </div>
        <button type="button" className="pd-nav" onClick={() => setStart(addDays(start, 7))} aria-label="Later dates"><ChevronRight size={16} /></button>
      </div>
      {low > 0 && high > low && <p className="pd-note">Prices change by day: from {inr(low)} to {inr(high)} a night over these dates. Green is the cheapest.</p>}
    </div>
  );
};

export default PriceDates;
