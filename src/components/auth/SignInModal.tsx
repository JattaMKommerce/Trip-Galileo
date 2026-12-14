import React, { useEffect, useRef, useState } from 'react';
import { X, ShieldCheck, Smartphone, Mail, ArrowLeft, Eye, EyeOff, Check, Loader2, RotateCw, Car, Building2, LayoutDashboard, FlaskConical } from 'lucide-react';
import { clientAuth, humanCheck, Client, AuthResponse, passwordProblem, passwordStrength } from '../../services/clientAuth';
import { HumanState } from '../../services/humanCheck';
import { googleSignInMode, googleNativeToken, renderGoogleButton, GoogleMode } from '../../services/googleSignIn';
import { navigate } from '../../router';
import { IS_APP } from '../../services/apiBase';
import { MARKETPLACE_LIVE, marketplaceUrl } from '../../services/marketplace';

interface Props {
  onClose: () => void;
  /** isNew: the account was just created (sign up), not a returning customer */
  onSuccess: (client: Client, isNew: boolean) => void;
  /** travel agencies: close this box and open the partner form */
  onPartner?: () => void;
  title?: string;
  /** which way to start: mobile code, email sign-in, or creating an account with email */
  start?: 'otp' | 'email' | 'signup';
  /** signed in with Google elsewhere (the app's welcome screen), and the account needs a mobile number */
  afterGoogle?: { client: Client; isNew: boolean };
  /** open straight on the cab / vendor form (the partner portal sends vendors back here), with its message */
  vendor?: { mode: 'signup' | 'login'; error?: string };
}

type Tab = 'otp' | 'email';
type EmailMode = 'login' | 'signup' | 'forgot' | 'reset';

const OtpBoxes: React.FC<{ value: string; onChange: (v: string) => void }> = ({ value, onChange }) => {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] || '');
  const setAt = (i: number, d: string) => {
    const next = digits.slice();
    next[i] = d;
    onChange(next.join('').slice(0, 6));
  };
  return (
    <div className="otp-boxes" onPaste={(e) => {
      const t = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
      if (t) {
        e.preventDefault();
        onChange(t);
        refs.current[Math.min(t.length, 6) - 1]?.focus();
      }
    }}>
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => (refs.current[i] = el)}
          value={d}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          aria-label={`OTP digit ${i + 1}`}
          onChange={(e) => {
            const raw = e.target.value.replace(/\D/g, '');
            // the phone filled in the whole code from the SMS: spread it over the boxes (two digits =
            // a box that had one and got a new one typed, so keep the new one)
            if (raw.length > 2) {
              const code = (digits.slice(0, i).join('') + raw).slice(0, 6);
              onChange(code);
              refs.current[Math.min(code.length, 6) - 1]?.focus();
              return;
            }
            const v = raw.slice(-1);
            setAt(i, v);
            if (v && i < 5) refs.current[i + 1]?.focus();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !digits[i] && i > 0) refs.current[i - 1]?.focus();
          }}
        />
      ))}
    </div>
  );
};

/** the human check, as people know it from other sites: it ticks itself */
const HumanBadge: React.FC = () => {
  const [state, setState] = useState<HumanState>(humanCheck.state());
  useEffect(() => humanCheck.subscribe(setState), []);
  return (
    <div className={`hc-row is-${state}`} role="status" aria-live="polite">
      <span className="hc-box">
        {state === 'ready' ? <Check size={15} strokeWidth={3} /> : state === 'error' ? <X size={14} strokeWidth={3} /> : <Loader2 size={15} className="hc-spin" />}
      </span>
      <span className="hc-text">
        {state === 'ready' ? 'Verified: you are human' : state === 'error' ? 'Security check did not load' : 'Checking you are human…'}
      </span>
      {state === 'error' ? (
        <button type="button" className="hc-retry" onClick={() => humanCheck.prepare()}><RotateCw size={13} /> Retry</button>
      ) : (
        <span className="hc-brand"><ShieldCheck size={13} /> Secured</span>
      )}
    </div>
  );
};

