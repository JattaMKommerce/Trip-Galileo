import React, { useEffect, useState } from 'react';
import { BadgeCheck, Check } from 'lucide-react';
import { b2bSend } from '../../services/b2b';
import { CabApiError } from '../../services/cabApi';
import { rupees } from './Checkout';

/** For our own team, from the link in the approval email: everything about one sign-up, and Approve or Decline. */
interface Sheet { status: 'new' | 'active' | 'paused' | 'declined'; business: string; code: string; checked: string[]; you: [string, string][]; about: [string, string][]; items: string[]; total: number | null; sample: boolean }
const Rows: React.FC<{ list: [string, string][] }> = ({ list }) => <dl className="b2b-dl">{list.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;

export const Approve: React.FC<{ token: string }> = ({ token }) => {
  const [s, setS] = useState<Sheet | null>(null);
  const [err, setErr] = useState('');
  const [gone, setGone] = useState(false);
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const run = async (path: string, more: object = {}) => { setBusy(true); setErr(''); try { setS(await b2bSend<Sheet>(path, { token, ...more })); } catch (x) { setGone(x instanceof CabApiError && x.status === 404); setErr((x as Error).message); } finally { setBusy(false); } };
  useEffect(() => { void run('/approval'); }, [token]);
  if (!s) return <div className="b2b-wrap b2b-body"><h1>{gone ? 'This link is not valid' : err ? 'This page could not load' : 'Loading…'}</h1>{gone ? <p className="b2b-sub">Please open the newest approval email.</p> : err && <button type="button" className="b2b-btn" onClick={() => void run('/approval')}>Try again</button>}</div>;
  return <div className="b2b-wrap b2b-body b2b-approve" data-testid="b2b-approve">
    <h1>{s.status === 'active' ? <><BadgeCheck size={34} className="b2b-inc" aria-hidden="true" /> {s.business} is approved</> : s.status === 'declined' ? `${s.business} is declined` : s.status === 'paused' ? `${s.business} is paused` : `Approve ${s.business}?`}</h1>
    <p className="b2b-sub">{s.status === 'active' ? 'Their free trial is running. Their CRM is made by itself, and they get the welcome email.' : s.status === 'new' ? 'After you approve, everything runs by itself: the free trial starts, the CRM is made and they get the welcome email.' : 'You can change this in the admin, under Business sign-ups.'}</p>
    {err && <p className="b2b-alert" role="alert">{err}</p>}
    {s.status === 'new' && <div className="b2b-links">{sure ? <><b>Decline {s.business}?</b><button type="button" className="b2b-btn is-sm" disabled={busy} onClick={() => void run('/approval/decide', { yes: false })} data-testid="b2b-decline-yes">Yes, decline</button><button type="button" className="b2b-link" onClick={() => setSure(false)}>Go back</button></>
      : <><button type="button" className="b2b-btn" disabled={busy} onClick={() => void run('/approval/decide', { yes: true })} data-testid="b2b-approve-yes"><Check size={18} /> {busy ? 'Please wait…' : 'Approve'}</button><button type="button" className="b2b-link" disabled={busy} onClick={() => setSure(true)} data-testid="b2b-decline">Decline</button></>}</div>}
    <div className="b2b-three"><section className="b2b-card"><h2>Contact</h2><Rows list={[...s.you, ['Confirmed', s.checked.join(', ') || 'Nothing yet'], ['Business ID', s.code]]} /></section>
      <section className="b2b-card"><h2>Business</h2><Rows list={s.about} /></section>
      <section className="b2b-card"><h2>Package</h2><Rows list={[['Items', s.items.join(', ')], ...(s.total === null ? [] : [['After the trial', `${rupees(s.total)} a month, GST included${s.sample ? ' (sample price)' : ''}`] as [string, string]])]} /></section></div>
  </div>;
};
