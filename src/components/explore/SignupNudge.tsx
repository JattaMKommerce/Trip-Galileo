import React, { useEffect, useState } from 'react';
import { Heart, X } from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { openTripBoard } from '../voyage/tripBoard';

/**
 * When a guest saves their first trip to the wishlist (TripCard / ExploreBelow fire `tg:signup-nudge`),
 * a small note slides up at the bottom: the trip is saved, and signing in keeps it on every device.
 * It never blocks the page and hides itself after a few seconds; there is no timed sign-up popup.
 */
const SHOW_MS = 7000;

export const SignupNudge: React.FC = () => {
  const { client, openSignIn } = useSite();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const on = () => setOpen(true);
    window.addEventListener('tg:signup-nudge', on);
    return () => window.removeEventListener('tg:signup-nudge', on);
  }, []);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => setOpen(false), SHOW_MS);
    return () => window.clearTimeout(t);
  }, [open]);

  if (!open || client) return null;
  return (
    <div className="sn-toast" role="status">
      <Heart size={18} fill="currentColor" className="sn-toast-heart" aria-hidden="true" />
      <span className="sn-toast-text">
        <b>Saved to your wishlist</b>
        <small>Sign in to keep it on all your devices.</small>
      </span>
      <button type="button" className="sn-toast-link" onClick={() => { setOpen(false); openTripBoard(); }}>View</button>
      <button type="button" className="sn-toast-btn" onClick={() => { setOpen(false); openSignIn(); }}>Sign in</button>
      <button type="button" className="sn-toast-x" onClick={() => setOpen(false)} aria-label="Close"><X size={16} /></button>
    </div>
  );
};
