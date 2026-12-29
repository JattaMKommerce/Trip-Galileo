import React, { useState } from 'react';
import { ArrowRight, Check, Lock } from 'lucide-react';
import { Link } from '../../router';
import { B2bAccount, b2bPost, CrmSummary, SiteSummary } from '../../services/b2b';

const day = (at: string | null) => (at ? new Date(at.replace(' ', 'T')).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
const plan = (a: B2bAccount) => (a.trial.ends === a.access.ends ? 'free trial' : 'plan');

/** asks our team to activate (a payment page takes its place when there is one) */
const Activate: React.FC<{ a: B2bAccount; set: (a: B2bAccount) => void }> = ({ a, set }) => {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  if (a.access.asked) return <p className="b2b-asked" role="status" data-testid="b2b-asked"><Check size={17} /> We have your request. We will send the payment details to {a.email}, and your account opens as soon as it is paid.</p>;
  const ask = async () => { setBusy(true); setErr(''); try { set(await b2bPost('/activate')); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); } };
  return <div><button type="button" className="b2b-btn is-red" disabled={busy} onClick={() => void ask()} data-testid="b2b-activate">{busy ? 'Please wait…' : 'Activate my account'}</button>{err && <p role="alert">{err}</p>}</div>;
};

/** the red notice at the top of every page once the time is over */
export const OverNotice: React.FC<{ a: B2bAccount; set: (a: B2bAccount) => void }> = ({ a, set }) => a.access.phase !== 'over' ? null : (
  <section className="b2b-red" role="alert" data-testid="b2b-over"><div><h2>Your {plan(a)} is over</h2><p>Activate your account in the next {a.access.lockIn} {a.access.lockIn === 1 ? 'day' : 'days'}. On {day(a.access.locksOn)} your portal, CRM and website close. Your data stays safe.</p></div><Activate a={a} set={set} /></section>
);
/** nothing else opens any more */
export const Locked: React.FC<{ a: B2bAccount; set: (a: B2bAccount) => void }> = ({ a, set }) => (
  <div className="b2b-wrap b2b-body b2b-locked" data-testid="b2b-locked"><section className="b2b-red"><i><Lock size={26} /></i><h1>Your account is locked</h1>
    <p>Your {plan(a)} ended on {day(a.access.ends)}. Your portal, CRM and website are closed for now.</p><p><b>Your data is safe.</b> Activate your account and everything opens again as you left it.</p><Activate a={a} set={set} /></section></div>
);

/** the three things a new business sets up itself, one after the other */
export const SetupSteps: React.FC<{ a: B2bAccount; web: SiteSummary | null; crm: CrmSummary | null }> = ({ a, web, crm }) => {
  if (!web || !crm) return null;
  const own = web.own?.connect ? web.own : null;
  const steps: { name: string; text: string; done: boolean; to: string; go: string; id: string }[] = [
    { id: 'login', name: 'Set up your CRM', text: crm.login ? crm.login : 'Choose your email and password, check your company details', done: !!crm.login, to: '/b2b?tab=crm', go: 'Start' },
    own ? { id: 'instead', name: 'Choose one thing instead of a website', text: a.instead ? a.tools.find((t) => t.key === a.instead)?.name || '' : `You keep ${own.host}, so take anything else`, done: !!a.instead, to: '/b2b?tab=addons', go: 'Choose' }
      : { id: 'website', name: 'Make your website', text: web.live ? `${window.location.host}/w/${web.slug}` : 'Pick a theme and put it online', done: web.live, to: '/b2b?tab=website', go: 'Start' },
    // a business that keeps its website has a web address already
    ...(own ? [] : [{ id: 'domain', name: 'Use your own web address', text: a.domain || 'Like yourbusiness.com. You can do this later', done: a.domainOk, to: '/b2b?tab=domain', go: a.domain ? 'Continue' : 'See how' }])
  ];
  const now = steps.findIndex((s) => !s.done);
  if (now < 0) return null;
  return <section className="b2b-steps3" data-testid="b2b-next-step"><h2>Set up your portal</h2><ol>{steps.map((s, i) => (
    <li key={s.id} className={s.done ? 'is-done' : i === now ? 'is-now' : ''} data-testid={`b2b-do-${s.id}`}><i>{s.done ? <Check size={17} aria-label="Done" /> : i + 1}</i><span><b>{s.name}</b><small>{s.text}</small></span>
      {!s.done && <Link className={`b2b-btn is-sm ${i === now ? '' : 'is-line'}`} to={s.to}>{s.go} {i === now && <ArrowRight size={15} />}</Link>}</li>))}</ol></section>;
};
