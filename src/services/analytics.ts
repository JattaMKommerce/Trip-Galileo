import { MARKETPLACE_LIVE, marketplaceUrl } from './marketplace';
import { IS_APP } from './apiBase';

/**
 * Privacy-friendly visitor analytics, read in the TripGalileo Developer Portal (partner server,
 * src/devportal/analytics.ts). No cookie and nothing personal: a random id for this tab's visit
 * (sessionStorage), the page address without its query string, and the referring site. Nothing is sent
 * when the browser asks not to be tracked (Do Not Track, Global Privacy Control), when the visitor opted
 * out (optOutOfAnalytics), in the mobile app, or while developing.
 */

const OPT_OUT = 'tg-no-analytics';
const PING_MS = 30_000;

function allowed(): boolean {
  if (typeof window === 'undefined' || IS_APP || !MARKETPLACE_LIVE || import.meta.env.DEV) return false;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean; msDoNotTrack?: string };
  if (nav.doNotTrack === '1' || nav.msDoNotTrack === '1' || nav.globalPrivacyControl === true) return false;
  try {
    return localStorage.getItem(OPT_OUT) !== '1';
  } catch {
    return true;
  }
}

function visitId(): string {
  try {
    let v = sessionStorage.getItem('tg-visit');
    if (!v || !/^[A-Za-z0-9_-]{22}$/.test(v)) {
      const b = crypto.getRandomValues(new Uint8Array(16));
      v = btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').slice(0, 22);
      sessionStorage.setItem('tg-visit', v);
    }
    return v;
  } catch {
    return '';
  }
}

function send(t: 'pageview' | 'ping' | 'signup', extra: Record<string, string> = {}) {
  if (!allowed()) return;
  const sid = visitId();
  if (!sid) return;
  const body = JSON.stringify({ sid, t, p: location.pathname, ...extra });
  try {
    fetch(marketplaceUrl('/cab-api/collect'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true, credentials: 'same-origin' }).catch(() => undefined);
  } catch {
    /* never in the visitor's way */
  }
}

let lastPath = '';
let timer: number | undefined;

/** a page was opened (call on every route change) */
export function trackPage(path: string) {
  if (path === lastPath) return;
  const first = !lastPath;
  lastPath = path;
  send('pageview', { r: first ? document.referrer : '' });
  if (timer === undefined && allowed()) {
    // a heartbeat while the page is visible, so the visit's length is known without an exit event
    timer = window.setInterval(() => document.visibilityState === 'visible' && send('ping'), PING_MS);
  }
}

/** a customer account was just created */
export const trackSignup = () => send('signup');

/** the visitor's choice (for a privacy settings link) */
export function optOutOfAnalytics(out: boolean) {
  try {
    if (out) localStorage.setItem(OPT_OUT, '1');
    else localStorage.removeItem(OPT_OUT);
  } catch {
    /* private mode */
  }
}
