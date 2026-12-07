import React, { useEffect, useMemo, useState } from 'react';
import { Briefcase, Plane, BedDouble, Palmtree, CalendarDays, Users, FileText, Map, Ticket, MessageCircle, ChevronDown, Luggage, ShieldCheck, Receipt, RotateCw } from 'lucide-react';
import { useSite } from '../context/SiteContext';
import { usePageTitle, navigate } from '../router';
import { clientAuth, Booking, BillingSchedule, Quotation } from '../services/clientAuth';
import { generateWhatsAppLink } from '../utils/whatsapp';
import { apiUrl } from '../services/apiBase';

/**
 * "Trips" in the app: the customer's bookings from the CRM, the way travel apps show them: a card per
 * trip with its status, dates, travellers, what is paid and what is due, and its documents.
 */

type Cat = 'all' | 'package' | 'flight' | 'hotel';
const CATS: Array<{ key: Cat; label: string; icon: React.ElementType }> = [
  { key: 'all', label: 'All', icon: Briefcase },
  { key: 'package', label: 'Holidays', icon: Palmtree },
  { key: 'flight', label: 'Flights', icon: Plane },
  { key: 'hotel', label: 'Hotels', icon: BedDouble }
];

const DOC_URL = import.meta.env.VITE_CLIENT_DOCUMENT_URL || apiUrl('/api/client-document.php');
function docLink(type: string, id: unknown) {
  const token = btoa(unescape(encodeURIComponent(`${type}|${id}`))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  return `${DOC_URL}?doc=${encodeURIComponent(token)}`;
}
const money = (n: number, cur = 'INR') => (cur === 'INR' ? `₹${Math.round(n).toLocaleString('en-IN')}` : `${cur} ${Math.round(n).toLocaleString('en-US')}`);
const toDate = (v: unknown) => {
  const s = String(v || '');
  const d = new Date(s.length <= 10 ? s + 'T00:00:00' : s);
  return Number.isNaN(d.getTime()) ? null : d;
};
const fmt = (v: unknown) => {
  const d = toDate(v);
  return d ? d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : String(v || '');
};

/** a status in four colours: confirmed, in progress, done, cancelled */
function tone(s: string) {
  if (/cancel|reject|refund/.test(s)) return 'is-off';
  if (/complete|travelled|closed|done/.test(s)) return 'is-done';
  if (/confirm|booked|issued|approved/.test(s)) return 'is-ok';
  return 'is-wait';
}

const TripCard: React.FC<{ b: Booking; cat: Cat; wa: (t: string) => string }> = ({ b, cat, wa }) => {
  const [open, setOpen] = useState(false);
  const route = [b.from_destination, b.to_destination].filter(Boolean).join(' → ');
  const title = String(b.destination || route || b.package_name || 'Your trip');
  const pax = [
    Number(b.adults) > 0 ? `${b.adults} adult${Number(b.adults) === 1 ? '' : 's'}` : '',
    Number(b.children) > 0 ? `${b.children} child${Number(b.children) === 1 ? '' : 'ren'}` : '',
    Number(b.infants) > 0 ? `${b.infants} infant${Number(b.infants) === 1 ? '' : 's'}` : ''
  ].filter(Boolean).join(', ');
  const total = Number(b.total_amount ?? b.amount) || 0;
  const paid = Number(b.paid_amount) || 0;
  const due = Number(b.pending_amount) || Math.max(0, total - paid);
  const cur = String(b.currency || 'INR');
  const ref = String(b.booking_no || b.booking_ref || b.query_id_display || b.query_code || `#${b.id ?? ''}`);
  const statusRaw = String(b.booking_status || 'pending').toLowerCase();
  const status = String(b.booking_status_label || statusRaw.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()));
  const dates = Array.isArray(b.display_dates)
    ? (b.display_dates as unknown[]).map((d) => (d && typeof d === 'object' ? (d as { display?: string }).display || fmt((d as { date?: string }).date) : String(d))).filter(Boolean).join(' – ')
    : fmt(b.travel_date || b.check_in || b.departure_date);
  const when = toDate(b.travel_date || b.check_in || b.departure_date);
  const daysTo = when ? Math.ceil((when.getTime() - Date.now()) / 86400000) : null;
  const kind = cat !== 'all' ? cat : String(b.category || b.type || (b.from_destination && b.to_destination && !b.destination ? 'flight' : 'package')).toLowerCase();
  const Icon = (CATS.find((c) => c.key === kind) || CATS[1]).icon;

  const docs: Array<{ type: string; id: unknown; label: string }> = Array.isArray(b.actions)
    ? (b.actions as Array<{ type: string; id: unknown; label?: string }>).filter((a) => a && a.type && a.id).map((a) => ({ ...a, label: a.label || 'Document' }))
    : [];
  if (!docs.length && Array.isArray(b.invoices) && (b.invoices as Array<{ id: unknown }>).length) docs.push({ type: 'invoice', id: (b.invoices as Array<{ id: unknown }>)[0].id, label: 'Invoice' });
  if (b.itinerary && (b.itinerary as { id?: unknown }).id) docs.push({ type: 'itinerary', id: (b.itinerary as { id: unknown }).id, label: 'Itinerary' });
  const docIcon = (t: string) => (t === 'invoice' ? Receipt : t === 'itinerary' ? Map : t === 'ticket' ? Ticket : FileText);
  const schedules = Array.isArray(b.billing_schedules) ? (b.billing_schedules as BillingSchedule[]) : [];
  const quotes = Array.isArray(b.quotations) ? (b.quotations as Quotation[]) : [];

  return (
    <article className="trip">
      <header className="trip-head">
        <span className="trip-ic"><Icon size={20} /></span>
        <div className="trip-title">
          <h3>{title}</h3>
          <span>{ref}</span>
        </div>
        <span className={`trip-status ${tone(statusRaw)}`}>{status}</span>
      </header>

      {daysTo !== null && daysTo >= 0 && daysTo <= 120 && !/cancel/.test(statusRaw) && (
        <div className="trip-countdown"><Luggage size={15} /> {daysTo === 0 ? 'You travel today. Have a wonderful trip!' : daysTo === 1 ? 'You travel tomorrow' : `${daysTo} days to go`}</div>
      )}

      <div className="trip-facts">
        {dates && <span><CalendarDays size={15} /> {dates}</span>}
        {pax && <span><Users size={15} /> {pax}</span>}
      </div>

      {total > 0 && (
        <div className="trip-pay">
          <div className="trip-pay-row">
            <span>{due > 0 ? <><b>{money(due, cur)}</b> due</> : <b>Fully paid</b>}</span>
            <span className="trip-muted">{money(paid, cur)} of {money(total, cur)}</span>
          </div>
          <div className="trip-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((paid / total) * 100)}>
            <i style={{ width: `${Math.min(100, Math.round((paid / total) * 100))}%` }} />
          </div>
        </div>
      )}

      {docs.length > 0 && (
        <div className="trip-docs">
          {docs.map((d) => {
            const DI = docIcon(d.type);
            return <a key={`${d.type}-${d.id}`} href={docLink(d.type, d.id)} target="_blank" rel="noopener noreferrer"><DI size={16} /> {d.label}</a>;
          })}
        </div>
      )}

      {(schedules.length > 0 || quotes.length > 0) && (
        <>
          <button type="button" className="trip-more" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
            {open ? 'Hide details' : 'Payments and quotations'} <ChevronDown size={16} className={open ? 'is-up' : ''} />
          </button>
          {open && (
            <div className="trip-detail">
              {schedules.map((s) => (
                <div key={`s-${s.id}`} className="trip-line">
                  <span>{s.payment_title}{s.due_date ? <em>Due {fmt(s.due_date)}</em> : null}</span>
                  <b className={/paid/i.test(s.status) ? 'is-paid' : ''}>{money(Number(s.amount) || 0, cur)}</b>
                </div>
              ))}
              {quotes.map((q) => (
                <div key={`q-${q.id}`} className="trip-line">
                  <span>Quotation {q.quotation_no}<em>{q.client_action_status === 'approved' || q.status === 'confirmed' ? 'Approved' : 'Waiting for your reply'}</em></span>
                  <b>{money(Number(q.total_amount) || 0, q.currency_code || cur)}</b>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      <a className="trip-help" href={wa(`Hi! About my booking ${ref} (${title}): `)} target="_blank" rel="noopener noreferrer">
        <MessageCircle size={16} /> Message your travel expert
      </a>
    </article>
  );
};

const Skeleton = () => (
  <div className="trip is-skel" aria-hidden="true">
    <div className="sk sk-a" /><div className="sk sk-b" /><div className="sk sk-c" />
  </div>
);

export const AppTrips: React.FC = () => {
  usePageTitle('My trips');
  const { client, clientReady, openSignIn, tenant } = useSite();
  const [cat, setCat] = useState<Cat>('all');
  const [list, setList] = useState<Booking[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [tick, setTick] = useState(0);
  const wa = useMemo(() => (t: string) => generateWhatsAppLink(tenant.whatsappNumber, t), [tenant.whatsappNumber]);

  useEffect(() => {
    if (!client) return;
    let live = true;
    setList(null);
    setFailed(false);
    clientAuth.bookings(cat).then((r) => {
      if (!live) return;
      if (r.status === 'success') setList(r.bookings || []);
      else { setFailed(true); setList([]); }
    });
    return () => { live = false; };
  }, [client, cat, tick]);

  if (!clientReady) return <div className="app-screen"><Skeleton /><Skeleton /></div>;

  if (!client) {
    return (
      <div className="app-screen trips-out">
        <span className="trips-art"><Luggage size={34} /></span>
        <h2>All your trips in one place</h2>
        <ul>
          <li><ShieldCheck size={16} /> Bookings and their status</li>
          <li><Receipt size={16} /> Payments, invoices and receipts</li>
          <li><FileText size={16} /> Vouchers, tickets and itineraries</li>
        </ul>
        <button type="button" className="app-btn is-primary is-block" onClick={() => openSignIn()}>Sign in or create an account</button>
        <button type="button" className="app-btn is-block" onClick={() => navigate('/packages')}>Explore holidays</button>
      </div>
    );
  }

  return (
    <div className="app-screen">
      <div className="seg" role="tablist" aria-label="Kind of booking">
        {CATS.map(({ key, label }) => (
          <button key={key} type="button" role="tab" aria-selected={cat === key} className={cat === key ? 'is-on' : ''} onClick={() => setCat(key)}>{label}</button>
        ))}
      </div>

      {list === null ? (
        <><Skeleton /><Skeleton /></>
      ) : failed ? (
        <div className="app-empty">
          <span className="app-empty-icon"><RotateCw size={28} /></span>
          <h2>Couldn't load your trips</h2>
          <p>Check your connection and try again.</p>
          <button type="button" className="app-btn is-primary" onClick={() => setTick((t) => t + 1)}>Try again</button>
        </div>
      ) : list.length === 0 ? (
        <div className="app-empty">
          <span className="app-empty-icon"><Luggage size={30} /></span>
          <h2>{cat === 'all' ? 'No trips yet' : `No ${CATS.find((c) => c.key === cat)?.label.toLowerCase()} booked yet`}</h2>
          <p>When you book with us, your trip shows up here with its documents and payments.</p>
          <button type="button" className="app-btn is-primary" onClick={() => navigate('/packages')}>Find your next holiday</button>
          <button type="button" className="app-btn" style={{ marginTop: 10 }} onClick={() => navigate('/enquiry')}>Plan a custom trip</button>
        </div>
      ) : (
        <div className="trips">{list.map((b, n) => <TripCard key={String(b.id ?? n)} b={b} cat={cat} wa={wa} />)}</div>
      )}
    </div>
  );
};
