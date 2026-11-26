import React from 'react';
import {
  ArrowUpRight,
  MessageSquare,
  CalendarCheck,
  FileText,
  Plane,
  Wallet,
  CreditCard,
  Clock,
  Layers,
  PieChart,
  TrendingUp
} from 'lucide-react';
import { DashboardData, CrmUser } from '../../services/localCrm';

interface Props {
  data: DashboardData | null;
  users: CrmUser[];
  selectedUser: string;
  onSelectUser: (id: string) => void;
  onNavigateModule: (mod: string) => void;
  onOpenQuery: (id: number) => void;
}

const inr = (n: number) => `INR ${Math.round(n || 0).toLocaleString('en-IN')}`;

export const DashboardView: React.FC<Props> = ({
  data,
  users,
  selectedUser,
  onSelectUser,
  onNavigateModule,
  onOpenQuery
}) => {
  if (!data) {
    return <div style={{ padding: '40px', textAlign: 'center', color: '#64748B' }}>Loading Organization Dashboard...</div>;
  }

  const maxPipeline = Math.max(1, ...data.pipeline.map((p) => p.count));
  const maxTrend = Math.max(1, ...data.monthlyTrend.map((m) => m.total));

  const cards = [
    { label: 'Total Queries', value: String(data.totalQueries), sub: 'All active queries', icon: MessageSquare, color: '#2563EB', bg: '#EFF6FF', mod: 'queries' },
    { label: 'Confirmed Bookings', value: String(data.confirmedBookings), sub: 'Confirmed trips', icon: CalendarCheck, color: '#0284C7', bg: '#F0F9FF', mod: 'bookings' },
    { label: 'Confirmed Value', value: inr(data.confirmedValue), sub: 'Confirmed value', icon: FileText, color: '#2563EB', bg: '#EFF6FF', mod: 'bookings' },
    { label: 'Confirmed Departures', value: String(data.upcomingDeparturesCount), sub: 'Upcoming travel', icon: Plane, color: '#9333EA', bg: '#FAF5FF', mod: 'bookings' },
    { label: 'Collection Received', value: inr(data.collectionReceived), sub: 'Paid billing', icon: Wallet, color: '#D97706', bg: '#FFFBEB', mod: 'payments' },
    { label: 'Supplier Payments', value: inr(data.pendingSupplierTotal), sub: 'Due and unpaid', icon: CreditCard, color: '#EA580C', bg: '#FFF7ED', mod: 'payments' }
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Header Row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0F172A', margin: 0 }}>Organization Dashboard</h1>
          <div style={{ fontSize: '0.8rem', color: '#64748B', marginTop: '2px' }}>
            {selectedUser === 'all' ? 'All users' : users.find((u) => String(u.id) === selectedUser)?.name} • Live travel CRM overview
          </div>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <select
            value={selectedUser}
            onChange={(e) => onSelectUser(e.target.value)}
            style={{ padding: '7px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#FFFFFF', fontSize: '0.84rem', fontWeight: 600 }}
          >
            <option value="all">All Users</option>
            {users.map((u) => (
              <option key={u.id} value={String(u.id)}>{u.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Top 6 KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: '14px' }}>
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.label}
              onClick={() => onNavigateModule(c.mod)}
              style={{
                background: '#FFFFFF',
                border: '1px solid #E2E8F0',
                borderRadius: '14px',
                padding: '16px',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '10px',
                boxShadow: '0 1px 2px rgba(15,23,42,0.03)'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ width: '34px', height: '34px', borderRadius: '10px', background: c.bg, color: c.color, display: 'grid', placeItems: 'center' }}>
                  <Icon size={17} />
                </div>
                <ArrowUpRight size={15} style={{ color: '#94A3B8' }} />
              </div>
              <div>
                <div style={{ fontSize: '0.78rem', fontWeight: 600, color: '#64748B' }}>{c.label}</div>
                <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0F172A', marginTop: '2px' }}>{c.value}</div>
                <div style={{ fontSize: '0.72rem', color: '#94A3B8', marginTop: '2px' }}>{c.sub}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Middle 4-Column Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px' }}>
        {/* Today's Follow-ups */}
        <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '14px', padding: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.92rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Clock size={15} style={{ color: '#2563EB' }} /> Today&apos;s Follow-ups
              </div>
              <div style={{ fontSize: '0.74rem', color: '#64748B' }}>Calls, tasks and reminders due today</div>
            </div>
            <button type="button" onClick={() => onNavigateModule('queries')} style={{ border: 'none', background: 'transparent', color: '#2563EB', cursor: 'pointer' }}>
              <ArrowUpRight size={16} />
            </button>
          </div>
          {data.todaysFollowups.length === 0 ? (
            <div style={{ background: '#F8FAFC', borderRadius: '10px', padding: '24px', textAlign: 'center', fontSize: '0.82rem', color: '#64748B' }}>No follow-ups due</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {data.todaysFollowups.map((f) => (
                <div
                  key={f.id}
                  onClick={() => onOpenQuery(f.id)}
                  style={{ padding: '8px 10px', borderRadius: '8px', background: '#F8FAFC', border: '1px solid #E2E8F0', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.82rem' }}>{f.customer_name}</div>
                    <div style={{ fontSize: '0.72rem', color: '#64748B' }}>{f.query_code} • {f.destination}</div>
                  </div>
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#DC2626' }}>{f.follow_up_at.slice(11, 16) || 'Today'}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Query Pipeline */}
        <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '14px', padding: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.92rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Layers size={15} style={{ color: '#0284C7' }} /> Query Pipeline
              </div>
              <div style={{ fontSize: '0.74rem', color: '#64748B' }}>Stage-wise live query distribution</div>
            </div>
            <button type="button" onClick={() => onNavigateModule('queries')} style={{ border: 'none', background: 'transparent', color: '#2563EB', cursor: 'pointer' }}>
              <ArrowUpRight size={16} />
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {data.pipeline.map((p) => (
              <div key={p.status}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', marginBottom: '3px' }}>
                  <span style={{ fontWeight: 600 }}>{p.status}</span>
                  <span style={{ color: '#64748B', fontWeight: 700 }}>{p.count}</span>
                </div>
                <div style={{ height: '6px', background: '#F1F5F9', borderRadius: '999px', overflow: 'hidden' }}>
                  <div style={{ width: `${Math.round((p.count / maxPipeline) * 100)}%`, height: '100%', background: '#0284C7', borderRadius: '999px' }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Service Mix */}
        <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '14px', padding: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.92rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <PieChart size={15} style={{ color: '#7C3AED' }} /> Service Mix
              </div>
              <div style={{ fontSize: '0.74rem', color: '#64748B' }}>Travel service-wise query split</div>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {data.serviceMix.map((s) => (
              <div key={s.service} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 10px', background: '#F8FAFC', borderRadius: '8px', fontSize: '0.82rem' }}>
                <span style={{ fontWeight: 600 }}>{s.service}</span>
                <span style={{ fontWeight: 800, color: '#0F172A' }}>{s.count}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Pending Supplier Payments */}
        <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '14px', padding: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>Pending Supplier Payments</div>
              <div style={{ fontSize: '0.74rem', color: '#64748B' }}>Due and unpaid supplier payables</div>
            </div>
            <button type="button" onClick={() => onNavigateModule('payments')} style={{ border: 'none', background: 'transparent', color: '#2563EB', cursor: 'pointer' }}>
              <ArrowUpRight size={16} />
            </button>
          </div>
          {data.pendingSupplierPayments.length === 0 ? (
            <div style={{ background: '#F8FAFC', borderRadius: '10px', padding: '24px', textAlign: 'center', fontSize: '0.82rem', color: '#64748B' }}>No pending supplier payments</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {data.pendingSupplierPayments.map((p) => (
                <div key={p.id} style={{ padding: '8px 10px', background: '#FFF7ED', border: '1px solid #FED7AA', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.82rem' }}>{p.party_name}</div>
                    <div style={{ fontSize: '0.72rem', color: '#9A3412' }}>{p.invoice_no} • Due {p.due_date || 'ASAP'}</div>
                  </div>
                  <strong style={{ fontSize: '0.82rem', color: '#EA580C' }}>{inr(p.amount)}</strong>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom 3-Column Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '14px' }}>
        {/* Monthly Query Trend */}
        <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '14px', padding: '16px' }}>
          <div style={{ fontWeight: 700, fontSize: '0.92rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <TrendingUp size={15} style={{ color: '#2563EB' }} /> Monthly Query Trend
          </div>
          <div style={{ fontSize: '0.74rem', color: '#64748B', marginBottom: '14px' }}>Total queries vs won bookings</div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: '14px', height: '120px', paddingTop: '10px' }}>
            {data.monthlyTrend.map((m) => (
              <div key={m.month} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', height: '100%', justifyContent: 'flex-end' }}>
                <div style={{ display: 'flex', alignItems: 'flex-end', gap: '4px', height: '85px' }}>
                  <div style={{ width: '14px', height: `${Math.max(10, Math.round((m.total / maxTrend) * 80))}px`, background: '#CBD5E1', borderRadius: '4px 4px 0 0' }} title={`Total: ${m.total}`} />
                  <div style={{ width: '14px', height: `${Math.max(4, Math.round((m.won / maxTrend) * 80))}px`, background: '#2563EB', borderRadius: '4px 4px 0 0' }} title={`Won: ${m.won}`} />
                </div>
                <div style={{ fontSize: '0.7rem', color: '#64748B', fontWeight: 600 }}>{m.month}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Ongoing & Upcoming Tours */}
        <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '14px', padding: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>Ongoing &amp; Upcoming Tours</div>
              <div style={{ fontSize: '0.74rem', color: '#64748B' }}>Current and upcoming confirmed tour schedule</div>
            </div>
            <button type="button" onClick={() => onNavigateModule('bookings')} style={{ border: 'none', background: 'transparent', color: '#2563EB', cursor: 'pointer' }}>
              <ArrowUpRight size={16} />
            </button>
          </div>
          {data.upcomingTours.length === 0 ? (
            <div style={{ background: '#F8FAFC', borderRadius: '10px', padding: '24px', textAlign: 'center', fontSize: '0.82rem', color: '#64748B' }}>No upcoming tours</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {data.upcomingTours.map((t) => (
                <div key={t.id} style={{ padding: '9px 10px', background: '#F8FAFC', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.82rem' }}>{t.client_name} • {t.destination}</div>
                    <div style={{ fontSize: '0.72rem', color: '#64748B' }}>{t.booking_code} • {t.pax_summary}</div>
                  </div>
                  <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#0284C7' }}>{t.travel_start}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Invoice Status */}
        <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '14px', padding: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>Invoice Status</div>
              <div style={{ fontSize: '0.74rem', color: '#64748B' }}>Paid, unpaid and partial invoices</div>
            </div>
            <button type="button" onClick={() => onNavigateModule('payments')} style={{ border: 'none', background: 'transparent', color: '#2563EB', cursor: 'pointer' }}>
              <ArrowUpRight size={16} />
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {data.invoiceStatus.map((inv) => (
              <div key={inv.status} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '9px 10px', background: '#F8FAFC', borderRadius: '8px', fontSize: '0.82rem' }}>
                <span style={{ fontWeight: 700 }}>{inv.status} ({inv.count})</span>
                <strong style={{ color: inv.status === 'Paid' ? '#059669' : '#D97706' }}>{inr(inv.amount)}</strong>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
