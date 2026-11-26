export const QUERY_STATUSES = [
  'New',
  'Contacted',
  'Quote Sent',
  'Negotiation',
  'Confirmed',
  'On Hold',
  'Lost'
] as const;

export type QueryStatus = (typeof QUERY_STATUSES)[number];
export type QueryPriority = 'Hot' | 'Warm' | 'Cold';

export type PermissionMatrix = Record<string, Record<string, boolean>>;

export interface CrmUser {
  id: number;
  name: string;
  email: string;
  role: string;
  active?: number;
  created_at?: string;
  permissions?: PermissionMatrix;
}

export interface CrmRole {
  id: number;
  role_key: string;
  role_name: string;
  description: string;
  is_system: number;
  permissions: PermissionMatrix;
}

export interface AuditLogEntry {
  id: number;
  actor_id: number | null;
  actor_name: string;
  actor_role: string;
  action: string;
  module_key: string;
  record_id: number | null;
  summary: string;
  before_json: string;
  after_json: string;
  ip_address: string;
  created_at: string;
}

export function can(user: CrmUser | null, moduleKey: string, actionKey: string): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  return Boolean(user.permissions?.[moduleKey]?.[actionKey]);
}

export interface CrmQuery {
  id: number;
  query_code: string;
  client_id: number | null;
  customer_name: string;
  mobile: string;
  email: string;
  destination: string;
  package_title: string;
  package_slug: string;
  service_type: string;
  travel_date: string;
  nights: number;
  adults: number;
  children: number;
  budget: number;
  status: QueryStatus;
  priority: QueryPriority;
  source: string;
  page: string;
  utm_json: string;
  assigned_to: number | null;
  assigned_name?: string | null;
  follow_up_at: string;
  notes_summary: string;
  created_at: string;
  updated_at: string;
}

export interface TimelineEntry {
  id: number;
  query_id: number;
  action_type: string;
  description: string;
  created_by: string;
  created_at: string;
}

export interface CrmClient {
  id: number;
  name: string;
  mobile: string;
  email: string;
  city: string;
  query_count: number;
  total_budget: number;
  created_at: string;
  updated_at: string;
}

export interface QueryStats {
  byStatus: Array<{ status: string; count: number; value: number }>;
  followupsDue: number;
}

export interface DashboardData {
  totalQueries: number;
  confirmedBookings: number;
  confirmedValue: number;
  upcomingDeparturesCount: number;
  collectionReceived: number;
  pendingSupplierTotal: number;
  todaysFollowups: Array<{ id: number; query_code: string; customer_name: string; destination: string; follow_up_at: string; status: string }>;
  pipeline: Array<{ status: string; count: number; value: number }>;
  serviceMix: Array<{ service: string; count: number }>;
  pendingSupplierPayments: Array<{ id: number; invoice_no: string; party_name: string; amount: number; due_date: string; status: string }>;
  upcomingTours: Array<{ id: number; booking_code: string; client_name: string; destination: string; travel_start: string; pax_summary: string }>;
  invoiceStatus: Array<{ status: string; count: number; amount: number }>;
  monthlyTrend: Array<{ month: string; total: number; won: number }>;
}

const BASE = '/api/local-crm';

async function api<T>(path: string, opts: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(opts.headers || {})
    },
    ...opts
  });
  const json = await res.json().catch(() => ({ status: 'error', message: 'Invalid response' }));
  if (!res.ok || json.status === 'error') {
    throw new Error(json.message || `Request failed (${res.status})`);
  }
  return json as T;
}

