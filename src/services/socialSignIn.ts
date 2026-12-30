/**
 * "Continue with Microsoft" and "Continue with Apple" (website; Google is in googleSignIn.ts).
 *  - Microsoft: its own sign-in window (authorization code + PKCE, no secret in the browser), which comes
 *    back to /signin-microsoft.html; that page hands the answer to this one over a BroadcastChannel.
 *  - Apple: Apple's own script and window ("Sign in with Apple JS").
 * Both give an ID token, which /api/client-auth.php checks (signature, for us, not expired, email confirmed).
 * Each button shows only once its ID is set on the server (microsoft_client_id, apple_client_id in crm-config.php).
 * Not in the Android app yet: these windows do not work inside an app's web view.
 */
import { clientAuth } from './clientAuth';
import { IS_APP } from './apiBase';

export type SocialProvider = 'microsoft' | 'apple';
export const SOCIAL_NAME: Record<SocialProvider, string> = { microsoft: 'Microsoft', apple: 'Apple' };
export interface SocialToken { idToken: string; nonce: string; name?: string }
export type SocialIds = Partial<Record<SocialProvider, string>>;

export async function socialSignInIds(): Promise<SocialIds> {
  if (IS_APP) return {};
  const c = await clientAuth.config();
  if (c.status !== 'success') return {};
  const ids: SocialIds = {};
  if (c.microsoft_client_id) ids.microsoft = c.microsoft_client_id;
  if (c.apple_client_id) { ids.apple = c.apple_client_id; void loadApple().catch(() => undefined); }
  return ids;
}

const b64url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const random = () => b64url(crypto.getRandomValues(new Uint8Array(32)));

/* ---- Microsoft ------------------------------------------------------------------------------ */

const MS = 'https://login.microsoftonline.com/common/oauth2/v2.0';
let msStop: (() => void) | null = null;

/** opens Microsoft's window; null when the person cancels or starts again. Call it straight from a click. */
async function microsoft(clientId: string): Promise<SocialToken | null> {
  msStop?.();
  // opened before anything is awaited, or the browser blocks it
  const w = 480, h = 640;
  const pop = window.open('about:blank', 'tg-microsoft', `popup,width=${w},height=${h},left=${Math.max(0, window.screenX + (window.outerWidth - w) / 2)},top=${Math.max(0, window.screenY + (window.outerHeight - h) / 2)}`);
  if (!pop) throw new Error('blocked');
  const state = random(), nonce = random(), verifier = random();
  const redirect = `${window.location.origin}/signin-microsoft.html`;
  const challenge = b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  const answer = new Promise<{ code?: string; error?: string } | null>((resolve) => {
    const ch = new BroadcastChannel('tg-microsoft');
    const end = (v: { code?: string; error?: string } | null) => { ch.close(); window.clearTimeout(t); msStop = null; resolve(v); };
    const t = window.setTimeout(() => end(null), 10 * 60000);
    msStop = () => end(null);
    ch.onmessage = (e) => { if (e.data?.state === state) end({ code: e.data.code, error: e.data.error }); };
  });
  pop.location.href = `${MS}/authorize?${new URLSearchParams({
    client_id: clientId, response_type: 'code', response_mode: 'fragment', redirect_uri: redirect, scope: 'openid profile email',
    state, nonce, code_challenge: challenge, code_challenge_method: 'S256', prompt: 'select_account'
  })}`;
  const got = await answer;
  if (!got || got.error === 'access_denied') return null;
  if (!got.code) throw new Error(got.error || 'microsoft');
  const r = await fetch(`${MS}/token`, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: clientId, grant_type: 'authorization_code', code: got.code, redirect_uri: redirect, code_verifier: verifier, scope: 'openid profile email' })
  });
  const j = (await r.json()) as { id_token?: string };
  if (!r.ok || !j.id_token) throw new Error('microsoft token');
  return { idToken: j.id_token, nonce };
}

/* ---- Apple ---------------------------------------------------------------------------------- */

interface AppleId {
  auth: {
    init(o: Record<string, unknown>): void;
    signIn(): Promise<{ authorization?: { id_token?: string; state?: string }; user?: { name?: { firstName?: string; lastName?: string } } }>;
  };
}
const appleNow = () => (window as unknown as { AppleID?: AppleId }).AppleID;
let appleLoad: Promise<AppleId> | null = null;
function loadApple(): Promise<AppleId> {
  const a = appleNow();
  if (a) return Promise.resolve(a);
  return (appleLoad ||= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js';
    s.async = true;
    const fail = () => { appleLoad = null; reject(new Error('apple')); };
    s.onload = () => { const x = appleNow(); if (x) resolve(x); else fail(); };
    s.onerror = fail;
    document.head.appendChild(s);
  }));
}

async function apple(clientId: string): Promise<SocialToken | null> {
  // already loaded in nearly every case (socialSignInIds): then nothing is awaited before the window opens
  const a = appleNow() || (await loadApple());
  const state = random(), nonce = random();
  a.auth.init({ clientId, scope: 'name email', redirectURI: `${window.location.origin}/signin-apple`, state, nonce, usePopup: true });
  try {
    const r = await a.auth.signIn();
    const idToken = r.authorization?.id_token;
    if (!idToken || r.authorization?.state !== state) throw new Error('apple');
    // Apple tells the name only the very first time
    const n = r.user?.name;
    return { idToken, nonce, name: [n?.firstName, n?.lastName].filter(Boolean).join(' ') || undefined };
  } catch (e) {
    if (/popup_closed|user_cancel|cancelled/i.test(String((e as { error?: string })?.error || ''))) return null;
    if (/popup_blocked/i.test(String((e as { error?: string })?.error || ''))) throw new Error('blocked');
    throw e;
  }
}

export const socialToken = (p: SocialProvider, clientId: string) => (p === 'microsoft' ? microsoft(clientId) : apple(clientId));
/** the sign-in box was closed: stop waiting for Microsoft */
export const socialCancel = () => msStop?.();
