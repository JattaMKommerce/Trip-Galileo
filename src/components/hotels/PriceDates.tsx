import React from 'react';
import { RangeField } from '../explore/SuperSearch';
import { useHotelDayPrices } from './useDayPrices';
import '../../styles/search-glass.css';

/**
 * Price by date, inside the calendar (owner 2026-12-24: no strip of dates and prices outside it).
 * One dates field: open it and each day shows the cheapest price a night our hotel partner has for a check-in that day
 * (same number of nights and guests). Picking a day moves the stay there.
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

const today = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86400_000).toISOString().slice(0, 10);
const short = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

export const PriceDates: React.FC<Props> = ({ hotelIds, checkIn, nights, rooms, adults, childrenAges, onPick }) => {
  const n = Math.max(1, nights || 1);
  const dp = useHotelDayPrices({ hotelIds, nights: n, rooms, adults, childrenAges, around: checkIn });
  return (
    <div className="ss-inner pd-cal" data-testid="price-dates">
      <div className="ss is-inner">
        <div className="ss-body is-solo is-inner">
          <div className="ss-row ss-row-ex is-solo">
            <RangeField single start={checkIn} end="" min={today()} label="Your dates" testId="pd-dates"
              display={`${short(checkIn)} – ${short(addDays(checkIn, n))} · ${n} night${n === 1 ? '' : 's'}`}
              onChange={(d) => { if (d && d !== checkIn) onPick(d); }} prices={dp.prices} low={dp.low} onView={dp.onView}
              priceNote={`Pick a check-in day: price a night for ${n} night${n === 1 ? '' : 's'}.`} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default PriceDates;