const PasswordInput: React.FC<{ id: string; value: string; onChange: (v: string) => void; autoComplete: string; meter?: boolean; name?: string }> = ({ id, value, onChange, autoComplete, meter, name }) => {
  const [show, setShow] = useState(false);
  const strength = passwordStrength(value);
  return (
    <>
      <div className="pw-wrap">
        <input id={id} name={name} type={show ? 'text' : 'password'} className="form-control" autoComplete={autoComplete} value={value} onChange={(e) => onChange(e.target.value)} />
        <button type="button" className="pw-eye" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'}>
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
      {meter && (
        <div className={`pw-meter is-${strength}`} aria-live="polite">
          <span /><span /><span />
          <em>{!value ? '8+ characters, with letters and numbers' : strength === 1 ? passwordProblem(value) : strength === 2 ? 'Good password' : 'Strong password'}</em>
        </div>
      )}
    </>
  );
};

const GoogleG = () => (
  <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 6.9-10.3 6.9-17.7z" />
    <path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z" />
    <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-5 2.3-8.2 2.3-6.2 0-11.5-4.1-13.4-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z" />
  </svg>
);

/**
 * Testing only (the dev server, never the live build): the vendor forms come filled in, so a tester just clicks.
 * Sign-up gets a new random mobile each time, so every click makes a new test vendor.
 */
const TEST_FILL = import.meta.env.DEV;
const TEST_LOGIN = TEST_FILL ? '9876500001' : '';
const testVendor = () => {
  const n = String(Math.floor(Math.random() * 1e9)).padStart(9, '0');
  return { business: `Test Cabs ${n.slice(-4)}`, owner: 'Test Owner', mobile: `7${n}`, city: 'Shimla', email: `test${n.slice(-4)}@example.com`, password: 'Vendor@2026' };
};

/**
 * Cab / vendor sign-up and sign-in, inside this same sign-in window. The form is sent to the cab partner
 * portal (/cab-partner/signup or /cab-partner/login), which signs the vendor in and opens the portal.
 */
