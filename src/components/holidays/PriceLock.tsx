import React, { useEffect, useState } from 'react';
import { Lock, X } from 'lucide-react';
import { HolidayPackage } from '../../types/travel';
import { HolidayFacts } from '../../services/crm';
import { stayApi, CabApiError, type Fields } from '../../services/cabApi';
import { submitLead } from '../../services/leads';
import { useSite } from '../../context/SiteContext';
import { formatPrice } from '../../utils/currency';
import { navigate } from '../../router';
import { crmIdOf } from './holidayData';
import { DateBox } from '../explore/InnerSearch';

/**
 * Book now, pay later: the visitor locks today's CRM price of a holiday for a few hours (HOLIDAY_LOCK_HOURS on
 * the server, 48 by default) without paying. The server reads the price from the CRM itself, never from here.
 * The lock also goes to the CRM as a query, so the team calls back with the payment link.
 */

export interface HolidayLock {
  ref: string; token: string; status: 'locked' | 'expired' | 'cancelled' | 'booked'; packageId: number; title: string; region: string; nights: number; days: number;
  option: string; pricePerAdult: number; adults: number; children: number; rooms: number; total: number; currency: string; travelDate: string; fromCity: string;
  name: string; mobile: string; email: string; sample: boolean; test: boolean; createdAt: string; expiresAt: string; hoursLeft: number;
}

let lockHours: Promise<number> | null = null;
/** how long a lock holds (from the server) */
export function useLockHours() {
  const [h, setH] = useState(48);
  useEffect(() => {
    lockHours ||= stayApi<{ lockHours: number }>('/holidays/options').then((r) => r.lockHours).catch(() => 48);
    let on = true;
    lockHours.then((n) => on && setH(n));
    return () => { on = false; };
  }, []);
  return h;
}

interface Props {
  pkg: HolidayPackage;
  facts?: HolidayFacts;
  option: string;
  initial: { date: string; adults: number; children: number; rooms: number; from: string };
  onClose: () => void;
  /** the traveller's changes to the day-by-day plan, for our team */
  custom?: string;
}

