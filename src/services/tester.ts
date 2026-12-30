import { useEffect, useState } from 'react';
import { IS_APP } from './apiBase';
import { cabApi } from './cabApi';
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

// ---------------------------------------------------------------- is this browser a tester's now?
/**
 * New features show only to testers until the owner says they are ready. Asked once per page load and
 * shared by every caller; asked again after a sign-in or sign-out (TESTER_EVENT).
 */
let asked: Promise<boolean> | null = null;
if (typeof window !== 'undefined') window.addEventListener(TESTER_EVENT, () => { asked = null; });
export const testerNow = (): Promise<boolean> => (asked ??= cabApi<{ tester: boolean }>('/tester').then((r) => !!r.tester).catch(() => false));

/** null while asking, then true or false */
export function useTester(): boolean | null {
  const [t, setT] = useState<boolean | null>(null);
  useEffect(() => {
    let gone = false;
    const ask = () => void testerNow().then((v) => { if (!gone) setT(v); });
    ask();
    window.addEventListener(TESTER_EVENT, ask);
    return () => { gone = true; window.removeEventListener(TESTER_EVENT, ask); };
  }, []);
  return t;
}

/** pet-friendly travel (hotels, food, rides, flights, holidays): testers only until the owner turns it on */
export const PETS_FOR_EVERYONE = false;
export function usePets(): boolean {
  const t = useTester();
  return PETS_FOR_EVERYONE || t === true;
}

/** video call support with Hannah: testers only until her support clips are installed and the owner turns it on */
export const SUPPORT_CALL_FOR_EVERYONE = false;
export function useSupportCall(): boolean {
  const t = useTester();
  return SUPPORT_CALL_FOR_EVERYONE || t === true || import.meta.env.DEV;
}

/** Ask Lexi (select text anywhere, ask Lexi about it): on for everyone since 2026-12-30 (owner OK) */
export const ASK_LEXI_FOR_EVERYONE = true;
export function useAskLexi(): boolean {
  const t = useTester();
  return ASK_LEXI_FOR_EVERYONE || t === true || import.meta.env.DEV;
}

/** cruises (search tab and /cruises): on for everyone since 2026-12-24 (owner OK) */
export const CRUISES_FOR_EVERYONE = true;
export function useCruises(): boolean {
  const t = useTester();
  return CRUISES_FOR_EVERYONE || t === true || import.meta.env.DEV;
}
