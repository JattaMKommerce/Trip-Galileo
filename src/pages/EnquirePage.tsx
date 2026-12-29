import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, MessageCircle } from 'lucide-react';
import { Text } from '../components/b2b/parts';
import { usePageTitle } from '../router';
import { AskPage, getAsk, sendAsk, waLink, wordsFor } from '../services/bizsite';
import { CabApiError } from '../services/cabApi';
import '../styles/b2b.css';

/** /enquire/<key>: the page behind the "Enquire now" button on a business's own website. The visitor sees only that business. */
export const EnquirePage: React.FC<{ id: string }> = ({ id }) => {
  const [p, setP] = useState<AskPage | null>(null);
  const [none, setNone] = useState<'' | 'gone' | 'failed'>('');
  const [f, setF] = useState({ name: '', mobile: '', about: '', date: '', message: '', website: '' });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [wa, setWa] = useState<string | null>(null);
  const load = () => { setNone(''); getAsk(id).then(setP).catch((e) => setNone(e instanceof CabApiError && e.status === 404 ? 'gone' : 'failed')); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [id]);
  usePageTitle(p ? `Enquire | ${p.name}` : 'Enquire');
  const on = (k: keyof typeof f) => (v: string) => { setF((x) => ({ ...x, [k]: v })); setErrs((x) => ({ ...x, [k]: '' })); };
  const send = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr(''); setErrs({});
    try { setWa((await sendAsk(id, f)).whatsapp); window.scrollTo(0, 0); } catch (x) {
      const bad = x instanceof CabApiError ? x.fields : {};
      setErrs(bad); if (!Object.keys(bad).length) setErr((x as Error).message);
    } finally { setBusy(false); }
  };
  if (!p) return <div className="b2b b2b-enquire"><div>{none === 'gone' ? <><h1>This page is not open</h1><p className="b2b-sub">Please contact the company directly.</p></> : none ? <><h1>This page could not load</h1><button type="button" className="b2b-btn" onClick={load}>Try again</button></> : <p className="b2b-sub">Loading…</p>}</div></div>;
  const w = wordsFor(p.type), back = p.url && <a className="b2b-link" href={p.url}><ArrowLeft size={15} /> Back to {p.host}</a>;
  return <div className="b2b b2b-enquire"><div>
    <header><i aria-hidden="true">{[...p.name][0]?.toUpperCase()}</i><span><b>{p.name}</b><small>{p.city}</small></span></header>
    {wa !== null ? <section role="status" data-testid="ask-sent"><h1><Check size={26} aria-hidden="true" /> Thank you, {f.name.trim().split(' ')[0]}</h1><p className="b2b-sub">{p.name} has your enquiry and will contact you.</p>
      <div className="b2b-links">{wa && <a className="b2b-btn" target="_blank" rel="noopener noreferrer" href={waLink(wa, `Hi ${p.name}, I sent you an enquiry${f.about ? ` about ${f.about}` : ''}. My name is ${f.name}.`)}><MessageCircle size={18} /> Continue on WhatsApp</a>}{back}</div></section>
    : <form className="b2b-fields" onSubmit={send} noValidate><h1>Send an enquiry</h1>
      <Text name="name" label="Your name" must auto="name" max={120} value={f.name} err={errs.name} on={on('name')} />
      <Text name="mobile" label="Mobile number" must type="tel" mode="tel" auto="tel" value={f.mobile} err={errs.mobile} on={on('mobile')} />
      <Text name="about" label={`Which ${w.one}?`} place={w.example} value={f.about} on={on('about')} />
      <div className="b2b-f"><label htmlFor="ask-date">Date<small>If you know it</small></label><input id="ask-date" type="date" min={new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10)} value={f.date} onChange={(e) => on('date')(e.target.value)} /></div>
      <Text name="message" label="Anything else?" long value={f.message} on={on('message')} />
      <input className="b2b-trap" tabIndex={-1} autoComplete="off" aria-hidden="true" name="website" value={f.website} onChange={(e) => on('website')(e.target.value)} />
      {err && <p className="b2b-alert" role="alert">{err}</p>}
      <button className="b2b-btn" disabled={busy} data-testid="ask-send">{busy ? 'Sending…' : 'Send enquiry'}</button>
      <p className="b2b-sub">Used only to answer your enquiry. <a href="/privacy" target="_blank" rel="noopener noreferrer">Privacy</a></p>{back}</form>}
  </div></div>;
};
