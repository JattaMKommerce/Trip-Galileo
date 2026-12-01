import React, { useEffect, useState } from 'react';
import { Plus, CheckCircle2, Globe, Send, Clock } from 'lucide-react';
import { localCrm } from '../../services/localCrm';

const card: React.CSSProperties = { background: '#FFFFFF', border: '1px solid #E4E2F0', borderRadius: '12px', overflowX: 'auto' };
const th: React.CSSProperties = { padding: '11px 14px', background: '#F9F8FC', borderBottom: '1px solid #E4E2F0', textAlign: 'left', color: '#514E62', fontSize: '0.82rem' };
const td: React.CSSProperties = { padding: '11px 14px', borderBottom: '1px solid #F2F1F9', fontSize: '0.84rem' };
const inp: React.CSSProperties = { padding: '8px 10px', borderRadius: '8px', border: '1px solid #D1CFDD', fontSize: '0.84rem', width: '100%' };
const btnPrimary: React.CSSProperties = { padding: '8px 14px', borderRadius: '8px', border: 'none', background: '#4E4881', color: '#FFFFFF', fontWeight: 700, fontSize: '0.84rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' };
const inr = (n: unknown) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;

/* ── Itineraries ── */
export const ItinerariesView: React.FC = () => {
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [form, setForm] = useState({ title: '', destination: '', package_type: 'FIT', nights: 4, days: 5, price: '' });
  const load = () => localCrm.getItineraries().then((r) => setRows(r.itineraries));
  useEffect(() => { load(); }, []);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    await localCrm.createItinerary({ ...form, price: Number(form.price) || 0, website_show: 1 });
    setForm({ title: '', destination: '', package_type: 'FIT', nights: 4, days: 5, price: '' });
    load();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <form onSubmit={add} style={{ ...card, padding: '14px', display: 'grid', gridTemplateColumns: '2fr 1.5fr 1fr 1fr 1fr auto', gap: '10px', alignItems: 'center' }}>
        <input required placeholder="Itinerary Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} style={inp} />
        <input required placeholder="Destination" value={form.destination} onChange={(e) => setForm({ ...form, destination: e.target.value })} style={inp} />
        <select value={form.package_type} onChange={(e) => setForm({ ...form, package_type: e.target.value })} style={inp}>
          <option value="FIT">FIT</option>
          <option value="GIT">GIT (Group)</option>
        </select>
        <input type="number" min={1} placeholder="Nights" value={form.nights} onChange={(e) => setForm({ ...form, nights: Number(e.target.value), days: Number(e.target.value) + 1 })} style={inp} />
        <input type="number" placeholder="Price (INR)" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} style={inp} />
        <button type="submit" style={btnPrimary}><Plus size={15} /> Add</button>
      </form>
      <div style={card}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr><th style={th}>Title</th><th style={th}>Destination</th><th style={th}>Type</th><th style={th}>Duration</th><th style={th}>Price</th><th style={th}>Live on Website</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={String(r.id)}>
                <td style={{ ...td, fontWeight: 700 }}>{String(r.title)}</td>
                <td style={td}>{String(r.destination)}</td>
                <td style={td}>{String(r.package_type)}</td>
                <td style={td}>{String(r.nights)}N / {String(r.days)}D</td>
                <td style={{ ...td, fontWeight: 700 }}>{inr(r.price)}</td>
                <td style={td}>
                  <button
                    type="button"
                    onClick={async () => { await localCrm.toggleItineraryWebsite(Number(r.id), !r.website_show); load(); }}
                    style={{ padding: '4px 10px', borderRadius: '999px', border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: '0.75rem', background: r.website_show ? '#DCFCE7' : '#F2F1F9', color: r.website_show ? '#15803D' : '#6F6C83', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                  >
                    <Globe size={12} /> {r.website_show ? 'Live' : 'Hidden'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* ── Companies ── */
export const CompaniesView: React.FC = () => {
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [form, setForm] = useState({ name: '', industry: 'Corporate MICE', gst_number: '', contact_person: '', phone: '', email: '', city: '' });
  const load = () => localCrm.getCompanies().then((r) => setRows(r.companies));
  useEffect(() => { load(); }, []);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    await localCrm.createCompany(form);
    setForm({ name: '', industry: 'Corporate MICE', gst_number: '', contact_person: '', phone: '', email: '', city: '' });
    load();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <form onSubmit={add} style={{ ...card, padding: '14px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' }}>
        <input required placeholder="Company Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} style={inp} />
        <input placeholder="Industry" value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} style={inp} />
        <input placeholder="Contact Person" value={form.contact_person} onChange={(e) => setForm({ ...form, contact_person: e.target.value })} style={inp} />
        <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} style={inp} />
        <input placeholder="GST Number" value={form.gst_number} onChange={(e) => setForm({ ...form, gst_number: e.target.value })} style={inp} />
        <button type="submit" style={btnPrimary}><Plus size={15} /> Add Company</button>
      </form>
      <div style={card}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr><th style={th}>Company</th><th style={th}>Industry</th><th style={th}>Contact</th><th style={th}>Phone / Email</th><th style={th}>GST</th><th style={th}>City</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={String(r.id)}>
                <td style={{ ...td, fontWeight: 700 }}>{String(r.name)}</td>
                <td style={td}>{String(r.industry)}</td>
                <td style={td}>{String(r.contact_person || '—')}</td>
                <td style={td}>{String(r.phone)} {r.email ? `• ${r.email}` : ''}</td>
                <td style={td}>{String(r.gst_number || '—')}</td>
                <td style={td}>{String(r.city || '—')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* ── Bookings ── */
export const BookingsView: React.FC = () => {
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [form, setForm] = useState({ client_name: '', mobile: '', destination: '', travel_start: '', pax_summary: '2 Adults', total_amount: '', paid_amount: '' });
  const load = () => localCrm.getBookings().then((r) => setRows(r.bookings));
  useEffect(() => { load(); }, []);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    await localCrm.createBooking({ ...form, total_amount: Number(form.total_amount) || 0, paid_amount: Number(form.paid_amount) || 0 });
    setForm({ client_name: '', mobile: '', destination: '', travel_start: '', pax_summary: '2 Adults', total_amount: '', paid_amount: '' });
    load();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <form onSubmit={add} style={{ ...card, padding: '14px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '10px' }}>
        <input required placeholder="Client Name *" value={form.client_name} onChange={(e) => setForm({ ...form, client_name: e.target.value })} style={inp} />
        <input required placeholder="Mobile *" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} style={inp} />
        <input required placeholder="Destination *" value={form.destination} onChange={(e) => setForm({ ...form, destination: e.target.value })} style={inp} />
        <input required type="date" value={form.travel_start} onChange={(e) => setForm({ ...form, travel_start: e.target.value })} style={inp} />
        <input type="number" placeholder="Total (INR)" value={form.total_amount} onChange={(e) => setForm({ ...form, total_amount: e.target.value })} style={inp} />
        <button type="submit" style={btnPrimary}><Plus size={15} /> Add Booking</button>
      </form>
      <div style={card}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr><th style={th}>Booking ID</th><th style={th}>Client</th><th style={th}>Destination</th><th style={th}>Travel Date</th><th style={th}>Total</th><th style={th}>Paid</th><th style={th}>Status</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={String(r.id)}>
                <td style={{ ...td, fontWeight: 700, color: '#4E4881' }}>{String(r.booking_code)}</td>
                <td style={td}><strong>{String(r.client_name)}</strong><div style={{ fontSize: '0.75rem', color: '#6F6C83' }}>{String(r.mobile)}</div></td>
                <td style={td}>{String(r.destination)}</td>
                <td style={td}>{String(r.travel_start)}</td>
                <td style={{ ...td, fontWeight: 700 }}>{inr(r.total_amount)}</td>
                <td style={{ ...td, color: '#059669', fontWeight: 700 }}>{inr(r.paid_amount)}</td>
                <td style={td}><span style={{ padding: '3px 8px', borderRadius: '999px', background: '#DCFCE7', color: '#15803D', fontWeight: 700, fontSize: '0.75rem' }}>{String(r.status)}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* ── Payments & Invoices ── */
export const PaymentsView: React.FC = () => {
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [form, setForm] = useState({ party_type: 'Client', party_name: '', amount: '', payment_mode: 'UPI', status: 'Paid', due_date: '' });
  const load = () => localCrm.getPayments().then((r) => setRows(r.payments));
  useEffect(() => { load(); }, []);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    await localCrm.createPayment({ ...form, amount: Number(form.amount) || 0 });
    setForm({ party_type: 'Client', party_name: '', amount: '', payment_mode: 'UPI', status: 'Paid', due_date: '' });
    load();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <form onSubmit={add} style={{ ...card, padding: '14px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '10px' }}>
        <select value={form.party_type} onChange={(e) => setForm({ ...form, party_type: e.target.value })} style={inp}>
          <option value="Client">Client Invoice</option>
          <option value="Supplier">Supplier Payable</option>
        </select>
        <input required placeholder="Party Name *" value={form.party_name} onChange={(e) => setForm({ ...form, party_name: e.target.value })} style={inp} />
        <input required type="number" placeholder="Amount (INR)" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} style={inp} />
        <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} style={inp}>
          <option value="Paid">Paid</option>
          <option value="Unpaid">Unpaid</option>
          <option value="Pending">Pending</option>
        </select>
        <input type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} style={inp} />
        <button type="submit" style={btnPrimary}><Plus size={15} /> Record</button>
      </form>
      <div style={card}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr><th style={th}>Invoice #</th><th style={th}>Type</th><th style={th}>Party</th><th style={th}>Amount</th><th style={th}>Mode</th><th style={th}>Status</th><th style={th}>Action</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={String(r.id)}>
                <td style={{ ...td, fontWeight: 700 }}>{String(r.invoice_no)}</td>
                <td style={td}>{String(r.party_type)}</td>
                <td style={{ ...td, fontWeight: 600 }}>{String(r.party_name)}</td>
                <td style={{ ...td, fontWeight: 700 }}>{inr(r.amount)}</td>
                <td style={td}>{String(r.payment_mode)}</td>
                <td style={td}><span style={{ padding: '3px 8px', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 700, background: r.status === 'Paid' ? '#DCFCE7' : '#FBF0D0', color: r.status === 'Paid' ? '#15803D' : '#494479' }}>{String(r.status)}</span></td>
                <td style={td}>
                  {r.status !== 'Paid' && (
                    <button type="button" onClick={async () => { await localCrm.markPaymentStatus(Number(r.id), 'Paid'); load(); }} style={{ padding: '4px 10px', borderRadius: '6px', border: '1px solid #16A34A', background: '#FFFFFF', color: '#16A34A', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }}>
                      Mark Paid
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* ── Activities ── */
export const ActivitiesView: React.FC = () => {
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [form, setForm] = useState({ title: '', activity_type: 'Call', due_at: '' });
  const load = () => localCrm.getActivities().then((r) => setRows(r.activities));
  useEffect(() => { load(); }, []);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    await localCrm.createActivity(form);
    setForm({ title: '', activity_type: 'Call', due_at: '' });
    load();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <form onSubmit={add} style={{ ...card, padding: '14px', display: 'grid', gridTemplateColumns: '2fr 1fr 1fr auto', gap: '10px' }}>
        <input required placeholder="Task / Call / Reminder..." value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} style={inp} />
        <select value={form.activity_type} onChange={(e) => setForm({ ...form, activity_type: e.target.value })} style={inp}>
          <option value="Call">Call</option><option value="Task">Task</option><option value="Meeting">Meeting</option>
        </select>
        <input type="datetime-local" value={form.due_at} onChange={(e) => setForm({ ...form, due_at: e.target.value })} style={inp} />
        <button type="submit" style={btnPrimary}><Plus size={15} /> Add</button>
      </form>
      <div style={card}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr><th style={th}>Activity</th><th style={th}>Type</th><th style={th}>Due</th><th style={th}>Status</th><th style={th}>Action</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={String(r.id)}>
                <td style={{ ...td, fontWeight: 600 }}>{String(r.title)}</td>
                <td style={td}>{String(r.activity_type)}</td>
                <td style={td}>{String(r.due_at).replace('T', ' ')}</td>
                <td style={td}>{String(r.status)}</td>
                <td style={td}>
                  <button type="button" onClick={async () => { await localCrm.toggleActivity(Number(r.id), r.status === 'Completed' ? 'Pending' : 'Completed'); load(); }} style={{ padding: '4px 10px', borderRadius: '6px', border: '1px solid #D1CFDD', background: '#FFFFFF', cursor: 'pointer', fontSize: '0.76rem', fontWeight: 600 }}>
                    {r.status === 'Completed' ? 'Reopen' : 'Mark Done'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* ── WhatsApp & Mail ── */
export const CommsView: React.FC<{ channel: 'whatsapp' | 'email' }> = ({ channel }) => {
  const [logs, setLogs] = useState<Array<Record<string, unknown>>>([]);
  const [form, setForm] = useState({ recipient: '', subject: '', message: '' });
  const load = () => localCrm.getComms(channel).then((r) => setLogs(r.logs));
  useEffect(() => { load(); }, [channel]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    await localCrm.sendComm({ channel, ...form });
    if (channel === 'whatsapp') {
      const digits = form.recipient.replace(/\D/g, '');
      if (digits) window.open(`https://wa.me/${digits}?text=${encodeURIComponent(form.message)}`, '_blank');
    } else if (form.recipient) {
      window.open(`mailto:${form.recipient}?subject=${encodeURIComponent(form.subject)}&body=${encodeURIComponent(form.message)}`, '_blank');
    }
    setForm({ recipient: '', subject: '', message: '' });
    load();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <form onSubmit={send} style={{ ...card, padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: channel === 'email' ? '1fr 1fr' : '1fr', gap: '10px' }}>
          <input required placeholder={channel === 'whatsapp' ? 'WhatsApp Number (+91...)' : 'Recipient Email'} value={form.recipient} onChange={(e) => setForm({ ...form, recipient: e.target.value })} style={inp} />
          {channel === 'email' && <input required placeholder="Subject" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} style={inp} />}
        </div>
        <textarea required rows={3} placeholder="Message..." value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} style={inp} />
        <div><button type="submit" style={btnPrimary}><Send size={14} /> Send &amp; Log {channel === 'whatsapp' ? 'WhatsApp' : 'Email'}</button></div>
      </form>
      <div style={card}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr><th style={th}>Recipient</th>{channel === 'email' && <th style={th}>Subject</th>}<th style={th}>Message</th><th style={th}>Sent By</th><th style={th}>Time</th></tr></thead>
          <tbody>
            {logs.map((l) => (
              <tr key={String(l.id)}>
                <td style={{ ...td, fontWeight: 700 }}>{String(l.recipient)}</td>
                {channel === 'email' && <td style={td}>{String(l.subject)}</td>}
                <td style={td}>{String(l.message)}</td>
                <td style={td}>{String(l.sent_by)}</td>
                <td style={td}>{String(l.created_at).slice(0, 16)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* ── Travel Masters ── */
export const MastersView: React.FC = () => {
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [form, setForm] = useState({ category: 'Hotel', name: '', destination: '', supplier_name: '', rate: '', unit: 'Per Night' });
  const load = () => localCrm.getMasters().then((r) => setRows(r.masters));
  useEffect(() => { load(); }, []);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    await localCrm.createMaster({ ...form, rate: Number(form.rate) || 0 });
    setForm({ category: 'Hotel', name: '', destination: '', supplier_name: '', rate: '', unit: 'Per Night' });
    load();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <form onSubmit={add} style={{ ...card, padding: '14px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '10px' }}>
        <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} style={inp}>
          <option value="Hotel">Hotel</option><option value="Transport">Transport</option><option value="Sightseeing">Sightseeing</option><option value="Visa">Visa</option>
        </select>
        <input required placeholder="Item Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} style={inp} />
        <input required placeholder="Destination *" value={form.destination} onChange={(e) => setForm({ ...form, destination: e.target.value })} style={inp} />
        <input placeholder="Supplier" value={form.supplier_name} onChange={(e) => setForm({ ...form, supplier_name: e.target.value })} style={inp} />
        <input type="number" placeholder="Rate (INR)" value={form.rate} onChange={(e) => setForm({ ...form, rate: e.target.value })} style={inp} />
        <button type="submit" style={btnPrimary}><Plus size={15} /> Add Master</button>
      </form>
      <div style={card}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr><th style={th}>Category</th><th style={th}>Name</th><th style={th}>Destination</th><th style={th}>Supplier</th><th style={th}>Rate</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={String(r.id)}>
                <td style={td}><span style={{ padding: '2px 8px', borderRadius: '6px', background: '#F5F4FA', color: '#5D5699', fontWeight: 700, fontSize: '0.75rem' }}>{String(r.category)}</span></td>
                <td style={{ ...td, fontWeight: 700 }}>{String(r.name)}</td>
                <td style={td}>{String(r.destination)}</td>
                <td style={td}>{String(r.supplier_name || '—')}</td>
                <td style={{ ...td, fontWeight: 700 }}>{inr(r.rate)} / {String(r.unit)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* ── Attendance ── */
export const AttendanceView: React.FC<{ onShiftChange: () => void }> = ({ onShiftChange }) => {
  const [activeShift, setActiveShift] = useState<Record<string, unknown> | null>(null);
  const [logs, setLogs] = useState<Array<Record<string, unknown>>>([]);
  const load = () => localCrm.getAttendance().then((r) => { setActiveShift(r.activeShift); setLogs(r.logs); });
  useEffect(() => { load(); }, []);

  const toggle = async () => {
    await localCrm.toggleAttendance();
    await load();
    onShiftChange();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ ...card, padding: '18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <div style={{ fontWeight: 800, fontSize: '1.05rem' }}>{activeShift ? 'Shift Active' : 'Not Checked In'}</div>
          <div style={{ fontSize: '0.82rem', color: '#6F6C83' }}>
            {activeShift ? `Checked in at ${String(activeShift.check_in).slice(11, 16)} UTC` : 'Click Check In to start your daily shift timer'}
          </div>
        </div>
        <button type="button" onClick={toggle} style={{ ...btnPrimary, background: activeShift ? '#DC2626' : '#16A34A' }}>
          <Clock size={15} /> {activeShift ? 'Check Out' : 'Check In'}
        </button>
      </div>
      <div style={card}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr><th style={th}>Staff</th><th style={th}>Date</th><th style={th}>Check In</th><th style={th}>Check Out</th><th style={th}>Duration</th><th style={th}>Status</th></tr></thead>
          <tbody>
            {logs.map((l) => (
              <tr key={String(l.id)}>
                <td style={{ ...td, fontWeight: 700 }}>{String(l.user_name)}</td>
                <td style={td}>{String(l.work_date)}</td>
                <td style={td}>{String(l.check_in).slice(11, 19)}</td>
                <td style={td}>{l.check_out ? String(l.check_out).slice(11, 19) : '—'}</td>
                <td style={td}>{l.duration_minutes ? `${l.duration_minutes}m` : 'Active'}</td>
                <td style={td}>{String(l.status)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* ── Marketing ── */
export const MarketingView: React.FC = () => {
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [form, setForm] = useState({ name: '', channel: 'Meta Ads', utm_campaign: '', budget: '' });
  const load = () => localCrm.getMarketing().then((r) => setRows(r.campaigns));
  useEffect(() => { load(); }, []);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    await localCrm.createCampaign({ ...form, budget: Number(form.budget) || 0 });
    setForm({ name: '', channel: 'Meta Ads', utm_campaign: '', budget: '' });
    load();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <form onSubmit={add} style={{ ...card, padding: '14px', display: 'grid', gridTemplateColumns: '2fr 1fr 1.5fr 1fr auto', gap: '10px' }}>
        <input required placeholder="Campaign Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} style={inp} />
        <select value={form.channel} onChange={(e) => setForm({ ...form, channel: e.target.value })} style={inp}>
          <option value="Meta Ads">Meta Ads</option><option value="Google Search">Google Search</option><option value="WhatsApp Blast">WhatsApp Blast</option>
        </select>
        <input placeholder="utm_campaign" value={form.utm_campaign} onChange={(e) => setForm({ ...form, utm_campaign: e.target.value })} style={inp} />
        <input type="number" placeholder="Budget" value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })} style={inp} />
        <button type="submit" style={btnPrimary}><Plus size={15} /> Add</button>
      </form>
      <div style={card}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr><th style={th}>Campaign</th><th style={th}>Channel</th><th style={th}>UTM Tag</th><th style={th}>Budget</th><th style={th}>Leads</th><th style={th}>Status</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={String(r.id)}>
                <td style={{ ...td, fontWeight: 700 }}>{String(r.name)}</td>
                <td style={td}>{String(r.channel)}</td>
                <td style={td}><code>{String(r.utm_campaign || '—')}</code></td>
                <td style={td}>{inr(r.budget)}</td>
                <td style={{ ...td, fontWeight: 700 }}>{String(r.leads_count)}</td>
                <td style={td}>{String(r.status)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* ── Website Settings ── */
export const SettingsView: React.FC = () => {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);
  useEffect(() => { localCrm.getSettings().then((r) => setSettings(r.settings)); }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    await localCrm.saveSettings(settings);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <form onSubmit={save} style={{ ...card, padding: '20px', maxWidth: '620px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800 }}>Website &amp; CRM Settings</h2>
      {[
        ['site_name', 'Website Brand Name'],
        ['support_phone', 'Support Phone'],
        ['support_email', 'Support Email'],
        ['whatsapp_number', 'WhatsApp Number (with country code)']
      ].map(([k, label]) => (
        <div key={k}>
          <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px', color: '#514E62' }}>{label}</label>
          <input value={settings[k] || ''} onChange={(e) => setSettings({ ...settings, [k]: e.target.value })} style={inp} />
        </div>
      ))}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <button type="submit" style={btnPrimary}><CheckCircle2 size={15} /> Save Settings</button>
        {saved && <span style={{ color: '#16A34A', fontWeight: 700, fontSize: '0.84rem' }}>Saved!</span>}
      </div>
    </form>
  );
};
