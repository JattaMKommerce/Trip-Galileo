/**
 * "Continue with Google".
 *  - Website: Google's own button (Google Identity Services).
 *  - App (1.4 and later): the phone's Google account picker (the SocialLogin plugin); Google does not
 *    allow its sign-in page inside an app's web view, so older app versions do not show the button.
 * Either way the result is a Google ID token, which /api/client-auth.php checks with Google.
 * Shown only once a Google client ID is set on the server (google_client_id in crm-config.php).
 */
import { clientAuth } from './clientAuth';
import { IS_APP } from './apiBase';

export type GoogleMode = 'native' | 'web';

interface NativeSocialLogin {
  initialize(o: { google: { webClientId: string; mode: 'online' } }): Promise<void>;
  login(o: { provider: 'google'; options: Record<string, unknown> }): Promise<{ result?: { idToken?: string | null } }>;
  logout(o: { provider: 'google' }): Promise<void>;
}

let native: NativeSocialLogin | null = null;
let nativeReady: Promise<void> | null = null;

// A Capacitor plugin answers to any property, `then` included, so it is never returned from an async
// function (awaiting it would wait forever): this only says whether it is there and sets `native`.
async function loadNative(): Promise<boolean> {
  try {
    const { Capacitor, registerPlugin } = await import('@capacitor/core');
    if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('SocialLogin')) return false;
    native ||= registerPlugin<NativeSocialLogin>('SocialLogin');
    return true;
  } catch {
    return false;
  }
}

/** which Google button this screen can offer (null: none) */
export async function googleSignInMode(): Promise<{ mode: GoogleMode; clientId: string } | null> {
  const cfg = await clientAuth.config();
  const clientId = cfg.status === 'success' ? String(cfg.google_client_id || '') : '';
  if (!clientId) return null;
  if (IS_APP) return (await loadNative()) ? { mode: 'native', clientId } : null;
  return { mode: 'web', clientId };
}

/** the app: opens the phone's Google account picker → a Google ID token (null when cancelled) */
export async function googleNativeToken(clientId: string): Promise<string | null> {
  if (!(await loadNative()) || !native) return null;
  const p = native;
  nativeReady ||= p.initialize({ google: { webClientId: clientId, mode: 'online' } });
  await nativeReady;
  try {
    const r = await p.login({ provider: 'google', options: {} });
    return r.result?.idToken || null;
  } catch (e) {
    const m = String((e as Error)?.message || e);
    if (/cancel/i.test(m)) return null;
    throw e;
  }
}

/** signing out of TripGalileo also forgets the Google account choice on the phone */
export async function googleNativeSignOut() {
  const p = (await loadNative()) ? native : null;
  if (p && nativeReady) await p.logout({ provider: 'google' }).catch(() => undefined);
}

/* ---- the website: Google's button ---------------------------------------------------------- */

interface Gsi {
  accounts: {
    id: {
      initialize(o: Record<string, unknown>): void;
      renderButton(el: HTMLElement, o: Record<string, unknown>): void;
      cancel(): void;
    };
  };
}

let gsiLoad: Promise<Gsi> | null = null;
function loadGsi(): Promise<Gsi> {
  const w = window as unknown as { google?: Gsi };
  if (w.google?.accounts?.id) return Promise.resolve(w.google);
  return (gsiLoad ||= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => (w.google?.accounts?.id ? resolve(w.google) : reject(new Error('gsi')));
    s.onerror = () => { gsiLoad = null; reject(new Error('gsi')); };
    document.head.appendChild(s);
  }));
}

/** draws Google's button in `el`; `onToken` gets the ID token after the person picks an account */
export async function renderGoogleButton(el: HTMLElement, clientId: string, onToken: (idToken: string) => void) {
  const g = await loadGsi();
  g.accounts.id.initialize({
    client_id: clientId,
    callback: (r: { credential?: string }) => r.credential && onToken(r.credential),
    ux_mode: 'popup',
    itp_support: true,
    use_fedcm_for_prompt: true
  });
  el.innerHTML = '';
  g.accounts.id.renderButton(el, { type: 'standard', theme: 'outline', size: 'large', text: 'continue_with', shape: 'pill', logo_alignment: 'center', width: Math.min(400, Math.max(240, el.clientWidth || 320)) });
}
