/**
 * Customer login (client portal) — same backend the old tripgalileo.com website uses:
 * POST /ajax/client-auth.php  { action, ...payload }  with a session cookie.
 * We call it through /api/client-auth.php (dev: Vite proxy, prod: public/api/client-auth.php),
 * so the customer never leaves the new website.
 */

const URL_ = import.meta.env.VITE_CLIENT_AUTH_URL || '/api/client-auth.php';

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

async function call(action: string, payload: Record<string, unknown> = {}): Promise<AuthResponse> {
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
  bookings: (category: 'package' | 'flight' | 'hotel') => call('bookings', { category }),
  logout: () => call('logout')
};

export function clientDisplayName(c: Client | null | undefined): string {
  if (!c) return '';
  return String(c.name || [c.first_name, c.last_name].filter(Boolean).join(' ') || c.email || c.mobile || 'My account');
}
