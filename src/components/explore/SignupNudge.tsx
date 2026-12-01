import React, { useCallback, useEffect, useState } from 'react';
import { X, Heart, FileCheck2, Zap, Smartphone, Mail } from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { useRoute } from '../../router';
import { img } from '../../data/images';

/**
 * Sign-up popup for visitors who are not signed in (travel-portal style).
 * - Opens once after a short delay on marketplace pages, or when a guest saves their first trip to the wishlist
 *   (TripCard fires the `tg:signup-nudge` event).
 * - Never shows on the business page, account pages, or while another dialog is open.
 * - After closing, it stays away for 3 days.
 */
const KEY = 'tg.signupNudge.closedAt';
const SNOOZE_MS = 3 * 24 * 60 * 60 * 1000;
const DELAY_MS = 9000;

const snoozed = () => {
  try { return Date.now() - Number(localStorage.getItem(KEY) || 0) < SNOOZE_MS; } catch { return false; }
};
const otherDialogOpen = () => document.body.style.overflow === 'hidden' || !!document.querySelector('[role="dialog"][aria-modal="true"]');

export const SignupNudge: React.FC = () => {
  const { client, clientReady, openSignIn } = useSite();
  const { path } = useRoute();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<'visit' | 'wishlist'>('visit');
  const allowed = clientReady && !client && path !== '/' && !path.startsWith('/interactive-demo') && !path.startsWith('/account') && !path.startsWith('/crm') && path !== '/enquiry';

  const show = useCallback((why: 'visit' | 'wishlist') => {
    if (!allowed) return;
    if (why === 'visit' && snoozed()) return;
    if (otherDialogOpen()) return;
    setReason(why);
    setOpen(true);
  }, [allowed]);

  // timed, once per visit
  useEffect(() => {
    if (!allowed || snoozed() || sessionStorage.getItem('tg.signupNudge.shown')) return;
    let tries = 0;
    const tick = () => {
      if (otherDialogOpen() && tries++ < 6) { t = window.setTimeout(tick, 5000); return; }
      sessionStorage.setItem('tg.signupNudge.shown', '1');
      show('visit');
    };
    let t = window.setTimeout(tick, DELAY_MS);
    return () => window.clearTimeout(t);
  }, [allowed, show]);

  // when a guest saves their first trip
  useEffect(() => {
    const on = () => window.setTimeout(() => show('wishlist'), 700);
    window.addEventListener('tg:signup-nudge', on);
    return () => window.removeEventListener('tg:signup-nudge', on);
  }, [show]);

  useEffect(() => { if (client) setOpen(false); }, [client]);

  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  });

  const close = () => {
    setOpen(false);
    try { localStorage.setItem(KEY, String(Date.now())); } catch { /* private mode */ }
  };
  const signIn = () => { setOpen(false); openSignIn(); };

  if (!open) return null;
  return (
    <div className="sn-overlay" onClick={close} role="dialog" aria-modal="true" aria-label="Sign up or log in">
      <div className="sn" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="sn-x" onClick={close} aria-label="Close"><X size={18} /></button>
        <div className="sn-art">
          <img src={img('maldives2', 700)} alt="" />
          <div className="sn-art-text">
            <b>{reason === 'wishlist' ? 'Saved to your wishlist ♥' : 'Travel smarter with TripGalileo'}</b>
            <ul>
              <li><Heart size={15} /> Keep a wishlist of trips you love</li>
              <li><FileCheck2 size={15} /> Track enquiries, quotes & bookings</li>
              <li><Zap size={15} /> Faster requests, details filled in</li>
            </ul>
          </div>
        </div>
        <div className="sn-form">
          <h3>Login or create an account</h3>
          <p>It takes under a minute. No password needed with your mobile.</p>
          <button type="button" className="bz-btn is-primary sn-main" onClick={signIn}><Smartphone size={17} /> Continue with mobile number</button>
          <button type="button" className="bz-btn is-glass sn-alt" onClick={signIn}><Mail size={17} /> Use email instead</button>
          <button type="button" className="sn-later" onClick={close}>Maybe later</button>
          <small>By continuing you agree to our <a href="/terms">Terms</a> and <a href="/privacy">Privacy policy</a>.</small>
        </div>
      </div>
    </div>
  );
};
