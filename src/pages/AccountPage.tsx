import React, { useEffect, useState } from 'react';
import { Briefcase, Plane, Hotel, User, LogOut, FileText, Map, Ticket, CalendarDays, Users, CalendarX, Lock } from 'lucide-react';
import { PageHero } from '../components/site/PageHero';
import { useSite } from '../context/SiteContext';
import { usePageTitle, navigate } from '../router';
import { clientAuth, clientDisplayName, Booking, Client } from '../services/clientAuth';
import { img } from '../data/images';

type Cat = 'package' | 'flight' | 'hotel';
const CATS: Array<{ key: Cat; label: string; icon: React.ReactNode; idLabel: string }> = [
  { key: 'package', label: 'Holiday packages', icon: <Briefcase size={16} />, idLabel: 'Query ID' },
  { key: 'flight', label: 'Flights', icon: <Plane size={16} />, idLabel: 'Booking ID' },
  { key: 'hotel', label: 'Hotels', icon: <Hotel size={16} />, idLabel: 'Voucher No.' }
];

const DOC_URL = import.meta.env.VITE_CLIENT_DOCUMENT_URL || '/api/client-document.php';

function docLink(type: string, id: unknown) {
  const raw = `${type}|${id}`;
  const token = btoa(unescape(encodeURIComponent(raw))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  return `${DOC_URL}?doc=${encodeURIComponent(token)}`;
}

const money = (n: number, cur = 'INR') =>
  cur === 'INR' ? `₹${Math.round(n).toLocaleString('en-IN')}` : `${cur} ${Math.round(n).toLocaleString('en-US')}`;

const fmtDate = (v: unknown) => {
  const s = String(v || '');
  const d = new Date(s.length <= 10 ? s + 'T00:00:00' : s);
  return Number.isNaN(d.getTime()) ? s : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

const BookingCard: React.FC<{ b: Booking; cat: Cat }> = ({ b, cat }) => {
  const route = [b.from_destination, b.to_destination].filter(Boolean).join(' → ');
  const dest = String(b.destination || route || 'Travel booking');
  const pax = [
    Number(b.adults) > 0 ? `${b.adults} Adult` : '',
    Number(b.children) > 0 ? `${b.children} Child` : '',
    Number(b.infants) > 0 ? `${b.infants} Infant` : ''
  ].filter(Boolean).join(', ');
  const total = Number(b.total_amount ?? b.amount) || 0;
  const paid = Number(b.paid_amount) || 0;
  const pending = Number(b.pending_amount) || 0;
  const cur = String(b.currency || 'INR');
  const id = String(b.booking_no || b.booking_ref || b.query_id_display || b.query_code || `#${b.id ?? ''}`);
  const statusRaw = String(b.booking_status || 'pending').toLowerCase();
  const status = String(b.booking_status_label || statusRaw.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()));
  const payment = String(b.payment_status_label || (b.payment_status ? String(b.payment_status).replace(/_/g, ' ') : ''));
  const dates = Array.isArray(b.display_dates)
    ? (b.display_dates as unknown[]).map((d) => (d && typeof d === 'object' ? `${(d as { label?: string }).label ? (d as { label: string }).label + ': ' : ''}${(d as { display?: string }).display || fmtDate((d as { date?: string }).date)}` : String(d))).join(' · ')
    : fmtDate(b.travel_date || b.check_in || b.departure_date);

  const actions: Array<{ type: string; id: unknown; label: string }> = Array.isArray(b.actions)
    ? (b.actions as Array<{ type: string; id: unknown; label?: string }>).filter((a) => a && a.type && a.id).map((a) => ({ ...a, label: a.label || 'View document' }))
    : [];
  if (!actions.length && Array.isArray(b.invoices) && (b.invoices as Array<{ id: unknown }>).length) actions.push({ type: 'invoice', id: (b.invoices as Array<{ id: unknown }>)[0].id, label: 'Download invoice' });
  if (!actions.length && b.itinerary && (b.itinerary as { id?: unknown }).id) actions.push({ type: 'itinerary', id: (b.itinerary as { id: unknown }).id, label: 'View itinerary' });

  const iconFor = (t: string) => (t === 'invoice' ? <FileText size={14} /> : t === 'itinerary' ? <Map size={14} /> : t === 'ticket' ? <Ticket size={14} /> : <FileText size={14} />);

  return (
    <article className="booking-history white-card">
      <div className="booking-history-main">
        <div className="booking-history-icon">{CATS.find((c) => c.key === cat)?.icon}</div>
        <div>
          <span className="booking-history-id">{CATS.find((c) => c.key === cat)?.idLabel}: {id}</span>
          <strong>{dest}</strong>
          <div className="booking-history-meta">
            {dates && <span><CalendarDays size={13} /> {dates}</span>}
            {pax && <span><Users size={13} /> {pax}</span>}
            {b.invoice_no ? <span><FileText size={13} /> Invoice: {String(b.invoice_no)}</span> : null}
          </div>
          <div className="booking-history-badges">
            <span className={`status-badge is-${statusRaw}`}>{status}</span>
            {payment && cat !== 'flight' && <span className="status-badge is-payment">{payment}</span>}
          </div>
          {actions.length > 0 && (
            <div className="booking-history-actions">
              {actions.map((a) => (
                <a key={`${a.type}-${a.id}`} href={docLink(a.type, a.id)} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm">
                  {iconFor(a.type)} {a.label}
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="booking-history-price">
        <span>Total</span>
        <strong>{money(total, cur)}</strong>
        {cat !== 'flight' && (
          <>
            <div><span>Paid</span><b className="is-paid">{money(paid, cur)}</b></div>
            <div><span>Pending</span><b className={pending > 0 ? 'is-pending' : ''}>{money(pending, cur)}</b></div>
          </>
        )}
      </div>
    </article>
  );
};

const PROFILE_FIELDS: Array<{ name: string; label: string; type?: string; options?: string[]; wide?: boolean }> = [
  { name: 'title', label: 'Title', options: ['', 'Mr', 'Mrs', 'Ms', 'Miss', 'Dr'] },
  { name: 'first_name', label: 'First name' },
  { name: 'last_name', label: 'Last name' },
  { name: 'gender', label: 'Gender', options: ['', 'Male', 'Female', 'Other'] },
  { name: 'date_of_birth', label: 'Date of birth', type: 'date' },
  { name: 'nationality', label: 'Nationality' },
  { name: 'email', label: 'Email', type: 'email' },
  { name: 'country_code', label: 'Country code' },
  { name: 'mobile', label: 'Mobile', type: 'tel' },
  { name: 'alternate_mobile', label: 'Alternate mobile', type: 'tel' },
  { name: 'alternate_email', label: 'Alternate email', type: 'email' },
  { name: 'passport_number', label: 'Passport number' },
  { name: 'passport_expiry', label: 'Passport expiry', type: 'date' },
  { name: 'passport_issue_country', label: 'Passport issued in' },
  { name: 'address', label: 'Address', wide: true },
  { name: 'city', label: 'City' },
  { name: 'state', label: 'State' },
  { name: 'country', label: 'Country' },
  { name: 'pincode', label: 'PIN code' }
];

function profileValues(c: Client): Record<string, string> {
  const name = String(c.name || c.display_name || '').trim();
  let first = String(c.first_name || '').trim();
  let last = String(c.last_name || '').trim();
  if (!first && name) {
    const parts = name.split(/\s+/);
    first = parts.shift() || '';
    last = last || parts.join(' ');
  }
  const v: Record<string, string> = {};
  PROFILE_FIELDS.forEach((f) => (v[f.name] = String(c[f.name] ?? '')));
  v.first_name = first;
  v.last_name = last;
  v.country_code = v.country_code || '+91';
  return v;
}

export const AccountPage: React.FC<{ tab?: 'bookings' | 'profile' }> = ({ tab = 'bookings' }) => {
  const { tenant, client, clientReady, openSignIn, signOut, setClient } = useSite();
  usePageTitle(`My Account | ${tenant.agencyName}`);
  const [cat, setCat] = useState<Cat>('package');
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);

  // Fresh profile when signed in
  useEffect(() => {
    if (!client) return;
    clientAuth.profile().then((r) => {
      if (r.status === 'success' && r.client) {
        setClient(r.client);
        setForm(profileValues(r.client));
      } else setForm(profileValues(client));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client?.id]);

  useEffect(() => {
    if (!client || tab !== 'bookings') return;
    setBookings(null);
    clientAuth.bookings(cat).then((r) => setBookings(r.status === 'success' ? r.bookings || [] : []));
  }, [client?.id, cat, tab]);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    const r = await clientAuth.updateProfile(form);
    setSaving(false);
    if (r.status === 'success') {
      if (r.client) {
        setClient(r.client);
        setForm(profileValues(r.client));
      }
      setMsg({ kind: 'success', text: r.message || 'Profile updated.' });
    } else setMsg({ kind: 'error', text: r.message || 'Unable to update profile.' });
  };

  const hero = (
    <PageHero
      title={client ? `Hi, ${clientDisplayName(client).split(' ')[0]}` : 'My account'}
      subtitle={client ? 'Your bookings, documents and travel profile in one place.' : 'Sign in to see your bookings, invoices and vouchers.'}
      image={img('planning', 1800)}
      crumbs={[{ label: 'Home', to: '/' }, { label: 'My account' }]}
    />
  );

  if (!clientReady) {
    return (
      <div className="page-loading">
        <div className="spinner" aria-hidden />
        <p>Loading your account…</p>
      </div>
    );
  }

  if (!client) {
    return (
      <>
        {hero}
        <div className="site-content-white">
          <section className="section-wrapper">
            <div className="container account-locked">
              <Lock size={32} />
              <h2>Please sign in</h2>
              <p>Use your mobile number (OTP) or email to see your trips, payments and documents.</p>
              <button type="button" className="btn btn-primary" onClick={() => openSignIn()}>Sign in</button>
            </div>
          </section>
        </div>
      </>
    );
  }

  return (
    <>
      {hero}
      <div className="site-content-white">
        <section className="section-wrapper" style={{ paddingTop: 40 }}>
          <div className="container account-layout">
            <aside className="account-nav white-card">
              <div className="account-user">
                <span className="account-avatar">{clientDisplayName(client).charAt(0).toUpperCase()}</span>
                <div>
                  <strong>{clientDisplayName(client)}</strong>
                  <span>{String(client.email || client.mobile || '')}</span>
                </div>
              </div>
              <button type="button" className={tab === 'bookings' ? 'is-active' : ''} onClick={() => navigate('/account')}><Briefcase size={16} /> My bookings</button>
              <button type="button" className={tab === 'profile' ? 'is-active' : ''} onClick={() => navigate('/account/profile')}><User size={16} /> Profile & passport</button>
              <button type="button" onClick={async () => { await signOut(); navigate('/'); }}><LogOut size={16} /> Sign out</button>
            </aside>

            <div className="account-main">
              {tab === 'bookings' ? (
                <>
                  <div className="pill-tabs" role="tablist" aria-label="Booking type" style={{ marginBottom: 20 }}>
                    {CATS.map((c) => (
                      <button key={c.key} type="button" role="tab" aria-selected={cat === c.key} className={`pill-tab ${cat === c.key ? 'is-active' : ''}`} onClick={() => setCat(c.key)}>
                        {c.icon} {c.label}
                      </button>
                    ))}
                  </div>
                  {bookings === null ? (
                    <p className="detail-muted">Loading bookings…</p>
                  ) : bookings.length === 0 ? (
                    <div className="empty-state">
                      <CalendarX size={32} style={{ color: 'var(--text-muted)', margin: '0 auto 10px' }} />
                      <h3>No {CATS.find((c) => c.key === cat)?.label.toLowerCase()} yet</h3>
                      <p>Your bookings appear here once our team links them to your account.</p>
                    </div>
                  ) : (
                    <div className="booking-history-list">{bookings.map((b, i) => <BookingCard key={String(b.id ?? i)} b={b} cat={cat} />)}</div>
                  )}
                </>
              ) : (
                <form className="enquiry-card" onSubmit={saveProfile}>
                  <h3 className="enquiry-title">Profile & passport details</h3>
                  <p className="enquiry-subtitle">Saved details are used for bookings, tickets and visas.</p>
                  <div className="profile-grid">
                    {PROFILE_FIELDS.map((f) => (
                      <div key={f.name} className={`form-group ${f.wide ? 'is-wide' : ''}`}>
                        <label className="form-label" htmlFor={`pf-${f.name}`}>{f.label}</label>
                        {f.options ? (
                          <select id={`pf-${f.name}`} className="form-control" value={form[f.name] || ''} onChange={(e) => setForm({ ...form, [f.name]: e.target.value })}>
                            {f.options.map((o) => <option key={o} value={o}>{o || 'Select…'}</option>)}
                          </select>
                        ) : (
                          <input id={`pf-${f.name}`} type={f.type || 'text'} className="form-control" value={form[f.name] || ''} onChange={(e) => setForm({ ...form, [f.name]: e.target.value })} />
                        )}
                      </div>
                    ))}
                  </div>
                  {msg && <div className={msg.kind === 'error' ? 'form-error' : 'form-success'}>{msg.text}</div>}
                  <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save profile'}</button>
                </form>
              )}
            </div>
          </div>
        </section>
      </div>
    </>
  );
};
