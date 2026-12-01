import React, { useEffect, useRef, useState } from 'react';
import { X, ShieldCheck, Smartphone, Mail, ArrowLeft, Building2 } from 'lucide-react';
import { clientAuth, Client, AuthResponse } from '../../services/clientAuth';
import { partnerApi } from '../../services/crm';
import { navigate } from '../../router';

interface Props {
  onClose: () => void;
  onSuccess: (client: Client) => void;
  onPartnerSuccess?: () => void;
  title?: string;
}

type Tab = 'otp' | 'email' | 'partner';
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
          maxLength={1}
          aria-label={`OTP digit ${i + 1}`}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, '').slice(-1);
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

/** Customer sign-in popup — same options as the old site: mobile OTP, email + password, sign up, forgot password. */
export const SignInModal: React.FC<Props> = ({ onClose, onSuccess, onPartnerSuccess, title = 'Sign in to your account' }) => {
  const [tab, setTab] = useState<Tab>('otp');
  const [mode, setMode] = useState<EmailMode>('login');
  const [partnerMode, setPartnerMode] = useState<'login' | 'signup'>('login');
  const [agencyName, setAgencyName] = useState('');
  const [agencyCity, setAgencyCity] = useState('');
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

  const run = async (fn: () => Promise<AuthResponse>, ok: (r: AuthResponse) => void, fallback: string) => {
    setBusy(true);
    setMsg(null);
    const r = await fn();
    setBusy(false);
    if (r.status === 'success') ok(r);
    else setMsg({ kind: 'error', text: r.message || fallback });
  };

  const finish = (r: AuthResponse) => {
    onSuccess(r.client || {});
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
    if (mode !== 'forgot' && password.length < 6) return setMsg({ kind: 'error', text: 'Password must be at least 6 characters.' });
    if (mode === 'login') {
      setBusy(true);
      setMsg(null);
      clientAuth.emailLogin(email.trim(), password).then((r) => {
        setBusy(false);
        if (r.status === 'success') return finish(r);
        setMsg({
          kind: 'error',
          text: /invalid/i.test(r.message || '')
            ? 'Email or password is incorrect. New here? Use "Create an account" below. (Staff CRM logins do not work on the website.)'
            : r.message || 'Unable to sign in.'
        });
      });
    }
    if (mode === 'signup') {
      if (password !== confirm) return setMsg({ kind: 'error', text: 'Password and confirm password do not match.' });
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

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-dialog signin-dialog" role="dialog" aria-modal="true" aria-labelledby="signin-title">
        <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close">
          <X size={20} />
        </button>
        <div className="signin-body">
          <div className="section-eyebrow" style={{ marginBottom: 10 }}>
            <ShieldCheck size={14} /> <span>Secure login</span>
          </div>
          <h2 id="signin-title" className="signin-title">{title}</h2>
          <p className="signin-sub">See your bookings, download invoices and vouchers, and book faster.</p>

          {tab !== 'partner' ? (
            <div className="pill-tabs signin-tabs" role="tablist">
              <button type="button" role="tab" aria-selected={tab === 'otp'} className={`pill-tab ${tab === 'otp' ? 'is-active' : ''}`} onClick={() => switchTab('otp')}>
                <Smartphone size={15} /> Mobile OTP
              </button>
              <button type="button" role="tab" aria-selected={tab === 'email'} className={`pill-tab ${tab === 'email' ? 'is-active' : ''}`} onClick={() => switchTab('email')}>
                <Mail size={15} /> Email
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, paddingBottom: 10, borderBottom: '1px solid #E2E8F0' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: '0.92rem', color: '#0F172A' }}>
                <Building2 size={16} /> Partner Agency {partnerMode === 'signup' ? 'Registration' : 'Sign In'}
              </span>
              <button type="button" className="link-btn" onClick={() => switchTab('otp')} style={{ fontSize: '0.82rem' }}>
                ← Customer login
              </button>
            </div>
          )}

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
                  <input id="si-mobile" type="tel" inputMode="numeric" autoComplete="tel-national" className="form-control" placeholder="98765 43210" value={mobile} onChange={(e) => setMobile(e.target.value)} autoFocus />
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
              <button type="submit" className="btn btn-primary signin-submit" disabled={busy}>{busy ? 'Please wait…' : 'Send OTP'}</button>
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
              <button type="submit" className="btn btn-primary signin-submit" disabled={busy}>{busy ? 'Verifying…' : 'Verify OTP'}</button>
              <div className="signin-links">
                <button type="button" className="link-btn" onClick={() => { setRequestId(''); setMsg(null); }}>
                  <ArrowLeft size={13} /> Change number
                </button>
                <button type="button" className="link-btn" disabled={resendIn > 0 || busy} onClick={() => sendOtp()}>
                  {resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend OTP'}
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
                  <input id="si-em" type="email" className="form-control" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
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
                    <input id="si-smob" type="tel" className="form-control" autoComplete="tel-national" value={mobile} onChange={(e) => setMobile(e.target.value)} />
                  </div>
                </div>
              )}
              {mode === 'reset' && (
                <div className="form-group">
                  <span className="form-label">OTP sent to {email}</span>
                  <OtpBoxes value={otp} onChange={setOtp} />
                </div>
              )}
              {mode !== 'forgot' && (
                <div className="form-group">
                  <label className="form-label" htmlFor="si-pw">{mode === 'reset' ? 'New password' : 'Password'}</label>
                  <input id="si-pw" type="password" className="form-control" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={(e) => setPassword(e.target.value)} />
                </div>
              )}
              {mode === 'signup' && (
                <div className="form-group">
                  <label className="form-label" htmlFor="si-pw2">Confirm password</label>
                  <input id="si-pw2" type="password" className="form-control" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
                </div>
              )}
              <button type="submit" className="btn btn-primary signin-submit" disabled={busy}>
                {busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : mode === 'signup' ? 'Create account' : mode === 'forgot' ? 'Send reset OTP' : 'Reset password'}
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

          {tab === 'partner' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                setMsg(null);
                try {
                  const res =
                    partnerMode === 'signup'
                      ? await partnerApi.signup({
                          agency_name: agencyName,
                          owner_name: name,
                          email,
                          mobile,
                          city: agencyCity,
                          password
                        })
                      : await partnerApi.login(email, password);
                  if (typeof window !== 'undefined') window.localStorage.setItem('tg_partner_token', res.token);
                  onClose();
                  onPartnerSuccess?.();
                } catch (err) {
                  setMsg({ kind: 'error', text: (err as Error).message });
                } finally {
                  setBusy(false);
                }
              }}
            >
              {import.meta.env.DEV && (
                <div className="form-success" style={{ marginBottom: 12, fontSize: 12.5, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <span>
                    Demo Partner: <strong>partner@tripgalileo.com</strong> / <strong>partner123</strong>
                  </span>
                  <button
                    type="button"
                    className="link-btn"
                    style={{ fontWeight: 700 }}
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      setMsg(null);
                      try {
                        let res;
                        try {
                          res = await partnerApi.login('partner@tripgalileo.com', 'partner123');
                        } catch {
                          res = await partnerApi.signup({
                            agency_name: 'Himalayan Trails Demo',
                            owner_name: 'Demo Partner',
                            email: 'partner@tripgalileo.com',
                            mobile: '9876543210',
                            city: 'Bangalore',
                            password: 'partner123'
                          });
                        }
                        if (typeof window !== 'undefined') window.localStorage.setItem('tg_partner_token', res.token);
                        onClose();
                        onPartnerSuccess?.();
                      } catch (err) {
                        setMsg({ kind: 'error', text: (err as Error).message });
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    1-Click Login →
                  </button>
                </div>
              )}
              {partnerMode === 'signup' && (
                <>
                  <div className="form-group">
                    <label className="form-label" htmlFor="pa-name">Agency / Company Name</label>
                    <input id="pa-name" className="form-control" required value={agencyName} onChange={(e) => setAgencyName(e.target.value)} placeholder="e.g. Himalayan Trails Pvt Ltd" />
                  </div>
                  <div className="phone-row">
                    <div className="form-group" style={{ flex: 1 }}>
                      <label className="form-label" htmlFor="pa-owner">Contact Name</label>
                      <input id="pa-owner" className="form-control" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Your full name" />
                    </div>
                    <div className="form-group" style={{ flex: 1 }}>
                      <label className="form-label" htmlFor="pa-city">City</label>
                      <input id="pa-city" className="form-control" value={agencyCity} onChange={(e) => setAgencyCity(e.target.value)} placeholder="Bangalore" />
                    </div>
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="pa-mobile">Mobile / WhatsApp</label>
                    <input id="pa-mobile" type="tel" className="form-control" required value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="9876543210" />
                  </div>
                </>
              )}
              <div className="form-group">
                <label className="form-label" htmlFor="pa-email">Business Email</label>
                <input id="pa-email" type="email" className="form-control" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="agency@example.com" />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="pa-pass">Password</label>
                <input id="pa-pass" type="password" className="form-control" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••" />
              </div>
              <button type="submit" className="btn btn-primary signin-submit" disabled={busy}>
                {busy ? 'Please wait…' : partnerMode === 'signup' ? 'Register Partner Agency' : 'Sign In to Partner Portal'}
              </button>
              <div className="signin-links">
                <button type="button" className="link-btn" onClick={() => { setPartnerMode(partnerMode === 'login' ? 'signup' : 'login'); setMsg(null); }}>
                  {partnerMode === 'login' ? 'New agency? Register as Partner' : 'Already registered? Partner Sign In'}
                </button>
              </div>
            </form>
          )}

          <div style={{ marginTop: '16px', paddingTop: '12px', borderTop: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '6px', textAlign: 'center', fontSize: '0.8rem', color: '#64748B' }}>
            {tab !== 'partner' && (
              <div>
                Partner Travel Agency?{' '}
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => switchTab('partner')}
                  style={{ fontWeight: 700 }}
                >
                  Partner Sign in / Register →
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
          </div>
        </div>
      </div>
    </div>
  );
};
