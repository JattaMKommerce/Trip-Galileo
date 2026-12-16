import React, { useCallback, useEffect, useState } from 'react';
import { BedDouble, Car, CheckCircle2, Download, Map as MapIcon, Navigation, Phone, XCircle } from 'lucide-react';
import { PageHero } from '../components/site/PageHero';
import { usePageTitle } from '../router';
import { useSite } from '../context/SiteContext';
import { cabApi } from '../services/cabApi';
import { marketplaceUrl } from '../services/marketplace';
import { mapsKey, mapsLink, type Point } from '../services/googleMaps';
import { TripMap } from '../components/maps/TripMap';

/**
 * The customer's own page for one booking (/booking/<link>): a cab, a tour or a hotel stay booked on the
 * marketplace. Shows what was booked and where it stands, the cancellation policy, and a Cancel button
 * while cancelling is free. The private link comes in the booking's WhatsApp message and on the booked
 * screen; everything here comes from TripGalileo_Platform (/cab-api/booking/<link>).
 * Pay later for now: nothing is charged, so a cancellation needs no refund.
 */

interface BookingView {
  kind: 'cab' | 'tour' | 'stay';
  ref: string;
  name: string;
  status: string;
  cancelled: boolean;
  title: string;
  lines: string[];
  total: string;
  cancel: { policy: string; until: string; can: boolean; why: string | null };
  /** cabs: pickup, drop and the driver's live place while the trip is on the road (the driver app) */
  map?: { stage: string; onRoad: boolean; pickup: Point | null; drop: Point | null; driver: (Point & { ageSeconds: number }) | null } | null;
}

const STAGE: Record<string, string> = {
  assigned: 'Your driver is on the way to the pickup.',
  arrived: 'Your driver is at the pickup point.',
  started: 'On the trip.'
};
const ago = (s: number) => (s < 60 ? 'just now' : `${Math.round(s / 60)} min ago`);

/** the map on a cab booking, with the driver coming; refreshed every 15 seconds while the trip is on the road */
const LiveMap: React.FC<{ m: NonNullable<BookingView['map']> }> = ({ m }) => {
  const [mapsOn, setMapsOn] = useState(false);
  useEffect(() => {
    void mapsKey().then((k) => setMapsOn(!!k));
  }, []);
  // without a Maps key there is no map; the driver's place is still a link to Google Maps
  if (!m.onRoad && !mapsOn) return null;
  if (!m.pickup && !m.drop && !m.driver && !m.onRoad) return null;
  return (
    <div className="cab-step manage-live" data-testid="live-map">
      <h3 className="cab-step-title">{m.onRoad ? 'Where your driver is' : 'Your trip on the map'}</h3>
      {m.onRoad && <p className="manage-live-stage">{STAGE[m.stage] || ''} {m.driver ? `Updated ${ago(m.driver.ageSeconds)}.` : 'The driver’s place shows here once they open the trip in the TripGalileo driver app.'}</p>}
      <TripMap pickup={m.pickup} drop={m.drop} driver={m.driver} height={300} label="Map with your pickup, drop and driver" />
      {m.driver && (
        <a className="btn btn-outline btn-sm" href={mapsLink(m.driver)} target="_blank" rel="noopener noreferrer"><Navigation size={14} /> Open the driver’s place in Google Maps</a>
      )}
    </div>
  );
};

const ICON = { cab: <Car size={22} />, tour: <MapIcon size={22} />, stay: <BedDouble size={22} /> };
const WHAT = { cab: 'cab', tour: 'tour', stay: 'stay' };

