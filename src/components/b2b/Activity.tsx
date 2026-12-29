import React, { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { Link } from '../../router';
import { b2bActivity, ActivityItem, SetupStep } from '../../services/b2b';
import { OpenCrm } from './Crm';

/** the server's time is Indian time, written as 2026-12-28 13:05:00 */
const date = (at: string) => new Date(at.replace(' ', 'T'));
const day = (at: string) => date(at).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const time = (at: string) => date(at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

/** Account: what is set up, with the day it was finished, and what happened lately */
export const SetupAndActivity: React.FC = () => {
  const [setup, setSetup] = useState<SetupStep[] | null>(null);
  const [list, setList] = useState<ActivityItem[]>([]);
  const [more, setMore] = useState(false);
  const [err, setErr] = useState(false);
  const load = (before = 0) => { setErr(false); b2bActivity(before).then((r) => { if (!before) setSetup(r.setup); setList((l) => (before ? [...l, ...r.list] : r.list)); setMore(r.more); }).catch(() => setErr(true)); };
  useEffect(() => load(), []);
  if (!setup) return <section className="b2b-card"><h2>Your setup</h2>{err ? <p>This could not load. <button type="button" className="b2b-link" onClick={() => load()}>Try again</button></p> : <p>Loading…</p>}</section>;
  const done = setup.filter((s) => s.at).length;
  const days = [...new Set(list.map((x) => day(x.created_at)))];
  return <div className="b2b-two">
    <section className="b2b-card" data-testid="b2b-setup"><div className="b2b-head"><h2>Your setup</h2><span>{done} of {setup.length} done</span></div>
      <ol className="b2b-setup">{setup.map((s) => <li key={s.key} className={s.at ? 'is-done' : ''} data-testid={`b2b-setup-${s.key}`}><i>{s.at && <Check size={15} aria-label="Done" />}</i><span><b>{s.name}</b><small>{s.at ? `${day(s.at)}, ${time(s.at)}` : s.wait}</small></span>
        {s.go === 'addons' ? <Link className="b2b-btn is-line is-sm" to="/b2b?tab=addons">Choose</Link> : s.go === 'website' ? <Link className="b2b-btn is-line is-sm" to="/b2b?tab=website">Start</Link> : s.go === 'crm' ? <Link className="b2b-btn is-line is-sm" to="/b2b?tab=crm">Create</Link> : s.go === 'whatsapp' ? <OpenCrm to="whatsapp" line small>Settings</OpenCrm> : null}</li>)}</ol></section>
    <section className="b2b-card" data-testid="b2b-activity"><h2>Recent activity</h2>
      {!list.length ? <p>Nothing yet.</p> : days.map((d) => <div key={d} className="b2b-day"><h3>{d}</h3><ul>{list.filter((x) => day(x.created_at) === d).map((x) => <li key={x.id}><time>{time(x.created_at)}</time><span>{x.text}</span></li>)}</ul></div>)}
      {err && <p role="alert">This could not load. Please try again.</p>}
      {more && <button type="button" className="b2b-btn is-line is-sm" onClick={() => load(list[list.length - 1]!.id)}>Show older</button>}</section>
  </div>;
};
