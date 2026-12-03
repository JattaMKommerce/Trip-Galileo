import React, { useEffect, useState } from 'react';
import { Briefcase, Plane, Hotel, User, LogOut, FileText, Map, Ticket, CalendarDays, Users, CalendarX, Lock, Mail, MapPin, ShieldCheck, Check, ArrowRight, Upload, X } from 'lucide-react';
import { useSite } from '../context/SiteContext';
import { usePageTitle, navigate, useRoute } from '../router';
import { clientAuth, clientDisplayName, Booking, Client, Quotation, BillingSchedule, Traveller, QueryDocument } from '../services/clientAuth';

import { apiUrl } from '../services/apiBase';
type Cat = 'all' | 'package' | 'flight' | 'hotel';
const CATS: Array<{ key: Cat; label: string; icon: React.ReactNode; idLabel: string }> = [
  { key: 'all', label: 'All bookings', icon: <Briefcase size={16} />, idLabel: 'Booking Ref' },
  { key: 'package', label: 'Holiday packages', icon: <Briefcase size={16} />, idLabel: 'Query ID' },
  { key: 'flight', label: 'Flights, Rail & Bus', icon: <Plane size={16} />, idLabel: 'Booking ID' },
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
  onReviewQuotation: (qt: Quotation) => void;
  onManageTravellers: (b: Booking) => void;
}> = ({ b, cat, onReviewQuotation, onManageTravellers }) => {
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
              {(b.quotations as Quotation[]).map((qt) => (
                <button key={`qt-${qt.id}`} type="button" className="btn btn-outline btn-sm" onClick={() => onReviewQuotation(qt)}>
                  <FileText size={14} /> {qt.quotation_no}: {qt.client_action_status === 'approved' ? 'Approved' : qt.client_action_status === 'revision_requested' ? 'Revision Requested' : 'Review & Approve'}
                </button>
              ))}
            </div>
          )}
          {cat === 'package' && Number(b.query_id || b.id) > 0 && (
            <div className="booking-history-actions" style={{ marginTop: 8 }}>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => onManageTravellers(b)}>
                <Users size={14} /> Travellers & Documents
              </button>
            </div>
          )}
          {Array.isArray(b.billing_schedules) && (b.billing_schedules as BillingSchedule[]).length > 0 && (
            <div className="booking-history-meta" style={{ marginTop: 8 }}>
              {(b.billing_schedules as BillingSchedule[]).map((bs) => (
                <span key={`bs-${bs.id}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  {bs.payment_title}: {money(Number(bs.amount) || 0, cur)} ({bs.status}{bs.due_date ? `, due ${fmtDate(bs.due_date)}` : ''})
                  {String(bs.status).toLowerCase() !== 'paid' && (
                    <button type="button" className="btn btn-outline btn-sm" style={{ padding: '2px 8px', fontSize: 11 }} onClick={async () => {
                      const r = await clientAuth.confirmSandboxPayment(bs.id);
                      if (r.status === 'success') window.location.reload();
                      else alert(r.message || 'Payment failed');
                    }}>Pay (Sandbox)</button>
                  )}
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

export const AccountPage: React.FC<{ tab?: 'bookings' | 'profile' }> = ({ tab = 'bookings' }) => {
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
  const [activeQuotation, setActiveQuotation] = useState<Quotation | null>(null);
  const [qtToken, setQtToken] = useState<string | null>(null);
  const [qtNote, setQtNote] = useState('');
  const [qtBusy, setQtBusy] = useState(false);
  const [qtMsg, setQtMsg] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);
  const [selfQueryId, setSelfQueryId] = useState<number | null>(null);
  const [selfTitle, setSelfTitle] = useState('');
  const [travellers, setTravellers] = useState<Traveller[]>([]);
  const [docs, setDocs] = useState<QueryDocument[]>([]);
  const [travForm, setTravForm] = useState<{ traveller_name: string; traveller_type: string; age: string; passport_number: string; passport_expiry: string; nationality: string }>({
    traveller_name: '', traveller_type: 'Adult', age: '', passport_number: '', passport_expiry: '', nationality: 'Indian'
  });
  const [docTravId, setDocTravId] = useState<number>(0);
  const [docTitle, setDocTitle] = useState('');
  const [selfBusy, setSelfBusy] = useState(false);
  const [selfMsg, setSelfMsg] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);

  const openTravellersDocs = async (b: Booking) => {
    const qid = Number(b.query_id || b.id || 0);
    if (!qid) return;
    setSelfQueryId(qid);
    setSelfTitle(String(b.destination || b.title || `Booking #${qid}`));
    setSelfMsg(null);
    setSelfBusy(true);
    const [tr, dr] = await Promise.all([clientAuth.travellers(qid), clientAuth.documents(qid)]);
    setSelfBusy(false);
    setTravellers(tr.status === 'success' && tr.travellers ? tr.travellers : []);
    setDocs(dr.status === 'success' && dr.documents ? dr.documents : []);
  };

  const handleAddTraveller = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selfQueryId || !travForm.traveller_name.trim()) return;
    setSelfBusy(true);
    setSelfMsg(null);
    const r = await clientAuth.saveTraveller({ query_id: selfQueryId, ...travForm });
    if (r.status === 'success') {
      setTravForm({ traveller_name: '', traveller_type: 'Adult', age: '', passport_number: '', passport_expiry: '', nationality: 'Indian' });
      const tr = await clientAuth.travellers(selfQueryId);
      setTravellers(tr.status === 'success' && tr.travellers ? tr.travellers : []);
      setSelfMsg({ kind: 'success', text: 'Traveller saved.' });
    } else {
      setSelfMsg({ kind: 'error', text: r.message || 'Unable to save traveller.' });
    }
    setSelfBusy(false);
  };

  const handleDeleteTraveller = async (tid: number) => {
    if (!selfQueryId) return;
    setSelfBusy(true);
    await clientAuth.deleteTraveller(selfQueryId, tid);
    const [tr, dr] = await Promise.all([clientAuth.travellers(selfQueryId), clientAuth.documents(selfQueryId)]);
    setTravellers(tr.status === 'success' && tr.travellers ? tr.travellers : []);
    setDocs(dr.status === 'success' && dr.documents ? dr.documents : []);
    setSelfBusy(false);
  };

  const handleUploadDoc = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !selfQueryId) return;
    if (file.size > 5 * 1024 * 1024) {
      setSelfMsg({ kind: 'error', text: 'File size must not exceed 5 MB.' });
      return;
    }
    setSelfBusy(true);
    setSelfMsg(null);
    const b64 = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.readAsDataURL(file);
    });
    const r = await clientAuth.uploadDocument({
      query_id: selfQueryId,
      traveller_id: docTravId,
      document_title: docTitle.trim() || file.name.replace(/\.[^.]+$/, ''),
      file_name: file.name,
      content_base64: b64
    });
    if (r.status === 'success') {
      setDocTitle('');
      const dr = await clientAuth.documents(selfQueryId);
      setDocs(dr.status === 'success' && dr.documents ? dr.documents : []);
      setSelfMsg({ kind: 'success', text: 'Document uploaded for verification.' });
    } else {
      setSelfMsg({ kind: 'error', text: r.message || 'Upload failed.' });
    }
    setSelfBusy(false);
  };

  const handleDeleteDoc = async (docId: number) => {
    if (!selfQueryId) return;
    setSelfBusy(true);
    const r = await clientAuth.deleteDocument(selfQueryId, docId);
    if (r.status === 'success') {
      const dr = await clientAuth.documents(selfQueryId);
      setDocs(dr.status === 'success' && dr.documents ? dr.documents : []);
    } else {
      setSelfMsg({ kind: 'error', text: r.message || 'Unable to delete document.' });
    }
    setSelfBusy(false);
  };

  const handleDownloadDoc = async (docId: number) => {
    if (!selfQueryId) return;
    const r = await clientAuth.downloadQueryDocument(selfQueryId, docId);
    if (r.status === 'success' && r.content_base64) {
      const a = document.createElement('a');
      a.href = `data:${r.mime || 'application/octet-stream'};base64,${r.content_base64}`;
      a.download = r.filename || `document-${docId}`;
      a.click();
    } else {
      setSelfMsg({ kind: 'error', text: r.message || 'Unable to download document.' });
    }
  };

  useEffect(() => {
    const hash = window.location.hash || '';
    const m = hash.match(/qtoken=([a-f0-9]{32,128})/i);
    if (!m) return;
    const raw = m[1];
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    setQtToken(raw);
    setQtMsg(null);
    clientAuth.quotationTokenView(raw).then((r) => {
      if (r.status === 'success' && r.quotation) {
        setActiveQuotation(r.quotation);
      } else {
        setQtMsg({ kind: 'error', text: r.message || 'Approval link is invalid or expired.' });
      }
    });
  }, []);

  const openPortalQuotation = async (qt: Quotation) => {
    setQtToken(null);
    setQtNote('');
    setQtMsg(null);
    setActiveQuotation(qt);
    const r = await clientAuth.quotation(qt.id);
    if (r.status === 'success' && r.quotation) setActiveQuotation(r.quotation);
  };

  const submitQuotationDecision = async (decision: 'approve' | 'request_revision') => {
    if (!activeQuotation) return;
    if (decision === 'request_revision' && !qtNote.trim()) {
      setQtMsg({ kind: 'error', text: 'Please enter what changes you would like.' });
      return;
    }
    setQtBusy(true);
    setQtMsg(null);
    const r = qtToken
      ? await clientAuth.quotationTokenAction(qtToken, decision, qtNote.trim())
      : await clientAuth.quotationAction(activeQuotation.id, decision, qtNote.trim());
    setQtBusy(false);
    if (r.status === 'success') {
      const nextStatus = decision === 'approve' ? 'approved' : 'revision_requested';
      setActiveQuotation({ ...activeQuotation, client_action_status: nextStatus, client_action_note: qtNote.trim() });
      setQtToken(null);
      setQtMsg({
        kind: 'success',
        text: decision === 'approve'
          ? 'Quotation approved. Our travel advisor has been notified to confirm your booking.'
          : 'Revision request sent to your travel advisor.'
      });
      if (client) {
        clientAuth.bookings(cat).then((br) => {
          if (br.status === 'success') setBookings(br.bookings || []);
        });
      }
    } else {
      setQtMsg({ kind: 'error', text: r.message || 'Unable to submit your response.' });
    }
  };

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
      if (isOnboarding) navigate('/packages');
    } else setMsg({ kind: 'error', text: r.message || 'Unable to update profile.' });
  };

  const isDirty = PROFILE_FIELDS.some((f) => (form[f.name] || '') !== (savedSnapshot[f.name] || ''));

  const hero = (
    <div className="account-banner">
      <div className="container account-banner-inner">
        <span className="account-eyebrow">Customer Portal</span>
        <h1>{tab === 'profile' ? 'Your Travel Profile' : (client ? `Hi, ${clientDisplayName(client).split(' ')[0]}` : 'My Account')}</h1>
        <p>{tab === 'profile' ? 'Manage your personal information, contact details and travel documents.' : 'Your bookings, quotations, documents and travel profile in one place.'}</p>
      </div>
    </div>
  );

  const selfServiceModal = selfQueryId ? (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(39, 36, 59, 0.55)', zIndex: 1200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div className="white-card" style={{ maxWidth: 740, width: '100%', maxHeight: '88vh', overflowY: 'auto', padding: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h3 style={{ margin: 0 }}>Travellers & Documents — {selfTitle}</h3>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setSelfQueryId(null)}>Close</button>
        </div>
        {selfMsg && <div className={selfMsg.kind === 'error' ? 'form-error' : 'form-success'} style={{ marginBottom: 12 }}>{selfMsg.text}</div>}

        <h4 style={{ marginTop: 8, marginBottom: 8 }}>Co-Travellers ({travellers.length})</h4>
        {travellers.length > 0 && (
          <div style={{ display: 'grid', gap: 8, marginBottom: 14 }}>
            {travellers.map((t) => (
              <div key={t.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 10, border: '1px solid #E4E2F0', borderRadius: 8 }}>
                <div>
                  <strong>{t.traveller_name}</strong> ({t.traveller_type || 'Traveller'}{t.age ? `, Age ${t.age}` : ''})
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {t.nationality || ''}{t.passport_number ? ` · Passport: ${t.passport_number}` : ''}{t.passport_expiry ? ` (Exp ${t.passport_expiry})` : ''}
                  </div>
                </div>
                <button type="button" className="btn btn-outline btn-sm" disabled={selfBusy} onClick={() => handleDeleteTraveller(t.id)}>Remove</button>
              </div>
            ))}
          </div>
        )}
        <form onSubmit={handleAddTraveller} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8, marginBottom: 20 }}>
          <input className="form-control" placeholder="Full Name *" value={travForm.traveller_name} onChange={(e) => setTravForm({ ...travForm, traveller_name: e.target.value })} required />
          <select className="form-control" value={travForm.traveller_type} onChange={(e) => setTravForm({ ...travForm, traveller_type: e.target.value })}>
            <option value="Adult">Adult</option>
            <option value="Child">Child</option>
            <option value="Infant">Infant</option>
          </select>
          <input className="form-control" placeholder="Age" value={travForm.age} onChange={(e) => setTravForm({ ...travForm, age: e.target.value })} />
          <input className="form-control" placeholder="Passport No." value={travForm.passport_number} onChange={(e) => setTravForm({ ...travForm, passport_number: e.target.value })} />
          <input className="form-control" type="date" title="Passport Expiry" value={travForm.passport_expiry} onChange={(e) => setTravForm({ ...travForm, passport_expiry: e.target.value })} />
          <button type="submit" className="btn btn-primary btn-sm" disabled={selfBusy}>{selfBusy ? 'Saving…' : '+ Add Traveller'}</button>
        </form>

        <h4 style={{ marginTop: 8, marginBottom: 8 }}>Documents ({docs.length})</h4>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 14 }}>
          <select className="form-control" style={{ maxWidth: 200 }} value={docTravId} onChange={(e) => setDocTravId(Number(e.target.value))}>
            <option value={0}>Primary Traveller</option>
            {travellers.map((t) => <option key={t.id} value={t.id}>{t.traveller_name}</option>)}
          </select>
          <input className="form-control" style={{ maxWidth: 200 }} placeholder="Document title (e.g. Passport)" value={docTitle} onChange={(e) => setDocTitle(e.target.value)} />
          <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer', margin: 0 }}>
            Upload PDF/JPG/PNG (max 5MB)
            <input type="file" accept=".pdf,.jpg,.jpeg,.png" style={{ display: 'none' }} disabled={selfBusy} onChange={handleUploadDoc} />
          </label>
        </div>
        {docs.length > 0 && (
          <div style={{ display: 'grid', gap: 8 }}>
            {docs.map((d) => (
              <div key={d.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 10, border: '1px solid #E4E2F0', borderRadius: 8 }}>
                <div>
                  <strong>{d.document_title}</strong> <span style={{ fontSize: 12, padding: '2px 6px', borderRadius: 6, background: d.verification_status === 'verified' ? '#dcfce7' : d.verification_status === 'rejected' ? '#fee2e2' : '#FBF0D0' }}>{d.verification_status}</span>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{d.file_name}</div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => handleDownloadDoc(d.id)}>Download</button>
                  {d.uploaded_by_client === 1 && d.verification_status !== 'verified' && (
                    <button type="button" className="btn btn-outline btn-sm" disabled={selfBusy} onClick={() => handleDeleteDoc(d.id)}>Delete</button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  ) : null;

  const quotationModal = (activeQuotation || qtMsg) ? (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(39, 36, 59, 0.55)', zIndex: 1200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div className="white-card" style={{ maxWidth: 680, width: '100%', maxHeight: '88vh', overflowY: 'auto', padding: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div>
            <h3 style={{ margin: 0 }}>{activeQuotation ? `${activeQuotation.quotation_title || 'Quotation'} (${activeQuotation.quotation_no})` : 'Quotation Link'}</h3>
            {activeQuotation && <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>Status: {activeQuotation.client_action_status.replace(/_/g, ' ')}</span>}
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => { setActiveQuotation(null); setQtMsg(null); setQtToken(null); }}>Close</button>
        </div>
        {qtMsg && <div className={qtMsg.kind === 'error' ? 'form-error' : 'form-success'} style={{ marginBottom: 12 }}>{qtMsg.text}</div>}
        {activeQuotation && (
          <>
            {Array.isArray(activeQuotation.items) && activeQuotation.items.length > 0 && (
              <div style={{ border: '1px solid #E4E2F0', borderRadius: 10, padding: 12, marginBottom: 14 }}>
                {activeQuotation.items.map((it) => (
                  <div key={it.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #F2F1F9' }}>
                    <div>
                      <strong>{it.item_title}</strong>
                      {it.description && <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{it.description}</div>}
                    </div>
                    <strong>{money(it.total_cost, activeQuotation.currency_code)}</strong>
                  </div>
                ))}
              </div>
            )}
            <div style={{ display: 'grid', gap: 4, fontSize: 14, marginBottom: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Subtotal</span><span>{money(activeQuotation.subtotal, activeQuotation.currency_code)}</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Taxes & TCS</span><span>{money(activeQuotation.tax_total, activeQuotation.currency_code)}</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: 16 }}><span>Grand Total</span><span>{money(activeQuotation.total_amount, activeQuotation.currency_code)}</span></div>
            </div>
            {activeQuotation.client_action_status !== 'approved' && activeQuotation.status !== 'confirmed' && (
              <>
                <div className="form-group" style={{ marginBottom: 12 }}>
                  <label className="form-label" htmlFor="qt-note">Notes / Revision Request (required for revision)</label>
                  <textarea id="qt-note" className="form-control" rows={2} value={qtNote} onChange={(e) => setQtNote(e.target.value)} placeholder="Optional approval note or requested changes..." />
                </div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-primary" disabled={qtBusy} onClick={() => submitQuotationDecision('approve')}>
                    {qtBusy ? 'Submitting…' : 'Approve Quotation'}
                  </button>
                  <button type="button" className="btn btn-outline" disabled={qtBusy} onClick={() => submitQuotationDecision('request_revision')}>
                    Request Revision
                  </button>
                </div>
              </>
            )}
          </>
        )}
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
        {quotationModal}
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
      {quotationModal}
      {selfServiceModal}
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
              <button type="button" className={tab === 'profile' ? 'is-active' : ''} onClick={() => navigate('/account/profile')}><User size={16} /> Profile &amp; Passport</button>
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
            {tab === 'bookings' ? (
              <>
                <div className="account-card-head">
                  <div className="account-card-title-wrap">
                    <div className="account-card-icon"><Briefcase size={20} /></div>
                    <div>
                      <h3 className="enquiry-title" style={{ margin: 0 }}>My Bookings</h3>
                      <p className="enquiry-subtitle" style={{ margin: 0 }}>Track enquiries, approve quotations, manage travellers and download invoices.</p>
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
                {bookings === null ? (
                  <p className="detail-muted">Loading bookings…</p>
                ) : bookings.length === 0 ? (
                  <div className="empty-state">
                    <CalendarX size={32} style={{ color: 'var(--text-muted)', margin: '0 auto 10px' }} />
                    <h3>No {CATS.find((c) => c.key === cat)?.label.toLowerCase()} yet</h3>
                    <p>Your bookings appear here once our team links them to your account.</p>
                  </div>
                ) : (
                  <div className="booking-history-list">{bookings.map((b, i) => <BookingCard key={String(b.id ?? i)} b={b} cat={cat} onReviewQuotation={openPortalQuotation} onManageTravellers={openTravellersDocs} />)}</div>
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
                  <div className="form-success" style={{ marginBottom: 16 }}>
                    Welcome! Please fill in your travel details below and click <strong>Save Changes</strong> to continue to packages.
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
