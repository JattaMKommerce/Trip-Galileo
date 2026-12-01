import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutDashboard,
  MessageSquare,
  Map,
  Users,
  Building2,
  CreditCard,
  PhoneCall,
  CalendarCheck,
  CheckSquare,
  Mail,
  Database,
  BarChart3,
  Clock,
  Megaphone,
  Globe,
  Search,
  Plus,
  LayoutList,
  Columns3,
  Phone,
  LogOut,
  X,
  Trash2,
  Send,
  Filter,
  RefreshCw,
  Plane,
  Hotel,
  Bell,
  Settings,
  Shield,
  History,
  type LucideIcon
} from 'lucide-react';
import {
  localCrm,
  can,
  CrmUser,
  CrmQuery,
  CrmClient,
  TimelineEntry,
  QueryStats,
  DashboardData,
  QUERY_STATUSES,
  QueryPriority
} from '../services/localCrm';
import { Link } from '../router';
import { DashboardView } from '../components/crm/DashboardView';
import { UsersRolesView, AuditLogsView } from '../components/crm/AdminViews';
import {
  ItinerariesView,
  CompaniesView,
  BookingsView,
  PaymentsView,
  ActivitiesView,
  CommsView,
  MastersView,
  AttendanceView,
  MarketingView,
  SettingsView
} from '../components/crm/ModulesViews';

type CrmSection =
  | 'dashboard'
  | 'queries'
  | 'itineraries'
  | 'clients'
  | 'companies'
  | 'payments'
  | 'whatsapp'
  | 'bookings'
  | 'activities'
  | 'mail'
  | 'masters'
  | 'reports'
  | 'attendance'
  | 'marketing'
  | 'settings'
  | 'users'
  | 'audit';

const SIDEBAR_ITEMS: Array<{ id: CrmSection; label: string; icon: LucideIcon }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'queries', label: 'Queries', icon: MessageSquare },
  { id: 'itineraries', label: 'Itineraries', icon: Map },
  { id: 'clients', label: 'Client', icon: Users },
  { id: 'companies', label: 'Companies', icon: Building2 },
  { id: 'payments', label: 'Payments', icon: CreditCard },
  { id: 'whatsapp', label: 'WhatsApp', icon: PhoneCall },
  { id: 'bookings', label: 'Bookings', icon: CalendarCheck },
  { id: 'activities', label: 'Activities', icon: CheckSquare },
  { id: 'mail', label: 'Mail', icon: Mail },
  { id: 'masters', label: 'Travel Masters', icon: Database },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'attendance', label: 'Attendance', icon: Clock },
  { id: 'marketing', label: 'Marketing', icon: Megaphone },
  { id: 'settings', label: 'Website Settings', icon: Globe },
  { id: 'users', label: 'Users & Roles', icon: Shield },
  { id: 'audit', label: 'Audit Logs', icon: History }
];

const STATUS_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  New: { bg: '#F5F4FA', text: '#5D5699', border: '#EBE8F7' },
  Contacted: { bg: '#F5F4FB', text: '#403B69', border: '#EBE8F7' },
  'Quote Sent': { bg: '#FBF0D0', text: '#494479', border: '#F0D384' },
  Negotiation: { bg: '#F0EFF8', text: '#5D5699', border: '#E4E2F2' },
  Confirmed: { bg: '#ECFDF5', text: '#047857', border: '#A7F3D0' },
  'On Hold': { bg: '#F2F1F9', text: '#514E62', border: '#D1CFDD' },
  Lost: { bg: '#FEF2F2', text: '#B91C1C', border: '#FECACA' }
};

const PRIORITY_COLORS: Record<string, { bg: string; text: string }> = {
  Hot: { bg: '#FEE2E2', text: '#B91C1C' },
  Warm: { bg: '#FBF0D0', text: '#494479' },
  Cold: { bg: '#EAE9F5', text: '#403B69' }
};

const formatINR = (n: number) => (n > 0 ? `₹${Math.round(n).toLocaleString('en-IN')}` : '—');
const cleanPhone = (m: string) => m.replace(/\D/g, '');

