import React, { useEffect, useRef, useState } from 'react';
import { BedDouble, CheckCircle2, ChevronRight, Mic, Plane, Send, Sparkles, Ticket, Video, XCircle } from 'lucide-react';
import { useTalkPage, type TalkPage, type TalkReply } from '../../services/pageTalk';
import { goWanted, leaves, wanted } from '../../services/openTalk';
import { useSite } from '../../context/SiteContext';
import { stopSpeaking } from '../../services/guide';
import { startRing } from '../../services/ringtone';
import { useSupportCall } from '../../services/tester';
import { canHear, hearCaller, openLine, type Listening } from '../../services/supportVoice';
import '../../styles/page-assistant.css';

/**
 * The page's own assistant: everything about this one hotel, these flights or this tour (the answers: services/hotelTalk,
 * flightTalk and tourTalk). It can take the visitor to a part of the page, and call Hannah, who answers about it too.
 */
type Msg = { me: true; text: string } | (TalkReply & { me?: false });
const ICON = { hotel: BedDouble, flight: Plane, tour: Ticket };

export const PageAssistant: React.FC<{ page: TalkPage; onTeam: () => void; busy?: boolean; className?: string }> = ({ page, onTeam, busy, className = '' }) => {
  const [q, setQ] = useState('');
  const [list, setList] = useState<Msg[]>([]);
  const [wait, setWait] = useState(false);
  const [ears, setEars] = useState<'' | 'on' | 'work'>('');
  const [note, setNote] = useState('');
  const box = useRef<HTMLDivElement>(null), before = useRef(''), gone = useRef(false), hearing = useRef<Listening | null>(null), running = useRef(false);
  useEffect(() => { gone.current = false; return () => { gone.current = true; hearing.current?.cancel(); }; }, []);
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight, behavior: 'smooth' }); }, [list, wait]);

  // Hannah's support call answers about this page too, as long as it is open
  useTalkPage(page);
  const canCall = useSupportCall();
  const { openSignIn } = useSite();
  const call = () => {
    const open = document.querySelector<HTMLElement>('.sc');
    if (open) { open.querySelector<HTMLElement>('.sc-back')?.click(); return; }
    startRing(); stopSpeaking(); openLine(); hearing.current?.cancel(); hearing.current = null; setEars('');
    window.dispatchEvent(new Event('tg:support-call'));
  };

  const ask = async (raw: string) => {
    const text = raw.trim().slice(0, 300);
    if (!text || running.current) return;
    setQ(''); setNote('');
    const add = (m: Msg) => { if (!gone.current) setList((x) => [...x, m]); };
    add({ me: true, text });
    // another page by name ("hotels in Dubai"): there it goes
    const w = wanted(text);
    if (leaves(w, page.fits(text))) { add({ text: w.say }); window.setTimeout(() => void goWanted(w, (start) => openSignIn(undefined, start)), 700); return; }
    running.current = true;
    await page.ask(text, before.current, add, () => setWait(true));
    before.current = text; running.current = false;
    if (!gone.current) setWait(false);
  };

  const listen = () => {
    if (ears === 'on') { hearing.current?.stop(); return; }
    if (ears || running.current) return;
    setNote(''); setEars('on');
    void hearCaller({
      ready: () => { /* the button shows it */ },
      busy: () => { if (!gone.current) setEars('work'); },
      text: (h) => { hearing.current = null; if (!gone.current) { setEars(''); void ask(h.text); } },
      fail: (why) => { hearing.current = null; if (!gone.current) { setEars(''); setNote(why); } }
    }).then((x) => { if (gone.current) x?.cancel(); else hearing.current = x; });
  };

  const Icon = ICON[page.kind];
  return (
    <section className={`whd-ask ${className}`} aria-label={page.title} data-testid="whd-ask">
      <header><h3><Sparkles size={16} /> {page.title}</h3>{canCall && <button type="button" className="whd-ask-call" onClick={call} data-testid="whd-call"><Video size={15} /> Video call Hannah</button>}</header>
      {!list.length && <p>{page.hint}</p>}
      {(list.length > 0 || wait) && (
        <div className="whd-talk" ref={box} aria-live="polite" data-testid="whd-talk">
          {list.map((m, i) => (
            <div key={i} className={`whd-say ${m.me ? 'is-me' : ''}`}>
              <span className="whd-say-text">{m.text}</span>
              {!m.me && m.card && (
                <div className="whd-say-room" data-testid="whd-say-room">
                  <b><Icon size={14} /> <span>{m.card.title}</span></b>
                  {m.card.lines.map((x) => <small key={x.text} className={x.good ? 'ok' : x.bad ? 'no' : ''}>{x.good && <CheckCircle2 size={12} />}{x.bad && <XCircle size={12} />} {x.text}</small>)}
                  <div><strong>{m.card.price}</strong><small>{m.card.per}</small>
                    {m.card.act && (m.card.act.alive?.() ?? true) && <button type="button" disabled={busy} onClick={m.card.act.run}>{m.card.act.label}</button>}</div>
                </div>
              )}
              {!m.me && (m.go || m.team) && (
                <span className="whd-say-go">
                  {m.team && <button type="button" onClick={onTeam}>Ask our team <ChevronRight size={13} /></button>}
                  {m.go && <button type="button" onClick={m.go.run}>{m.go.label} <ChevronRight size={13} /></button>}
                </span>
              )}
            </div>
          ))}
          {wait && <div className="whd-say is-wait" aria-label="Looking it up"><i /><i /><i /></div>}
        </div>
      )}
      <form onSubmit={(e) => { e.preventDefault(); void ask(q); }}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={ears === 'on' ? 'Listening…' : ears ? 'One moment…' : page.title} maxLength={300} aria-label={`Your question about ${page.name}`} data-testid="whd-ask-input" />
        {canHear() && <button type="button" className={`is-mic${ears === 'on' ? ' is-on' : ''}`} onClick={listen} disabled={ears === 'work'} aria-label={ears === 'on' ? 'Stop listening' : 'Speak your question'}><Mic size={16} /></button>}
        <button type="submit" aria-label="Ask" disabled={!q.trim() || wait}><Send size={15} /></button>
      </form>
      {note && <p className="whd-ask-note" role="status">{note}</p>}
      <div className="whd-ask-chips">{page.starters.filter((x) => !list.some((m) => m.me && m.text === x)).slice(0, list.length ? 3 : 6).map((x) => <button type="button" key={x} disabled={wait} onClick={() => void ask(x)}>{x}</button>)}</div>
    </section>
  );
};