const VendorAuth: React.FC<{ mode: 'signup' | 'login'; setMode: (m: '' | 'signup' | 'login') => void; error?: string }> = ({ mode, setMode, error }) => {
  const signup = mode === 'signup';
  const [fill] = useState(() => (TEST_FILL ? testVendor() : null));
  const [pw, setPw] = useState(fill?.password || '');
  const [pw2, setPw2] = useState(fill?.password || '');
  const [mobile, setMobile] = useState(fill ? (signup ? fill.mobile : TEST_LOGIN) : '');
  const [err, setErr] = useState(error || '');
  // ?vendor=signup&kind=stay opens the sign-up for hotels and homestays
  const [kind, setKind] = useState(() => (new URLSearchParams(window.location.search).get('kind') === 'stay' ? 'stay' : 'cab'));
  useEffect(() => {
    if (TEST_FILL && fill) setMobile(mode === 'signup' ? fill.mobile : TEST_LOGIN);
  }, [mode, fill]);
  const check = (e: React.FormEvent<HTMLFormElement>) => {
    setErr('');
    const digits = mobile.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');
    let problem = '';
    if (!/^[6-9]\d{9}$/.test(digits)) problem = 'Please enter a valid 10-digit mobile number.';
    else if (!pw) problem = 'Please enter your password.';
    else if (signup && passwordProblem(pw)) problem = passwordProblem(pw) || '';
    else if (signup && pw !== pw2) problem = 'The two passwords are different.';
    if (problem) {
      e.preventDefault();
      setErr(problem);
    }
  };
  return (
    <>
      <h2 id="signin-title" className="signin-title">{signup ? 'Cab / Vendor sign up' : 'Cab / Vendor sign in'}</h2>
      <p className="signin-sub">{signup ? (kind === 'stay' ? 'List your hotel or homestay on TripGalileo and start getting bookings.' : 'List your cabs on TripGalileo and start getting trips.') : 'Sign in to your TripGalileo partner portal.'}</p>
      {err && <div className="form-error" role="status">{err}</div>}
      {TEST_FILL && fill && <div className="form-error" role="note" style={{ background: '#ECEAF6', color: '#26233A', borderColor: '#5D5699' }}>Test mode: details are filled in. Just click {signup ? 'Create vendor account' : 'Sign in'}.</div>}
      <form method="post" action={marketplaceUrl(signup ? '/cab-partner/signup' : '/cab-partner/login')} onSubmit={check} noValidate>
        {signup && (
          <>
            <div className="form-group">
              <label className="form-label" htmlFor="vd-kind">What do you offer?</label>
              <select id="vd-kind" name="kind" className="form-control" value={kind} onChange={(e) => setKind(e.target.value)}>
                <option value="cab">Cabs and tours</option>
                <option value="stay">Hotel / homestay</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="vd-biz">{kind === 'stay' ? 'Business name' : 'Business / travels name'}</label>
              <input id="vd-biz" name="business_name" className="form-control" defaultValue={fill?.business} required autoComplete="organization" />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="vd-name">Your full name</label>
              <input id="vd-name" name="owner_name" className="form-control" defaultValue={fill?.owner} required autoComplete="name" />
            </div>
          </>
        )}
        <div className="form-group">
          <label className="form-label" htmlFor="vd-mob">Mobile number</label>
          <input id="vd-mob" name="mobile" type="tel" inputMode="numeric" className="form-control" autoComplete="username" value={mobile} onChange={(e) => setMobile(e.target.value)} required />
        </div>
        {signup && (
          <>
            <div className="form-group">
              <label className="form-label" htmlFor="vd-city">City</label>
              <input id="vd-city" name="city" className="form-control" defaultValue={fill?.city} required autoComplete="address-level2" />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="vd-em">Email (optional)</label>
              <input id="vd-em" name="email" type="email" className="form-control" autoComplete="email" defaultValue={fill?.email} />
            </div>
          </>
        )}
        <div className="form-group">
          <label className="form-label" htmlFor="vd-pw">{signup ? 'Create a password' : 'Password'}</label>
          <PasswordInput id="vd-pw" name="password" value={pw} onChange={setPw} autoComplete={signup ? 'new-password' : 'current-password'} meter={signup} />
        </div>
        {signup && (
          <div className="form-group">
            <label className="form-label" htmlFor="vd-pw2">Confirm password</label>
            <PasswordInput id="vd-pw2" name="password2" value={pw2} onChange={setPw2} autoComplete="new-password" />
          </div>
        )}
        <button type="submit" className="btn btn-primary signin-submit">{signup ? 'Create vendor account' : 'Sign in'}</button>
        <div className="signin-links">
          <button type="button" className="link-btn" onClick={() => setMode('')}>
            <ArrowLeft size={13} /> Customer sign in
          </button>
          <button type="button" className="link-btn" onClick={() => { setErr(''); setMode(signup ? 'login' : 'signup'); }}>
            {signup ? 'Already a vendor? Sign in' : 'New vendor? Sign up'}
          </button>
        </div>
      </form>
    </>
  );
};

/** Customer sign-in: Google, mobile code, or email and password (sign up, forgot password). */
/**
 * Tester mode (the partner server's src/demo.ts): after opening the private tester link, this browser is
 * a tester's and the window offers one-click sign-ins as the demo partners and as demo staff, plus the
 * demo bookings in Goa. Everyone else never sees this. No password is in this code: the server checks.
 */
function useTester(): boolean {
  const [tester, setTester] = useState(false);
  useEffect(() => {
    if (!MARKETPLACE_LIVE || IS_APP) return;
    let live = true;
    fetch(marketplaceUrl('/cab-api/tester'), { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { tester: false }))
      .then((d: { tester?: boolean }) => live && setTester(d.tester === true))
      .catch(() => undefined);
    return () => { live = false; };
  }, []);
  return tester;
}

