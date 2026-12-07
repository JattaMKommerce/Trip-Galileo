/**
 * Customer login (client portal) — same backend the old tripgalileo.com website uses:
 * POST /ajax/client-auth.php  { action, ...payload }  with a session cookie.
 * We call it through /api/client-auth.php (dev: Vite proxy, prod: public/api/client-auth.php),
 * so the customer never leaves the new website.
 */


import { apiUrl, API_ORIGIN } from './apiBase';
const URL_ = import.meta.env.VITE_CLIENT_AUTH_URL || apiUrl('/api/client-auth.php');

export interface Client {
  id?: number | string;
  name?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  mobile?: string;
  country_code?: string;
  [k: string]: unknown;
}

export interface AuthResponse {
  status: 'success' | 'error';
  message?: string;
  authenticated?: boolean;
  client?: Client;
  request_id?: string;
  needs_profile?: boolean;
  bookings?: Booking[];
}

export interface Booking {
  [k: string]: unknown;
}

// In the mobile app the site runs from the app itself, so tripgalileo.com's sign-in cookie would be a
// third-party cookie (blocked on iPhone). The app sends these calls through the phone's own network
// stack instead (Capacitor's native HTTP), which keeps the cookie like a browser on tripgalileo.com does.
async function callNative(action: string, payload: Record<string, unknown>): Promise<AuthResponse> {
  try {
    const { CapacitorHttp } = await import('@capacitor/core');
    const r = await CapacitorHttp.post({
      url: URL_,
      headers: { 'Content-Type': 'application/json; charset=utf-8', Accept: 'application/json', 'X-TripGalileo-App': '1' },
      data: { ...payload, action },
      responseType: 'json',
      connectTimeout: 20000,
      readTimeout: 35000
    });
    const json = (typeof r.data === 'string' ? JSON.parse(r.data) : r.data) as AuthResponse | null;
    return json && typeof json === 'object' ? json : { status: 'error', message: 'Login service is not available right now. Please try again shortly.' };
  } catch {
    return { status: 'error', message: 'Network problem. Please check your connection and try again.' };
  }
}

async function call(action: string, payload: Record<string, unknown> = {}): Promise<AuthResponse> {
  if (API_ORIGIN) return callNative(action, payload);
  let res: Response;
  try {
    res = await fetch(URL_, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json; charset=utf-8', Accept: 'application/json' },
      body: JSON.stringify({ ...payload, action })
    });
  } catch {
    return { status: 'error', message: 'Network problem. Please check your connection and try again.' };
  }
  const json = (await res.json().catch(() => null)) as AuthResponse | null;
  if (!json) return { status: 'error', message: 'Login service is not available right now. Please try again shortly.' };
  return json;
}

export interface QuotationItem {
  id: number;
  item_title: string;
  description?: string;
  hotel_star?: string;
  trip_type?: string;
  transfer_type?: string;
  airline_name?: string;
  flight_no?: string;
  from_city?: string;
  to_city?: string;
  departure_at?: string;
  arrival_at?: string;
  duration_text?: string;
  baggage_text?: string;
  meal_text?: string;
  total_cost: number;
}

export interface Quotation {
  id: number;
  quotation_no: string;
  query_id: number;
  quotation_title: string;
  service_name?: string;
  adult_count?: number;
  child_count?: number;
  infant_count?: number;
  currency_code: string;
  subtotal: number;
  igst_rate?: number;
  igst_amount?: number;
  cgst_rate?: number;
  cgst_amount?: number;
  sgst_rate?: number;
  sgst_amount?: number;
  tcs_rate?: number;
  tcs_amount?: number;
  tax_total: number;
  total_amount: number;
  notes?: string;
  status: string;
  client_action_status: 'pending' | 'approved' | 'revision_requested';
  client_action_at?: string | null;
  client_action_note?: string;
  approval_version: number;
  items?: QuotationItem[];
}

export interface BillingSchedule {
  id: number;
  payment_title: string;
  entry_type?: string;
  amount: number;
  due_date?: string | null;
  paid_date?: string | null;
  status: string;
  payment_mode?: string;
}

export const clientAuth = {
  session: () => call('session'),
  requestOtp: (p: { country_code: string; mobile: string; name?: string; email?: string }) => call('request_otp', p),
  verifyOtp: (request_id: string, otp: string) => call('verify_otp', { request_id, otp }),
  emailLogin: (email: string, password: string) => call('email_login', { email, password }),
  signup: (p: { name: string; email: string; country_code: string; mobile: string; password: string }) => call('signup_password', p),
  forgotPassword: (email: string) => call('forgot_password', { email }),
  resetPassword: (request_id: string, otp: string, password: string) => call('reset_password', { request_id, otp, password }),
  profile: () => call('profile'),
  updateProfile: (p: Record<string, unknown>) => call('update_profile', p),
  bookings: (category: 'all' | 'package' | 'flight' | 'hotel') => call('bookings', { category }),
  logout: () => call('logout')
};

export function clientDisplayName(c: Client | null | undefined): string {
  if (!c) return '';
  return String(c.name || [c.first_name, c.last_name].filter(Boolean).join(' ') || c.email || c.mobile || 'My account');
}
