import React, { useState } from 'react';
import { ExternalLink, Globe, MessageCircle, UserPlus } from 'lucide-react';
import { B2bAccount, b2bSend, CrmSummary } from '../../services/b2b';

/** opens the business's own CRM, signed in: a pass that works once goes there in a form, never in the address */
export const OpenCrm: React.FC<{ to?: 'home' | 'queries' | 'users' | 'whatsapp' | 'packages'; children: React.ReactNode; line?: boolean; small?: boolean; id?: string }> = ({ to = 'home', children, line, small, id }) => {
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const open = async () => {
    // the new tab opens with the click itself, or browsers block it
    const tab = window.open('', 'tg-my-crm');
    setBusy(true); setErr('');
    try {
      const { url, pass } = await b2bSend<{ url: string; pass: string }>('/crm/open');
      const f = document.createElement('form');
      f.method = 'post'; f.action = url; f.target = tab ? 'tg-my-crm' : '_self';
      for (const [name, value] of [['pass', pass], ['to', to]]) { const i = document.createElement('input'); i.type = 'hidden'; i.name = name; i.value = value; f.append(i); }
      document.body.append(f); f.submit(); f.remove(); tab?.focus();
    } catch (x) { tab?.close(); setErr((x as Error).message); } finally { setBusy(false); }
  };
  return <span className="b2b-open"><button type="button" className={`b2b-btn ${line ? 'is-line' : ''} ${small ? 'is-sm' : ''}`} disabled={busy} onClick={() => void open()} data-testid={id}>{!small && <ExternalLink size={17} />} {busy ? 'Opening…' : children}</button>{err && <small className="b2b-err" role="alert">{err}</small>}</span>;
};

export const CrmTab: React.FC<{ a: B2bAccount; crm: CrmSummary | null }> = ({ a, crm }) => {
  const wa = a.tools.find((t) => t.key === 'whatsapp')?.status === 'on';
  return <>
    <h1>My CRM</h1><p className="b2b-sub">Your own private workspace. Only you and the people you add can see it.</p>
    {!crm ? <p className="b2b-sub">Loading…</p> : !crm.ready ? <section className="b2b-next" data-testid="b2b-crm-wait"><div><h2>{a.status === 'active' ? (crm.making ? 'Your CRM is being made' : 'Your CRM is being set up') : a.status === 'new' ? 'Your CRM is made when your free trial starts' : 'Your CRM is paused'}</h2><p>{a.status === 'active' ? (crm.making ? 'It takes about a minute. The button to open it appears here by itself.' : `There is nothing for you to do. We email the sign-in details to ${a.email} as soon as it is ready, and your free days are counted from then.`) : a.status === 'new' ? 'Confirm your WhatsApp number or your email on the Home page to start.' : 'Your data is safe. Please talk to our team.'}</p></div></section> : <>
      <section className="b2b-next is-live" data-testid="b2b-crm-ready"><div><h2>Your CRM is ready</h2><p>One click and you are signed in.</p><div className="b2b-links"><OpenCrm id="b2b-crm-open">Open my CRM</OpenCrm></div></div></section>
      <div className="b2b-four"><section className="b2b-card"><h2>Your CRM sign-in</h2><dl className="b2b-dl"><div><dt>Address</dt><dd><a href={`${crm.url}login`} target="_blank" rel="noopener noreferrer" data-testid="b2b-crm-url">{crm.url.replace(/^https?:\/\//, '').replace(/\/$/, '')}</a></dd></div><div><dt>Email</dt><dd>{a.email}</dd></div><div><dt>Password</dt><dd>The same one you use for this portal</dd></div></dl></section>
        <section className="b2b-card b2b-do"><h2><Globe size={20} /> Packages on your website</h2><p>Make an itinerary or package and switch on “Show on Website”. It appears on your website by itself.</p><OpenCrm to="packages" line small id="b2b-crm-packs">Add packages</OpenCrm></section>
        <section className="b2b-card b2b-do"><h2><UserPlus size={20} /> Add your team</h2><p>Give each person their own sign-in and choose what they can see.</p><OpenCrm to="users" line small id="b2b-crm-users">Add people</OpenCrm></section>
        <section className="b2b-card b2b-do"><h2><MessageCircle size={20} /> WhatsApp</h2><p>{wa ? 'Your number is connected. Chat with clients from the CRM.' : 'Our team will connect your number with you, so you can chat from the CRM. The WhatsApp button on your website already works.'}</p><OpenCrm to="whatsapp" line small id="b2b-crm-wa">WhatsApp settings</OpenCrm></section>
      </div></>}
  </>;
};
