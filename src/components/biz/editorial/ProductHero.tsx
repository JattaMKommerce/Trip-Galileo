import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Inbox, Users, Map, FileText, CalendarCheck, Wallet, Store, BarChart3, Search, Bell, Sparkles,
  Send, Check, MessageCircle, Instagram, Globe2, Phone, FileDown, Plane
} from 'lucide-react';
import { img, ImageKey } from '../../../data/images';

/**
 * The hero's product window: TripGalileo's CRM, running a trip by itself. A new enquiry arrives,
 * the AI drafts a day-by-day itinerary with photos, a priced quote goes out on WhatsApp, and the
 * advance comes in. It lies tilted back and straightens as the page scrolls. Sample data, labelled.
 */

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const W = 1160, H = 640; // the window's own size; it is scaled down to fit narrow screens
const CW = 420, CH = 840; // the phone-sized layout

interface Day { t: string; d: string; photo: ImageKey }
interface Story {
  who: string; initials: string; channel: 'WhatsApp' | 'Instagram' | 'Website';
  ask: string; place: string; nights: number; pax: string; total: string; advance: string;
  days: Day[]; lines: [string, string][]; reply: string;
}
const STORIES: Story[] = [
  {
    who: 'Aarav Mehta', initials: 'AM', channel: 'WhatsApp',
    ask: 'Hi! Can you plan the Maldives for our anniversary in February? 2 of us, 5 nights.',
    place: 'Maldives', nights: 5, pax: '2 adults', total: '₹2,48,000', advance: '₹75,000',
    days: [
      { t: 'Arrive in Malé', d: 'Speedboat to the resort, sunset drinks', photo: 'maldives2' },
      { t: 'Reef & sandbank', d: 'Snorkelling, private sandbank picnic', photo: 'maldives' },
      { t: 'Spa & dolphins', d: 'Couples spa, dolphin cruise at dusk', photo: 'mauritius' },
      { t: 'Slow island day', d: 'Floating breakfast, free afternoon', photo: 'hotel' }
    ],
    lines: [['Water villa · 5 nights', '₹1,86,000'], ['Speedboat transfers', '₹22,000'], ['Half board + cruise', '₹40,000']],
    reply: 'This looks perfect 😍 Paying the advance now.'
  },
  {
    who: 'Riya Kapoor', initials: 'RK', channel: 'Instagram',
    ask: 'Paris, Switzerland, Rome and Santorini in May for 4 of us? A special trip for my parents.',
    place: 'Classic Europe', nights: 10, pax: '4 adults', total: '₹8,60,000', advance: '₹2,50,000',
    days: [
      { t: 'Bonjour Paris', d: 'Seine cruise, Eiffel Tower at night', photo: 'paris' },
      { t: 'Swiss Alps', d: 'Lauterbrunnen valley and Jungfrau', photo: 'switzerland' },
      { t: 'Roman holiday', d: 'Colosseum, Trevi Fountain, gelato', photo: 'italy' },
      { t: 'Santorini sunset', d: 'Oia at golden hour, caldera dinner', photo: 'greece' }
    ],
    lines: [['Hotels · 10 nights', '₹5,10,000'], ['Flights & trains in Europe', '₹2,10,000'], ['Tours & transfers', '₹1,40,000']],
    reply: 'My parents will love this! Sending the advance.'
  }
];
// the beats of one story (ms from its start)
const BEATS = { arrive: 300, draft: 1500, day: 650, quote: 5000, send: 6600, reply: 8200, paid: 9200, end: 12500 };

const ChannelIcon: React.FC<{ c: Story['channel']; size?: number }> = ({ c, size = 13 }) =>
  c === 'WhatsApp' ? <MessageCircle size={size} /> : c === 'Instagram' ? <Instagram size={size} /> : <Globe2 size={size} />;

