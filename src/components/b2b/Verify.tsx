import React, { useEffect, useState } from 'react';
import { BadgeCheck } from 'lucide-react';
import { Text } from './parts';
import { Link } from '../../router';
import { B2bAccount, b2bPost, b2bSend, showMobile } from '../../services/b2b';
import { CabApiError } from '../../services/cabApi';

/** the six boxes are drawn over one real input, so pasting and the phone's code suggestion work */
export const CodeBox: React.FC<{ value: string; on: (v: string) => void; bad?: boolean }> = ({ value, on, bad }) => (
  <div className={`b2b-code ${bad ? 'is-bad' : ''}`}>
    <input aria-label="6-digit code" name="code" inputMode="numeric" autoComplete="one-time-code" value={value} aria-invalid={bad} onChange={(e) => on(e.target.value.replace(/\D/g, '').slice(0, 6))} />
    {[0, 1, 2, 3, 4, 5].map((i) => <i key={i} aria-hidden="true" className={i === Math.min(value.length, 5) ? 'is-now' : ''}>{value[i] || ''}</i>)}
  </div>
);

/** Account: the WhatsApp number and the email, each until it is verified */
export const VerifyCards: React.FC<{ a: B2bAccount; set: (a: B2bAccount) => void }> = ({ a, set }) => {
  const [code, setCode] = useState('');
  const [asked, setAsked] = useState(false);
  const [edit, setEdit] = useState<{ what: 'mobile' | 'email'; value: string } | null>(null);
  const [err, setErr] = useState<{ at: 'mobile' | 'email'; text: string } | null>(null);
  const [mailed, setMailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const run = async (at: 'mobile' | 'email', fn: () => Promise<void>) => { setBusy(true); setErr(null); try { await fn(); } catch (x) { setErr({ at, text: x instanceof CabApiError || x instanceof Error ? x.message : 'Something went wrong.' }); } finally { setBusy(false); } };
  const send = () => void run('mobile', async () => { const r = await b2bSend<{ sent: boolean }>('/mobile/code'); if (r.sent) { setCode(''); setAsked(true); } else throw new Error('We could not send the code. Check that this number is on WhatsApp, or try again later.'); });
  const link = () => void run('email', async () => { const r = await b2bSend<{ sent: boolean }>('/email/link'); if (r.sent) setMailed(true); else throw new Error('We could not send the email right now. We will send it as soon as we can.'); });
  const save = (e: React.FormEvent) => { e.preventDefault(); if (edit) void run(edit.what, async () => { set(await b2bPost(`/${edit.what}`, { [edit.what]: edit.value })); setEdit(null); setAsked(false); setMailed(false); }); };
  const change = (what: 'mobile' | 'email') => <button type="button" className="b2b-link" disabled={busy} onClick={() => { setErr(null); setEdit({ what, value: a[what] }); }} data-testid={`b2b-change-${what}`}>Change {what === 'mobile' ? 'number' : 'email'}</button>;
  const form = (what: 'mobile' | 'email') => edit?.what === what && <form className="b2b-fields" onSubmit={save} noValidate>
    <Text name={what} label={what === 'mobile' ? 'WhatsApp number' : 'Email'} must type={what === 'email' ? 'email' : 'text'} mode={what === 'mobile' ? 'tel' : 'email'} auto={what === 'mobile' ? 'tel' : 'email'} value={edit.value} on={(value) => setEdit({ what, value })} />
    <div className="b2b-links"><button className="b2b-btn is-sm" disabled={busy}>Save</button><button type="button" className="b2b-link" onClick={() => { setErr(null); setEdit(null); }}>Cancel</button></div></form>;
  const bad = (at: 'mobile' | 'email') => err?.at === at && <p className="b2b-alert" role="alert">{err.text}</p>;
  if (a.mobileOk && a.emailOk) return null;
  return <div className={!a.mobileOk && !a.emailOk ? 'b2b-two' : ''}>
    {!a.mobileOk && <section className="b2b-card b2b-verify" data-testid="b2b-verify-mobile"><h2>Verify your WhatsApp number</h2>
      {form('mobile') || (asked ? <form className="b2b-fields" onSubmit={(e) => { e.preventDefault(); void run('mobile', async () => set(await b2bPost('/mobile/verify', { code }))); }}><p>Enter the 6-digit code we sent to {showMobile(a.mobile)} on WhatsApp.</p><CodeBox value={code} on={setCode} /><div className="b2b-links"><button className="b2b-btn is-sm" disabled={busy || code.length !== 6}>Verify</button><button type="button" className="b2b-link" disabled={busy} onClick={send}>Send a new code</button></div></form>
        : <><p>We send a 6-digit code to {showMobile(a.mobile)}.</p><div className="b2b-links"><button type="button" className="b2b-btn is-sm" disabled={busy} onClick={send} data-testid="b2b-wa-code">Send code on WhatsApp</button>{change('mobile')}</div></>)}
      {bad('mobile')}</section>}
    {!a.emailOk && <section className="b2b-card b2b-verify" data-testid="b2b-verify-email"><h2>Confirm your email</h2>
      {form('email') || <><p>{mailed ? `Sent. Open the email we sent to ${a.email} and press “Yes, this is me”.` : `Open the email we send to ${a.email} and press “Yes, this is me”.`}</p><div className="b2b-links">{!mailed && <button type="button" className="b2b-btn is-line is-sm" disabled={busy} onClick={link} data-testid="b2b-mail-link">Send the email again</button>}{a.status === 'new' && change('email')}</div></>}
      {bad('email')}</section>}
  </div>;
};

/** opened from the link in the email, maybe on another phone */
export const ConfirmEmail: React.FC<{ token: string; signedIn: boolean; done: () => void }> = ({ token, signedIn, done }) => {
  const [s, setS] = useState<'wait' | 'ok' | string>('wait');
  useEffect(() => { b2bSend('/email/confirm', { token }).then(() => { setS('ok'); done(); }).catch((x) => setS((x as Error).message)); }, [token]);
  return <div className="b2b-wrap b2b-body" data-testid="b2b-confirm">
    <h1>{s === 'wait' ? 'Confirming your email…' : s === 'ok' ? <><BadgeCheck size={34} className="b2b-inc" aria-hidden="true" /> Your email is confirmed</> : 'We could not confirm your email'}</h1>
    {s !== 'wait' && <><p className="b2b-sub">{s === 'ok' ? 'Thank you. You can close this page, or go on to your account.' : `${s} Sign in and ask for a new email on your Account page.`}</p>
      <p className="b2b-links" style={{ marginTop: 24 }}><Link className="b2b-btn" to={signedIn ? '/b2b?tab=account' : '/b2b/login'}>{signedIn ? 'My account' : 'Sign in'}</Link></p></>}
  </div>;
};
