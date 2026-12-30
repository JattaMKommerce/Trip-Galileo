import React, { useEffect, useState } from 'react';
import { Briefcase, Plane, Hotel, User, LogOut, FileText, Map, Ticket, CalendarDays, Users, CalendarX, Lock, Mail, MapPin, ShieldCheck, Check, ArrowRight, Upload, X, MessageCircle, Car, PawPrint } from 'lucide-react';
import { MyPets } from '../components/pets/MyPets';
import { useSite } from '../context/SiteContext';
import { usePageTitle, navigate, useRoute } from '../router';
import { clientAuth, clientDisplayName, Booking, Client, Quotation, BillingSchedule } from '../services/clientAuth';
import { generateWhatsAppLink } from '../utils/whatsapp';

import { apiUrl, IS_APP } from '../services/apiBase';
import { TripCard, useMyTrips, isUpcoming, type MyBooking } from '../components/account/MyTrips';
type Cat = 'all' | 'package' | 'flight' | 'hotel';
const CATS: Array<{ key: Cat; label: string; icon: React.ReactNode; idLabel: string }> = [
  { key: 'all', label: 'All bookings', icon: <Briefcase size={16} />, idLabel: 'Booking Ref' },
  { key: 'package', label: 'Holiday packages', icon: <Briefcase size={16} />, idLabel: 'Query ID' },
  { key: 'flight', label: 'Flights', icon: <Plane size={16} />, idLabel: 'Booking ID' },
  { key: 'hotel', label: 'Hotels', icon: <Hotel size={16} />, idLabel: 'Voucher No.' }
];

const DOC_URL = import.meta.env.VITE_CLIENT_DOCUMENT_URL || apiUrl('/api/client-document.php');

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

function readAvatarFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const raw = String(reader.result || '');
      const imgEl = new Image();
      imgEl.onload = () => {
        const maxSide = 320;
        const scale = Math.min(1, maxSide / Math.max(imgEl.width || 1, imgEl.height || 1));
        const w = Math.max(1, Math.round(imgEl.width * scale));
        const h = Math.max(1, Math.round(imgEl.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(raw);
        ctx.drawImage(imgEl, 0, 0, w, h);
        try {
          resolve(canvas.toDataURL('image/jpeg', 0.85));
        } catch {
          resolve(raw);
        }
      };
      imgEl.onerror = () => resolve(raw);
      imgEl.src = raw;
    };
    reader.readAsDataURL(file);
  });
}