export const localCrm = {
  me: () => api<{ authenticated: boolean; user: CrmUser | null }>('/auth/me'),
  login: (email: string, password: string) =>
    api<{ user: CrmUser }>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  logout: () => api('/auth/logout', { method: 'POST' }),
  getUsers: () => api<{ users: CrmUser[] }>('/users'),
  search: (q: string) =>
    api<{ results: Array<{ id: number; code: string; title: string; sub: string; module: string }> }>(`/search?q=${encodeURIComponent(q)}`),
  getDashboard: (userId = 'all') => api<{ dashboard: DashboardData }>(`/dashboard?user_id=${encodeURIComponent(userId)}`),

  getClients: (q = '') => api<{ clients: CrmClient[] }>(`/clients${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  createClient: (payload: Record<string, unknown>) => api('/clients', { method: 'POST', body: JSON.stringify(payload) }),

  getCompanies: () => api<{ companies: Array<Record<string, unknown>> }>('/companies'),
  createCompany: (payload: Record<string, unknown>) => api('/companies', { method: 'POST', body: JSON.stringify(payload) }),

  getQueries: (params: Record<string, string>) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== ''));
    return api<{ queries: CrmQuery[]; stats: QueryStats }>(`/queries${qs.toString() ? `?${qs}` : ''}`);
  },
  createQuery: (payload: Record<string, unknown>) =>
    api<{ query: CrmQuery }>('/queries', { method: 'POST', body: JSON.stringify(payload) }),
  getQueryDetail: (id: number) =>
    api<{ query: CrmQuery; timeline: TimelineEntry[] }>(`/queries/${id}`),
  updateQuery: (id: number, payload: Record<string, unknown>) =>
    api<{ query: CrmQuery; timeline: TimelineEntry[] }>(`/queries/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }),
  deleteQuery: (id: number) => api(`/queries/${id}`, { method: 'DELETE' }),
  addNote: (id: number, action_type: 'note' | 'call' | 'whatsapp' | 'email' | 'followup', description: string) =>
    api<{ timeline: TimelineEntry[] }>(`/queries/${id}/notes`, {
      method: 'POST',
      body: JSON.stringify({ action_type, description })
    }),

  getItineraries: () => api<{ itineraries: Array<Record<string, unknown>> }>('/itineraries'),
  createItinerary: (payload: Record<string, unknown>) => api('/itineraries', { method: 'POST', body: JSON.stringify(payload) }),
  toggleItineraryWebsite: (id: number, website_show: boolean) =>
    api(`/itineraries/${id}`, { method: 'PATCH', body: JSON.stringify({ website_show }) }),

  getBookings: () => api<{ bookings: Array<Record<string, unknown>> }>('/bookings'),
  createBooking: (payload: Record<string, unknown>) => api('/bookings', { method: 'POST', body: JSON.stringify(payload) }),

  getPayments: () => api<{ payments: Array<Record<string, unknown>> }>('/payments'),
  createPayment: (payload: Record<string, unknown>) => api('/payments', { method: 'POST', body: JSON.stringify(payload) }),
  markPaymentStatus: (id: number, status: string) =>
    api(`/payments/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }),

  getActivities: () => api<{ activities: Array<Record<string, unknown>> }>('/activities'),
  createActivity: (payload: Record<string, unknown>) => api('/activities', { method: 'POST', body: JSON.stringify(payload) }),
  toggleActivity: (id: number, status: string) =>
    api(`/activities/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }),

  getMasters: () => api<{ masters: Array<Record<string, unknown>> }>('/masters'),
  createMaster: (payload: Record<string, unknown>) => api('/masters', { method: 'POST', body: JSON.stringify(payload) }),

  getComms: (channel?: string) =>
    api<{ logs: Array<Record<string, unknown>> }>(`/comms${channel ? `?channel=${channel}` : ''}`),
  sendComm: (payload: Record<string, unknown>) => api('/comms', { method: 'POST', body: JSON.stringify(payload) }),

  getAttendance: () => api<{ activeShift: Record<string, unknown> | null; logs: Array<Record<string, unknown>> }>('/attendance'),
  toggleAttendance: () => api<{ checkedIn: boolean }>('/attendance/toggle', { method: 'POST' }),

  getMarketing: () => api<{ campaigns: Array<Record<string, unknown>> }>('/marketing'),
  createCampaign: (payload: Record<string, unknown>) => api('/marketing', { method: 'POST', body: JSON.stringify(payload) }),

  getSettings: () => api<{ settings: Record<string, string> }>('/settings'),
  saveSettings: (payload: Record<string, string>) => api('/settings', { method: 'POST', body: JSON.stringify(payload) }),

  getAdminUsers: () => api<{ users: CrmUser[] }>('/admin/users'),
  createAdminUser: (payload: { name: string; email: string; password: string; role: string }) =>
    api<{ user: CrmUser }>('/admin/users', { method: 'POST', body: JSON.stringify(payload) }),
  updateAdminUser: (id: number, payload: { name?: string; role?: string; active?: boolean }) =>
    api<{ user: CrmUser }>(`/admin/users/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),

  getRoles: () =>
    api<{ roles: CrmRole[]; modules: Array<{ key: string; label: string }>; actions: string[] }>('/roles'),
  updateRolePermissions: (roleKey: string, permissions: PermissionMatrix) =>
    api<{ role_key: string; permissions: PermissionMatrix }>(`/roles/${roleKey}/permissions`, {
      method: 'PATCH',
      body: JSON.stringify({ permissions })
    }),

  getAuditLogs: (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== ''));
    return api<{ logs: AuditLogEntry[] }>(`/audit-logs${qs.toString() ? `?${qs}` : ''}`);
  }
};
