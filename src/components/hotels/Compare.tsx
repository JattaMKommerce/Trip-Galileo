import { cardPhoto } from '../../utils/hotelPhoto';
import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { BedDouble, Check, MapPin, Minus, Scale, Star, X } from 'lucide-react';
import { HotelMap } from './HotelMap';

/**
 * Compare hotels side by side: up to five, picked from any list (All hotels, a destination search). The bar at the
 * bottom keeps them while the visitor looks around; the table shows price, stars, rating, type, brand, location,
 * amenities and a map of all of them.
 */

export interface CompareHotel {
  id: string; name: string; photo: string; stars: number; rating: number; reviewCount: number;
  address: string; city?: string; type?: string; chain?: string; amenities?: string[]; lat?: number | null; lng?: number | null;
  /** the cheapest stay for the dates, when known */
  price?: { total: number; currency: string; nights: number } | null;
}
export const COMPARE_MAX = 5;

const money = (n: number, currency: string) => {
  try { return new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: currency === 'INR' ? 0 : 2 }).format(n); } catch { return `${currency} ${n.toFixed(2)}`; }
};
const scoreWord = (n: number) => (n >= 9 ? 'Exceptional' : n >= 8.5 ? 'Excellent' : n >= 8 ? 'Very good' : n >= 7 ? 'Good' : n >= 6 ? 'Pleasant' : 'Fair');
/** km between two points (great circle) */
const km = (a: CompareHotel, b: CompareHotel) => {
  if (!a.lat || !a.lng || !b.lat || !b.lng) return null;
  const r = (x: number) => (x * Math.PI) / 180;
  const d = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(d));
};

/** the tick box on a hotel card */
export const CompareToggle: React.FC<{ on: boolean; full: boolean; onToggle: () => void }> = ({ on, full, onToggle }) => (
  <label className={`cmp-tick${on ? ' is-on' : ''}`} title={!on && full ? `Compare up to ${COMPARE_MAX} hotels` : undefined}>
    <input type="checkbox" checked={on} disabled={!on && full} onChange={onToggle} data-testid="cmp-tick" /> Compare
  </label>
);

interface Props { list: CompareHotel[]; onRemove: (id: string) => void; onClear: () => void; onOpen: (id: string) => void }

export const CompareBar: React.FC<Props> = ({ list, onRemove, onClear, onOpen }) => {
  const [open, setOpen] = useState(false);
  if (!list.length) return null;
  const amen = [...new Set(list.flatMap((h) => h.amenities || []))].sort();
  const priced = list.filter((h) => h.price);
  const cheapest = priced.length > 1 ? Math.min(...priced.map((h) => h.price!.total / h.price!.nights)) : 0;
  const bestRated = list.length > 1 ? Math.max(...list.map((h) => h.rating)) : 0;
  const base = list.find((h) => h.lat && h.lng);
  const row = (label: string, cell: (h: CompareHotel) => React.ReactNode) => (
    <tr><th scope="row">{label}</th>{list.map((h) => <td key={h.id}>{cell(h)}</td>)}</tr>
  );
  return (
    <>
      <div className="cmp-bar" data-testid="cmp-bar">
        <div className="cmp-bar-in">
          <b className="cmp-bar-t"><Scale size={16} /> Compare hotels</b>
          <ul>
            {list.map((h) => (
              <li key={h.id}>{h.photo ? <img {...cardPhoto(h.photo)} alt="" referrerPolicy="no-referrer" /> : <BedDouble size={18} />}<span>{h.name}</span>
                <button type="button" onClick={() => onRemove(h.id)} aria-label={`Remove ${h.name}`}><X size={13} /></button></li>
            ))}
            {Array.from({ length: COMPARE_MAX - list.length }, (_, i) => <li key={`e${i}`} className="is-empty">Add a hotel</li>)}
          </ul>
          <button type="button" className="btn btn-primary" disabled={list.length < 2} onClick={() => setOpen(true)} data-testid="cmp-open">Compare {list.length}</button>
          <button type="button" className="cmp-clear" onClick={onClear}>Clear</button>
        </div>
      </div>
      {open && createPortal(
        <div className="cmp-modal" role="dialog" aria-modal="true" aria-label="Compare hotels" onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div className="cmp-panel" data-testid="cmp-table">
            <div className="cmp-head"><h3>Compare {list.length} hotels</h3><button type="button" onClick={() => setOpen(false)} aria-label="Close"><X size={20} /></button></div>
            <div className="cmp-scroll">
              <table className="cmp-table">
                <thead>
                  <tr><th />{list.map((h) => (
                    <th key={h.id} scope="col">
                      <div className="cmp-photo">{h.photo ? <img {...cardPhoto(h.photo)} alt="" referrerPolicy="no-referrer" /> : <BedDouble size={30} />}</div>
                      <b>{h.name}</b>
                      <button type="button" className="cmp-x" onClick={() => onRemove(h.id)}>Remove</button>
                    </th>
                  ))}</tr>
                </thead>
                <tbody>
                  {row('Price per night', (h) => h.price ? <span className={h.price.total / h.price.nights === cheapest ? 'cmp-best' : ''}><b>{money(h.price.total / h.price.nights, h.price.currency)}</b><small>{money(h.price.total, h.price.currency)} for {h.price.nights} {h.price.nights === 1 ? 'night' : 'nights'}{h.price.total / h.price.nights === cheapest ? ' · cheapest' : ''}</small></span> : <small className="cmp-muted">Open the hotel for prices</small>)}
                  {row('Star rating', (h) => h.stars > 0 ? <span className="cmp-stars">{Array.from({ length: Math.min(5, Math.round(h.stars)) }, (_, i) => <Star key={i} size={13} fill="currentColor" />)}</span> : <Minus size={14} />)}
                  {row('Guest rating', (h) => h.rating > 0 ? <span className={h.rating === bestRated ? 'cmp-best' : ''}><b className="cmp-score">{h.rating.toFixed(1)}</b> {scoreWord(h.rating)}<small>{h.reviewCount.toLocaleString('en-IN')} reviews{h.rating === bestRated ? ' · best rated' : ''}</small></span> : <Minus size={14} />)}
                  {row('Property type', (h) => h.type || <Minus size={14} />)}
                  {row('Brand', (h) => h.chain || 'Independent')}
                  {row('Location', (h) => <span><MapPin size={12} /> {[h.address, h.city].filter(Boolean).join(', ')}{base && h !== base && km(base, h) !== null ? <small>{km(base, h)! < 0.1 ? `Next to ${base.name}` : `${km(base, h)!.toFixed(1)} km from ${base.name}`}</small> : null}</span>)}
                  {amen.map((a) => row(a, (h) => (h.amenities || []).includes(a) ? <Check size={16} className="cmp-yes" /> : <Minus size={14} className="cmp-no" />))}
                  <tr><th />{list.map((h) => <td key={h.id}><button type="button" className="hc-book" onClick={() => { setOpen(false); onOpen(h.id); }}>See rooms</button></td>)}</tr>
                </tbody>
              </table>
              {list.some((h) => h.lat && h.lng) && (
                <div className="cmp-map">
                  <HotelMap height={300} pins={list.filter((h) => h.lat && h.lng).map((h) => ({ id: h.id, lat: h.lat as number, lng: h.lng as number, label: h.price ? money(h.price.total / h.price.nights, h.price.currency) : h.rating ? h.rating.toFixed(1) : '•', title: h.name, sub: h.address, photo: h.photo }))} onOpen={(id) => { setOpen(false); onOpen(id); }} />
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
};
