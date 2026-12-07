import React, { useEffect, useState } from 'react';
import { Smartphone, Mail, MapPin, Compass, ShieldCheck } from 'lucide-react';
import { googleSignInMode, googleNativeToken } from '../services/googleSignIn';
import { askLocation } from '../services/appTelemetry';
import { markLocationAsked } from './onboardingFlags';

/**
 * The app's first screen on a new phone, like the big travel apps: the brand, a few photos, and the
 * ways in: Google, mobile number, email, or look around as a guest. Then (app 1.4 and later) a short
 * note on why location helps, before the phone's own location prompt.
 */

const SLIDES = [
  { img: 'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=1200&q=80', title: 'Holidays, handpicked', text: 'Dubai, Bali, Kashmir, Europe and 100+ more, planned by experts.' },
  { img: 'https://images.unsplash.com/photo-1598091383021-15ddea10925d?auto=format&fit=crop&w=1200&q=80', title: 'A real person, always', text: 'Your travel expert on WhatsApp and phone, before and during your trip.' },
  { img: 'https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=1200&q=80', title: 'Your trips, in your pocket', text: 'Bookings, payments, vouchers and invoices, all in one place.' }
];


const GoogleG = () => (
  <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 6.9-10.3 6.9-17.7z" />
    <path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z" />
    <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-5 2.3-8.2 2.3-6.2 0-11.5-4.1-13.4-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z" />
  </svg>
);

export const AppWelcomeScreen: React.FC<{
  /** open the sign-in screen at this step */
  onSignIn: (start: 'otp' | 'email') => void;
  /** Google gave us an ID token: sign in with it */
  onGoogle: (idToken: string) => void;
  onGuest: () => void;
}> = ({ onSignIn, onGoogle, onGuest }) => {
  const [i, setI] = useState(0);
  const [google, setGoogle] = useState<string>('');
  const [gError, setGError] = useState('');

  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % SLIDES.length), 4500);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    googleSignInMode().then((g) => setGoogle(g?.mode === 'native' ? g.clientId : '')).catch(() => undefined);
  }, []);
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  const googleTap = async () => {
    setGError('');
    try {
      const t = await googleNativeToken(google);
      if (t) onGoogle(t);
    } catch {
      setGError('Google sign-in is not available on this phone. Please use your mobile number or email.');
    }
  };

  return (
    <div className="ob" role="dialog" aria-modal="true" aria-label="Welcome to TripGalileo">
      <div className="ob-photos" aria-hidden="true">
        {SLIDES.map((s, n) => <img key={s.img} src={s.img} alt="" className={n === i ? 'is-on' : ''} />)}
      </div>
      <div className="ob-top">
        <img src="/images/brand/tripgalileo-mark.svg" alt="" className="ob-mark" />
        <span className="ob-brand">TripGalileo</span>
        <span className="ob-tag">The art of luxury holidays</span>
      </div>
      <div className="ob-caption" aria-live="polite">
        <h1>{SLIDES[i].title}</h1>
        <p>{SLIDES[i].text}</p>
        <div className="ob-dots">{SLIDES.map((_, n) => <span key={n} className={n === i ? 'is-on' : ''} />)}</div>
      </div>
      <div className="ob-sheet">
        {google && (
          <button type="button" className="ob-btn is-google" onClick={() => void googleTap()}><GoogleG /> Continue with Google</button>
        )}
        <button type="button" className="ob-btn is-primary" onClick={() => onSignIn('otp')}><Smartphone size={19} /> Continue with mobile number</button>
        <button type="button" className="ob-btn" onClick={() => onSignIn('email')}><Mail size={19} /> Continue with email</button>
        {gError && <p className="ob-error" role="alert">{gError}</p>}
        <button type="button" className="ob-guest" onClick={onGuest}>Explore as guest</button>
        <p className="ob-fine"><ShieldCheck size={13} /> Secure sign-in. By continuing you agree to our <a href="/terms">Terms</a> and <a href="/privacy">Privacy policy</a>.</p>
      </div>
    </div>
  );
};

/** before the phone's own location prompt: why we ask (the way the big apps do it) */
export const AppLocationAsk: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const [busy, setBusy] = useState(false);
  const done = () => { markLocationAsked(); onDone(); };
  return (
    <div className="perm" role="dialog" aria-modal="true" aria-labelledby="perm-title">
      <div className="perm-art" aria-hidden="true">
        <span className="perm-ring" />
        <span className="perm-ring is-2" />
        <span className="perm-pin"><MapPin size={38} strokeWidth={2} /></span>
        <Compass size={22} className="perm-c1" />
      </div>
      <h1 id="perm-title">Holidays from where you are</h1>
      <p>Allow location and we'll show getaways near you, departures from your city and the weather where you're going.</p>
      <ul>
        <li>Only while you use the app</li>
        <li>Never shared or sold</li>
        <li>Change it any time in Settings</li>
      </ul>
      <div className="perm-actions">
        <button type="button" className="ob-btn is-primary" disabled={busy} onClick={async () => { setBusy(true); await askLocation(); done(); }}>
          {busy ? 'One moment…' : 'Allow location'}
        </button>
        <button type="button" className="ob-guest" onClick={done}>Not now</button>
      </div>
    </div>
  );
};
