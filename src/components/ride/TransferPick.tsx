import React, { useEffect, useState } from 'react';
import { Check, Dog, User } from 'lucide-react';
import { cabApi } from '../../services/cabApi';
import { formatPrice, useCurrency } from '../../utils/currency';
import { useTester } from '../../services/tester';
import { VehicleArt } from './VehicleArt';
import '../../styles/ride.css';

/**
 * Choosing the vehicle for a pick-up or drop (hotel checkout, holiday day plan): each kind with its seats.
 * The price is a cab partner's own airport fare in that city when one is listed (worked out by
 * /cab-api/quote); otherwise our team confirms it. Nothing is booked or charged here.
 * Testers only until the owner says it is ready (the default vehicle still goes to our team).
 */

export const TRANSFER_KINDS = [
  { k: 'hatchback', name: 'Hatchback', seats: 3, bags: '2 bags' },
  { k: 'sedan', name: 'Sedan', seats: 4, bags: '3 bags' },
  { k: 'suv', name: 'SUV', seats: 6, bags: '4 bags' },
  { k: 'muv', name: 'Innova / MUV', seats: 7, bags: '5 bags' },
  { k: 'tempo_traveller', name: 'Tempo Traveller', seats: 12, bags: '10 bags' }
] as const;
export const transferName = (k: string) => TRANSFER_KINDS.find((x) => x.k === k)?.name || 'Car';
export const defaultTransfer = (pax: number) => (pax <= 3 ? 'sedan' : pax <= 6 ? 'suv' : pax <= 7 ? 'muv' : 'tempo_traveller');
const PET_OK = new Set(['hatchback', 'sedan', 'suv', 'muv', 'tempo_traveller']);

interface Props { value: string; onChange: (k: string) => void; pax: number; city: string; date?: string; pet?: boolean; testid?: string }

const inDays = (d: string | undefined) => {
  const t = d ? new Date(`${d}T10:00`) : new Date(Date.now() + 3 * 86400_000);
  const ok = Number.isFinite(t.getTime()) && t.getTime() > Date.now() + 3 * 3600_000 ? t : new Date(Date.now() + 3 * 86400_000);
  return `${ok.getFullYear()}-${String(ok.getMonth() + 1).padStart(2, '0')}-${String(ok.getDate()).padStart(2, '0')}T10:00`;
};

export const TransferPick: React.FC<Props> = ({ value, onChange, pax, city, date, pet, testid = 'transfer-pick' }) => {
  useCurrency();
  const tester = useTester();
  const [prices, setPrices] = useState<Record<string, number>>({});
  const [petFares, setPetFares] = useState<Record<string, string>>({});
  useEffect(() => {
    const c = city.split(',')[0]!.trim();
    if (c.length < 2 || !tester) return;
    let gone = false;
    cabApi<{ offers: { vehicle_category: string; total_paise: number; pet_fare?: string | null }[] }>('/quote', {
      city: c, trip_type: 'airport', pickup_at: inDays(date), pickup_address: `${c} airport`, drop_address: `Hotel in ${c}`, est_km: '25', passengers: String(Math.max(1, pax)),
      ...(pet ? { with_pet: '1' } : {})
    }).then((r) => {
      if (gone) return;
      setPrices(Object.fromEntries(r.offers.map((o) => [o.vehicle_category, o.total_paise])));
      setPetFares(Object.fromEntries(r.offers.filter((o) => o.pet_fare).map((o) => [o.vehicle_category, o.pet_fare!])));
    }).catch(() => undefined);
    return () => { gone = true; };
  }, [city, date, pax, tester, pet]);

  if (!tester) return null;
  return (
    <div className="tp-grid" role="radiogroup" aria-label="Vehicle" data-testid={testid}>
      {TRANSFER_KINDS.map((v) => {
        const small = v.seats < pax;
        const off = small || (pet && !PET_OK.has(v.k));
        const price = prices[v.k];
        return (
          <button type="button" key={v.k} role="radio" aria-checked={value === v.k} disabled={off} className={`tp-opt${value === v.k ? ' is-on' : ''}`} onClick={() => onChange(v.k)} data-testid={`${testid}-${v.k}`}>
            {value === v.k && <span className="tp-tick"><Check size={12} /></span>}
            <VehicleArt category={v.k} className="tp-art" />
            <b>{v.name}</b>
            <small><User size={11} /> {v.seats} · {v.bags}</small>
            <em>{small ? `Fits ${v.seats}` : price ? `${formatPrice(price / 100)}` : 'Price by our team'}</em>
            {pet && !off && petFares[v.k] && <small className="tp-petfare" data-testid={`${testid}-petfare-${v.k}`}><Dog size={10} /> incl. pet fare {petFares[v.k]}</small>}
          </button>
        );
      })}
      {pet && <p className="tp-pet"><Dog size={13} /> With a pet: only pet-friendly cars. Pets have their own fare per car, shown on each car and already in its price.</p>}
    </div>
  );
};
