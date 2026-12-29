import React, { useEffect, useState } from 'react';
import { BadgeCheck, Check, Copy } from 'lucide-react';
import { Link, navigate } from '../../router';
import { b2bSend, MyDomain, stayGet } from '../../services/b2b';
import { CabApiError } from '../../services/cabApi';
import { Text } from './parts';

/**
 * "Your own web address": the business finds a name, buys it itself in its own name, and forwards it to its website.
 * One question at a time; we check that it works. Nothing here needs our team.
 */
export const DomainTab: React.FC<{ changed: () => void }> = ({ changed }) => {
  const [d, setD] = useState<MyDomain | null>(null);
  const [have, setHave] = useState<boolean | null>(null);
  const [name, setName] = useState('');
  const [free, setFree] = useState<{ domain: string; free: boolean | null } | null>(null);
  const [err, setErr] = useState('');
  const [no, setNo] = useState(false);
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const run = async (fn: () => Promise<void>) => { setBusy(true); setErr(''); try { await fn(); } catch (x) { setErr(x instanceof CabApiError || x instanceof Error ? x.message : 'Something went wrong.'); } finally { setBusy(false); } };
  useEffect(() => { void run(async () => setD(await stayGet<MyDomain>('/domain'))); }, []);
  const save = (domain: string) => run(async () => { setD(await b2bSend<MyDomain>('/domain', { domain })); setNo(false); setSure(false); setFree(null); if (!domain) { setHave(null); setName(''); } changed(); });
  const submit = (e: React.FormEvent) => { e.preventDefault(); if (have) void save(name); else void run(async () => { setFree(null); setFree(await b2bSend('/domain/free', { domain: name })); }); };
  const check = () => run(async () => { const r = await b2bSend<MyDomain & { checked: boolean }>('/domain/check'); setD(r); setNo(!r.checked); changed(); });
  const keep = () => run(async () => { await b2bSend('/own', { keep: true, url: d!.domain }); await b2bSend('/domain', { domain: '' }); changed(); navigate('/b2b?tab=website'); });
  const copy = () => void navigator.clipboard.writeText(d!.link).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2500); }).catch(() => setErr('Please copy the link by hand.'));
  const bad = err && <p className="b2b-alert" role="alert">{err}</p>;
  if (!d) return <><h1>Your own web address</h1>{bad || <p className="b2b-sub">Loading…</p>}</>;
  return <div data-testid="b2b-domain">
    <h1>Your own web address</h1>
    {d.okAt ? <>
      <section className="b2b-next is-live" data-testid="b2b-domain-ok"><div><h2><BadgeCheck size={24} aria-hidden="true" /> {d.domain} works</h2><p>Everyone who types it now sees your website. Put it on your visiting card, Instagram and WhatsApp.</p><div className="b2b-links"><a className="b2b-btn" href={`http://${d.domain}`} target="_blank" rel="noopener noreferrer">Open it</a><button type="button" className="b2b-link" disabled={busy} onClick={() => void save('')}>Use another one</button></div></div></section></>
    : d.domain && d.site && !sure ? <section className="b2b-card b2b-do" data-testid="b2b-domain-taken"><h2>{d.domain} already has a website</h2><p>We found “{d.site}” there. If you forward {d.domain}, visitors will not see that website any more.</p><p>Do you want to keep it? Then connect it: you add one button, and its enquiries come here.</p>
      <div className="b2b-links"><button type="button" className="b2b-btn is-sm" disabled={busy} onClick={() => void keep()} data-testid="b2b-domain-keep">{busy ? 'Please wait…' : 'Keep it and connect it'}</button><button type="button" className="b2b-link" disabled={busy} onClick={() => setSure(true)} data-testid="b2b-domain-sure">I do not need that website, replace it</button><button type="button" className="b2b-link" disabled={busy} onClick={() => void save('')}>Use another name</button></div></section>
    : d.domain ? <>
      <p className="b2b-sub">Almost there. Make {d.domain} open your website.</p>
      {!d.link ? <section className="b2b-card b2b-do"><h2>First make your website</h2><p>Then {d.domain} has something to open.</p><Link className="b2b-btn is-sm" to="/b2b?tab=website">Make my website</Link></section>
      : <section className="b2b-card b2b-dom"><ol>
        <li><b>Sign in where you bought {d.domain}</b><span>For example GoDaddy, Hostinger or BigRock.</span></li>
        <li><b>Open “Forwarding” or “Redirect” for this domain</b><span>It is on the domain's own page. Choose “Permanent (301)” if it asks.</span></li>
        <li><b>Paste this link and save</b><span className="b2b-copy"><code>{d.link}</code><button type="button" className="b2b-btn is-line is-sm" onClick={copy}>{copied ? <Check size={16} /> : <Copy size={16} />} {copied ? 'Copied' : 'Copy'}</button></span></li></ol>
        {no && <p className="b2b-wait" role="status" data-testid="b2b-domain-no">It does not open your website yet. A new setting can take from a few minutes to a day. Your link above works all the time.</p>}
        <div className="b2b-links"><button type="button" className="b2b-btn is-sm" disabled={busy} onClick={() => void check()} data-testid="b2b-domain-check">{busy ? 'Checking…' : 'I have done this, check it'}</button><button type="button" className="b2b-link" disabled={busy} onClick={() => void save('')}>Use another one</button></div></section>}</>
    : <>
      <p className="b2b-sub">Your website already has a free address{d.link && <>: <b>{d.link.replace(/^https?:\/\//, '')}</b></>}. A name like yourbusiness.com is easier to remember and looks more professional.</p>
      <div className="b2b-two b2b-choose">{([[false, 'I need a new one', 'We help you find a free name'], [true, 'I already have one', 'Use the name you own']] as const).map(([v, t, s]) => <button key={t} type="button" aria-pressed={have === v} className={have === v ? 'is-on' : ''} onClick={() => { setHave(v); setErr(''); setFree(null); }} data-testid={`b2b-domain-${v ? 'have' : 'new'}`}><b>{t}</b><small>{s}</small></button>)}</div>
      {have !== null && <form className="b2b-card b2b-ask" onSubmit={submit} noValidate><Text name="domain" label={have ? 'Your web address' : 'Which name would you like?'} mode="url" place="yourbusiness.com" value={name} on={(v) => { setName(v.slice(0, 120)); setFree(null); setErr(''); }} /><button className="b2b-btn" disabled={busy || !name.trim()} data-testid="b2b-domain-go">{busy ? 'Please wait…' : have ? 'Continue' : 'Is it free?'}</button></form>}
      {free && <section className="b2b-card b2b-do" data-testid="b2b-domain-free">{free.free === false ? <><h2>{free.domain} is taken</h2><p>Try another one: add your city, or try the ending .in or .travel.</p></> : <>
        <h2>{free.free ? `${free.domain} looks free` : `Look for ${free.domain} at a domain shop`}</h2><p>Buy it at any domain shop, for example GoDaddy, Hostinger or BigRock. The shop shows the price for a year. Buy it <b>in your own name</b>, so that it always belongs to you. You need only the domain, not hosting, email or anything else they offer.</p><button type="button" className="b2b-btn is-sm" disabled={busy} onClick={() => void save(free.domain)} data-testid="b2b-domain-bought">I have bought it</button></>}</section>}</>}
    {bad}
  </div>;
};
