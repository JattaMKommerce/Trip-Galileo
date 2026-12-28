import React, { useEffect, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { navigate } from '../../router';
import { B2bAccount, b2bActivity } from '../../services/b2b';
import { TierRing } from '../layout/AccountMenu';
import '../../styles/rewards.css';

const PLAN: Record<B2bAccount['status'], string> = { new: 'Not started yet', active: 'Free trial', paused: 'Paused', declined: 'Not approved' };

/** the name at the top right and its menu: the customer site's account menu (layout/AccountMenu.tsx), for a business */
export const BusinessMenu: React.FC<{ a: B2bAccount; signOut: () => void }> = ({ a, signOut }) => {
  const [open, setOpen] = useState(false);
  const [steps, setSteps] = useState<[done: number, all: number] | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    b2bActivity().then((r) => setSteps([r.setup.filter((s) => s.at).length, r.setup.length])).catch(() => undefined);
    const out = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); box.current?.querySelector('button')?.focus(); } };
    document.addEventListener('mousedown', out); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', out); document.removeEventListener('keydown', esc); };
  }, [open]);
  const first = a.name.split(' ')[0] || a.businessName;
  const go = (to: string) => { setOpen(false); navigate(to); };
  const left = a.access.left, late = a.access.phase === 'over' || a.access.phase === 'locked';
  const state = a.access.phase === 'paid' ? 'Active' : late ? (a.access.phase === 'locked' ? 'Locked' : 'Activate now') : PLAN[a.status];
  return (
    <div className="nav-account b2b-me" ref={box}>
      <button type="button" className="nav-account-btn" onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="menu" data-testid="b2b-me"><span className="nav-avatar">{first.charAt(0).toUpperCase()}</span><span className="nav-account-who"><b>{first}</b><small className={late ? 'is-late' : ''}>{a.order ? state : 'My account'}</small></span></button>
      {open && <div className="am" role="menu" data-testid="b2b-menu">
        <div className="am-who"><div><b>Hi, {first}</b><span>{a.email}</span></div>{a.order && <span className="am-tier" data-testid="b2b-plan">{state}</span>}</div>
        {a.order && <div className="am-cash">
          <span className="am-cash-l">{a.access.phase === 'paid' ? 'Your plan' : 'Free trial'}</span>
          <b>{a.status !== 'active' || left === null ? `${a.trial.days} days` : `${left} ${left === 1 ? 'day' : 'days'} left`}</b>
          <button type="button" role="menuitem" className="am-progress" onClick={() => go('/b2b?tab=account')}>
            <TierRing r={{ enabled: true, signedIn: true, tier: { name: '', elements: steps?.[0] ?? 0, year: 0, next: { name: '', at: steps?.[1] ?? 1, need: 0 } } }} />
            <span><b>See your setup</b><small>{steps ? `${steps[0]} of ${steps[1]} done` : 'Loading…'}</small></span><ChevronRight size={20} />
          </button>
        </div>}
        <div className="am-links">
          <button type="button" role="menuitem" onClick={() => go('/b2b?tab=account')} data-testid="b2b-tab-account">Account</button>
          {!a.order ? <button type="button" role="menuitem" onClick={() => go('/b2b/join?step=trial')}>Finish my sign-up</button> : <>
            <button type="button" role="menuitem" onClick={() => go('/b2b?tab=website')}>My website</button>
            <button type="button" role="menuitem" onClick={() => go('/b2b?tab=crm')}>My CRM</button></>}
          <button type="button" role="menuitem" onClick={() => go('/contact')}>Support</button>
        </div>
        <div className="am-out"><button type="button" role="menuitem" onClick={() => { setOpen(false); signOut(); }} data-testid="b2b-out">Sign out</button></div>
      </div>}
    </div>
  );
};
