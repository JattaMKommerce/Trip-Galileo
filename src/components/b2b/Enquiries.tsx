import React, { useEffect, useState } from 'react';
import { MessageCircle, Phone, Sparkles } from 'lucide-react';
import { Link } from '../../router';
import { askReply, Enquiry, getEnquiries, markEnquiry, showPhone, waLink } from '../../services/bizsite';

/** Who wrote to the business from its website: call or WhatsApp them, then mark as done. */
const day = (d: string) => new Date(d.replace(' ', 'T')).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
/** AI writes the first reply; the business reads it, changes it and sends it from its own WhatsApp */
const Reply: React.FC<{ e: Enquiry }> = ({ e }) => {
  const [text, setText] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const write = () => { setBusy(true); setErr(''); askReply(e.id).then(setText).catch((x) => setErr((x as Error).message)).finally(() => setBusy(false)); };
  return <div className="b2b-reply">
    {text !== null && <label><span>Your reply. Read it and change what you like.</span><textarea rows={6} maxLength={1500} value={text} onChange={(x) => setText(x.target.value)} data-testid="b2b-reply" /></label>}
    {err && <p className="b2b-alert" role="alert">{err}</p>}
    <div className="b2b-links">
      {text && <a className="b2b-btn is-sm" target="_blank" rel="noopener noreferrer" href={waLink(e.mobile, text)}><MessageCircle size={16} /> Send on WhatsApp</a>}
      <button type="button" className="b2b-btn is-line is-sm" disabled={busy} onClick={write} data-testid="b2b-ask-reply"><Sparkles size={16} /> {busy ? 'Writing…' : text === null ? 'Write a reply with AI' : 'Write another'}</button>
    </div>
  </div>;
};
export const Enquiries: React.FC<{ business: string; own: string }> = ({ business, own }) => {
  const [list, setList] = useState<Enquiry[] | null>(null);
  const [err, setErr] = useState('');
  const [ai, setAi] = useState(false);
  const load = () => { setErr(''); getEnquiries().then((r) => { setList(r.list); setAi(!!r.ai); }).catch((e) => setErr((e as Error).message)); };
  useEffect(load, []);
  const mark = (e: Enquiry) => { setErr(''); markEnquiry(e.id, !e.done).then(setList).catch((x) => setErr((x as Error).message)); };
  const Row = (e: Enquiry) => (
    <li key={e.id} className={`b2b-card b2b-enq ${e.done ? 'is-done' : ''}`} data-testid="b2b-enq"><div><b>{e.name}</b><small>{day(e.created_at)}</small></div>
      <p>{[e.about, e.travel_date && `for ${day(e.travel_date)}`].filter(Boolean).join(', ') || 'General enquiry'}</p>{e.message && <p className="is-msg">{e.message}</p>}
      <div className="b2b-links"><a className="b2b-btn is-line is-sm" href={`tel:+${e.mobile}`}><Phone size={16} /> {showPhone(e.mobile)}</a><a className="b2b-btn is-line is-sm" target="_blank" rel="noopener noreferrer" href={waLink(e.mobile, `Hi ${e.name.split(' ')[0]}, this is ${business}. Thank you for your enquiry${e.about ? ` about ${e.about}` : ''}.`)}><MessageCircle size={16} /> WhatsApp</a>
        {e.email && <a className="b2b-link" href={`mailto:${e.email}`}>{e.email}</a>}<button type="button" className="b2b-link" onClick={() => mark(e)}>{e.done ? 'Move back to new' : 'Mark as done'}</button></div>{ai && !e.done && <Reply e={e} />}</li>
  );
  const fresh = list?.filter((e) => !e.done) || [], old = list?.filter((e) => e.done) || [];
  return <>
    <h1>Enquiries</h1><p className="b2b-sub">From the form on your website. Reply soon: people often ask more than one company.</p>
    {err && <p className="b2b-alert" role="alert">{err} <button type="button" className="b2b-link" onClick={load}>Try again</button></p>}
    {!list ? !err && <p className="b2b-sub">Loading…</p> : !list.length ? <section className="b2b-card b2b-none"><h2>No enquiries yet</h2>{own ? <><p>Add the enquiry button to {own} to get your first one.</p><Link className="b2b-btn is-sm" to="/b2b?tab=website">Get my button</Link></> : <><p>Share your website link on WhatsApp and Instagram to get your first one.</p><Link className="b2b-btn is-sm" to="/b2b?tab=website&step=online">Get my link</Link></>}</section>
      : <>{fresh.length > 0 && <ul className="b2b-enqs">{fresh.map(Row)}</ul>}{old.length > 0 && <><h2>Done</h2><ul className="b2b-enqs">{old.map(Row)}</ul></>}</>}
  </>;
};
