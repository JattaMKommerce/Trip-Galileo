import { IS_APP } from './apiBase';
import { MARKETPLACE_LIVE, marketplaceUrl } from './marketplace';

/**
 * Tester mode for the people the owner added in the Developer Portal: they sign in (or sign up) here
 * with that email, like any customer, and the partner server turns on tester mode for this browser
 * (demo partners, test features). The server asks the sign-in backend who is signed in: nothing here
 * says who the person is. For everyone else the answer is simply { tester: false } and nothing changes.
 * Signing out turns it off again.
 */
const ON = MARKETPLACE_LIVE && !IS_APP;
const ASKED = 'tg-tester-asked';

/** after a sign-in (or, once per visit, for someone already signed in): true if tester mode just came on */
export async function claimTester(clientId?: string | number, onceThisVisit = false): Promise<boolean> {
  if (!ON) return false;
  const key = `${ASKED}:${clientId ?? ''}`;
  if (onceThisVisit) {
    try {
      if (sessionStorage.getItem(key)) return false;
      sessionStorage.setItem(key, '1');
    } catch { /* private mode: ask anyway */ }
  }
  try {
    const r = await fetch(marketplaceUrl('/cab-api/tester/claim'), { method: 'POST', cache: 'no-store', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    if (!r.ok) return false;
    const d = (await r.json()) as { tester?: boolean; already?: boolean };
    return d.tester === true && !d.already;
  } catch {
    return false;
  }
}

/** after signing out: this browser is a customer's again */
export async function testerOff(): Promise<void> {
  if (!ON) return;
  try {
    sessionStorage.removeItem(ASKED);
    for (let i = sessionStorage.length - 1; i >= 0; i--) { const k = sessionStorage.key(i); if (k?.startsWith(`${ASKED}:`)) sessionStorage.removeItem(k); }
  } catch { /* private mode */ }
  await fetch(marketplaceUrl('/cab-api/tester-off'), { cache: 'no-store', credentials: 'same-origin', redirect: 'manual' }).catch(() => undefined);
}
