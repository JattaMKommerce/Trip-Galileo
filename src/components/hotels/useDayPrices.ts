import { useCallback, useEffect, useRef, useState } from 'react';
import { stayApi } from '../../services/cabApi';
import type { DayPrices } from '../explore/SuperSearch';

/**
 * Price by date for hotels, inside the calendar: the lowest price a night our hotel partner has for a check-in on each
 * day shown (same nights and guests). Asked only when the calendar is open, two days at a time, at most 21 days a view.
 */
const today = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86400_000).toISOString().slice(0, 10);
const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const MAX = 21;

export function useHotelDayPrices(p: { hotelIds: string[]; nights: number; rooms: string; adults: string; childrenAges: string; around?: string }) {
  const n = Math.max(1, p.nights || 1);
  const ids = p.hotelIds.filter(Boolean).slice(0, 30).join(',');
  const key = `${ids}|${n}|${p.rooms}|${p.adults}|${p.childrenAges}`;
  const [got, setGot] = useState<Record<string, number | null>>({});
  const [asked, setAsked] = useState<string[]>([]);
  const askedRef = useRef<Set<string>>(new Set());
  const run = useRef(0);
  // the days the calendar showed last (asked again if the hotels change while it is open)
  const view = useRef<{ from: string; to: string; at: number } | null>(null);

  const load = useCallback((from: string, to: string) => {
    if (!ids) return;
    let s = from < today() ? today() : from;
    if (p.around && p.around >= from && p.around <= to) { const b = addDays(p.around, -3); s = b < s ? s : b; }
    const days: string[] = [];
    for (let d = s; d <= to && days.length < MAX; d = addDays(d, 1)) if (!askedRef.current.has(d)) days.push(d);
    if (!days.length) return;
    days.forEach((d) => askedRef.current.add(d));
    setAsked([...askedRef.current]);
    const me = run.current;
    let i = 0;
    const one = async () => {
      while (i < days.length && me === run.current) {
        const d = days[i++]!;
        try {
          const r = await stayApi<{ prices: Record<string, { total: number }> }>('/world/day-prices', { hotel_ids: ids, date: d, nights: String(n), rooms: p.rooms, adults: p.adults, children_ages: p.childrenAges });
          const all = Object.values(r.prices).map((x) => x.total).filter((x) => x > 0);
          if (me === run.current) setGot((g) => ({ ...g, [d]: all.length ? Math.min(...all) / n : null }));
        } catch {
          if (me === run.current) setGot((g) => ({ ...g, [d]: null }));
        }
      }
    };
    void Promise.all([one(), one()]);
  }, [ids, n, p.rooms, p.adults, p.childrenAges, p.around]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    run.current++;
    askedRef.current = new Set();
    setGot({}); setAsked([]);
    const v = view.current;
    if (v && Date.now() - v.at < 120_000) load(v.from, v.to);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  /** the calendar shows these days: load prices from the chosen date (or the first future day) onwards */
  const onView = useCallback((from: string, to: string) => { view.current = { from, to, at: Date.now() }; load(from, to); }, [load]);

  const prices: DayPrices = {};
  asked.forEach((d) => { prices[d] = d in got ? (got[d] == null ? 'Full' : inr(got[d]!)) : '…'; });
  const known = Object.entries(got).filter((x): x is [string, number] => x[1] != null);
  const lo = known.length ? Math.min(...known.map((x) => x[1])) : 0;
  const hi = known.length ? Math.max(...known.map((x) => x[1])) : 0;
  const low = hi > lo ? known.filter((x) => x[1] === lo).map((x) => x[0]) : [];
  return { prices: ids ? prices : undefined, low, onView: ids ? onView : undefined, note: ids ? `Lowest price a night for ${n} night${n === 1 ? '' : 's'} from each day.` : undefined };
}