export const PriceLockForm: React.FC<Props> = ({ pkg, facts, option: option0, initial, onClose, custom }) => {
  const { client, tenant } = useSite();
  const hours = useLockHours();
  const hotels = facts?.hotels || [];
  const [f, setF] = useState({
    name: String(client?.name || [client?.first_name, client?.last_name].filter(Boolean).join(' ') || ''),
    mobile: String(client?.mobile || ''),
    email: String(client?.email || ''),
    date: initial.date,
    adults: initial.adults,
    children: initial.children,
    rooms: initial.rooms,
    from: initial.from,
    option: option0 || hotels[0]?.name || '',
    agree: false
  });
  const [err, setErr] = useState<Fields>({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', esc);
    document.documentElement.classList.add('hl-filters-open');
    return () => { document.removeEventListener('keydown', esc); document.documentElement.classList.remove('hl-filters-open'); };
  }, [onClose]);

  const per = hotels.length ? hotels.find((h) => h.name === f.option)?.price || 0 : pkg.startingPrice;
  const total = per * f.adults;
  const tomorrow = new Date(Date.now() + 86400_000).toISOString().slice(0, 10);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setF({ ...f, [k]: e.target.type === 'checkbox' ? (e.target as HTMLInputElement).checked : ['adults', 'children', 'rooms'].includes(k) ? Number(e.target.value) : e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr({});
    setMsg('');
    setBusy(true);
    try {
      const { lock } = await stayApi<{ lock: HolidayLock }>('/holidays/lock', {
        package_id: crmIdOf(pkg), option: f.option, name: f.name, mobile: f.mobile, email: f.email, travel_date: f.date,
        adults: f.adults, children: f.children, rooms: f.rooms, from_city: f.from, agree: f.agree ? '1' : '0'
      });
      // the team sees it in the CRM (Queries) and calls with the payment link
      await submitLead({
        source: 'package', name: f.name, mobile: f.mobile, email: f.email || undefined, fromDestination: f.from || undefined,
        destination: pkg.destinationName, travelDate: f.date, adults: f.adults, children: f.children, packageSlug: pkg.slug, packageTitle: pkg.title,
        estimatedAmount: lock.total,
        notes: `PRICE LOCKED ${lock.ref} (pay later) | ${lock.option || 'Package'}: ${formatPrice(lock.pricePerAdult)} per adult x ${lock.adults} = ${formatPrice(lock.total)}` +
          `${lock.children ? ` + ${lock.children} children (price to confirm)` : ''} | ${lock.rooms} room(s) | locked until ${lock.expiresAt} IST${lock.test ? ' | TEST' : ''}${custom ? ` | Customised plan: ${custom}` : ''}`,
        extra: { price_lock: lock.ref }
      }, tenant.subdomain).catch(() => undefined);
      navigate(`/holiday-lock?t=${lock.token}`);
    } catch (x) {
      if (x instanceof CabApiError) { setErr(x.fields); setMsg(Object.keys(x.fields).length ? '' : x.message); }
      else setMsg('Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const E = ({ k }: { k: string }) => (err[k] ? <div className="pl-err">{err[k]}</div> : null);
  return (
    <div className="pl-modal" role="dialog" aria-modal="true" aria-label="Lock this price" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="pl-card" onSubmit={submit} noValidate data-testid="lock-form">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
          <h3><Lock size={18} /> Lock this price</h3>
          <button type="button" className="hl-fclose" style={{ display: 'grid' }} onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <p className="pl-sub">Pay nothing now. Today's price is held for {hours} hours; our team calls you with the payment link.</p>
        <div className="pl-sum">
          <div><span>{pkg.title}</span><span>{pkg.durationNights}N / {pkg.durationDays}D</span></div>
          <div><span>{per > 0 ? `${formatPrice(per)} × ${f.adults} adult${f.adults === 1 ? '' : 's'}` : 'Choose a hotel category'}</span><b>{per > 0 ? formatPrice(total) : ''}</b></div>
          {f.children > 0 && <div><small>Children are priced by our team for their age.</small></div>}
        </div>

        {hotels.length > 0 && (
          <div className="form-group">
            <label className="form-label" htmlFor="pl-opt">Hotel category</label>
            <select id="pl-opt" className="form-control" value={f.option} onChange={set('option')}>
              {hotels.map((h) => <option key={h.name} value={h.name}>{h.name}: {formatPrice(h.price)} per adult</option>)}
            </select>
            <E k="option" />
          </div>
        )}
        <div className="pl-grid">
          <div className="form-group"><span className="form-label">Travel date</span><DateBox value={f.date} min={tomorrow} onChange={(d) => setF((x) => ({ ...x, date: d }))} testId="pl-date" /><E k="travel_date" /></div>
          <div className="form-group"><label className="form-label" htmlFor="pl-from">Starting city</label><input id="pl-from" className="form-control" value={f.from} onChange={set('from')} placeholder="e.g. Mumbai" /></div>
          <div className="form-group"><label className="form-label" htmlFor="pl-ad">Adults</label><select id="pl-ad" className="form-control" value={f.adults} onChange={set('adults')}>{Array.from({ length: 20 }, (_, i) => i + 1).map((n) => <option key={n}>{n}</option>)}</select><E k="adults" /></div>
          <div className="form-group"><label className="form-label" htmlFor="pl-ch">Children (2–11)</label><select id="pl-ch" className="form-control" value={f.children} onChange={set('children')}>{Array.from({ length: 11 }, (_, i) => i).map((n) => <option key={n}>{n}</option>)}</select></div>
          <div className="form-group"><label className="form-label" htmlFor="pl-rm">Rooms</label><select id="pl-rm" className="form-control" value={f.rooms} onChange={set('rooms')}>{Array.from({ length: 10 }, (_, i) => i + 1).map((n) => <option key={n}>{n}</option>)}</select><E k="rooms" /></div>
          <div className="form-group"><label className="form-label" htmlFor="pl-name">Your name</label><input id="pl-name" className="form-control" value={f.name} onChange={set('name')} autoComplete="name" /><E k="name" /></div>
          <div className="form-group"><label className="form-label" htmlFor="pl-mob">Mobile</label><input id="pl-mob" className="form-control" inputMode="tel" value={f.mobile} onChange={set('mobile')} autoComplete="tel" /><E k="mobile" /></div>
          <div className="form-group"><label className="form-label" htmlFor="pl-mail">Email (optional)</label><input id="pl-mail" type="email" className="form-control" value={f.email} onChange={set('email')} autoComplete="email" /><E k="email" /></div>
        </div>
        <label className="pl-agree">
          <input type="checkbox" checked={f.agree} onChange={set('agree')} data-testid="lock-agree" />
          <span>I understand the price is held for {hours} hours, nothing is charged now, and the trip is confirmed once I pay. Hotel availability on my date is confirmed by the team.</span>
        </label>
        <E k="agree" /><E k="package_id" />
        {msg && <p className="pl-err" role="alert">{msg}</p>}
        <div className="pl-actions">
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={busy} data-testid="lock-submit"><Lock size={15} /> {busy ? 'Locking…' : 'Lock price, pay later'}</button>
        </div>
      </form>
    </div>
  );
};