export const CrmPage: React.FC = () => {
  const [authLoading, setAuthLoading] = useState(true);
  const [user, setUser] = useState<CrmUser | null>(null);
  const [loginEmail, setLoginEmail] = useState('admin@tripgalileo.com');
  const [loginPassword, setLoginPassword] = useState('Admin@123');
  const [loginError, setLoginError] = useState('');

  const [section, setSection] = useState<CrmSection>('dashboard');
  const [viewMode, setViewMode] = useState<'table' | 'kanban'>('table');

  // Global search (Ctrl+K)
  const [globalQuery, setGlobalQuery] = useState('');
  const [globalResults, setGlobalResults] = useState<Array<{ id: number; code: string; title: string; sub: string; module: string }>>([]);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Dashboard & shift timer
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [dashUserFilter, setDashUserFilter] = useState('all');
  const [shiftMinutes, setShiftMinutes] = useState<number | null>(null);

  // Queries & Clients
  const [queries, setQueries] = useState<CrmQuery[]>([]);
  const [stats, setStats] = useState<QueryStats>({ byStatus: [], followupsDue: 0 });
  const [users, setUsers] = useState<CrmUser[]>([]);
  const [clients, setClients] = useState<CrmClient[]>([]);
  const [loading, setLoading] = useState(false);

  // Query filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [agentFilter, setAgentFilter] = useState('All');

  // Detail Drawer
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detailQuery, setDetailQuery] = useState<CrmQuery | null>(null);
  const [timeline, setTimeline] = useState<TimelineEntry[]>([]);
  const [noteText, setNoteText] = useState('');
  const [noteType, setNoteType] = useState<'note' | 'call' | 'whatsapp' | 'email'>('note');
  const [savingDetail, setSavingDetail] = useState(false);

  // New Query Modal
  const [showNewModal, setShowNewModal] = useState(false);
  const [newForm, setNewForm] = useState({
    customer_name: '',
    mobile: '',
    email: '',
    destination: '',
    package_title: '',
    travel_date: '',
    nights: 4,
    adults: 2,
    children: 0,
    budget: '',
    priority: 'Warm' as QueryPriority,
    assigned_to: '',
    follow_up_at: '',
    notes: ''
  });

  useEffect(() => {
    document.title = 'Galileo CRM — TripGalileo';
    localCrm
      .me()
      .then((r) => setUser(r.user))
      .catch(() => setUser(null))
      .finally(() => setAuthLoading(false));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!globalQuery.trim()) {
      setGlobalResults([]);
      return;
    }
    const t = setTimeout(() => {
      localCrm.search(globalQuery).then((r) => setGlobalResults(r.results)).catch(() => setGlobalResults([]));
    }, 180);
    return () => clearTimeout(t);
  }, [globalQuery]);

  const refreshAttendanceBadge = useCallback(() => {
    if (!user) return;
    localCrm.getAttendance().then((r) => {
      if (r.activeShift?.check_in) {
        const mins = Math.max(0, Math.round((Date.now() - new Date(String(r.activeShift.check_in)).getTime()) / 60000));
        setShiftMinutes(mins);
      } else {
        setShiftMinutes(null);
      }
    }).catch(() => undefined);
  }, [user]);

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [uRes, dRes, qRes] = await Promise.all([
        localCrm.getUsers(),
        can(user, 'dashboard', 'view') ? localCrm.getDashboard(dashUserFilter) : Promise.resolve({ dashboard: null }),
        can(user, 'queries', 'view')
          ? localCrm.getQueries({
            q: search,
            status: statusFilter,
            priority: priorityFilter,
            assigned_to: agentFilter
          })
          : Promise.resolve({ queries: [], stats: { byStatus: [], followupsDue: 0 } })
      ]);
      setUsers(uRes.users);
      setDashboard(dRes.dashboard);
      setQueries(qRes.queries);
      setStats(qRes.stats);

        if (section === 'clients' && can(user, 'clients', 'view')) {
          const cRes = await localCrm.getClients(search);
          setClients(cRes.clients);
        }
      } finally {
        setLoading(false);
      }
    }, [user, dashUserFilter, search, statusFilter, priorityFilter, agentFilter, section]);

  useEffect(() => {
    loadData();
    refreshAttendanceBadge();
  }, [loadData, refreshAttendanceBadge]);

  const openDetail = async (id: number) => {
    setSelectedId(id);
    const res = await localCrm.getQueryDetail(id);
    setDetailQuery(res.query);
    setTimeline(res.timeline);
  };

  const handlePatchQuery = async (id: number, patch: Record<string, unknown>) => {
    setSavingDetail(true);
    try {
      const res = await localCrm.updateQuery(id, patch);
      setQueries((prev) => prev.map((q) => (q.id === id ? res.query : q)));
      if (detailQuery?.id === id) {
        setDetailQuery(res.query);
        setTimeline(res.timeline);
      }
      loadData();
    } finally {
      setSavingDetail(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailQuery || !noteText.trim()) return;
    setSavingDetail(true);
    try {
      const res = await localCrm.addNote(detailQuery.id, noteType, noteText.trim());
      setTimeline(res.timeline);
      setNoteText('');
      loadData();
    } finally {
      setSavingDetail(false);
    }
  };

  const handleCreateQuery = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await localCrm.createQuery({
      ...newForm,
      budget: Number(newForm.budget) || 0,
      assigned_to: newForm.assigned_to ? Number(newForm.assigned_to) : null
    });
    setShowNewModal(false);
    setNewForm({
      customer_name: '', mobile: '', email: '', destination: '', package_title: '',
      travel_date: '', nights: 4, adults: 2, children: 0, budget: '',
      priority: 'Warm', assigned_to: '', follow_up_at: '', notes: ''
    });
    setSection('queries');
    loadData();
    openDetail(res.query.id);
  };

  const handleDeleteQuery = async (id: number) => {
    if (!window.confirm('Delete this query permanently?')) return;
    await localCrm.deleteQuery(id);
    if (selectedId === id) {
      setSelectedId(null);
      setDetailQuery(null);
    }
    loadData();
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    try {
      const res = await localCrm.login(loginEmail, loginPassword);
      setUser(res.user);
    } catch (err) {
      setLoginError((err as Error).message || 'Login failed');
    }
  };

  const handleLogout = async () => {
    await localCrm.logout();
    setUser(null);
  };

  const kpi = useMemo(() => {
    const map = Object.fromEntries(stats.byStatus.map((s) => [s.status, s]));
    const totalCount = stats.byStatus.reduce((a, b) => a + b.count, 0);
    const totalValue = stats.byStatus.reduce((a, b) => a + b.value, 0);
    return {
      totalCount,
      newCount: map['New']?.count || 0,
      followupsDue: stats.followupsDue,
      totalValue,
      confirmedValue: map['Confirmed']?.value || 0,
      confirmedCount: map['Confirmed']?.count || 0
    };
  }, [stats]);

  const todayStr = new Date().toISOString().slice(0, 10);

  if (authLoading) {
    return <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#F2F1F9' }}>Loading Galileo CRM...</div>;
  }

  if (!user) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: 'linear-gradient(135deg, #1D1A2D 0%, #221F35 100%)', padding: '24px' }}>
        <div style={{ width: '100%', maxWidth: '420px', background: '#FFFFFF', borderRadius: '16px', padding: '32px', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.45)' }}>
          <div style={{ marginBottom: '22px' }}>
            <div style={{ fontSize: '0.78rem', fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#4E4881', marginBottom: '4px' }}>
              Galileo Travel CRM
            </div>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#27243B', margin: 0 }}>Staff Sign In</h1>
            <p style={{ fontSize: '0.86rem', color: '#6F6C83', marginTop: '4px' }}>Sign in to manage queries, bookings, payments &amp; website</p>
          </div>
          {loginError && (
            <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', color: '#B91C1C', padding: '10px 12px', borderRadius: '8px', fontSize: '0.84rem', marginBottom: '14px' }}>
              {loginError}
            </div>
          )}
          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '5px' }}>Email</label>
              <input type="email" required value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #D1CFDD' }} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '5px' }}>Password</label>
              <input type="password" required value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #D1CFDD' }} />
            </div>
            <button type="submit" style={{ marginTop: '6px', padding: '11px', borderRadius: '8px', border: 'none', background: '#221F35', color: '#FFFFFF', fontWeight: 700, cursor: 'pointer' }}>
              Sign in to Galileo CRM
            </button>
          </form>
          <div style={{ marginTop: '16px', paddingTop: '12px', borderTop: '1px solid #E4E2F0', fontSize: '0.76rem', color: '#6F6C83', display: 'flex', justifyContent: 'space-between' }}>
            <span>admin@tripgalileo.com / Admin@123</span>
            <Link to="/" style={{ color: '#4E4881', fontWeight: 600 }}>← Website</Link>
          </div>
        </div>
      </div>
    );
  }

  const shiftLabel = shiftMinutes !== null
    ? `${String(Math.floor(shiftMinutes / 60)).padStart(2, '0')}h ${String(shiftMinutes % 60).padStart(2, '0')}m`
    : 'Check In';

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: '#F2F1F9', color: '#27243B', fontFamily: 'Inter, system-ui, sans-serif' }}>
      {/* Galileo Deep-Teal Top Navbar */}
      <header style={{ height: '56px', background: '#211F34', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 18px', gap: '14px', position: 'sticky', top: 0, zIndex: 40 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '18px', flex: 1 }}>
          <div style={{ fontSize: '1.25rem', fontWeight: 800, letterSpacing: '-0.02em', minWidth: '140px' }}>Galileo</div>

          {/* Global Ctrl+K Search */}
          <div style={{ position: 'relative', flex: '1 1 320px', maxWidth: '420px' }}>
            <Search size={15} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#9E9BB1' }} />
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Search (ctrl + k)"
              value={globalQuery}
              onChange={(e) => setGlobalQuery(e.target.value)}
              style={{
                width: '100%',
                padding: '7px 12px 7px 34px',
                borderRadius: '999px',
                border: '1px solid rgba(255,255,255,0.18)',
                background: 'rgba(255,255,255,0.12)',
                color: '#FFFFFF',
                fontSize: '0.84rem',
                outline: 'none'
              }}
            />
            {globalResults.length > 0 && (
              <div style={{ position: 'absolute', top: '110%', left: 0, right: 0, background: '#FFFFFF', color: '#27243B', borderRadius: '10px', boxShadow: '0 15px 35px rgba(0,0,0,0.2)', border: '1px solid #E4E2F0', overflow: 'hidden', zIndex: 100 }}>
                {globalResults.map((r, i) => (
                  <button
                    key={`${r.module}-${r.id}-${i}`}
                    type="button"
                    onClick={() => {
                      setGlobalQuery('');
                      setGlobalResults([]);
                      if (r.module === 'queries') { setSection('queries'); openDetail(r.id); }
                      else setSection(r.module as CrmSection);
                    }}
                    style={{ width: '100%', padding: '9px 12px', border: 'none', borderBottom: '1px solid #F2F1F9', background: '#FFFFFF', textAlign: 'left', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.83rem' }}>{r.title}</div>
                      <div style={{ fontSize: '0.72rem', color: '#6F6C83' }}>{r.code} • {r.sub}</div>
                    </div>
                    <span style={{ fontSize: '0.7rem', textTransform: 'uppercase', fontWeight: 700, color: '#4E4881' }}>{r.module}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Link to="/" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 12px', borderRadius: '8px', background: 'rgba(255,255,255,0.1)', color: '#FFFFFF', fontSize: '0.8rem', fontWeight: 600, textDecoration: 'none' }}>
            <Plane size={14} /> Flight Search
          </Link>
          <Link to="/" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 12px', borderRadius: '8px', background: 'rgba(255,255,255,0.1)', color: '#FFFFFF', fontSize: '0.8rem', fontWeight: 600, textDecoration: 'none' }}>
            <Hotel size={14} /> Hotel Search
          </Link>

          <button
            type="button"
            onClick={() => setSection('attendance')}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '6px 12px', borderRadius: '999px', border: 'none', background: '#FFFFFF', color: '#211F34', fontSize: '0.8rem', fontWeight: 800, cursor: 'pointer' }}
            title="Attendance / Shift Timer"
          >
            <Clock size={14} /> {shiftLabel}
          </button>

          <Link to="/" title="Open Live Website" style={{ padding: '7px', borderRadius: '999px', background: 'rgba(255,255,255,0.1)', color: '#FFFFFF', display: 'inline-flex' }}>
            <Globe size={16} />
          </Link>
          {can(user, 'queries', 'create') && (
            <button type="button" onClick={() => setShowNewModal(true)} title="Quick Add Query" style={{ padding: '7px', borderRadius: '999px', border: 'none', background: '#5D5699', color: '#211F34', display: 'inline-flex', cursor: 'pointer' }}>
              <Plus size={16} />
            </button>
          )}
          {can(user, 'activities', 'view') && (
            <button type="button" onClick={() => setSection('activities')} title="Follow-ups & Alerts" style={{ padding: '7px', borderRadius: '999px', border: 'none', background: 'rgba(255,255,255,0.1)', color: '#FFFFFF', display: 'inline-flex', cursor: 'pointer', position: 'relative' }}>
              <Bell size={16} />
              {kpi.followupsDue > 0 && (
                <span style={{ position: 'absolute', top: '-2px', right: '-2px', background: '#EF4444', color: '#FFFFFF', fontSize: '0.65rem', fontWeight: 800, borderRadius: '999px', padding: '0 4px' }}>
                  {kpi.followupsDue}
                </span>
              )}
            </button>
          )}
          {can(user, 'settings', 'view') && (
            <button type="button" onClick={() => setSection('settings')} title="Settings" style={{ padding: '7px', borderRadius: '999px', border: 'none', background: 'rgba(255,255,255,0.1)', color: '#FFFFFF', display: 'inline-flex', cursor: 'pointer' }}>
              <Settings size={16} />
            </button>
          )}
          <button type="button" onClick={handleLogout} title={`Sign out (${user.name})`} style={{ width: '32px', height: '32px', borderRadius: '999px', border: 'none', background: '#22C55E', color: '#FFFFFF', fontWeight: 800, cursor: 'pointer', display: 'grid', placeItems: 'center' }}>
            {user.name[0]?.toUpperCase() || 'T'}
          </button>
        </div>
      </header>

      {/* Body: Left Sidebar + Main Content */}
      <div style={{ display: 'flex', flex: 1, minHeight: 0 }}>
        {/* Left Sidebar */}
        <aside style={{ width: '215px', background: '#211F34', color: '#D1CFDD', padding: '12px 10px', display: 'flex', flexDirection: 'column', gap: '3px', flexShrink: 0, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
            {
              SIDEBAR_ITEMS.filter((item) => can(user, item.id, 'view')).map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSection(item.id)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      padding: '9px 12px',
                      borderRadius: '8px',
                      border: 'none',
                      background: active ? '#5D5699' : 'transparent',
                      color: active ? '#FFFFFF' : '#D1CFDD',
                      fontWeight: active ? 700 : 500,
                      fontSize: '0.85rem',
                      cursor: 'pointer',
                      textAlign: 'left'
                    }}
                  >
                    <Icon size={16} />
                    <span>{item.label}</span>
                  </button>
                );
              })
            }

            <div style={{ marginTop: 'auto', paddingTop: '12px', borderTop: '1px solid rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingLeft: '8px', paddingRight: '4px' }}>
              <div style={{ overflow: 'hidden' }}>
                <div style={{ fontSize: '0.75rem', color: '#E4E2F0', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user.name}</div>
                <div style={{ fontSize: '0.68rem', color: '#5D5699', textTransform: 'uppercase', fontWeight: 700 }}>{user.role}</div>
              </div>
              <button type="button" onClick={handleLogout} title="Sign out" style={{ border: 'none', background: 'transparent', color: '#9E9BB1', cursor: 'pointer' }}>
                <LogOut size={14} />
              </button>
            </div>
        </aside>

        {/* Main Workspace */}
        <main style={{ flex: 1, minWidth: 0, padding: '20px 24px', overflowY: 'auto' }}>
          {section === 'dashboard' && (
            <DashboardView
              data={dashboard}
              users={users}
              selectedUser={dashUserFilter}
              onSelectUser={setDashUserFilter}
              onNavigateModule={(mod) => setSection(mod as CrmSection)}
              onOpenQuery={(id) => { setSection('queries'); openDetail(id); }}
            />
          )}

          {section === 'itineraries' && <ItinerariesView />}
          {section === 'companies' && <CompaniesView />}
          {section === 'bookings' && <BookingsView />}
          {section === 'payments' && <PaymentsView />}
          {section === 'activities' && <ActivitiesView />}
          {section === 'whatsapp' && <CommsView channel="whatsapp" />}
          {section === 'mail' && <CommsView channel="email" />}
          {section === 'masters' && <MastersView />}
          {section === 'attendance' && <AttendanceView onShiftChange={refreshAttendanceBadge} />}
          {section === 'marketing' && <MarketingView />}
          {section === 'settings' && <SettingsView />}
          {section === 'users' && can(user, 'users', 'view') && <UsersRolesView currentUser={user} />}
          {section === 'audit' && can(user, 'audit', 'view') && <AuditLogsView />}

          {section === 'reports' && (
            <DashboardView
              data={dashboard}
              users={users}
              selectedUser={dashUserFilter}
              onSelectUser={setDashUserFilter}
              onNavigateModule={(mod) => setSection(mod as CrmSection)}
              onOpenQuery={(id) => { setSection('queries'); openDetail(id); }}
            />
          )}

          {section === 'clients' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h1 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0 }}>Clients Directory</h1>
                <input
                  type="text"
                  placeholder="Search clients..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #D1CFDD', width: '260px' }}
                />
              </div>
              <div style={{ background: '#FFFFFF', border: '1px solid #E4E2F0', borderRadius: '12px', overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                  <thead>
                    <tr style={{ background: '#F9F8FC', borderBottom: '1px solid #E4E2F0', textAlign: 'left', color: '#514E62' }}>
                      <th style={{ padding: '12px 14px' }}>Client Name</th>
                      <th style={{ padding: '12px 14px' }}>Mobile</th>
                      <th style={{ padding: '12px 14px' }}>Email</th>
                      <th style={{ padding: '12px 14px' }}>Queries</th>
                      <th style={{ padding: '12px 14px' }}>Total Budget</th>
                      <th style={{ padding: '12px 14px' }}>Updated</th>
                    </tr>
                  </thead>
                  <tbody>
                    {clients.map((c) => (
                      <tr key={c.id} style={{ borderBottom: '1px solid #F2F1F9' }}>
                        <td style={{ padding: '12px 14px', fontWeight: 700 }}>{c.name}</td>
                        <td style={{ padding: '12px 14px' }}>{c.mobile}</td>
                        <td style={{ padding: '12px 14px', color: '#6F6C83' }}>{c.email || '—'}</td>
                        <td style={{ padding: '12px 14px' }}>{c.query_count}</td>
                        <td style={{ padding: '12px 14px', fontWeight: 700 }}>{formatINR(c.total_budget)}</td>
                        <td style={{ padding: '12px 14px', color: '#6F6C83' }}>{c.updated_at.slice(0, 10)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {section === 'queries' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <h1 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0 }}>Queries &amp; Lead Pipeline</h1>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <button type="button" onClick={loadData} style={{ display: 'flex', alignItems: 'center', gap: '5px', padding: '7px 12px', borderRadius: '8px', border: '1px solid #D1CFDD', background: '#FFFFFF', fontWeight: 600, fontSize: '0.82rem', cursor: 'pointer' }}>
                    <RefreshCw size={14} /> Refresh
                  </button>
                  <div style={{ display: 'flex', background: '#E4E2F0', padding: '3px', borderRadius: '8px' }}>
                    <button type="button" onClick={() => setViewMode('table')} style={{ display: 'flex', alignItems: 'center', gap: '5px', padding: '5px 10px', borderRadius: '6px', border: 'none', background: viewMode === 'table' ? '#FFFFFF' : 'transparent', fontWeight: 600, fontSize: '0.8rem', cursor: 'pointer' }}>
                      <LayoutList size={14} /> Table
                    </button>
                    <button type="button" onClick={() => setViewMode('kanban')} style={{ display: 'flex', alignItems: 'center', gap: '5px', padding: '5px 10px', borderRadius: '6px', border: 'none', background: viewMode === 'kanban' ? '#FFFFFF' : 'transparent', fontWeight: 600, fontSize: '0.8rem', cursor: 'pointer' }}>
                      <Columns3 size={14} /> Pipeline
                    </button>
                  </div>
                  {can(user, 'queries', 'create') && (
                    <button type="button" onClick={() => setShowNewModal(true)} style={{ display: 'flex', alignItems: 'center', gap: '5px', padding: '8px 14px', borderRadius: '8px', border: 'none', background: '#4E4881', color: '#FFFFFF', fontWeight: 700, fontSize: '0.84rem', cursor: 'pointer' }}>
                      <Plus size={15} /> New Query
                    </button>
                  )}
                </div>
              </div>

              {/* Filter Bar */}
              <div style={{ background: '#FFFFFF', border: '1px solid #E4E2F0', borderRadius: '12px', padding: '10px 14px', display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                <div style={{ position: 'relative', flex: '1 1 220px' }}>
                  <Search size={15} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#9E9BB1' }} />
                  <input type="text" placeholder="Filter queries..." value={search} onChange={(e) => setSearch(e.target.value)} style={{ width: '100%', padding: '7px 10px 7px 32px', borderRadius: '8px', border: '1px solid #D1CFDD', fontSize: '0.84rem' }} />
                </div>
                <Filter size={14} style={{ color: '#6F6C83' }} />
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ padding: '7px 10px', borderRadius: '8px', border: '1px solid #D1CFDD', fontSize: '0.84rem', background: '#FFFFFF' }}>
                  <option value="All">All Stages</option>
                  {QUERY_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} style={{ padding: '7px 10px', borderRadius: '8px', border: '1px solid #D1CFDD', fontSize: '0.84rem', background: '#FFFFFF' }}>
                  <option value="All">All Priorities</option>
                  <option value="Hot">Hot</option><option value="Warm">Warm</option><option value="Cold">Cold</option>
                </select>
                {can(user, 'queries', 'view_all') && (
                  <select value={agentFilter} onChange={(e) => setAgentFilter(e.target.value)} style={{ padding: '7px 10px', borderRadius: '8px', border: '1px solid #D1CFDD', fontSize: '0.84rem', background: '#FFFFFF' }}>
                    <option value="All">All Agents</option>
                    <option value="unassigned">Unassigned</option>
                    {users.map((u) => <option key={u.id} value={String(u.id)}>{u.name}</option>)}
                  </select>
                )}
              </div>

              {viewMode === 'table' ? (
                <div style={{ background: '#FFFFFF', border: '1px solid #E4E2F0', borderRadius: '12px', overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                    <thead>
                      <tr style={{ background: '#F9F8FC', borderBottom: '1px solid #E4E2F0', textAlign: 'left', color: '#514E62' }}>
                        <th style={{ padding: '11px 14px' }}>Query ID</th>
                        <th style={{ padding: '11px 14px' }}>Customer</th>
                        <th style={{ padding: '11px 14px' }}>Destination / Package</th>
                        <th style={{ padding: '11px 14px' }}>Travel &amp; Pax</th>
                        <th style={{ padding: '11px 14px' }}>Budget</th>
                        <th style={{ padding: '11px 14px' }}>Stage</th>
                        <th style={{ padding: '11px 14px' }}>Priority</th>
                        <th style={{ padding: '11px 14px' }}>Follow-up</th>
                        <th style={{ padding: '11px 14px' }}>Assigned</th>
                        <th style={{ padding: '11px 14px' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {queries.map((q) => {
                        const sc = STATUS_COLORS[q.status] || STATUS_COLORS.New;
                        const pc = PRIORITY_COLORS[q.priority] || PRIORITY_COLORS.Warm;
                        const isDue = q.follow_up_at && q.follow_up_at.slice(0, 10) <= todayStr && !['Confirmed', 'Lost'].includes(q.status);
                        return (
                          <tr key={q.id} onClick={() => openDetail(q.id)} style={{ borderBottom: '1px solid #F2F1F9', cursor: 'pointer', background: selectedId === q.id ? '#F5F4FB' : undefined }}>
                            <td style={{ padding: '11px 14px', fontWeight: 700, color: '#4E4881', whiteSpace: 'nowrap' }}>
                              {q.query_code}<div style={{ fontSize: '0.7rem', color: '#9E9BB1', fontWeight: 500 }}>{q.source}</div>
                            </td>
                            <td style={{ padding: '11px 14px' }}>
                              <div style={{ fontWeight: 700 }}>{q.customer_name}</div>
                              <div style={{ fontSize: '0.75rem', color: '#6F6C83' }}>{q.mobile}</div>
                            </td>
                            <td style={{ padding: '11px 14px', maxWidth: '210px' }}>
                              <div style={{ fontWeight: 600 }}>{q.destination || '—'}</div>
                              {q.package_title && <div style={{ fontSize: '0.74rem', color: '#6F6C83', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{q.package_title}</div>}
                            </td>
                            <td style={{ padding: '11px 14px', whiteSpace: 'nowrap' }}>
                              <div>{q.travel_date || 'Flexible'}</div>
                              <div style={{ fontSize: '0.74rem', color: '#6F6C83' }}>{q.adults}A{q.children > 0 ? `+${q.children}C` : ''}{q.nights > 0 ? ` • ${q.nights}N` : ''}</div>
                            </td>
                            <td style={{ padding: '11px 14px', fontWeight: 700, whiteSpace: 'nowrap' }}>{formatINR(q.budget)}</td>
                            <td style={{ padding: '11px 14px' }} onClick={(e) => e.stopPropagation()}>
                              <select value={q.status} onChange={(e) => handlePatchQuery(q.id, { status: e.target.value })} style={{ padding: '4px 8px', borderRadius: '999px', border: `1px solid ${sc.border}`, background: sc.bg, color: sc.text, fontWeight: 700, fontSize: '0.75rem', cursor: 'pointer' }}>
                                {QUERY_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                              </select>
                            </td>
                            <td style={{ padding: '11px 14px' }}><span style={{ padding: '3px 8px', borderRadius: '6px', background: pc.bg, color: pc.text, fontWeight: 700, fontSize: '0.74rem' }}>{q.priority}</span></td>
                            <td style={{ padding: '11px 14px', whiteSpace: 'nowrap', fontSize: '0.76rem', color: isDue ? '#DC2626' : '#514E62', fontWeight: isDue ? 700 : 500 }}>{q.follow_up_at ? q.follow_up_at.replace('T', ' ') : '—'}</td>
                            <td style={{ padding: '11px 14px' }} onClick={(e) => e.stopPropagation()}>
                                <select value={q.assigned_to ? String(q.assigned_to) : ''} disabled={!can(user, 'queries', 'assign')} onChange={(e) => handlePatchQuery(q.id, { assigned_to: e.target.value || null })} style={{ padding: '4px 6px', borderRadius: '6px', border: '1px solid #D1CFDD', fontSize: '0.76rem', background: '#FFFFFF' }}>
                                  <option value="">Unassigned</option>
                                  {users.map((u) => <option key={u.id} value={String(u.id)}>{u.name}</option>)}
                                </select>
                            </td>
                            <td style={{ padding: '11px 14px' }} onClick={(e) => e.stopPropagation()}>
                              <div style={{ display: 'flex', gap: '6px' }}>
                                <a href={`tel:${q.mobile}`} style={{ padding: '6px', borderRadius: '6px', background: '#F2F1F9', color: '#27243B', display: 'inline-flex' }}><Phone size={13} /></a>
                                <a href={`https://wa.me/${cleanPhone(q.mobile)}`} target="_blank" rel="noreferrer" style={{ padding: '6px', borderRadius: '6px', background: '#DCFCE7', color: '#15803D', display: 'inline-flex' }}><MessageSquare size={13} /></a>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                      {queries.length === 0 && !loading && <tr><td colSpan={10} style={{ padding: '28px', textAlign: 'center', color: '#9E9BB1' }}>No queries found.</td></tr>}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div style={{ display: 'flex', gap: '14px', overflowX: 'auto', paddingBottom: '12px' }}>
                  {QUERY_STATUSES.map((stage) => {
                    const stageQueries = queries.filter((q) => q.status === stage);
                    const sc = STATUS_COLORS[stage];
                    return (
                      <div key={stage} style={{ minWidth: '260px', width: '260px', background: '#E4E2F0', borderRadius: '12px', padding: '12px', flexShrink: 0 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                          <span style={{ fontWeight: 700, fontSize: '0.82rem', color: sc.text, background: sc.bg, border: `1px solid ${sc.border}`, padding: '3px 10px', borderRadius: '999px' }}>{stage}</span>
                          <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#514E62' }}>{stageQueries.length}</span>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          {stageQueries.map((q) => (
                            <div key={q.id} onClick={() => openDetail(q.id)} style={{ background: '#FFFFFF', borderRadius: '10px', padding: '11px', cursor: 'pointer', boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#4E4881' }}>{q.query_code}</span>
                                <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '1px 6px', borderRadius: '4px', background: PRIORITY_COLORS[q.priority]?.bg, color: PRIORITY_COLORS[q.priority]?.text }}>{q.priority}</span>
                              </div>
                              <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>{q.customer_name}</div>
                              <div style={{ fontSize: '0.76rem', color: '#6F6C83', marginTop: '2px' }}>{q.destination || q.package_title}</div>
                              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '8px', paddingTop: '6px', borderTop: '1px solid #F2F1F9', fontSize: '0.75rem' }}>
                                <span>{q.adults}A{q.children ? `+${q.children}C` : ''}</span>
                                <strong>{formatINR(q.budget)}</strong>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Query Detail Drawer */}
      {detailQuery && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(39, 36, 59, 0.45)', zIndex: 1000, display: 'flex', justifyContent: 'flex-end' }} onClick={(e) => { if (e.target === e.currentTarget) { setDetailQuery(null); setSelectedId(null); } }}>
          <div style={{ width: '100%', maxWidth: '520px', background: '#FFFFFF', height: '100%', overflowY: 'auto', padding: '24px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#4E4881' }}>{detailQuery.query_code}</span>
                  <span style={{ fontSize: '0.72rem', color: '#6F6C83', background: '#F2F1F9', padding: '2px 8px', borderRadius: '999px' }}>Source: {detailQuery.source}</span>
                </div>
                <h2 style={{ fontSize: '1.3rem', fontWeight: 800, margin: '4px 0 2px' }}>{detailQuery.customer_name}</h2>
                <div style={{ fontSize: '0.84rem', color: '#6F6C83' }}>{detailQuery.mobile}{detailQuery.email ? ` • ${detailQuery.email}` : ''}</div>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                {can(user, 'queries', 'delete') && (
                  <button type="button" onClick={() => handleDeleteQuery(detailQuery.id)} style={{ padding: '7px', borderRadius: '8px', border: '1px solid #FECACA', background: '#FEF2F2', color: '#B91C1C', cursor: 'pointer' }}><Trash2 size={15} /></button>
                )}
                <button type="button" onClick={() => { setDetailQuery(null); setSelectedId(null); }} style={{ padding: '7px', borderRadius: '8px', border: '1px solid #E4E2F0', background: '#FFFFFF', cursor: 'pointer' }}><X size={16} /></button>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>
              <a href={`tel:${detailQuery.mobile}`} style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', padding: '9px', borderRadius: '8px', background: '#27243B', color: '#FFFFFF', fontSize: '0.84rem', fontWeight: 600, textDecoration: 'none' }}><Phone size={14} /> Call</a>
              <a href={`https://wa.me/${cleanPhone(detailQuery.mobile)}`} target="_blank" rel="noreferrer" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', padding: '9px', borderRadius: '8px', background: '#16A34A', color: '#FFFFFF', fontSize: '0.84rem', fontWeight: 600, textDecoration: 'none' }}><MessageSquare size={14} /> WhatsApp</a>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', background: '#F9F8FC', padding: '14px', borderRadius: '12px', border: '1px solid #E4E2F0' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#514E62', marginBottom: '4px' }}>Stage</label>
                <select value={detailQuery.status} disabled={savingDetail} onChange={(e) => handlePatchQuery(detailQuery.id, { status: e.target.value })} style={{ width: '100%', padding: '7px', borderRadius: '6px', border: '1px solid #D1CFDD', background: '#FFFFFF' }}>
                  {QUERY_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#514E62', marginBottom: '4px' }}>Priority</label>
                <select value={detailQuery.priority} disabled={savingDetail} onChange={(e) => handlePatchQuery(detailQuery.id, { priority: e.target.value })} style={{ width: '100%', padding: '7px', borderRadius: '6px', border: '1px solid #D1CFDD', background: '#FFFFFF' }}>
                  <option value="Hot">Hot</option><option value="Warm">Warm</option><option value="Cold">Cold</option>
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#514E62', marginBottom: '4px' }}>Assigned Agent</label>
                  <select value={detailQuery.assigned_to ? String(detailQuery.assigned_to) : ''} disabled={savingDetail || !can(user, 'queries', 'assign')} onChange={(e) => handlePatchQuery(detailQuery.id, { assigned_to: e.target.value || null })} style={{ width: '100%', padding: '7px', borderRadius: '6px', border: '1px solid #D1CFDD', background: '#FFFFFF' }}>
                    <option value="">Unassigned</option>
                    {users.map((u) => <option key={u.id} value={String(u.id)}>{u.name}</option>)}
                  </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#514E62', marginBottom: '4px' }}>Follow-up</label>
                <input type="datetime-local" value={detailQuery.follow_up_at || ''} onChange={(e) => handlePatchQuery(detailQuery.id, { follow_up_at: e.target.value })} style={{ width: '100%', padding: '6px', borderRadius: '6px', border: '1px solid #D1CFDD', fontSize: '0.8rem' }} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#514E62', marginBottom: '4px' }}>Destination</label>
                <input type="text" defaultValue={detailQuery.destination} onBlur={(e) => e.target.value !== detailQuery.destination && handlePatchQuery(detailQuery.id, { destination: e.target.value })} style={{ width: '100%', padding: '6px', borderRadius: '6px', border: '1px solid #D1CFDD' }} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#514E62', marginBottom: '4px' }}>Budget (INR)</label>
                <input type="number" defaultValue={detailQuery.budget} onBlur={(e) => Number(e.target.value) !== detailQuery.budget && handlePatchQuery(detailQuery.id, { budget: Number(e.target.value) || 0 })} style={{ width: '100%', padding: '6px', borderRadius: '6px', border: '1px solid #D1CFDD' }} />
              </div>
            </div>

            <form onSubmit={handleAddNote} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', gap: '6px' }}>
                {(['note', 'call', 'whatsapp', 'email'] as const).map((t) => (
                  <button key={t} type="button" onClick={() => setNoteType(t)} style={{ padding: '5px 10px', borderRadius: '6px', border: '1px solid', borderColor: noteType === t ? '#4E4881' : '#D1CFDD', background: noteType === t ? '#F5F4FA' : '#FFFFFF', color: noteType === t ? '#4E4881' : '#514E62', fontSize: '0.76rem', fontWeight: 700, textTransform: 'capitalize', cursor: 'pointer' }}>{t}</button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input type="text" placeholder={`Add a ${noteType} log...`} value={noteText} onChange={(e) => setNoteText(e.target.value)} style={{ flex: 1, padding: '9px 12px', borderRadius: '8px', border: '1px solid #D1CFDD', fontSize: '0.85rem' }} />
                <button type="submit" disabled={savingDetail || !noteText.trim()} style={{ padding: '9px 14px', borderRadius: '8px', border: 'none', background: '#4E4881', color: '#FFFFFF', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px' }}><Send size={14} /> Log</button>
              </div>
            </form>

            <div>
              <h3 style={{ fontSize: '0.84rem', fontWeight: 800, color: '#3D3A4E', textTransform: 'uppercase', marginBottom: '10px' }}>Activity Timeline</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {timeline.map((item) => (
                  <div key={item.id} style={{ padding: '10px 12px', background: '#F9F8FC', borderLeft: '3px solid #4E4881', borderRadius: '6px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', color: '#6F6C83', marginBottom: '4px' }}>
                      <strong style={{ color: '#27243B', textTransform: 'capitalize' }}>{item.action_type} • {item.created_by}</strong>
                      <span>{item.created_at.replace('T', ' ').slice(0, 16)}</span>
                    </div>
                    <div style={{ fontSize: '0.84rem', color: '#3D3A4E', whiteSpace: 'pre-wrap' }}>{item.description}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* New Query Modal */}
      {showNewModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(39, 36, 59, 0.5)', zIndex: 1000, display: 'grid', placeItems: 'center', padding: '16px' }} onClick={(e) => { if (e.target === e.currentTarget) setShowNewModal(false); }}>
          <div style={{ width: '100%', maxWidth: '540px', background: '#FFFFFF', borderRadius: '14px', padding: '24px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h2 style={{ fontSize: '1.2rem', fontWeight: 800, margin: 0 }}>Create New Query</h2>
              <button type="button" onClick={() => setShowNewModal(false)} style={{ border: 'none', background: 'transparent', cursor: 'pointer' }}><X size={18} /></button>
            </div>
            <form onSubmit={handleCreateQuery} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div><label style={{ fontSize: '0.78rem', fontWeight: 600 }}>Customer Name *</label><input required value={newForm.customer_name} onChange={(e) => setNewForm({ ...newForm, customer_name: e.target.value })} style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #D1CFDD' }} /></div>
              <div><label style={{ fontSize: '0.78rem', fontWeight: 600 }}>Mobile *</label><input required value={newForm.mobile} onChange={(e) => setNewForm({ ...newForm, mobile: e.target.value })} style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #D1CFDD' }} /></div>
              <div><label style={{ fontSize: '0.78rem', fontWeight: 600 }}>Email</label><input type="email" value={newForm.email} onChange={(e) => setNewForm({ ...newForm, email: e.target.value })} style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #D1CFDD' }} /></div>
              <div><label style={{ fontSize: '0.78rem', fontWeight: 600 }}>Destination</label><input value={newForm.destination} onChange={(e) => setNewForm({ ...newForm, destination: e.target.value })} style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #D1CFDD' }} /></div>
              <div><label style={{ fontSize: '0.78rem', fontWeight: 600 }}>Travel Date</label><input type="date" value={newForm.travel_date} onChange={(e) => setNewForm({ ...newForm, travel_date: e.target.value })} style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #D1CFDD' }} /></div>
              <div><label style={{ fontSize: '0.78rem', fontWeight: 600 }}>Budget (INR)</label><input type="number" value={newForm.budget} onChange={(e) => setNewForm({ ...newForm, budget: e.target.value })} style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #D1CFDD' }} /></div>
              <div style={{ gridColumn: '1 / -1' }}><label style={{ fontSize: '0.78rem', fontWeight: 600 }}>Notes</label><textarea rows={3} value={newForm.notes} onChange={(e) => setNewForm({ ...newForm, notes: e.target.value })} style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #D1CFDD' }} /></div>
              <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button type="button" onClick={() => setShowNewModal(false)} style={{ padding: '9px 14px', borderRadius: '8px', border: '1px solid #D1CFDD', background: '#FFFFFF' }}>Cancel</button>
                <button type="submit" style={{ padding: '9px 16px', borderRadius: '8px', border: 'none', background: '#4E4881', color: '#FFFFFF', fontWeight: 700, cursor: 'pointer' }}>Create Query</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
