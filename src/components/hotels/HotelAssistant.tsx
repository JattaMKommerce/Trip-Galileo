import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BedDouble, CheckCircle2, ChevronRight, Mic, Send, Sparkles, Video, XCircle } from 'lucide-react';
import type { PriceOffer, PriceStay } from '../../services/hotelPrices';
import { askHotelHere, partLabel, setHotelHere, type HotelHere, type HotelPart } from '../../services/hotelTalk';
import { stopSpeaking } from '../../services/guide';
import { startRing } from '../../services/ringtone';
import { useSupportCall } from '../../services/tester';
import { canHear, hearCaller, openLine, type Listening } from '../../services/supportVoice';

/**
 * The hotel page's own assistant: everything about this one hotel (the answers: services/hotelTalk.ts). It can also take
 * the guest to that part of the page, and call Hannah, who answers about this hotel in her support call.
 */
interface Msg { me: boolean; text: string; offer?: PriceOffer; part?: HotelPart; team?: boolean }

const STARTERS = ['What is the cheapest room?', 'Is breakfast included?', 'Can I cancel for free?', 'Is there a pool?', 'Is there parking?', 'Check-in time?'];

export const HotelAssistant: React.FC<{ hotelId: string; hotel: string; offers: PriceOffer[]; stay: PriceStay; money: (n: number, c: string) => string; canBook: boolean; busy: boolean; onBook: (offerId: string) => void; onTeam: () => void; onGo: (p: HotelPart) => boolean }> = ({ hotelId, hotel, offers, stay, money, canBook, busy, onBook, onTeam, onGo }) => {
  const [q, setQ] = useState('');
  const [list, setList] = useState<Msg[]>([]);
  const [wait, setWait] = useState(false);
  const [ears, setEars] = useState<'' | 'on' | 'work'>('');
  const [note, setNote] = useState('');
  const box = useRef<HTMLDivElement>(null), before = useRef(''), gone = useRef(false), hearing = useRef<Listening | null>(null), running = useRef(false);
  useEffect(() => { gone.current = false; return () => { gone.current = true; hearing.current?.cancel(); }; }, []);
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight, behavior: 'smooth' }); }, [list, wait]);
  const nights = Math.max(1, stay.nights);

  // Hannah's support call answers about this hotel too, as long as its page is open
  const canCall = useSupportCall();
  const now = useRef({ onBook, onGo }); now.current = { onBook, onGo };
  const here = useMemo<HotelHere>(() => ({ id: hotelId, name: hotel, offers, stay, canBook, money, book: (id) => now.current.onBook(id), go: (p) => now.current.onGo(p) }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [hotelId, hotel, offers, stay.checkIn, stay.checkOut, stay.nights, stay.rooms, stay.adults, stay.children, canBook]);
  useEffect(() => { setHotelHere(here); return () => setHotelHere(null); }, [here]);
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
    running.current = true;
    await askHotelHere(here, text, before.current, (r) => add({ me: false, text: r.text, offer: r.offer, part: r.part, team: r.team }), () => setWait(true));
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

  return (
    <section className="whd-ask" aria-label="Ask about this hotel" data-testid="whd-ask">
      <header><h3><Sparkles size={16} /> Ask about this hotel</h3>{canCall && <button type="button" className="whd-ask-call" onClick={call} data-testid="whd-call"><Video size={15} /> Video call Hannah</button>}</header>
      {!list.length && <p>Live prices, rooms, breakfast, pool, parking, house rules. Ask in English, Hindi or your own language.</p>}
      {(list.length > 0 || wait) && (
        <div className="whd-talk" ref={box} aria-live="polite" data-testid="whd-talk">
          {list.map((m, i) => (
            <div key={i} className={`whd-say ${m.me ? 'is-me' : ''}`}>
              <span className="whd-say-text">{m.text}</span>
              {m.offer && (
                <div className="whd-say-room" data-testid="whd-say-room">
                  <b><BedDouble size={14} /> <span>{m.offer.name}</span></b>
                  <small>{m.offer.board || 'Room only'}</small>
                  <small className={m.offer.refundable ? 'ok' : 'no'}>{m.offer.refundable ? <><CheckCircle2 size={12} /> Free cancellation</> : <><XCircle size={12} /> Non-refundable</>}</small>
                  <div><strong>{money(m.offer.total / nights, m.offer.currency)}</strong><small>per night</small>
                    {offers.some((o) => o.offerId === m.offer!.offerId) && <button type="button" disabled={busy} onClick={() => (canBook ? onBook(m.offer!.offerId) : onTeam())}>{canBook ? 'Select room' : 'Ask us to book'}</button>}</div>
                </div>
              )}
              {!m.me && (m.part || m.team) && (
                <span className="whd-say-go">
                  {m.team && <button type="button" onClick={onTeam}>Ask our team <ChevronRight size={13} /></button>}
                  {m.part && <button type="button" onClick={() => onGo(m.part!)}>{partLabel(m.part)} <ChevronRight size={13} /></button>}
                </span>
              )}
            </div>
          ))}
          {wait && <div className="whd-say is-wait" aria-label="Looking it up"><i /><i /><i /></div>}
        </div>
      )}
      <form onSubmit={(e) => { e.preventDefault(); void ask(q); }}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={ears === 'on' ? 'Listening…' : ears ? 'One moment…' : 'Ask about this hotel'} maxLength={300} aria-label={`Your question about ${hotel}`} data-testid="whd-ask-input" />
        {canHear() && <button type="button" className={`is-mic${ears === 'on' ? ' is-on' : ''}`} onClick={listen} disabled={ears === 'work'} aria-label={ears === 'on' ? 'Stop listening' : 'Speak your question'}><Mic size={16} /></button>}
        <button type="submit" aria-label="Ask" disabled={!q.trim() || wait}><Send size={15} /></button>
      </form>
      {note && <p className="whd-ask-note" role="status">{note}</p>}
      <div className="whd-ask-chips">{STARTERS.filter((x) => !list.some((m) => m.me && m.text === x)).slice(0, list.length ? 3 : 6).map((x) => <button type="button" key={x} disabled={wait} onClick={() => void ask(x)}>{x}</button>)}</div>
    </section>
  );
};
