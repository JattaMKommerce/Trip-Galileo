/**
 * Home: Top-rated stays — real hotels with their real guest scores (green badge, like Expedia) and
 * today's real lowest price for a two-night stay. Data: the live hotel catalogue (/stay-api/world/browse)
 * and live rates (/world/browse-prices). Nothing here is made up: no score, no price, no card.
 */
import { cardPhoto } from '../../utils/hotelPhoto';
import React, { useEffect, useRef, useState } from 'react';
import { stayApi } from '../../services/cabApi';
import { navigate } from '../../router';

interface Hotel { id: string; name: string; city: string; stars: number; rating: number; reviewCount: number; photo: string; country: string }
interface Price { total: number; currency: string; refundable: boolean }

const CITIES: Array<{ city: string; country: string }> = [
  { city: 'Goa', country: 'IN' }, { city: 'Dubai', country: 'AE' }, { city: 'Jaipur', country: 'IN' }, { city: 'Bali', country: 'ID' }, { city: 'Singapore', country: 'SG' },
];
const day = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const scoreWord = (n: number) => (n >= 9 ? 'Exceptional' : n >= 8.5 ? 'Excellent' : n >= 8 ? 'Very good' : n >= 7 ? 'Good' : 'Pleasant');
const money = (n: number, currency: string) => { try { return new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(n); } catch { return `${currency} ${Math.round(n)}`; } };

export const TopStays: React.FC<{ wrap: (rail: React.ReactNode, chips: React.ReactNode) => React.ReactElement }> = ({ wrap }) => {
  const [at, setAt] = useState(0);
  const [hotels, setHotels] = useState<Hotel[] | null>(null);
  const [prices, setPrices] = useState<Record<string, Price>>({});
  const [seen, setSeen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const stay = { check_in: day(14), check_out: day(16), rooms: '1', adults: '2', children_ages: '' };

  // load when the rail comes near the screen
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { setSeen(true); io.disconnect(); } }, { rootMargin: '400px' });
    io.observe(el);
    return () => io.disconnect();
  }, [seen]);
  useEffect(() => {
    if (!seen) return;
    let live = true;
    const c = CITIES[at];
    setHotels(null); setPrices({});
    stayApi<{ hotels: Hotel[] }>(`/world/browse?${new URLSearchParams({ country: c.country, city: c.city })}`)
      .then((r) => {
        if (!live) return;
        const top = r.hotels.filter((h) => h.rating >= 8 && h.photo).sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount).slice(0, 10);
        setHotels(top);
        if (top.length) return stayApi<{ prices: Record<string, Price> }>('/world/browse-prices', { hotel_ids: top.map((h) => h.id).join(','), ...stay }).then((p) => { if (live) setPrices(p.prices || {}); });
      })
      .catch(() => { if (live) setHotels([]); });
    return () => { live = false; };
  }, [at, seen]); // eslint-disable-line react-hooks/exhaustive-deps

  if (hotels && hotels.length === 0 && seen) return null;
  const c = CITIES[at];
  const chips = (
    <div className="ts-chips" role="tablist" aria-label="City">
      {CITIES.map((x, i) => <button key={x.city} type="button" role="tab" aria-selected={i === at} className={i === at ? 'is-on' : ''} onClick={() => setAt(i)}>{x.city}</button>)}
    </div>
  );
  const rail = (
    <div ref={ref} className="ts-rail" data-testid="top-stays">
      {!hotels && Array.from({ length: 5 }, (_, i) => <div key={i} className="ts-card is-skel" aria-hidden="true" />)}
      {hotels?.map((h) => {
        const p = prices[h.id];
        const open = () => navigate(`/hotels?${new URLSearchParams({ city: c.city, country: c.country, in: stay.check_in, out: stay.check_out, rooms: '1', adults: '2', hotel: h.id })}`);
        return (
          <article key={h.id} className="ts-card" role="link" tabIndex={0} onClick={open} onKeyDown={(e) => e.key === 'Enter' && open()} data-testid="top-stay">
            <img {...cardPhoto(h.photo)} alt="" loading="lazy" referrerPolicy="no-referrer" />
            <div className="ts-b">
              <b>{h.name}</b>
              <small>{h.city || c.city}{h.stars ? ` · ${h.stars}-star` : ''}</small>
              <span className="ts-score"><em className="sm-score">{h.rating.toFixed(1)}</em><span>{scoreWord(h.rating)}</span><i>{h.reviewCount.toLocaleString('en-IN')} reviews</i></span>
              <span className="ts-price">
                {p ? <>{p.refundable && <span className="ts-free">Free cancellation</span>}<strong>{money(p.total / 2, p.currency)}</strong> <i>per night · {money(p.total, p.currency)} total</i></> : <i className="ts-see">See prices for your dates</i>}
              </span>
            </div>
          </article>
        );
      })}
    </div>
  );
  return wrap(rail, chips);
};