const TesterAccess: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const go = (path: string) => { onClose(); navigate(path); };
  const day = (n: number) => { const d = new Date(Date.now() + n * 86400000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  return (
    <div className="tester-box" role="region" aria-label="Tester quick access">
      <div className="tester-head"><FlaskConical size={15} /> Tester quick access <span>only testers see this</span></div>
      <div className="tester-grid">
        <a className="tester-btn" href={marketplaceUrl('/cab-partner/demo/cab')}><Car size={16} /> Cab partner<small>demo portal</small></a>
        <a className="tester-btn" href={marketplaceUrl('/cab-partner/demo/stay')}><Building2 size={16} /> Hotel partner<small>demo portal</small></a>
        <a className="tester-btn" href={marketplaceUrl('/cab-admin/demo')}><LayoutDashboard size={16} /> Cab Admin<small>as demo staff</small></a>
        <button type="button" className="tester-btn" onClick={() => go('/cabs?city=Goa')}><Car size={16} /> Book a cab<small>demo, Goa</small></button>
        <button type="button" className="tester-btn" onClick={() => go(`/hotels?city=Goa&in=${day(7)}&out=${day(9)}`)}><Building2 size={16} /> Book a room<small>demo, Goa</small></button>
        <button type="button" className="tester-btn" onClick={() => go('/quotes/new?city=Goa')}><FlaskConical size={16} /> Ask for quotes<small>demo, Goa</small></button>
      </div>
      <a className="tester-off" href={marketplaceUrl('/cab-api/tester-off')}>Leave tester mode</a>
    </div>
  );
};

export const SignInModal: React.FC<Props> = ({ onClose, onSuccess, onPartner, title, start = 'otp', afterGoogle, vendor: startVendor }) => {
  const [tab, setTab] = useState<Tab>(start === 'otp' ? 'otp' : 'email');
  const [mode, setMode] = useState<EmailMode>(start === 'signup' ? 'signup' : 'login');
  const [msg, setMsg] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // OTP flow
  const [cc, setCc] = useState('+91');
  const [mobile, setMobile] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [needsProfile, setNeedsProfile] = useState(false);
  const [requestId, setRequestId] = useState('');
  const [otp, setOtp] = useState('');
  const [resendIn, setResendIn] = useState(0);

  // Email flow
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [resetId, setResetId] = useState('');

  // Google
  const [google, setGoogle] = useState<{ mode: GoogleMode; clientId: string } | null>(null);
  const gBox = useRef<HTMLDivElement>(null);
  // signed in with Google, the account has no mobile number yet
  const [addMobile, setAddMobile] = useState<{ client: Client; isNew: boolean } | null>(afterGoogle || null);
  const [numberTaken, setNumberTaken] = useState(false);
  const [vendor, setVendor] = useState<'' | 'signup' | 'login'>(startVendor?.mode || '');
  const tester = useTester();

  // the human check starts solving as soon as the screen opens
  useEffect(() => { humanCheck.prepare(); }, []);

  useEffect(() => {
    let live = true;
    googleSignInMode().then((g) => live && setGoogle(g)).catch(() => undefined);
    return () => { live = false; };
  }, []);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // in the app the screen covers everything: the page behind does not scroll
  useEffect(() => {
    if (!IS_APP) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  const run = async (fn: () => Promise<AuthResponse>, ok: (r: AuthResponse) => void, fallback: string) => {
    setBusy(true);
    setMsg(null);
    const r = await fn();
    setBusy(false);
    if (r.status === 'success') ok(r);
    else setMsg({ kind: 'error', text: r.message || fallback });
  };

  const finish = (r: AuthResponse) => {
    // a new account: the email sign-up form, or a mobile number we had not seen before (it asked for a name)
    const isNew = (tab === 'email' && mode === 'signup') || (tab === 'otp' && needsProfile);
    const c: Client = { ...(r.client || {}) };
    if (isNew && !c.name && !c.first_name && name.trim()) c.name = name.trim();
    onSuccess(c, isNew);
  };

  const googleDone = (r: AuthResponse) => {
    if (r.status !== 'success' || !r.client) return setMsg({ kind: 'error', text: r.message || 'Google sign-in did not work. Please try again.' });
    if (r.needs_mobile) {
      setAddMobile({ client: r.client, isNew: !!r.is_new });
      setMsg(null);
      return;
    }
    onSuccess(r.client, !!r.is_new);
  };

  const googleWithToken = (idToken: string) => {
    setBusy(true);
    setMsg(null);
    clientAuth.google(idToken).then((r) => { setBusy(false); googleDone(r); });
  };

  // the website: Google's own button
  useEffect(() => {
    if (google?.mode !== 'web' || !gBox.current || addMobile) return;
    renderGoogleButton(gBox.current, google.clientId, googleWithToken).catch(() => setGoogle(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [google, addMobile]);

  // the app: the phone's Google account picker
  const googleNative = async () => {
    if (!google) return;
    setMsg(null);
    try {
      const t = await googleNativeToken(google.clientId);
      if (t) googleWithToken(t);
    } catch {
      setMsg({ kind: 'error', text: 'Google sign-in is not available on this phone. Please use your mobile number or email.' });
    }
  };

  const saveMobile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addMobile) return;
    const m = mobile.replace(/\D/g, '');
    if (m.length < 7) return setMsg({ kind: 'error', text: 'Please enter a valid mobile number.' });
    setBusy(true);
    setMsg(null);
    setNumberTaken(false);
    clientAuth.setMobile(cc, m).then((r) => {
      setBusy(false);
      if (r.status === 'success') return onSuccess({ ...addMobile.client, ...(r.client || {}) }, addMobile.isNew);
      if (/already has/i.test(r.message || '')) setNumberTaken(true);
      setMsg({ kind: 'error', text: r.message || 'Could not save your mobile number.' });
    });
  };

  // this number already has an account: sign in to that one instead (one account per number)
  const useThatAccount = async () => {
    await clientAuth.logout();
    setAddMobile(null);
    setNumberTaken(false);
    setTab('otp');
    setRequestId('');
    setMsg({ kind: 'success', text: 'Sign in with your mobile number: we will send you a code.' });
  };

  const sendOtp = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (mobile.replace(/\D/g, '').length < 7) return setMsg({ kind: 'error', text: 'Please enter a valid mobile number.' });
    if (needsProfile && (!name.trim() || !email.trim())) return setMsg({ kind: 'error', text: 'Please enter your name and email to create your account.' });
    run(
      () => clientAuth.requestOtp({ country_code: cc, mobile: mobile.replace(/\D/g, ''), name: name || undefined, email: email || undefined }),
      (r) => {
        if (r.needs_profile) {
          setNeedsProfile(true);
          setMsg({ kind: 'success', text: r.message || 'New here? Enter your name and email to create your account.' });
          return;
        }
        if (r.request_id) {
          setRequestId(String(r.request_id));
          setOtp('');
          setResendIn(30);
          setMsg({ kind: 'success', text: r.message || `OTP sent to ${cc} ${mobile}.` });
        }
      },
      'Unable to send OTP.'
    );
  };

  const verifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.length !== 6) return setMsg({ kind: 'error', text: 'Please enter the 6-digit OTP.' });
    run(() => clientAuth.verifyOtp(requestId, otp), finish, 'Invalid OTP.');
  };

  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  const emailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Check here first so customers get instant feedback instead of a server round-trip.
    if (mode !== 'reset' && !validEmail) return setMsg({ kind: 'error', text: 'Please enter a valid email address.' });
    if (mode === 'signup' && (!name.trim() || mobile.replace(/\D/g, '').length < 7))
      return setMsg({ kind: 'error', text: 'Please enter your name and mobile number.' });
    if (mode === 'reset' && otp.length !== 6) return setMsg({ kind: 'error', text: 'Please enter the 6-digit OTP from your email.' });
    if (mode === 'login' && !password) return setMsg({ kind: 'error', text: 'Please enter your password.' });
    if ((mode === 'signup' || mode === 'reset') && passwordProblem(password))
      return setMsg({ kind: 'error', text: `Choose a stronger password: ${passwordProblem(password).toLowerCase()}` });
    if (mode === 'login') {
      setBusy(true);
      setMsg(null);
      clientAuth.emailLogin(email.trim(), password).then((r) => {
        setBusy(false);
        if (r.status === 'success') return finish(r);
        setMsg({
          kind: 'error',
          text: /invalid/i.test(r.message || '')
            ? 'Email or password is incorrect. New here? Use "Create an account" below.'
            : r.message || 'Unable to sign in.'
        });
      });
    }
    if (mode === 'signup') {
      if (password !== confirm) return setMsg({ kind: 'error', text: 'The two passwords do not match.' });
      run(() => clientAuth.signup({ name: name.trim(), email: email.trim(), country_code: cc, mobile: mobile.replace(/\D/g, ''), password }), finish, 'Unable to create account.');
    }
    if (mode === 'forgot')
      run(
        () => clientAuth.forgotPassword(email.trim()),
        (r) => {
          if (r.request_id) {
            setResetId(String(r.request_id));
            setOtp('');
            setPassword('');
            setMode('reset');
            setMsg({ kind: 'success', text: r.message || 'OTP sent to your email.' });
          } else setMsg({ kind: 'error', text: r.message || 'Unable to send reset OTP.' });
        },
        'Unable to send reset OTP.'
      );
    if (mode === 'reset') run(() => clientAuth.resetPassword(resetId, otp, password), finish, 'Unable to reset password.');
  };

  const switchTab = (t: Tab) => {
    setTab(t);
    setMsg(null);
  };

  const heading = title || (mode === 'signup' && tab === 'email' ? 'Create your account' : 'Sign in to TripGalileo');
  const needsHuman = !addMobile && ((tab === 'otp' && !requestId) || (tab === 'email' && mode !== 'reset'));

  return (
    <div className={`modal-backdrop${IS_APP ? ' signin-app' : ''}`} onMouseDown={(e) => !IS_APP && e.target === e.currentTarget && onClose()}>
      <div className="modal-dialog signin-dialog" role="dialog" aria-modal="true" aria-labelledby="signin-title">
        <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close">
          <X size={20} />
        </button>
        <div className="signin-body">
          {IS_APP && <img className="signin-mark" src="/images/brand/tripgalileo-mark.svg" alt="" />}
          {!IS_APP && (
            <div className="section-eyebrow" style={{ marginBottom: 10 }}>
              <ShieldCheck size={14} /> <span>Secure sign-in</span>
            </div>
          )}

          {addMobile ? (
            <>
              <h2 id="signin-title" className="signin-title">One last step</h2>
              <p className="signin-sub">Add your mobile number, so your travel expert can reach you about your trips.</p>
              {msg && <div className={msg.kind === 'error' ? 'form-error' : 'form-success'} role="status">{msg.text}</div>}
              <form onSubmit={saveMobile} noValidate>
                <div className="phone-row">
                  <div className="form-group" style={{ width: 96 }}>
                    <label className="form-label" htmlFor="si-gcc">Code</label>
                    <input id="si-gcc" className="form-control" value={cc} onChange={(e) => setCc(e.target.value)} />
                  </div>
                  <div className="form-group" style={{ flex: 1 }}>
                    <label className="form-label" htmlFor="si-gmob">Mobile number</label>
                    <input id="si-gmob" type="tel" inputMode="numeric" autoComplete="tel-national" className="form-control" placeholder="98765 43210" value={mobile} onChange={(e) => setMobile(e.target.value)} autoFocus />
                  </div>
                </div>
                <button type="submit" className="btn btn-primary signin-submit" disabled={busy}>{busy ? 'Saving…' : 'Continue'}</button>
                {numberTaken && (
                  <button type="button" className="btn btn-outline signin-submit" style={{ marginTop: 10 }} onClick={() => void useThatAccount()}>
                    Sign in to the account with this number
                  </button>
                )}
              </form>
            </>
          ) : vendor ? (
            <VendorAuth mode={vendor} setMode={setVendor} error={startVendor?.error} />
          ) : (
            <>
              <h2 id="signin-title" className="signin-title">{heading}</h2>
              <p className="signin-sub">Your bookings, payments and travel documents, in one place.</p>

              {google && (
                <>
                  {google.mode === 'web' ? (
                    <div ref={gBox} className="g-web" />
                  ) : (
                    <button type="button" className="g-btn" onClick={() => void googleNative()} disabled={busy}>
                      <GoogleG /> Continue with Google
                    </button>
                  )}
                  <div className="or-line"><span>or</span></div>
                </>
              )}

              <div className="pill-tabs signin-tabs" role="tablist">
                <button type="button" role="tab" aria-selected={tab === 'otp'} className={`pill-tab ${tab === 'otp' ? 'is-active' : ''}`} onClick={() => switchTab('otp')}>
                  <Smartphone size={15} /> Mobile number
                </button>
                <button type="button" role="tab" aria-selected={tab === 'email'} className={`pill-tab ${tab === 'email' ? 'is-active' : ''}`} onClick={() => switchTab('email')}>
                  <Mail size={15} /> Email
                </button>
              </div>

              {msg && <div className={msg.kind === 'error' ? 'form-error' : 'form-success'} role="status">{msg.text}</div>}

              {tab === 'otp' && !requestId && (
                <form onSubmit={sendOtp} noValidate>
                  {import.meta.env.DEV && (
                    <div className="form-success" style={{ marginBottom: 10, fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                      <span>Demo OTP: <strong>123456</strong> · Mobile: <strong>1234567890</strong></span>
                      <button type="button" className="link-btn" style={{ fontWeight: 700 }} onClick={() => setMobile('1234567890')}>
                        Fill Demo
                      </button>
                    </div>
                  )}
                  <div className="phone-row">
                    <div className="form-group" style={{ width: 96 }}>
                      <label className="form-label" htmlFor="si-cc">Code</label>
                      <input id="si-cc" className="form-control" value={cc} onChange={(e) => setCc(e.target.value)} />
                    </div>
                    <div className="form-group" style={{ flex: 1 }}>
                      <label className="form-label" htmlFor="si-mobile">Mobile number</label>
                      <input id="si-mobile" type="tel" inputMode="numeric" autoComplete="tel-national" className="form-control" placeholder="98765 43210" value={mobile} onChange={(e) => setMobile(e.target.value)} autoFocus={!IS_APP} />
                    </div>
                  </div>
                  {needsProfile && (
                    <>
                      <div className="form-group">
                        <label className="form-label" htmlFor="si-name">Full name</label>
                        <input id="si-name" className="form-control" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
                      </div>
                      <div className="form-group">
                        <label className="form-label" htmlFor="si-email">Email</label>
                        <input id="si-email" type="email" className="form-control" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                      </div>
                    </>
                  )}
                  {needsHuman && <HumanBadge />}
                  <button type="submit" className="btn btn-primary signin-submit" disabled={busy}>{busy ? 'Please wait…' : 'Send code'}</button>
                  <p className="signin-fine">We'll text you a 6-digit code. New to TripGalileo? The same number creates your account.</p>
                </form>
              )}

              {tab === 'otp' && requestId && (
                <form onSubmit={verifyOtp} noValidate>
                  <p className="signin-note">
                    Enter the 6-digit code sent to <strong>{cc} {mobile}</strong>
                  </p>
                  {import.meta.env.DEV && (
                    <div className="form-success" style={{ marginBottom: 10, fontSize: 13 }}>
                      Local Demo Mode: Enter <strong>123456</strong>
                    </div>
                  )}
                  <OtpBoxes value={otp} onChange={setOtp} />
                  <button type="submit" className="btn btn-primary signin-submit" disabled={busy}>{busy ? 'Verifying…' : 'Verify'}</button>
                  <div className="signin-links">
                    <button type="button" className="link-btn" onClick={() => { setRequestId(''); setMsg(null); }}>
                      <ArrowLeft size={13} /> Change number
                    </button>
                    <button type="button" className="link-btn" disabled={resendIn > 0 || busy} onClick={() => sendOtp()}>
                      {resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend code'}
                    </button>
                  </div>
                </form>
              )}

              {tab === 'email' && (
                <form onSubmit={emailSubmit} noValidate>
                  {mode === 'signup' && (
                    <div className="form-group">
                      <label className="form-label" htmlFor="si-sname">Full name</label>
                      <input id="si-sname" className="form-control" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
                    </div>
                  )}
                  {mode !== 'reset' && (
                    <div className="form-group">
                      <label className="form-label" htmlFor="si-em">Email</label>
                      <input id="si-em" type="email" inputMode="email" className="form-control" autoComplete={mode === 'signup' ? 'email' : 'username'} value={email} onChange={(e) => setEmail(e.target.value)} autoFocus={!IS_APP} />
                    </div>
                  )}
                  {mode === 'signup' && (
                    <div className="phone-row">
                      <div className="form-group" style={{ width: 96 }}>
                        <label className="form-label" htmlFor="si-scc">Code</label>
                        <input id="si-scc" className="form-control" value={cc} onChange={(e) => setCc(e.target.value)} />
                      </div>
                      <div className="form-group" style={{ flex: 1 }}>
                        <label className="form-label" htmlFor="si-smob">Mobile number</label>
                        <input id="si-smob" type="tel" inputMode="numeric" className="form-control" autoComplete="tel-national" value={mobile} onChange={(e) => setMobile(e.target.value)} />
                      </div>
                    </div>
                  )}
                  {mode === 'reset' && (
                    <div className="form-group">
                      <span className="form-label">Code sent to {email}</span>
                      <OtpBoxes value={otp} onChange={setOtp} />
                    </div>
                  )}
                  {mode !== 'forgot' && (
                    <div className="form-group">
                      <label className="form-label" htmlFor="si-pw">{mode === 'reset' ? 'New password' : mode === 'signup' ? 'Create a password' : 'Password'}</label>
                      <PasswordInput id="si-pw" value={password} onChange={setPassword} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} meter={mode === 'signup' || mode === 'reset'} />
                    </div>
                  )}
                  {mode === 'signup' && (
                    <div className="form-group">
                      <label className="form-label" htmlFor="si-pw2">Confirm password</label>
                      <PasswordInput id="si-pw2" value={confirm} onChange={setConfirm} autoComplete="new-password" />
                    </div>
                  )}
                  {needsHuman && <HumanBadge />}
                  <button type="submit" className="btn btn-primary signin-submit" disabled={busy}>
                    {busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : mode === 'signup' ? 'Create account' : mode === 'forgot' ? 'Send reset code' : 'Reset password'}
                  </button>
                  <div className="signin-links">
                    {mode === 'login' ? (
                      <>
                        <button type="button" className="link-btn" onClick={() => { setMode('forgot'); setMsg(null); }}>Forgot password?</button>
                        <button type="button" className="link-btn" onClick={() => { setMode('signup'); setMsg(null); }}>Create an account</button>
                      </>
                    ) : (
                      <button type="button" className="link-btn" onClick={() => { setMode('login'); setMsg(null); }}>
                        <ArrowLeft size={13} /> Back to sign in
                      </button>
                    )}
                  </div>
                </form>
              )}

              <p className="signin-legal">
                By continuing you agree to our{' '}
                <a href="/terms" onClick={(e) => { e.preventDefault(); onClose(); navigate('/terms'); }}>Terms</a> and{' '}
                <a href="/privacy" onClick={(e) => { e.preventDefault(); onClose(); navigate('/privacy'); }}>Privacy policy</a>.
              </p>
            </>
          )}

          {tester && !addMobile && <TesterAccess onClose={onClose} />}

          {!IS_APP && !addMobile && <div style={{ marginTop: '16px', paddingTop: '12px', borderTop: '1px solid #E4E2F0', display: 'flex', flexDirection: 'column', gap: '6px', textAlign: 'center', fontSize: '0.8rem', color: '#6F6C83' }}>
            {onPartner && (
              <div>
                Travel agency?{' '}
                <button type="button" className="link-btn" onClick={onPartner} style={{ fontWeight: 700 }}>
                  Partner with us →
                </button>
              </div>
            )}
            {!vendor && MARKETPLACE_LIVE && (
              <div>
                Cab / Vendor?{' '}
                <button type="button" className="link-btn" onClick={() => setVendor('signup')} style={{ fontWeight: 700 }}>
                  Sign up →
                </button>
              </div>
            )}
            <div>
              Staff member?{' '}
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  onClose();
                  navigate('/crm');
                }}
                style={{ fontWeight: 700 }}
              >
                Sign in to CRM →
              </button>
            </div>
          </div>}
        </div>
      </div>
    </div>
  );
};
