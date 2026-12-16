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
/** sent on window when tester mode may have changed (the account menu then asks again) */
export const TESTER_EVENT = 'tg-tester-changed';

/** after a sign-in, or when the site opens for someone signed in: true if tester mode just came on */
export async function claimTester(): Promise<boolean> {
  if (!ON) return false;
  try {
    const r = await fetch(marketplaceUrl('/cab-api/tester/claim'), { method: 'POST', cache: 'no-store', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    if (!r.ok) return false;
    const d = (await r.json()) as { tester?: boolean; already?: boolean };
    const on = d.tester === true && !d.already;
    if (on) window.dispatchEvent(new Event(TESTER_EVENT));
    return on;
  } catch {
    return false;
  }
}

/** after signing out: this browser is a customer's again */
export async function testerOff(): Promise<void> {
  if (!ON) return;
  await fetch(marketplaceUrl('/cab-api/tester-off'), { cache: 'no-store', credentials: 'same-origin', redirect: 'manual' }).catch(() => undefined);
  window.dispatchEvent(new Event(TESTER_EVENT));
}