const Booking: React.FC<{ token: string }> = ({ token }) => {
  const { tenant } = useSite();
  const [v, setV] = useState<BookingView | null>(null);
  const [missing, setMissing] = useState(false);
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [justCancelled, setJustCancelled] = useState(false);
  const load = useCallback(() => cabApi<BookingView>(`/booking/${encodeURIComponent(token)}`).then(setV).catch(() => setMissing(true)), [token]);
  useEffect(() => {
    void load();
  }, [load]);
  // while the cab is on the road, the driver's place is fetched again every 15 seconds
  const live = !!v?.map?.onRoad;
  useEffect(() => {
    if (!live) return;
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') cabApi<BookingView>(`/booking/${encodeURIComponent(token)}`).then(setV).catch(() => undefined);
    }, 15000);
    return () => clearInterval(t);
  }, [live, token]);

  const cancel = async () => {
    setBusy(true);
    setError('');
    try {
      setV(await cabApi<BookingView>(`/booking/${encodeURIComponent(token)}/cancel`, { reason }));
      setJustCancelled(true);
      setAsking(false);
    } catch (err) {
      setError((err as Error).message);
      void load();
    } finally {
      setBusy(false);
    }
  };

  if (missing) return <div className="enquiry-card"><h2 className="enquiry-title">Link not found</h2><p>This booking link is not valid. Check the link in your WhatsApp message.</p></div>;
  if (!v) return <div className="enquiry-card rfq-wait">Loading your booking…</div>;
  const phone = tenant.contactPhone || '';
  return (
    <div className="enquiry-card" data-testid="booking">
      {justCancelled && (
        <div className="enquiry-success" role="status">
          <CheckCircle2 size={44} className="enquiry-success-icon" />
          <h3>Your {WHAT[v.kind]} is cancelled</h3>
          <p>Free of charge: nothing was paid, so there is nothing to refund. We have told the partner and sent you a WhatsApp.</p>
        </div>
      )}
      <div className="manage-head">
        <span className="cart-icon">{ICON[v.kind]}</span>
        <div>
          <h2 className="enquiry-title">{v.title}</h2>
          <div className="rfq-quote-meta">Booking {v.ref} · {v.name}</div>
        </div>
        <span className={`manage-status${v.cancelled ? ' is-off' : ''}`} data-testid="booking-status">{v.status}</span>
      </div>
      <ul className="manage-lines">
        {v.lines.map((l) => <li key={l}>{l}</li>)}
      </ul>
      {v.map && !v.cancelled && <LiveMap m={v.map} />}
      <div className="cart-total"><span>{v.cancelled ? 'Price (not charged)' : 'Price, GST included · pay later'}</span><b>{v.total}</b></div>
      <a className="btn btn-outline btn-sm manage-voucher" href={marketplaceUrl(`/cab-api/booking/${encodeURIComponent(token)}/voucher.pdf`)} download data-testid="voucher">
        <Download size={15} /> {v.kind === 'stay' ? 'Download hotel voucher (PDF)' : 'Download voucher (PDF)'}
      </a>

      <div className="cab-step manage-cancel">
        <h3 className="cab-step-title">Cancellation</h3>
        <p className="cart-cancel">{v.cancel.policy}{v.cancelled ? '' : `: until ${v.cancel.until}`}.</p>
        {v.cancel.can && !asking && (
          <button type="button" className="btn btn-outline" onClick={() => setAsking(true)} data-testid="cancel-open">
            <XCircle size={16} /> Cancel this {WHAT[v.kind]}
          </button>
        )}
        {v.cancel.can && asking && (
          <div className="manage-confirm">
            <p><b>Cancel {v.ref}?</b> It is free of charge. The {v.kind === 'stay' ? 'rooms are given back' : 'partner is told'} at once; this cannot be undone.</p>
            <div className="form-group">
              <label className="form-label" htmlFor="cancel-reason">Why are you cancelling? (optional)</label>
              <input id="cancel-reason" className="form-control" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="e.g. Plans changed" />
            </div>
            <div className="manage-btns">
              <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void cancel()} data-testid="cancel-confirm">{busy ? 'Cancelling…' : 'Yes, cancel it'}</button>
              <button type="button" className="btn btn-link" disabled={busy} onClick={() => setAsking(false)}>Keep my booking</button>
            </div>
          </div>
        )}
        {!v.cancel.can && v.cancel.why && !justCancelled && <p className="cab-note" data-testid="cancel-why">{v.cancel.why}</p>}
        {!v.cancel.can && !v.cancelled && phone && (
          <a className="btn btn-outline btn-sm" href={`tel:${phone.replace(/[^\d+]/g, '')}`}><Phone size={14} /> Call {tenant.agencyName}</a>
        )}
        {error && <div className="form-error" role="alert">{error}</div>}
      </div>
    </div>
  );
};

export const ManageBookingPage: React.FC<{ token: string }> = ({ token }) => {
  const { tenant } = useSite();
  usePageTitle(`Your booking | ${tenant.agencyName}`, 'See your booking and cancel it while that is free.');
  return (
    <>
      <PageHero title="Your booking" subtitle="Where your booking stands, and its cancellation policy." crumbs={[{ label: 'Home', to: '/' }, { label: 'Your booking' }]} />
      <div className="site-content-white">
        <section className="section-wrapper">
          <div className="container cab-wrap"><Booking token={token} /></div>
        </section>
      </div>
    </>
  );
};