const BookingCard: React.FC<{
  b: Booking;
  cat: Cat;
  /** WhatsApp link with a prepared message, e.g. to approve a quotation */
  waLink: (text: string) => string;
}> = ({ b, cat, waLink }) => {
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
            {b.from_destination ? <span><MapPin size={13} /> From: {String(b.from_destination)}</span> : null}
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
          {Array.isArray(b.quotations) && (b.quotations as Quotation[]).length > 0 && (
            <div className="booking-history-actions" style={{ marginTop: 8 }}>
              {(b.quotations as Quotation[]).map((qt) =>
                qt.client_action_status === 'approved' || qt.status === 'confirmed' ? (
                  <span key={`qt-${qt.id}`} className="status-badge is-confirmed"><Check size={13} /> Quotation {qt.quotation_no} approved</span>
                ) : (
                  <a
                    key={`qt-${qt.id}`}
                    href={waLink(`Hi! About my quotation ${qt.quotation_no} (${dest}): `)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-outline btn-sm"
                  >
                    <MessageCircle size={14} /> Quotation {qt.quotation_no}: approve or ask for changes on WhatsApp
                  </a>
                )
              )}
            </div>
          )}
          {Array.isArray(b.billing_schedules) && (b.billing_schedules as BillingSchedule[]).length > 0 && (
            <div className="booking-history-meta" style={{ marginTop: 8 }}>
              {(b.billing_schedules as BillingSchedule[]).map((bs) => (
                <span key={`bs-${bs.id}`}>
                  {bs.payment_title}: {money(Number(bs.amount) || 0, cur)} ({bs.status}{bs.due_date ? `, due ${fmtDate(bs.due_date)}` : ''})
                </span>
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

export const AccountPage: React.FC<{ tab?: 'bookings' | 'profile' | 'pets' }> = ({ tab = 'bookings' }) => {
  const { tenant, client, clientReady, openSignIn, signOut, setClient } = useSite();
  const { query } = useRoute();
  const isOnboarding = query.get('complete') === '1';
  usePageTitle(`My Account | ${tenant.agencyName}`);
  const [cat, setCat] = useState<Cat>('all');
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [savedSnapshot, setSavedSnapshot] = useState<Record<string, string>>({});
  const [avatarUrl, setAvatarUrl] = useState<string>('');
  const [avatarDrag, setAvatarDrag] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);
  // opened from an old quotation link (…/account#qtoken=…): the CRM can't take online approvals yet
  const [quoteLinkNotice, setQuoteLinkNotice] = useState(false);
  const waLink = (text: string) => generateWhatsAppLink(tenant.whatsappNumber, text);


  useEffect(() => {
    const check = () => {
      if (!/qtoken=/i.test(window.location.hash || '')) return;
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
      setQuoteLinkNotice(true);
    };
    check();
    window.addEventListener('hashchange', check);
    return () => window.removeEventListener('hashchange', check);
  }, []);

  // Fresh profile when signed in
  useEffect(() => {
    if (!client) return;
    const key = `tg_avatar_${client.id || client.email || client.mobile || 'guest'}`;
    const stored = typeof window !== 'undefined' ? window.localStorage.getItem(key) || '' : '';
    setAvatarUrl(stored || String((client as Record<string, unknown>).avatar || ''));
    clientAuth.profile().then((r) => {
      if (r.status === 'success' && r.client) {
        setClient(r.client);
        const vals = profileValues(r.client);
        setForm(vals);
        setSavedSnapshot(vals);
      } else {
        const vals = profileValues(client);
        setForm(vals);
        setSavedSnapshot(vals);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client?.id]);

  const handleAvatarFiles = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    if (file.type && !file.type.startsWith('image/')) {
      setMsg({ kind: 'error', text: 'Please select an image file.' });
      return;
    }
    try {
      const dataUrl = await readAvatarFile(file);
      setAvatarUrl(dataUrl);
      if (client && typeof window !== 'undefined') {
        const key = `tg_avatar_${client.id || client.email || client.mobile || 'guest'}`;
        window.localStorage.setItem(key, dataUrl);
      }
      setMsg({ kind: 'success', text: 'Profile picture updated.' });
    } catch {
      setMsg({ kind: 'error', text: 'Unable to load that image. Please try another file.' });
    }
  };

  const removeAvatar = () => {
    setAvatarUrl('');
    if (client && typeof window !== 'undefined') {
      const key = `tg_avatar_${client.id || client.email || client.mobile || 'guest'}`;
      window.localStorage.removeItem(key);
    }
  };

  useEffect(() => {
    if (!client || tab !== 'bookings') return;
    setBookings(null);
    clientAuth.bookings(cat).then((r) => setBookings(r.status === 'success' ? r.bookings || [] : []));
  }, [client?.id, cat, tab]);
  // the bookings made on the website (hotels, flights, stays, holiday price locks, cabs), with photos and details
  const { trips } = useMyTrips(client && tab === 'bookings' ? client.id ?? client.email : null);
  const tripsHere = (trips || []).filter((b: MyBooking) => cat === 'all' || (cat === 'hotel' ? b.kind === 'hotel' || b.kind === 'stay' : cat === 'flight' ? b.kind === 'flight' : b.kind === 'holiday'));
  const upcoming = tripsHere.filter(isUpcoming);
  const past = tripsHere.filter((b) => !isUpcoming(b));
  // the CRM's list, without the website bookings already shown above
  const shownRefs = new Set((trips || []).map((b) => b.ref.toUpperCase()));
  const crmList = (bookings || []).filter((b) => !shownRefs.has(String(b.booking_ref || b.query_code || b.query_id_display || '').toUpperCase()));

  // back to the page the customer signed up from (set when sign-in finished), else their account
  const finishOnboarding = () => {
    let to = '/account';
    try {
      to = sessionStorage.getItem('tg-after-profile') || '/account';
      sessionStorage.removeItem('tg-after-profile');
    } catch { /* private mode */ }
    navigate(to.startsWith('/') && !to.startsWith('//') ? to : '/account');
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    const r = await clientAuth.updateProfile(form);
    setSaving(false);
    if (r.status === 'success') {
      if (r.client) {
        setClient(r.client);
        const vals = profileValues(r.client);
        setForm(vals);
        setSavedSnapshot(vals);
      } else {
        setSavedSnapshot(form);
      }
      setMsg({ kind: 'success', text: r.message || 'Profile updated.' });
      if (isOnboarding) finishOnboarding();
    } else setMsg({ kind: 'error', text: r.message || 'Unable to update profile.' });
  };

  const isDirty = PROFILE_FIELDS.some((f) => (form[f.name] || '') !== (savedSnapshot[f.name] || ''));

  const hero = (
    <div className="account-banner">
      <div className="container account-banner-inner">
        <span className="account-eyebrow">Customer Portal</span>
        <h1>{tab === 'profile' ? 'Your Travel Profile' : (client ? `Hi, ${clientDisplayName(client).split(' ')[0]}` : 'My Account')}</h1>
        <p>{tab === 'profile' ? 'Manage your personal information, contact details and travel documents.' : 'Your bookings, payments, documents and travel profile in one place.'}</p>
      </div>
    </div>
  );

  const quoteNotice = quoteLinkNotice ? (
    <div className="quote-notice-backdrop" role="dialog" aria-modal="true" aria-labelledby="quote-notice-title">
      <div className="white-card quote-notice">
        <h3 id="quote-notice-title">Your quotation</h3>
        <p>To approve your quotation or ask for changes, message your travel advisor on WhatsApp. They will confirm your booking.</p>
        <div className="quote-notice-actions">
          <a href={waLink('Hi! I would like to talk about my quotation.')} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp">
            <MessageCircle size={16} /> Message us on WhatsApp
          </a>
          <button type="button" className="btn btn-outline" onClick={() => setQuoteLinkNotice(false)}>Close</button>
        </div>
      </div>
    </div>
  ) : null;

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
        {quoteNotice}
        {hero}
        <div className="site-content-white">
          <section className="section-wrapper">
            <div className="container account-locked">
              <Lock size={32} />
              <h2>Please sign in</h2>
              <p>Use your mobile number (OTP) or email to see your trips, payments and documents.</p>
              <button type="button" className="btn btn-primary" onClick={() => openSignIn()}>Sign in</button>
              {/* in the app only: drivers of TripGalileo's cab partners open the driver app (TripGalileo_Platform /driver) */}
              {IS_APP && <p className="account-driver"><a href="/driver/login"><Car size={15} /> Driving for a TripGalileo cab partner? Driver sign in</a></p>}
            </div>
          </section>
        </div>
      </>
    );
  }

  return (
    <>
      {quoteNotice}
      {hero}
      <div className="account-shell">
        <div className="container account-layout">
          <div className="account-sidebar">
            <aside className="account-nav white-card">
              <div className="account-cover" />
              <div className="account-user">
                <span className="account-avatar">
                  {avatarUrl ? (
                    <img src={avatarUrl} alt={clientDisplayName(client)} className="account-avatar-img" />
                  ) : (
                    clientDisplayName(client).charAt(0).toUpperCase()
                  )}
                </span>
                <strong>{clientDisplayName(client)}</strong>
                <span>{String(client.email || client.mobile || '')}</span>
              </div>
              <button type="button" className={tab === 'bookings' ? 'is-active' : ''} onClick={() => navigate('/account')}><Briefcase size={16} /> My Bookings</button>
              <button type="button" className={tab === 'pets' ? 'is-active' : ''} onClick={() => navigate('/account/pets')}><PawPrint size={16} /> My Pets</button>
              <button type="button" className={tab === 'profile' ? 'is-active' : ''} onClick={() => navigate('/account/profile')}><User size={16} /> Profile &amp; Passport</button>
              {IS_APP && <button type="button" onClick={() => { window.location.href = '/driver'; }}><Car size={16} /> Driver app</button>}
              <button type="button" onClick={async () => { await signOut(); }}><LogOut size={16} /> Sign Out</button>
            </aside>

            <div className="account-promo">
              <Plane size={20} style={{ color: '#28253D' }} />
              <h4>Plan Your Next Journey</h4>
              <p>Explore new destinations, deals and curated holiday experiences.</p>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('/packages')}>
                Explore Tours <ArrowRight size={14} />
              </button>
            </div>
          </div>

          <div className="account-main-card">
            {tab === 'pets' ? <MyPets /> : tab === 'bookings' ? (
              <>
                <div className="account-card-head">
                  <div className="account-card-title-wrap">
                    <div className="account-card-icon"><Briefcase size={20} /></div>
                    <div>
                      <h3 className="enquiry-title" style={{ margin: 0 }}>My Bookings</h3>
                      <p className="enquiry-subtitle" style={{ margin: 0 }}>Track your trips and payments, and download invoices and vouchers.</p>
                    </div>
                  </div>
                </div>
                <div className="pill-tabs" role="tablist" aria-label="Booking type" style={{ marginBottom: 20 }}>
                  {CATS.map((c) => (
                    <button key={c.key} type="button" role="tab" aria-selected={cat === c.key} className={`pill-tab ${cat === c.key ? 'is-active' : ''}`} onClick={() => setCat(c.key)}>
                      {c.icon} {c.label}
                    </button>
                  ))}
                </div>
                {bookings === null || trips === null ? (
                  <div className="trip-list" aria-busy="true"><div className="trip-skel" /><div className="trip-skel" /></div>
                ) : crmList.length === 0 && tripsHere.length === 0 ? (
                  <div className="empty-state" data-testid="bookings-empty">
                    <CalendarX size={32} style={{ color: 'var(--text-muted)', margin: '0 auto 10px' }} />
                    <h3>No {CATS.find((c) => c.key === cat)?.label.toLowerCase().replace('all ', '')} yet</h3>
                    <p>Hotels, flights and holidays you book while signed in show here straight away. Trips booked with our team appear once they are linked to your account.</p>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate(cat === 'flight' ? '/flights' : cat === 'hotel' ? '/hotels' : '/packages')}>
                      {cat === 'flight' ? 'Search flights' : cat === 'hotel' ? 'Find a hotel' : 'Explore holidays'} <ArrowRight size={14} />
                    </button>
                  </div>
                ) : (
                  <>
                    {upcoming.length > 0 && (
                      <section className="trip-group" data-testid="trips-upcoming">
                        <h4 className="trip-group-head">Upcoming <span>{upcoming.length}</span></h4>
                        <div className="trip-list">{upcoming.map((b) => <TripCard key={b.ref} b={b} waLink={waLink} />)}</div>
                      </section>
                    )}
                    {crmList.length > 0 && (
                      <section className="trip-group">
                        {tripsHere.length > 0 && <h4 className="trip-group-head">With our team <span>{crmList.length}</span></h4>}
                        <div className="booking-history-list">{crmList.map((b, i) => <BookingCard key={String(b.id ?? i)} b={b} cat={cat} waLink={waLink} />)}</div>
                      </section>
                    )}
                    {past.length > 0 && (
                      <section className="trip-group" data-testid="trips-past">
                        <h4 className="trip-group-head">Past and cancelled <span>{past.length}</span></h4>
                        <div className="trip-list">{past.map((b) => <TripCard key={b.ref} b={b} waLink={waLink} />)}</div>
                      </section>
                    )}
                  </>
                )}
              </>
            ) : (
              <form onSubmit={saveProfile}>
                <div className="account-card-head">
                  <div className="account-card-title-wrap">
                    <div className="account-card-icon"><User size={20} /></div>
                    <div>
                      <h3 className="enquiry-title" style={{ margin: 0 }}>Profile &amp; Passport Details</h3>
                      <p className="enquiry-subtitle" style={{ margin: 0 }}>Keep your information up to date for seamless bookings, tickets and visa services.</p>
                    </div>
                  </div>
                  <div className="account-status-pills">
                    {!isDirty && <span className="status-pill-saved">✓ Saved</span>}
                    {isDirty && <span className="status-pill-unsaved">● Unsaved changes</span>}
                  </div>
                </div>

                {isOnboarding && (
                  <div className="form-success account-welcome">
                    <span>Welcome! Add your travel details below and tap <strong>Save Changes</strong>. They fill in your bookings for you.</span>
                    <button type="button" className="account-skip" onClick={finishOnboarding}>Skip for now</button>
                  </div>
                )}

                <div className="profile-section-box">
                  <div className="profile-section-head"><User size={15} /> Personal Information</div>
                  <div className="profile-section-body">
                    <div
                      className={`avatar-dropzone ${avatarDrag ? 'is-drag' : ''}`}
                      onDragOver={(e) => { e.preventDefault(); setAvatarDrag(true); }}
                      onDragLeave={() => setAvatarDrag(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setAvatarDrag(false);
                        handleAvatarFiles(e.dataTransfer.files);
                      }}
                    >
                      <label className="avatar-dropzone-label">
                        <input
                          type="file"
                          accept="image/*"
                          style={{ display: 'none' }}
                          onChange={(e) => {
                            handleAvatarFiles(e.target.files);
                            e.target.value = '';
                          }}
                        />
                        <span className="avatar-drop-thumb">
                          {avatarUrl ? <img src={avatarUrl} alt="Profile" /> : <Upload size={16} />}
                        </span>
                        <span className="avatar-drop-text">
                          <strong>Profile Picture</strong>
                          <span>Drag &amp; drop or click to upload (any image, any size)</span>
                        </span>
                      </label>
                      {avatarUrl && (
                        <button type="button" className="avatar-remove-btn" onClick={removeAvatar} title="Remove photo" aria-label="Remove photo">
                          <X size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="profile-section-body profile-grid" style={{ paddingTop: 0 }}>
                    {(['title', 'first_name', 'last_name', 'gender', 'date_of_birth', 'nationality'] as const).map((name) => {
                      const f = PROFILE_FIELDS.find((x) => x.name === name)!;
                      return (
                        <div key={f.name} className="form-group">
                          <label className="form-label" htmlFor={`pf-${f.name}`}>{f.label}</label>
                          {f.options ? (
                            <select id={`pf-${f.name}`} className="form-control" value={form[f.name] || ''} onChange={(e) => setForm({ ...form, [f.name]: e.target.value })}>
                              {f.options.map((o) => <option key={o} value={o}>{o || 'Select…'}</option>)}
                            </select>
                          ) : (
                            <input id={`pf-${f.name}`} type={f.type || 'text'} className="form-control" value={form[f.name] || ''} onChange={(e) => setForm({ ...form, [f.name]: e.target.value })} />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="profile-split-grid">
                  <div className="profile-section-box">
                    <div className="profile-section-head"><Mail size={15} /> Contact Information</div>
                    <div className="profile-section-body">
                      <div className="form-group">
                        <label className="form-label" htmlFor="pf-email">Email</label>
                        <input id="pf-email" type="email" className="form-control" value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '90px 1fr', gap: 10 }}>
                        <div className="form-group">
                          <label className="form-label" htmlFor="pf-country_code">Code</label>
                          <input id="pf-country_code" className="form-control" value={form.country_code || ''} onChange={(e) => setForm({ ...form, country_code: e.target.value })} />
                        </div>
                        <div className="form-group">
                          <label className="form-label" htmlFor="pf-mobile">Mobile</label>
                          <input id="pf-mobile" type="tel" className="form-control" value={form.mobile || ''} onChange={(e) => setForm({ ...form, mobile: e.target.value })} />
                        </div>
                      </div>
                      <div className="form-group">
                        <label className="form-label" htmlFor="pf-alternate_mobile">Alternate Mobile</label>
                        <input id="pf-alternate_mobile" type="tel" className="form-control" value={form.alternate_mobile || ''} onChange={(e) => setForm({ ...form, alternate_mobile: e.target.value })} placeholder="Enter alternate mobile" />
                      </div>
                    </div>
                  </div>

                  <div className="profile-section-box">
                    <div className="profile-section-head"><ShieldCheck size={15} /> Passport Details</div>
                    <div className="profile-section-body">
                      <div className="form-group">
                        <label className="form-label" htmlFor="pf-passport_number">Passport Number</label>
                        <input id="pf-passport_number" className="form-control" value={form.passport_number || ''} onChange={(e) => setForm({ ...form, passport_number: e.target.value })} placeholder="Enter passport number" />
                      </div>
                      <div className="form-group">
                        <label className="form-label" htmlFor="pf-passport_issue_country">Passport Issued In</label>
                        <input id="pf-passport_issue_country" className="form-control" value={form.passport_issue_country || ''} onChange={(e) => setForm({ ...form, passport_issue_country: e.target.value })} placeholder="Enter country of issue" />
                      </div>
                      <div className="form-group">
                        <label className="form-label" htmlFor="pf-passport_expiry">Passport Expiry</label>
                        <input id="pf-passport_expiry" type="date" className="form-control" value={form.passport_expiry || ''} onChange={(e) => setForm({ ...form, passport_expiry: e.target.value })} />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="profile-section-box">
                  <div className="profile-section-head"><MapPin size={15} /> Address Information</div>
                  <div className="profile-section-body">
                    <div className="form-group">
                      <label className="form-label" htmlFor="pf-address">Address</label>
                      <input id="pf-address" className="form-control" value={form.address || ''} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Enter your current address" />
                    </div>
                    <div className="profile-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
                      {(['city', 'state', 'country', 'pincode'] as const).map((name) => {
                        const f = PROFILE_FIELDS.find((x) => x.name === name)!;
                        return (
                          <div key={f.name} className="form-group">
                            <label className="form-label" htmlFor={`pf-${f.name}`}>{f.label}</label>
                            <input id={`pf-${f.name}`} className="form-control" value={form[f.name] || ''} onChange={(e) => setForm({ ...form, [f.name]: e.target.value })} />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {msg && <div className={msg.kind === 'error' ? 'form-error' : 'form-success'}>{msg.text}</div>}
                <div className="profile-actions-bar">
                  <button type="button" className="btn btn-outline" disabled={!isDirty || saving} onClick={() => { setForm(savedSnapshot); setMsg(null); }}>Cancel</button>
                  <button type="submit" className="btn btn-primary" disabled={saving}><Check size={15} /> {saving ? 'Saving…' : 'Save Changes'}</button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </>
  );
};