const OLD = [
  { who: 'Neha & Karan', ini: 'NK', what: 'Bali honeymoon · 6N', c: 'Website' as const, tag: 'Quoted' },
  { who: 'Iyer family', ini: 'IF', what: 'Kashmir · 7N · 5 pax', c: 'WhatsApp' as const, tag: 'Booked' },
  { who: 'Sana Sheikh', ini: 'SS', what: 'Dubai · 4N · 3 pax', c: 'Instagram' as const, tag: 'Itinerary' },
  { who: 'Joshi group', ini: 'JG', what: 'Vietnam · 8N · 12 pax', c: 'Website' as const, tag: 'New' }
];

export const ProductHero: React.FC = () => {
  const [story, setStory] = useState(0);
  const [t, setT] = useState(reduced() ? 99999 : 0);
  const s = STORIES[story];

  // the clock of the current story
  useEffect(() => {
    if (reduced()) return;
    const start = performance.now();
    let raf = 0;
    const tick = () => {
      const now = performance.now() - start;
      setT(now);
      if (now > BEATS.end) { setStory((x) => (x + 1) % STORIES.length); return; }
      raf = window.setTimeout(tick, 100) as unknown as number;
    };
    tick();
    return () => clearTimeout(raf);
  }, [story]);

  const arrived = t >= BEATS.arrive;
  const drafting = t >= BEATS.draft;
  const shownDays = drafting ? Math.min(s.days.length, Math.floor((t - BEATS.draft) / BEATS.day) + 1) : 0;
  const quoted = t >= BEATS.quote;
  const sent = t >= BEATS.send;
  const replied = t >= BEATS.reply;
  const paid = t >= BEATS.paid;

  // fit the window to the screen, and straighten it as the page scrolls
  const box = useRef<HTMLDivElement>(null);
  const win = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [compact, setCompact] = useState(false);
  useLayoutEffect(() => {
    const fit = () => {
      const w = box.current?.clientWidth ?? W;
      const c = w < 760;
      setCompact(c);
      setScale(Math.min(1, w / (c ? CW : W)));
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);
  useEffect(() => {
    if (reduced()) return;
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const el = box.current, w = win.current;
        if (!el || !w) return;
        const r = el.getBoundingClientRect();
        const p = Math.max(0, Math.min(1, 1 - (r.top - window.innerHeight * 0.18) / (window.innerHeight * 0.6)));
        w.style.setProperty('--tilt', `${(1 - p) * 24}deg`);
        w.style.setProperty('--lift', `${0.9 + p * 0.1}`);
      });
    };
    on();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('scroll', on); window.removeEventListener('resize', on); };
  }, []);

  const status = paid ? 'Booked' : sent ? 'Quote sent' : quoted ? 'Quote ready' : drafting ? 'Itinerary' : 'New';

  return (
    <div ref={box} className={`ph ${compact ? 'is-compact' : ''}`} style={{ height: (compact ? CH : H) * scale + (compact ? 40 : 90) }}>
      <div className="ph-scale" style={{ width: compact ? CW : W, height: compact ? CH : H, transform: `translateX(-50%) scale(${scale})` }}>
        <div ref={win} className="ph-win" aria-label="TripGalileo CRM handling a sample enquiry by itself" role="img">
          {/* title bar */}
          <div className="ph-bar">
            <span className="ph-dots"><i /><i /><i /></span>
            <span className="ph-url">app.tripgalileo.com / inbox</span>
            <span className="ph-sample">Sample data</span>
          </div>
          <div className="ph-body">
            {/* sidebar */}
            <aside className="ph-side">
              <div className="ph-brand"><span><Plane size={14} /></span> TripGalileo</div>
              {[
                [Inbox, 'Inbox', true], [Users, 'Leads'], [Map, 'Itineraries'], [FileText, 'Quotes'],
                [CalendarCheck, 'Bookings'], [Wallet, 'Payments'], [Store, 'Marketplace'], [BarChart3, 'Reports']
              ].map(([I, l, on]) => {
                const Ico = I as typeof Inbox;
                return <div key={l as string} className={`ph-nav ${on ? 'is-on' : ''}`}><Ico size={15} /> {l as string}{on && arrived && !paid && <b>1</b>}</div>;
              })}
              <div className="ph-ai"><Sparkles size={14} /> <span><b>AI assistant</b>Running 24/7</span></div>
            </aside>

            {/* inbox */}
            <section className="ph-inbox">
              <div className="ph-search"><Search size={14} /> Search enquiries</div>
              <div className={`ph-item is-new ${arrived ? 'is-in' : ''}`} key={`n-${story}`}>
                <span className="ph-av">{s.initials}</span>
                <span className="ph-item-t"><b>{s.who}</b><small><ChannelIcon c={s.channel} size={11} /> {s.place} · {s.nights}N · {s.pax}</small></span>
                <em className={`ph-tag t-${status.replace(' ', '').toLowerCase()}`}>{status}</em>
              </div>
              {OLD.map((o) => (
                <div className="ph-item" key={o.who}>
                  <span className="ph-av is-soft">{o.ini}</span>
                  <span className="ph-item-t"><b>{o.who}</b><small><ChannelIcon c={o.c} size={11} /> {o.what}</small></span>
                  <em className={`ph-tag t-${o.tag.toLowerCase()}`}>{o.tag}</em>
                </div>
              ))}
            </section>

            {/* the itinerary the AI drafts */}
            <section className="ph-main">
              <div className="ph-main-head">
                <div>
                  <small><ChannelIcon c={s.channel} /> New enquiry on {s.channel}</small>
                  <h4>{s.place} · {s.nights} nights</h4>
                </div>
                <span className={`ph-draft ${drafting && shownDays < s.days.length ? 'is-on' : ''}`}><Sparkles size={13} /> {shownDays >= s.days.length ? 'Itinerary ready' : drafting ? 'AI is drafting…' : 'Reading enquiry…'}</span>
              </div>
              <p className="ph-ask">“{s.ask}”</p>
              <div className="ph-days">
                {s.days.map((d, k) => (
                  <div key={`${story}-${k}`} className={`ph-day ${k < shownDays ? 'is-in' : ''}`}>
                    <img src={img(d.photo, 360)} alt="" />
                    <span><small>Day {k + 1}</small><b>{d.t}</b><em>{d.d}</em></span>
                  </div>
                ))}
              </div>
            </section>

            {/* the quote */}
            <section className={`ph-quote ${quoted ? 'is-in' : ''}`}>
              <small>Quote · {s.pax}</small>
              {s.lines.map(([a, b]) => <div className="ph-line" key={a}><span>{a}</span><b>{b}</b></div>)}
              <div className="ph-total"><span>Total</span><b>{s.total}</b></div>
              <button type="button" tabIndex={-1} className={`ph-send ${sent ? 'is-sent' : ''}`}>
                {sent ? <><Check size={15} /> Sent on WhatsApp</> : <><Send size={15} /> Send on WhatsApp</>}
              </button>
              <div className={`ph-paid ${paid ? 'is-in' : ''}`}><Wallet size={15} /><span><b>Advance received</b>{s.advance} · booking confirmed</span></div>
            </section>
          </div>
        </div>

        {/* the customer's phone */}
        <div className={`ph-phone ${arrived ? 'is-in' : ''}`} aria-hidden>
          <div className="ph-phone-top"><span className="ph-av is-sm">TG</span><span><b>TripGalileo Travels</b><small>online</small></span><Phone size={14} /></div>
          <div className="ph-chat">
            <p className="ph-msg is-them" key={`a-${story}`}>{s.ask}</p>
            {sent && <p className="ph-msg is-us"><FileDown size={16} /><span><b>{s.place.replace(/ & /g, '_').replace(/ /g, '_')}_Quote.pdf</b>Day-by-day plan · {s.total}</span></p>}
            {replied && <p className="ph-msg is-them">{s.reply}</p>}
          </div>
        </div>
        <div className={`ph-toast ${paid ? 'is-in' : ''}`} aria-hidden><Bell size={15} /> <span><b>{s.who}</b> paid {s.advance}</span></div>
      </div>
    </div>
  );
};
