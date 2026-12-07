import React, { useEffect, useState } from 'react';
import { Heart, Briefcase, MessageCircle } from 'lucide-react';

/** Shown once, right after someone creates an account: "Hi Aishwarya, welcome to TripGalileo". */
export const WelcomeCard: React.FC<{
  firstName: string;
  agencyName: string;
  onContinue: () => void;
  /** offered when the profile still misses details (date of birth, city …) */
  onProfile?: () => void;
}> = ({ firstName, agencyName, onContinue, onProfile }) => {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const t = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(t);
  }, []);
  const go = (fn: () => void) => { setShown(false); setTimeout(fn, 180); };

  return (
    <div className={`tg-welcome${shown ? ' is-shown' : ''}`} role="dialog" aria-modal="true" aria-labelledby="tg-welcome-title">
      <div className="tg-welcome-card">
        <div className="tg-welcome-top">
          <span className="tg-welcome-avatar" aria-hidden="true">{(firstName.charAt(0) || 'T').toUpperCase()}</span>
        </div>
        <div className="tg-welcome-body">
          <h2 id="tg-welcome-title">Hi {firstName || 'there'},</h2>
          <p className="tg-welcome-lead">welcome to {agencyName}</p>
          <p className="tg-welcome-sub">Your account is ready.</p>
          <ul>
            <li><Heart size={17} /> Save the holidays you love</li>
            <li><Briefcase size={17} /> Follow your trips, payments and documents</li>
            <li><MessageCircle size={17} /> Talk to our travel experts any time</li>
          </ul>
          <button type="button" className="tg-welcome-go" onClick={() => go(onContinue)}>Start exploring</button>
          {onProfile && (
            <button type="button" className="tg-welcome-link" onClick={() => go(onProfile)}>Complete my profile</button>
          )}
        </div>
      </div>
    </div>
  );
};
