import React, { useEffect, useState } from 'react';
import { BadgeCheck, Building2, Car, FlaskConical, Smartphone } from 'lucide-react';
import { navigate } from '../../router';
import { IS_APP } from '../../services/apiBase';
import { MARKETPLACE_LIVE, marketplaceUrl } from '../../services/marketplace';
import { TESTER_EVENT } from '../../services/tester';

/**
 * Tester mode: a person the owner added in the Developer Portal signs in on this website with that email
 * (services/tester.ts); their browser then gets a personal tester pass, and "Tester quick access" (demo
 * partner portals, demo bookings) shows in the account menu and the sign-in window. Customers see nothing
 * of it. Removing the person in the portal, or signing out, ends it. The server checks the pass.
 */
export function useTester(): boolean {
  const [tester, setTester] = useState(false);
  useEffect(() => {
    if (!MARKETPLACE_LIVE || IS_APP) return;
    let live = true;
    const ask = () =>
      fetch(marketplaceUrl('/cab-api/tester'), { cache: 'no-store', credentials: 'same-origin' })
        .then((r) => (r.ok ? r.json() : { tester: false }))
        .then((d: { tester?: boolean }) => live && setTester(d.tester === true))
        .catch(() => undefined);
    void ask();
    // tester mode came on (after a sign-in) or went off (sign-out)
    window.addEventListener(TESTER_EVENT, ask);
    return () => { live = false; window.removeEventListener(TESTER_EVENT, ask); };
  }, []);
  return tester;
}

export const TesterAccess: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const go = (path: string) => { onClose(); navigate(path); };
  return (
    <div className="tester-box" role="region" aria-label="Tester quick access">
      <div className="tester-head"><FlaskConical size={15} /> Tester quick access <span>only testers see this</span></div>
      <div className="tester-grid">
        <a className="tester-btn" href={marketplaceUrl('/cab-partner/demo/cab')}><Car size={16} /> Cab partner<small>demo portal</small></a>
        <a className="tester-btn" href={marketplaceUrl('/cab-partner/demo/stay')}><Building2 size={16} /> Hotel partner<small>demo portal</small></a>
        <a className="tester-btn" href={marketplaceUrl('/drive/')}><BadgeCheck size={16} /> Chauffeur portal<small>driver sign-up</small></a>
        <a className="tester-btn" href={marketplaceUrl('/driver')}><Smartphone size={16} /> Driver app<small>rides and earnings</small></a>
        <button type="button" className="tester-btn" onClick={() => go('/quotes/new?city=Goa')}><FlaskConical size={16} /> Ask for quotes<small>demo, Goa</small></button>
      </div>
    </div>
  );
};

