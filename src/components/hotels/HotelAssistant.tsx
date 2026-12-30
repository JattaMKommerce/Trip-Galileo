import React, { useEffect, useRef, useState } from 'react';
import { BedDouble, CheckCircle2, ChevronRight, Mic, Send, Sparkles, XCircle } from 'lucide-react';
import { stayApi } from '../../services/cabApi';
import { priceAnswer, sayOf, type PriceOffer, type PriceStay, type Say } from '../../services/hotelPrices';
import { canHear, hearCaller, type Listening } from '../../services/supportVoice';

/**
 * The hotel page's own assistant: everything about this one hotel. Prices, breakfast, cancelling and rooms are answered
 * from the live rates on the page (services/hotelPrices.ts, nothing is guessed); pool, parking, rules and the rest by
 * Nuitee's hotel assistant (/stay-api/world/ask). It can also take the guest to that part of the page.
 */
export type HotelPart = 'rooms' | 'amenities' | 'reviews' | 'rules' | 'location' | 'similar' | 'todo' | 'photos';
interface Msg { me: boolean; text: string; offer?: PriceOffer; part?: HotelPart; team?: boolean }

const PARTS: [HotelPart, RegExp, string][] = [
  ['photos', /\b(photos?|pics?|pictures?|images?|gallery)\b|फोटो|तस्वीर/i, 'See photos'],
  ['reviews', /\b(reviews?|ratings?|complain\w*|guests? (say|think|like))\b|रिव्यू/i, 'See guest reviews'],
  ['similar', /\b(similar|other hotels?|dusr[ae] hotels?)\b|दूसरे होटल/i, 'See similar hotels'],
  ['todo', /\b(things to do|sight\s?seeing|activit\w+|ghumne|attractions?)\b|घूमने/i, 'See things to do'],
  ['location', /\b(where|location|address|map|kahan|kaha|airport|station|beach|distance|far|door|near\w*|direction\w*)\b|कहाँ|कहां|पता|दूर/i, 'See location'],
  ['rules', /\b(rules?|pets?|dogs?|smok\w*|check.?in|check.?out|extra bed|deposit|child\w*|couples?|id proof|polic\w+)\b|नियम|चेक/i, 'See house rules'],
  ['amenities', /\b(amenit\w+|facilit\w+|pool|gym|spa|wi-?fi|internet|park\w*|restaurants?|bar|lift|elevator|laundry|ac|air condition\w*)\b|सुविधा|पूल|पार्किंग/i, 'See all amenities'],
  ['rooms', /\b(rooms?|price\w*|suites?|beds?)\b|कमर/i, 'See all rooms']
];
const SHOW = /\b(show|scroll|open|go to|take me|dikha\w*|le chalo|kholo)\b|दिखा|खोल|स्क्रॉल/i;
const partOf = (q: string) => PARTS.find(([, re]) => re.test(q));
const STARTERS = ['What is the cheapest room?', 'Is breakfast included?', 'Can I cancel for free?', 'Is there a pool?', 'Is there parking?', 'Check-in time?'];
const say = (l: Say, en: string, hin: string, hi: string) => (l === 'hi' ? hi : l === 'hin' ? hin : en);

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

  const ask = async (raw: string) => {
    const text = raw.trim().slice(0, 300);
    if (!text || running.current) return;
    setQ(''); setNote('');
    const l = sayOf(text), part = partOf(text), add = (m: Msg) => { if (!gone.current) setList((x) => [...x, m]); };
    add({ me: true, text });
    // "photos dikhao", "show reviews": straight there
    if (SHOW.test(text) && part && text.split(/\s+/).length <= 7 && onGo(part[0])) return add({ me: false, text: say(l, 'Here it is.', 'Yeh dekhiye.', 'यह देखिए।'), part: part[0] });
    const price = priceAnswer(text, offers, stay);
    if (price) add({ me: false, text: price.text, offer: price.offer || undefined, part: price.offer ? 'rooms' : undefined });
    const rest = price ? price.rest : text;
    if (!rest) { before.current = text; return; }
    running.current = true; setWait(true);
    try {
      const short = rest.split(/\s+/).length <= 6 ? before.current : '';   // "and its timing?" needs the question before it
      const r = await stayApi<{ answer: string; known: boolean }>('/world/ask', { hotel_id: hotelId, question: rest, ...(short ? { before: short } : {}) });
      if (r.known) add({ me: false, text: r.answer, part: partOf(rest)?.[0] });
      else add({ me: false, team: true, part: partOf(rest)?.[0], text: say(l, 'The hotel has not given this information. Our team can find out for you.', 'Hotel ne yeh jaankari nahi di hai. Hamari team aapke liye pata kar sakti hai.', 'होटल ने यह जानकारी नहीं दी है। हमारी टीम आपके लिए पता कर सकती है।') });
    } catch (e) {
      add({ me: false, team: true, text: e instanceof Error && e.message ? e.message : 'I could not find out just now. Please try again.' });
    } finally { before.current = text; running.current = false; if (!gone.current) setWait(false); }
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
      <h3><Sparkles size={16} /> Ask about this hotel</h3>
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
                  {m.part && <button type="button" onClick={() => onGo(m.part!)}>{PARTS.find(([p]) => p === m.part)![2]} <ChevronRight size={13} /></button>}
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
