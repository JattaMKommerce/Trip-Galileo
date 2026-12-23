/**
 * The signed-in account menu (Navbar → name), laid out like Expedia's: who is signed in, then (testers,
 * while TripGalileo Rewards is not public) the tier, TripGalileo Cash and the way to the next tier, then
 * Account, List of favorites, Discover TripGalileo Rewards, Feedback, and Sign out.
 */
import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronRight, Info, X } from 'lucide-react';
import { navigate } from '../../router';
import { openTripBoard } from '../voyage/tripBoard';
import { TesterAccess } from '../auth/TesterAccess';
import { submitLead } from '../../services/leads';
import { cash, progressLine, type Rewards } from '../../services/rewards';
import type { Client } from '../../services/clientAuth';
import '../../styles/rewards.css';

/** a small ring: how far to the next tier */
export const TierRing: React.FC<{ r: Rewards; size?: number }> = ({ r, size = 34 }) => {
  const t = r.tier;
  const p = !t ? 0 : !t.next ? 1 : Math.min(1, t.elements / Math.max(1, t.next.at));
  const R = size / 2 - 3;
  const C = 2 * Math.PI * R;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="am-ring" aria-hidden="true">
      <circle cx={size / 2} cy={size / 2} r={R} fill="none" stroke="var(--sm-border)" strokeWidth="3" />
      <circle cx={size / 2} cy={size / 2} r={R} fill="none" stroke="var(--sm-blue)" strokeWidth="3" strokeLinecap="round"
        strokeDasharray={`${Math.max(0.001, p) * C} ${C}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
    </svg>
  );
};

const FeedbackDialog: React.FC<{ client: Client; onClose: () => void }> = ({ client, onClose }) => {
  const [rating, setRating] = useState(0);
  const [text, setText] = useState('');
  const [mobile, setMobile] = useState(String(client.mobile || ''));
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState('');
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rating) return setErr('Please pick how your experience was.');
    if (text.trim().length < 3) return setErr('Please tell us a little more.');
    if (mobile.replace(/\D/g, '').length < 10) return setErr('Please enter your 10-digit mobile number so we can reply.');
    setBusy(true);
    setErr('');
    try {
      const name = String(client.name || [client.first_name, client.last_name].filter(Boolean).join(' ') || 'Website customer');
      await submitLead({ source: 'contact', name, mobile, email: client.email ? String(client.email) : undefined, notes: `Website feedback, ${rating} of 5: ${text.trim().slice(0, 1500)}` });
      setDone(true);
    } catch {
      setErr('Could not send right now. Please try again.');
    } finally {
      setBusy(false);
    }
  };
  const faces = ['Very poor', 'Poor', 'Okay', 'Good', 'Excellent'];
  return (
    <div className="am-fb-back" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <form className="am-fb" role="dialog" aria-modal="true" aria-labelledby="am-fb-title" onSubmit={send} data-testid="feedback-dialog">
        <button type="button" className="am-fb-x" onClick={onClose} aria-label="Close"><X size={18} /></button>
        {done ? (
          <div className="am-fb-done" data-testid="feedback-done">
            <h2 id="am-fb-title">Thank you</h2>
            <p>Your feedback reached our team. If you asked something, we will reply on your mobile or email.</p>
            <button type="button" className="am-fb-send" onClick={onClose}>Close</button>
          </div>
        ) : (
          <>
            <h2 id="am-fb-title">Tell us how we are doing</h2>
            <p>What worked, what did not, what you would like to see on TripGalileo.</p>
            <div className="am-fb-rate" role="radiogroup" aria-label="Your experience">
              {faces.map((f, i) => (
                <button key={f} type="button" role="radio" aria-checked={rating === i + 1} className={rating === i + 1 ? 'is-on' : ''} onClick={() => setRating(i + 1)} data-testid={`feedback-rate-${i + 1}`}>
                  <b>{i + 1}</b><small>{f}</small>
                </button>
              ))}
            </div>
            <label className="am-fb-l" htmlFor="am-fb-text">Your feedback</label>
            <textarea id="am-fb-text" value={text} onChange={(e) => setText(e.target.value)} rows={4} maxLength={1500} data-testid="feedback-text" />
            {!String(client.mobile || '') && (
              <>
                <label className="am-fb-l" htmlFor="am-fb-mob">Mobile number (for our reply)</label>
                <input id="am-fb-mob" value={mobile} onChange={(e) => setMobile(e.target.value)} inputMode="tel" maxLength={15} />
              </>
            )}
            {err && <p className="am-fb-err" role="alert">{err}</p>}
            <button type="submit" className="am-fb-send" disabled={busy} data-testid="feedback-send">{busy ? 'Sending…' : 'Send feedback'}</button>
          </>
        )}
      </form>
    </div>
  );
};

export const AccountMenu: React.FC<{ client: Client; firstName: string; rewards: Rewards | null; tester: boolean; onClose: () => void; signOut: () => Promise<void> | void }> = ({ client, firstName, rewards, tester, onClose, signOut }) => {
  const [feedback, setFeedback] = useState(false);
  const on = !!rewards?.enabled && !!rewards.signedIn && !!rewards.tier;
  const go = (to: string) => { onClose(); navigate(to); };
  return (
    <>
      <div className={`am${tester ? ' with-tester' : ''}`} role="menu" data-testid="account-menu">
        <div className="am-who">
          <div>
            <b>Hi, {firstName}</b>
            {client.email && <span>{String(client.email)}</span>}
          </div>
          {on && <span className="am-tier" data-testid="account-tier">{rewards!.tier!.name}</span>}
        </div>
        {on && (
          <div className="am-cash">
            <span className="am-cash-l">TripGalileo Cash <span className="am-info" title="Cash you earn on your bookings. It becomes yours to use once your trip is over."><Info size={15} /></span></span>
            <b data-testid="account-cash">{cash(rewards!.cash?.available || 0)}</b>
            {(rewards!.cash?.pending || 0) > 0 && <small className="am-pending">{cash(rewards!.cash!.pending)} pending until your trip is over</small>}
            <button type="button" role="menuitem" className="am-progress" onClick={() => go('/account/rewards')} data-testid="account-see-rewards">
              <TierRing r={rewards!} />
              <span><b>See your rewards</b><small>{progressLine(rewards!)}</small></span>
              <ChevronRight size={20} />
            </button>
          </div>
        )}
        <div className="am-links">
          <button type="button" role="menuitem" onClick={() => go('/account/profile')} data-testid="account-account">Account</button>
          <button type="button" role="menuitem" onClick={() => { onClose(); openTripBoard(); }} data-testid="account-favorites">List of favorites</button>
          {on && <button type="button" role="menuitem" onClick={() => go('/account/rewards')} data-testid="account-discover">Discover TripGalileo Rewards</button>}
          {tester && <button type="button" role="menuitem" onClick={() => setFeedback(true)} data-testid="account-feedback">Feedback</button>}
        </div>
        {tester && <div className="am-tester"><TesterAccess onClose={onClose} /></div>}
        <div className="am-out">
          <button type="button" role="menuitem" onClick={async () => { onClose(); await signOut(); }} data-testid="account-signout">Sign out</button>
        </div>
      </div>
      {feedback && createPortal(<FeedbackDialog client={client} onClose={() => { setFeedback(false); onClose(); }} />, document.body)}
    </>
  );
};
