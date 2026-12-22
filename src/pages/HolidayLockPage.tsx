import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Lock, MessageCircle, Printer, XCircle } from 'lucide-react';
import { stayApi } from '../services/cabApi';
import { usePageTitle, Link } from '../router';
import { useSite } from '../context/SiteContext';
import { formatPrice } from '../utils/currency';
import { generateWhatsAppLink } from '../utils/whatsapp';
import type { HolidayLock } from '../components/holidays/PriceLock';
import '../styles/holidays.css';

const day = (iso: string) => (iso ? new Date(iso.slice(0, 10) + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : '');
const ist = (s: string) => new Date(s.replace(' ', 'T') + '+05:30');

/** The customer's price lock (/holiday-lock?t=…): what is held, until when, and what happens next. */
export const HolidayLockPage: React.FC<{ query: URLSearchParams }> = ({ query }) => {
  const { tenant } = useSite();
  const token = query.get('t') || '';
  const [lock, setLock] = useState<HolidayLock | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'missing'>('loading');
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());
  usePageTitle(lock ? `Price lock ${lock.ref} | ${tenant.agencyName}` : `Price lock | ${tenant.agencyName}`);

  useEffect(() => {
    let on = true;
    stayApi<{ lock: HolidayLock }>(`/holidays/lock/${encodeURIComponent(token)}`)
      .then((r) => { if (on) { setLock(r.lock); setState('ok'); } })
      .catch(() => on && setState('missing'));
    return () => { on = false; };
  }, [token]);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  const release = async () => {
    if (!lock || !window.confirm('Let this price lock go? You can lock the holiday again later at the price on that day.')) return;
    setBusy(true);
    try { setLock((await stayApi<{ lock: HolidayLock }>(`/holidays/lock/${lock.token}/release`, {})).lock); } finally { setBusy(false); }
  };

  if (state === 'loading') return <div className="lk"><div className="container"><div className="lk-card"><div className="lk-body">Loading your price lock…</div></div></div></div>;
  if (!lock) {
    return (
      <div className="lk"><div className="container"><div className="lk-card"><div className="lk-body">
        <h2 style={{ margin: 0 }}>We could not find this price lock</h2>
        <p>Check the link, or browse holidays and lock a new price.</p>
        <div className="lk-actions"><Link to="/packages" className="btn btn-primary">Browse holidays</Link></div>
      </div></div></div></div>
    );
  }

  const ms = Math.max(0, ist(lock.expiresAt).getTime() - now);
  const live = lock.status === 'locked' && ms > 0;
  const left = `${Math.floor(ms / 3600_000)}h ${Math.floor((ms % 3600_000) / 60_000)}m`;
  const wa = generateWhatsAppLink(tenant.whatsappNumber, `Hi, I locked the price of "${lock.title}" (ref ${lock.ref}) for ${day(lock.travelDate)}. Please send the payment link.`);

  return (
    <div className="lk">
      <div className="container">
        <div className="lk-card" data-testid="lock-page">
          <div className="lk-head">
            <small>Price lock {lock.ref}{lock.test ? ' · test' : ''}</small>
            <h1>{lock.title}</h1>
            <span className={`lk-state ${live ? 'is-locked' : ''}`} data-testid="lock-state">
              {live ? <><Lock size={14} /> Price locked · {left} left</> : lock.status === 'cancelled' ? <><XCircle size={14} /> Released</> : lock.status === 'booked' ? <><CheckCircle2 size={14} /> Booked</> : <><Clock size={14} /> Lock ended</>}
            </span>
          </div>
          <div className="lk-body">
            <div className="lk-price">
              <div>
                <small>{lock.option ? `${lock.option} · ` : ''}{formatPrice(lock.pricePerAdult)} per adult × {lock.adults}</small>
                <div><strong data-testid="lock-total">{formatPrice(lock.total)}</strong></div>
                {lock.children > 0 && <small>+ {lock.children} child{lock.children === 1 ? '' : 'ren'}: priced by our team</small>}
              </div>
              <small>{live ? `Held until ${ist(lock.expiresAt).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}` : ''}</small>
            </div>
            <div className="lk-rows">
              <div><span>Travel date</span>{day(lock.travelDate)}</div>
              <div><span>Duration</span>{lock.nights}N / {lock.days}D</div>
              <div><span>Guests</span>{lock.adults} adult{lock.adults === 1 ? '' : 's'}{lock.children ? `, ${lock.children} child${lock.children === 1 ? '' : 'ren'}` : ''} · {lock.rooms} room{lock.rooms === 1 ? '' : 's'}</div>
              <div><span>Starting city</span>{lock.fromCity || '—'}</div>
              <div><span>Name</span>{lock.name}</div>
              <div><span>Mobile</span>{lock.mobile}</div>
            </div>
            {live && (
              <div className="lk-next">
                <b>What happens next</b>
                <ol>
                  <li>Our holiday team calls you on {lock.mobile} to confirm hotels for your date.</li>
                  <li>You get a secure payment link. Pay before the lock ends to keep this price.</li>
                  <li>Your vouchers and day-wise plan arrive on WhatsApp and email.</li>
                </ol>
              </div>
            )}
            {lock.sample && <p className="pd-small">This is a sample holiday: our team confirms the real trip with you.</p>}
            <div className="lk-actions">
              {live && <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-primary"><MessageCircle size={16} /> Get payment link on WhatsApp</a>}
              <button type="button" className="btn btn-outline" onClick={() => window.print()}><Printer size={16} /> Print</button>
              {live && <button type="button" className="btn btn-outline" onClick={release} disabled={busy} data-testid="lock-release">Release lock</button>}
              {!live && <Link to="/packages" className="btn btn-outline">Browse holidays</Link>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
