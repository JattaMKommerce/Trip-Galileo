import React, { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Gauge, MessageSquareText, Map as MapIcon, Contact, Building2, CreditCard, MessageCircle, CalendarCheck, BarChart3, Clock3,
  Megaphone, StickyNote, Globe, Calculator, Settings, Bell, Plus, Search, ChevronDown, ArrowLeft, Pencil, MoreVertical, Mail,
  Plane, FileText, Download, Send, Paperclip, Sparkles, Check, Clock, Eye, MapPin, CalendarDays, Moon, Briefcase,
  SlidersHorizontal, Upload, ChevronLeft, ChevronRight, Hotel, Package, Gift, Smartphone, Cloud, ThumbsUp, Heart, Users, BookOpen, Zap, ShieldCheck, type LucideIcon
} from 'lucide-react';

/**
 * Animated replicas of the real TripGalileo CRM (same header, rail, tables, stage timeline, tabs and Creative Studio),
 * filled with sample data only — never real customers. Every scene is drawn on a fixed 1280×720 canvas and scaled to
 * fit its box, so it is never cropped. A scene is a pure function of `t` (ms into the scene), so pause/scrub just works.
 */
export const CANVAS_W = 1280;
export const CANVAS_H = 720;
export const SCENE_MS = 8000;

/* ── timing helpers ── */
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
/** 0→1 between a and b (ms), eased */
const p = (t: number, a: number, b: number) => ease(clamp((t - a) / (b - a)));
/** fade + rise in at time a */
const show = (t: number, a: number, dur = 450): React.CSSProperties => {
  const k = p(t, a, a + dur);
  return { opacity: k, transform: `translateY(${(1 - k) * 10}px)` };
};
const typed = (text: string, t: number, a: number, cps = 28) => text.slice(0, Math.max(0, Math.floor(((t - a) / 1000) * cps)));

/* ── scaled canvas ── */
/** the extra height (canvas px above 720) of a full-screen portal: screens stretch into it and show more rows */
const Room = createContext(0);

/** fill: the canvas grows taller to fill the whole box (a full-screen portal). It is 1280px wide, or
 *  PHONE_W on a phone, so the screen is drawn larger there and stays readable. */
const PHONE_W = 860;
export const ScaledCanvas: React.FC<{ children: React.ReactNode; className?: string; fill?: boolean }> = ({ children, className = '', fill = false }) => {
  const box = useRef<HTMLDivElement>(null);
  const [s, setS] = useState(0.5);
  const [h, setH] = useState(CANVAS_H);
  const [w, setW] = useState(CANVAS_W);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => {
      if (fill) {
        const cw = el.clientWidth < 640 ? PHONE_W : CANVAS_W;
        const k = el.clientWidth / cw || 0.5;
        setW(cw);
        setS(k);
        setH(Math.max(CANVAS_H, Math.round(el.clientHeight / k)));
      } else setS(Math.min(el.clientWidth / CANVAS_W, el.clientHeight / CANVAS_H) || 0.5);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [fill]);
  return (
    <div ref={box} className={`dm-fit ${className}`}>
      <div className={`dm-canvas ${fill ? 'is-fill' : ''}`} style={{ width: fill ? w : CANVAS_W, height: fill ? h : CANVAS_H, transform: `translate(-50%, -50%) scale(${s})` }}>
        <Room.Provider value={fill ? h - CANVAS_H : 0}>{children}</Room.Provider>
      </div>
    </div>
  );
};

/* ── cursor: glides between targets (elements marked data-c="name", or fixed canvas points) and clicks ── */
interface CursorKey { t: number; to: string | [number, number]; click?: boolean }
const Cursor: React.FC<{ t: number; keys: CursorKey[] }> = ({ t, keys }) => {
  const el = useRef<HTMLDivElement>(null);
  const pos = useRef<Record<string, [number, number]>>({});
  useLayoutEffect(() => {
    const me = el.current;
    const canvas = me?.closest('.dm-canvas') as HTMLElement | null;
    if (!me || !canvas) return;
    const cr = canvas.getBoundingClientRect();
    const w = canvas.offsetWidth || CANVAS_W;   // narrower than 1280 on phones (see ScaledCanvas)
    const k = cr.width / w || 1;
    const at = (to: string | [number, number]): [number, number] => {
      if (typeof to !== 'string') return [Math.min(to[0], w - 40), to[1]];
      const n = canvas.querySelector(`[data-c="${to}"]`);
      if (n) {
        const r = n.getBoundingClientRect();
        pos.current[to] = [(r.left - cr.left + r.width * 0.5) / k, (r.top - cr.top + r.height * 0.55) / k];
      }
      return pos.current[to] || [w / 2, CANVAS_H / 2];
    };
    let x = 0, y = 0;
    for (let i = 0; i < keys.length; i++) {
      const a = keys[i], b = keys[i + 1];
      if (t >= a.t) [x, y] = at(a.to);
      if (b && t >= a.t && t < b.t) {
        const [bx, by] = at(b.to);
        const q = ease(clamp((t - a.t) / (b.t - a.t)));
        x += (bx - x) * q; y += (by - y) * q;
      }
    }
    me.style.opacity = t >= keys[0].t ? '1' : '0';
    me.style.left = `${x}px`;
    me.style.top = `${y}px`;
  });
  const clicking = keys.some((k) => k.click && t >= k.t && t - k.t < 380);
  return (
    <div ref={el} className="dm-cursor" style={{ opacity: 0 }}>
      {clicking && <span className="dm-cursor-ring" />}
      <svg width="26" height="26" viewBox="0 0 24 24"><path d="M4 2l16 9.5-7 1.6-3.2 6.9z" fill="#27243B" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" /></svg>
    </div>
  );
};

/** pos: 'br' bottom-right, 'up' bottom-right above a footer bar, 'bl' bottom-left (under the query's side cards) */
const Toast: React.FC<{ t: number; at: number; until?: number; children: React.ReactNode; tone?: 'ok' | 'ai'; pos?: 'br' | 'up' | 'bl' }> = ({ t, at, until, children, tone = 'ok', pos = 'br' }) => {
  if (t < at || (until && t > until)) return null;
  return <div data-c="toast" className={`dm-toast is-${tone} at-${pos}`} style={show(t, at, 350)}>{tone === 'ai' ? <Sparkles size={16} /> : <Check size={16} />}{children}</div>;
};

/* ═════════ the real CRM shell: white header + icon rail ═════════ */
type RailKey = 'dash' | 'queries' | 'itin' | 'clients' | 'company' | 'pay' | 'wa' | 'book' | 'masters' | 'reports' | 'mkt' | 'time' | 'none';
const RAIL: Array<[RailKey, LucideIcon]> = [
  ['dash', Gauge], ['queries', MessageSquareText], ['itin', MapIcon], ['clients', Contact], ['company', Building2],
  ['pay', CreditCard], ['wa', MessageCircle], ['book', CalendarCheck], ['masters', BookOpen], ['reports', BarChart3], ['mkt', Megaphone], ['time', Clock3]
];
const Shell: React.FC<{ active: RailKey; children: React.ReactNode; timer?: string }> = ({ active, children, timer = '00h 12m' }) => (
  <div className="cr">
    <header className="cr-head">
      <b className="cr-logo">Galileo</b>
      <div className="cr-find"><span>All <ChevronDown size={13} /></span><em>Search (ctrl + k)</em><Search size={17} /></div>
      <span className="cr-sample" title="Example data, for this tour only">Sample data · for illustration</span>
      <div className="cr-head-r">
        <span className="cr-timer"><Clock size={15} /> {timer}</span>
        <StickyNote size={19} /><Globe size={19} /><Calculator size={19} />
        <span className="cr-plus"><Plus size={17} /></span>
        <Bell size={19} /><Settings size={19} />
        <span className="cr-me">P</span>
      </div>
    </header>
    <aside className="cr-rail">
      {RAIL.map(([k, I]) => <span key={k} className={k === active ? 'is-on' : ''}><I size={20} /></span>)}
    </aside>
    <main className="cr-page">{children}</main>
  </div>
);

const Stage: React.FC<{ s: string }> = ({ s }) => <span className={`cr-stage is-${s.toLowerCase().replace(/\s+/g, '-')}`}>{s}</span>;
const Av: React.FC<{ n: string; c?: string }> = ({ n, c = 'grey' }) => <span className={`cr-av is-${c}`}>{n}</span>;

/* ═════════ scenes ═════════ */

/* 1. Hannah on the website talks to a traveller and captures the lead */
const Website: React.FC<{ t: number }> = ({ t }) => {
  const msgs: Array<[number, 'h' | 'u', string]> = [
    [300, 'h', "Hi! I'm Hannah, TripGalileo's AI travel assistant. Where would you like to go?"],
    [1600, 'u', 'Kashmir, 5 nights, family of 6, mid-June'],
    [2900, 'h', 'Lovely choice! A houseboat on Dal Lake and Gulmarg would be perfect. Shall our team plan it for you?'],
    [4400, 'u', 'Yes please. 98XXX XX421'],
    [5500, 'h', "Done! You'll get a day-by-day plan and quote on WhatsApp shortly."]
  ];
  return (
    <div className="dm-site">
      <header className="dm-site-top"><b>TripGalileo</b><span>Holidays</span><span>Visa</span><span>Group tours</span><span className="dm-site-btn">Plan my trip</span></header>
      <div className="dm-site-hero" style={{ backgroundImage: 'url(https://images.unsplash.com/photo-1595815771614-ade9d652a65d?auto=format&fit=crop&w=1400&q=70)' }}>
        <div><small>Kashmir · Gulmarg · Pahalgam</small><h3>Paradise on Earth</h3></div>
      </div>
      <div className="dm-chat" data-c="chat">
        <div className="dm-chat-head"><img src="/hannah-ai/video/profile.jpg" alt="" /><span><b>Hannah</b><small><i /> AI travel assistant</small></span></div>
        <div className="dm-chat-log">
          {msgs.map(([at, who, text]) => t >= at && (
            <div key={at} data-c={`msg-${msgs.findIndex((m) => m[0] === at)}`} className={`dm-msg is-${who}`} style={show(t, at)}>{who === 'h' ? typed(text, t, at, 60) : text}</div>
          ))}
          {t > 1150 && t < 1600 && <div className="dm-typing"><i /><i /><i /></div>}
        </div>
        <div className="dm-chat-in"><span>Type your message…</span><b><Send size={16} /></b></div>
      </div>
      <Toast t={t} at={6200} tone="ai">New query created in your CRM · Kashmir · 6 travellers</Toast>
    </div>
  );
};

/* 2. Queries list (as in the CRM): the new query arrives, gets an owner, is opened */
const Q_ROWS: Array<[string, string, string, string, string, string, string]> = [
  ['Sneha Rao', 'Honeymoon', 'Bali', 'Delhi to Bali', '03 Jul 2026', 'Follow Up', 'Website'],
  ['Rahul Verma', 'Flight', 'Dubai', 'Mumbai to Dubai', '21 Mar 2026', 'Proposal Sent', 'WhatsApp'],
  ['Kavya Iyer', 'Full Package', 'Thailand', 'to Bangkok, Phuket', '09 Apr 2026', 'Hot Lead', 'Marketplace'],
  ['Vikram Singh', 'Hotel', 'Goa', 'Goa to Goa', '14 Feb 2026', 'Confirmed', 'Phone'],
  ['Neha Kapoor', 'Full Package', 'Singapore', 'to Singapore, Malaysia', '18 May 2026', 'Follow Up', 'Website'],
  ['Meera Joshi', 'Group Tour', 'Ladakh', 'Delhi to Leh', '25 Jun 2026', 'New', 'Marketplace'],
  ['Arjun Malhotra', 'Honeymoon', 'Maldives', 'Delhi to Malé', '12 Feb 2027', 'Proposal Sent', 'Hannah AI'],
  ['Pooja Nair', 'Full Package', 'Kerala', 'to Munnar, Alleppey', '28 Dec 2026', 'Confirmed', 'Marketplace'],
  ['Sanjay Gupta', 'Flight', 'London', 'Delhi to London', '08 Jan 2027', 'Follow Up', 'Phone'],
  ['Ananya Reddy', 'Group Tour', 'Rajasthan', 'to Jaipur, Udaipur', '20 Jan 2027', 'Hot Lead', 'WhatsApp'],
  ['Karan Shah', 'Hotel', 'Shimla', 'Shimla to Shimla', '15 Jan 2027', 'New', 'Website'],
  ['Divya Menon', 'Full Package', 'Vietnam', 'to Hanoi, Ha Long', '02 Mar 2027', 'Follow Up', 'Hannah AI'],
  ['Rohit Bansal', 'Honeymoon', 'Bali', 'Mumbai to Bali', '14 Feb 2027', 'New', 'Website'],
  ['Farah Ali', 'Flight', 'Singapore', 'Delhi to Singapore', '03 Jan 2027', 'Confirmed', 'Phone'],
  ['Nikhil Rao', 'Full Package', 'Ladakh', 'Delhi to Leh', '11 Jun 2027', 'Follow Up', 'Marketplace']
];
const SERVICE_IC: Record<string, LucideIcon> = { Flight: Plane, Hotel: Hotel, Honeymoon: Heart, 'Group Tour': Users, 'Full Package': Briefcase };
const OWNER: Record<string, [string, string]> = { 'Sneha Rao': ['R', 'blue'], 'Rahul Verma': ['A', 'green'], 'Kavya Iyer': ['P', 'orange'], 'Vikram Singh': ['R', 'blue'], 'Neha Kapoor': ['A', 'green'], 'Meera Joshi': ['P', 'orange'],
  'Arjun Malhotra': ['P', 'orange'], 'Pooja Nair': ['A', 'green'], 'Sanjay Gupta': ['R', 'blue'], 'Ananya Reddy': ['P', 'orange'], 'Karan Shah': ['A', 'green'], 'Divya Menon': ['R', 'blue'],
  'Rohit Bansal': ['A', 'green'], 'Farah Ali': ['P', 'orange'], 'Nikhil Rao': ['R', 'blue'] };

const Queries: React.FC<{ t: number }> = ({ t }) => {
  const kIn = p(t, 700, 1300);
  const assigned = t > 2300;
  const picked = t > 5000;
  return (
    <Shell active="queries">
      <div className="cr-bar">
        <span className="cr-pill is-sel" data-c="filters">All Queries <ChevronDown size={15} /></span>
        <span className="cr-pill is-search">Search queries, client, company, destination <Search size={16} /></span>
        <span className="cr-pill" data-c="adv"><SlidersHorizontal size={15} /> Advance Search</span>
        <span className="cr-split" data-c="addq"><Plus size={15} /> Query<i><ChevronDown size={15} /></i></span>
        <span className="cr-kebab"><MoreVertical size={18} /></span>
      </div>
      <div className="cr-table is-q">
        <div className="cr-tr cr-th"><span><i className="cr-cb" /></span><span>Query</span><span>Type</span><span>Service</span><span>Travel</span><span>Travel Date</span><span>Owner</span><span>Stage</span></div>
        <div className={`cr-tr is-new ${picked ? 'is-picked' : ''}`} style={{ opacity: kIn, maxHeight: kIn * 58, transform: `translateY(${(1 - kIn) * -14}px)` }}>
          <span><i className="cr-cb" /></span>
          <span data-c="newq"><b>Aarav Mehta – Full Package – Kashmir</b><small><Sparkles size={11} /> Hannah AI · just now</small></span>
          <span><em className="cr-type">Client</em></span>
          <span><em className="cr-svc"><Briefcase size={13} /> Full Package</em></span>
          <span>Delhi to Srinagar</span><span>12 Jun 2026</span>
          <span data-c="owner-new">{assigned ? <span style={show(t, 2300)}><Av n="P" c="orange" /></span> : <small className="cr-mute">—</small>}</span>
          <span><Stage s="New" /></span>
        </div>
        {Q_ROWS.map((r) => {
          const I = SERVICE_IC[r[1]] || Briefcase;
          return (
            <div key={r[0]} className="cr-tr">
              <span><i className="cr-cb" /></span>
              <span><b>{r[0]} – {r[1]} – {r[2]}</b><small>{r[6]}</small></span>
              <span><em className="cr-type">Client</em></span>
              <span><em className="cr-svc"><I size={13} /> {r[1]}</em></span>
              <span>{r[3]}</span><span>{r[4]}</span>
              <span><Av n={OWNER[r[0]][0]} c={OWNER[r[0]][1]} /></span>
              <span><Stage s={r[5]} /></span>
            </div>
          );
        })}
      </div>
      <div className="cr-foot">
        <span>Total Queries <b>{t > 900 ? 129 : 128}</b></span><span><i className="is-g" /> Confirmed <b>31</b></span><span><i className="is-r" /> Lost <b>4</b></span>
        <em>Records per page <span className="cr-mini">20 <ChevronDown size={13} /></span> 1 to 20</em>
      </div>
      <Toast t={t} at={2400} until={4600} tone="ai" pos="up">Auto-assigned to Priya</Toast>
      <Cursor t={t} keys={[{ t: 3400, to: [860, 560] }, { t: 4700, to: 'newq' }, { t: 4800, to: 'newq', click: true }]} />
    </Shell>
  );
};

/* Query detail page (as in the CRM): title bar, stage timeline, stats + travel info, tabs */
const STAGES: Array<[string, string]> = [['New', 'blue'], ['No Connect', 'orange'], ['Follow Up', 'teal'], ['Proposal Sent', 'green'], ['Proposal Confirmed', 'green'], ['Hot Lead', 'red'], ['Confirmed', 'green'], ['Lost', 'grey']];
const TABS = ['Quotation', 'Activity', 'WhatsApp', 'Notes', 'Invoice', 'Billing', 'Check-list', 'Document', 'Timeline'];
const QueryPage: React.FC<{ stage: number; tab: string; counts?: Record<string, number>; children: React.ReactNode }> = ({ stage, tab, counts = {}, children }) => {
  const room = useContext(Room);
  return (
  <Shell active="queries" timer="00h 14m">
    <div className="cr-qhead">
      <ArrowLeft size={20} />
      <span className="cr-qav">A</span>
      <div><h4>Aarav Mehta – Full Package – Kashmir <Pencil size={15} /></h4><small>TB/2026-27/0126 <a>Aarav Mehta</a> <span>● tripgalileo</span></small></div>
      <div className="cr-qhead-r">
        <span className="cr-btn is-solid">{STAGES[stage][0]}</span>
        <span className="cr-btn is-solid"><Mail size={15} /> Send Email</span>
        <span className="cr-ic"><MoreVertical size={17} /></span>
        <span className="cr-ic is-o"><ChevronLeft size={17} /></span><span className="cr-ic is-o"><ChevronRight size={17} /></span>
      </div>
    </div>
    <div className="cr-line" data-c="stages">
      {STAGES.map(([s, c], i) => {
        const cls = i === stage ? 'is-on' : i < stage ? (i === 1 || i === 5 ? 'is-skip' : 'is-done') : '';
        return (
          <span key={s} className={`${cls} is-${c}`}>
            <i>{cls === 'is-done' || cls === 'is-on' ? <Check size={13} strokeWidth={3} /> : null}</i>
            <b className="cr-lbl">{s}{i === 6 && stage === 6 && <ThumbsUp size={15} className="cr-thumb" />}</b>
          </span>
        );
      })}
      <em style={{ width: `${(Math.min(stage, 6) / 7) * 87.5}%` }} />
    </div>
    <div className="cr-qbody">
      <div className="cr-qside">
        <div className="cr-card">
          <h5>Stats</h5>
          <p className="cr-stat"><i className="is-r" /> Open Activities <b>1</b></p>
          <p className="cr-stat"><i className="is-b" /> Quotation <b>1</b></p>
        </div>
        <div className="cr-card" data-c="travelinfo">
          <h5>Travel Info</h5>
          <div className="cr-info">
            {([[Contact, 'Query Type', 'Client'], [Briefcase, 'Service Type', 'Full Package'], [MapPin, 'From Destination', 'Delhi'], [MapPin, 'To Destination', 'Srinagar'], [CalendarDays, 'Travel Date', '12 Jun 2026'], [Moon, 'Nights', '5 Nights']] as Array<[LucideIcon, string, string]>).map(([I, a, b]) => (
              <div key={a}><I size={17} /><span><small>{a}</small><b>{b}</b></span></div>
            ))}
          </div>
          <p className="cr-pax">4 Adults – 2 Children – 0 Infant</p>
        </div>
        {room >= 230 && (
          <div className="cr-card cr-own">
            <h5>Owner &amp; source</h5>
            <div className="cr-kv"><small>Owner</small><b><Av n="P" c="orange" /> Priya Sharma</b></div>
            <div className="cr-kv"><small>Source</small><b><Sparkles size={13} /> Hannah AI</b></div>
            <div className="cr-kv"><small>Created</small><b>Today · 10:38 am</b></div>
            <div className="cr-kv"><small>Next follow-up</small><b>Tomorrow · 11:00 am</b></div>
          </div>
        )}
      </div>
      <div className="cr-qmain">
        <div className="cr-tabs" data-c="tabs">
          {TABS.map((x) => (
            <span key={x} className={x === tab ? 'is-on' : ''}>{x === 'WhatsApp' && <MessageCircle size={15} />}{x}{counts[x] != null && <i>{counts[x]}</i>}</span>
          ))}
        </div>
        <div className="cr-panel">{children}</div>
      </div>
    </div>
  </Shell>
  );
};

/* 3. Quotation: add itinerary → share on WhatsApp → the customer says yes, the team confirms it */
const QueryDetail: React.FC<{ t: number }> = ({ t }) => {
  const stage = t < 1600 ? 0 : t < 3300 ? 2 : t < 5600 ? 3 : 6;
  const status = t < 3300 ? 'Draft' : t < 5600 ? 'Sent' : 'Confirmed';
  return (
    <QueryPage stage={stage} tab="Quotation" counts={{ Quotation: t > 1500 ? 1 : 0, Activity: t > 3300 ? 2 : 1, WhatsApp: t > 3300 ? 1 : 0, Notes: 0 }}>
      <div className="cr-qt-head">
        <div><h5>Full Package Quotation</h5><p>Create multiple quotations for this query. The invoice is created automatically after confirmation.</p></div>
        <span className="cr-btn is-line"><Download size={15} /> Import Itinerary</span>
        <span className="cr-btn is-solid" data-c="additin"><Plus size={15} /> Add Itinerary</span>
      </div>
      <div className="cr-qt">
        {t > 1500 && (
          <div className="cr-quote" data-c="quote" style={show(t, 1500)}>
            <div className="cr-quote-img" style={{ backgroundImage: 'url(https://images.unsplash.com/photo-1566837497312-7be7830ae9b1?auto=format&fit=crop&w=700&q=70)' }} />
            <div className="cr-quote-b">
              <div className="cr-quote-t"><b>Kashmir Family Escape</b><span className={`cr-qs is-${status.toLowerCase()}`}>{status}</span></div>
              <div className="cr-chips"><span>Srinagar</span><span>Gulmarg</span><span>Pahalgam</span></div>
              <div className="cr-quote-f"><small>5N / 6D · 6 travellers</small><b>₹1,62,000</b></div>
              <span className="cr-share" data-c="share"><MessageCircle size={14} /> Share on WhatsApp</span>
            </div>
          </div>
        )}
        <div className="cr-acts">
          <h6>Activity</h6>
          {([[200, 'Query created by Hannah AI', '10:38 am'], [1700, 'Itinerary added · 6 days', '10:41 am'], [3300, 'Quotation shared on WhatsApp', '10:42 am'], [5600, 'Quotation confirmed · Aarav said yes', '11:05 am']] as Array<[number, string, string]>).map(([at, s, tm]) => t >= at && (
            <div key={s} className="cr-act" style={show(t, at)}><i className={at === 5600 ? 'is-g' : ''} /><span>{s}<small>{tm}</small></span></div>
          ))}
        </div>
      </div>
      <Toast t={t} at={5900} tone="ok" pos="bl">Confirmed · confirmation sent on WhatsApp</Toast>
      <Cursor t={t} keys={[{ t: 400, to: [700, 620] }, { t: 1100, to: 'additin' }, { t: 1200, to: 'additin', click: true }, { t: 2900, to: 'share' }, { t: 3000, to: 'share', click: true }, { t: 4200, to: [1000, 600] }]} />
    </QueryPage>
  );
};

/* 4. WhatsApp tab inside the query */
const WhatsApp: React.FC<{ t: number }> = ({ t }) => {
  const thread: Array<[number, 'out' | 'in' | 'pdf', string, string]> = [
    [300, 'out', 'Hi Aarav! 🙏 Here is your Kashmir plan for 6 travellers.', '10:42'],
    [1200, 'pdf', 'Kashmir_Family_Escape.pdf', '10:42'],
    [2400, 'in', 'Looks great! Can we add the Gulmarg gondola?', '10:51'],
    [4000, 'out', 'Added ✅ Updated quote shared.', '10:53'],
    [5300, 'in', "Perfect, we'll confirm today 👍", '10:58']
  ];
  return (
    <QueryPage stage={3} tab="WhatsApp" counts={{ Quotation: 1, Activity: 2, WhatsApp: thread.filter((m) => t >= m[0]).length, Notes: 0 }}>
      <div className="cr-wa">
        <div className="cr-wa-head" data-c="wa-head"><span className="cr-qav is-sm">AM</span><span><b>Aarav Mehta</b><small>+91 98XXX XX421 · Client</small></span><em><i /> WhatsApp connected</em></div>
        <div className="cr-wa-body">
          <span className="cr-wa-day">Today</span>
          {thread.map(([at, k, text, time]) => t >= at && (
            k === 'pdf'
              ? <div key={at} data-c="wa-pdf" className="cr-wa-pdf" style={show(t, at)}><FileText size={22} /><span><b>{text}</b><small>PDF · 6 pages</small></span></div>
              : <div key={at} className={`cr-wa-msg is-${k}`} style={show(t, at)}>{text}<small>{time}{k === 'out' && ' ✓✓'}</small></div>
          ))}
          {t > 1950 && t < 2400 && <div className="dm-typing is-wa"><i /><i /><i /></div>}
        </div>
        <div className="cr-wa-in">
          <Paperclip size={18} />
          <span>{t > 3200 && t < 4000 ? typed('Added ✅ Updated quote shared.', t, 3200, 45) : <em>Type a message</em>}</span>
          <b data-c="wasend"><Send size={16} /></b>
        </div>
      </div>
      <Toast t={t} at={6000} tone="ok" pos="bl">Quote shared on WhatsApp</Toast>
      <Cursor t={t} keys={[{ t: 2700, to: [900, 640] }, { t: 3800, to: 'wasend' }, { t: 3900, to: 'wasend', click: true }]} />
    </QueryPage>
  );
};

/* 5. Billing tab: schedule, payment link, receipts */
const Payments: React.FC<{ t: number }> = ({ t }) => {
  const room = useContext(Room);
  const second = t > 4300;
  const pct = second ? 80 : 30;
  const rows: Array<[string, string, string, string, boolean]> = [
    ['Advance', '30%', '₹48,600', 'Paid · 02 Apr', true],
    ['Second instalment', '50%', '₹81,000', second ? 'Paid · today' : 'Due 21 May', second],
    ['Balance', '20%', '₹32,400', 'Due 05 Jun', false]
  ];
  return (
    <QueryPage stage={6} tab="Billing" counts={{ Quotation: 1, Activity: 3, WhatsApp: 4, Notes: 0, Invoice: 1, Billing: second ? 2 : 1 }}>
      <div className="cr-bill">
        <div className="cr-bill-l" data-c="paysched">
          <div className="cr-bill-top"><h5>Payment schedule</h5><span><small>Invoice total</small><b>₹1,62,000</b></span></div>
          {rows.map(([a, b, c, d, ok], i) => (
            <div key={a} className={`cr-pay ${ok ? 'is-ok' : ''}`}>
              <i>{ok ? <Check size={15} strokeWidth={3} /> : <Clock size={15} />}</i>
              <span><b>{a}</b><small>{b} · {d}</small></span>
              <em>{c}</em>
              {ok ? <span className="cr-qs is-confirmed">Receipt sent</span> : i === 1 ? <span className="cr-btn is-line is-sm" data-c="paylink">Record payment</span> : <span className="cr-qs is-draft">Due</span>}
            </div>
          ))}
          <div className="cr-prog"><i style={{ width: `${pct}%` }} /></div>
          <small className="cr-mute">Collected {pct}% · ₹{second ? '1,29,600' : '48,600'} of ₹1,62,000</small>
          {room > 0 && (
            <div className="cr-rcpts">
              <h6>Receipts</h6>
              {([['RC-0412', 'Advance', '02 Apr', '₹48,600', true], ['RC-0498', 'Second instalment', 'Today', '₹81,000', second]] as Array<[string, string, string, string, boolean]>).map(([no, what, when, amt, on]) => on && (
                <div key={no} className="cr-rcpt" style={no === 'RC-0498' ? show(t, 4300) : undefined}>
                  <FileText size={17} /><span><b>{no} · {what}</b><small>{when} · shared with the customer</small></span><em>{amt}</em>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="cr-acts" data-c="pay-acts">
          <h6>Activity</h6>
          {([[0, 'Advance received · receipt shared'], [2100, 'Second instalment due 21 May'], [4300, '₹81,000 received · receipt sent'], [5600, 'Balance of ₹32,400 due 05 Jun']] as Array<[number, string]>).map(([at, s]) => t >= at && (
            <div key={s} className="cr-act" style={show(t, at)}><i className={at === 4300 ? 'is-g' : ''} /><span>{s}</span></div>
          ))}
        </div>
      </div>
      <Toast t={t} at={4400} until={6200} tone="ok" pos="bl">Payment recorded · receipt sent</Toast>
      <Cursor t={t} keys={[{ t: 900, to: [760, 640] }, { t: 1900, to: 'paylink' }, { t: 2000, to: 'paylink', click: true }, { t: 3200, to: [900, 650] }]} />
    </QueryPage>
  );
};

/* 6. AI itinerary builder */
const AI_DAYS: Array<[string, string, string, string]> = [
  ['Srinagar', 'Arrival · Shikara ride on Dal Lake', 'Houseboat', 'Royal Palace Houseboat · Dinner'],
  ['Gulmarg', 'Gondola ride · Snow point', '4★ Hotel', 'The Pine Retreat · Breakfast & dinner'],
  ['Pahalgam', 'Betaab & Aru valley', '4★ Hotel', 'River View Resort · Breakfast & dinner'],
  ['Sonmarg', 'Day trip · Thajiwas glacier', '4★ Hotel', 'River View Resort · Breakfast & dinner'],
  ['Srinagar', 'Mughal gardens · Local market', 'Houseboat', 'Royal Palace Houseboat · Breakfast & dinner'],
  ['Srinagar', 'Departure', 'Transfer', 'Airport drop · Breakfast']
];
const AIBuilder: React.FC<{ t: number }> = ({ t }) => {
  const room = useContext(Room);
  return (
  <Shell active="itin">
    <div className="cr-ph"><div><h4>Itinerary Designer</h4><small>Describe the trip. AI drafts every day, then you edit.</small></div><span className="cr-btn is-line">Templates</span></div>
    <div className="cr-ai">
      <div className="cr-ai-prompt" data-c="prompt">
        <Sparkles size={20} />
        <span>{typed('5 nights Kashmir for a family of 6 · houseboat + Gulmarg · 4-star', t, 200, 40)}{t < 2100 && <i className="dm-caret" />}</span>
        <em className={t > 2100 && t < 2400 ? 'is-pressed' : ''} data-c="gen">Generate</em>
      </div>
      <div className="cr-ai-grid">
        <div className="cr-ai-days" data-c="days">
          {AI_DAYS.map(([city, d, tag, stay], i) => (t < 2600 + i * 260 ? (
            <div key={i} className="cr-ai-day is-ghost"><b>Day {i + 1}</b><span><i className="cr-sk" style={{ width: `${46 + ((i * 17) % 30)}%` }} /></span><i className="cr-sk is-pill" /></div>
          ) : (
            <div key={i} className="cr-ai-day" style={show(t, 2600 + i * 260, 300)}>
              <b>Day {i + 1}</b><span><strong>{city}</strong>{d}{room > 0 && <small>{stay}</small>}</span><em className={tag === 'Houseboat' ? 'is-o' : ''}>{tag}</em>
            </div>
          )))}
        </div>
        <div className="cr-card cr-ai-sum" data-c="sum" style={show(t, 4300)}>
          <h5>Kashmir Family Escape</h5>
          <small className="cr-mute">5 Nights / 6 Days · 6 travellers</small>
          {[['Hotels', '3 picked from your masters'], ['Transfers', 'Private SUV, all days'], ['Photos', 'Added for every day'],
            ...(room > 0 ? [['Meals', 'Breakfast & dinner daily'], ['Sightseeing', '9 places, entry tickets included'], ['Price', '₹27,000 per person'], ['Total', '₹1,62,000 for 6']] : [])].map(([a, b]) => (
            <div key={a} className="cr-kv"><small>{a}</small><b>{b}</b></div>
          ))}
          <span className={`cr-btn is-solid is-wide ${t > 6400 && t < 6700 ? 'is-pressed' : ''}`} data-c="mkq">Create Quotation</span>
        </div>
      </div>
    </div>
    <Toast t={t} at={4600} until={6300} tone="ai">Draft ready · edit any day</Toast>
    <Cursor t={t} keys={[{ t: 1300, to: [760, 420] }, { t: 2000, to: 'gen' }, { t: 2100, to: 'gen', click: true }, { t: 5600, to: 'mkq' }, { t: 6400, to: 'mkq', click: true }]} />
  </Shell>
  );
};

/* 7. Owner dashboard */
const Dashboard: React.FC<{ t: number }> = ({ t }) => {
  const k = p(t, 300, 2200);
  const months = ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'];
  const q = [62, 74, 70, 92, 104, 128];
  const c = [14, 17, 18, 22, 26, 31];
  return (
    <Shell active="dash">
      <div className="cr-ph"><div><h4>Dashboard</h4><small>Your business this season · sample data</small></div><span className="cr-btn is-line"><CalendarDays size={15} /> Jun – Nov 2026</span></div>
      <div className="cr-kpis" data-c="kpis">
        {([['Queries', `${Math.round(530 * k)}`, '+18%'], ['Confirmed', `${Math.round(128 * k)}`, '+11%'], ['Conversion', `${Math.round(24 * k)}%`, '+3 pts'], ['Collected', `₹${(64.8 * k).toFixed(1)}L`, '+22%']] as Array<[string, string, string]>).map(([l, v, d]) => (
          <div key={l} className="cr-card"><small>{l}</small><b>{v}</b><em>{d}</em></div>
        ))}
      </div>
      <div className="cr-dash">
        <div className="cr-card" data-c="chart">
          <h5>Queries vs confirmed</h5>
          <div className="cr-bars">
            {months.map((m, i) => (
              <div key={m}>
                <span><i style={{ height: `${(q[i] / 128) * 100 * p(t, 900 + i * 140, 1700 + i * 140)}%` }} /><i className="is-c" style={{ height: `${(c[i] / 128) * 100 * p(t, 1100 + i * 140, 1900 + i * 140)}%` }} /></span>
                <small>{m}</small>
              </div>
            ))}
          </div>
          <p className="cr-legend"><i /> Queries <i className="is-c" /> Confirmed</p>
        </div>
        <div className="cr-card" data-c="sources">
          <h5>Where queries come from</h5>
          {([['Website', 31, 'blue'], ['Hannah AI', 27, 'orange'], ['WhatsApp', 22, 'green'], ['Marketplace', 12, 'purple'], ['Phone', 8, 'grey']] as Array<[string, number, string]>).map(([l, v, col], i) => (
            <div key={l} className="cr-src"><span>{l}</span><i><b className={`is-${col}`} style={{ width: `${v * 3 * p(t, 2400 + i * 180, 3300 + i * 180)}%` }} /></i><em>{v}%</em></div>
          ))}
        </div>
      </div>
    </Shell>
  );
};

/* 8. Partner marketplace: add a package, review, live */
const Marketplace: React.FC<{ t: number }> = ({ t }) => {
  const room = useContext(Room);
  const status = t < 3800 ? 0 : t < 5200 ? 1 : 2;
  return (
    <Shell active="none">
      <div className="cr-ph"><div><h4>Partner Portal · Add package</h4><small>Himalayan Trails (sample partner agency)</small></div><span className="cr-btn is-line"><Package size={15} /> My packages</span></div>
      <div className="cr-mk">
        <div className="cr-card" data-c="mk-form">
          {([['Package title', 'Kerala Backwaters · 4N / 5D', 300], ['Destinations', 'Kochi, Munnar, Alleppey', 1100], ['Starting price', '₹24,999 per person', 1800], ['Inclusions', 'Houseboat, 3★ hotels, transfers, breakfast', 2400]] as Array<[string, string, number]>).map(([l, v, at]) => (
            <label key={l} className="cr-field"><small>{l}</small><span>{typed(v, t, at, 45)}{t > at && t < at + 900 && <i className="dm-caret" />}</span></label>
          ))}
          {room > 0 && (
            <label className="cr-field is-area" style={show(t, 2900)}><small>About this package <em><Sparkles size={12} /> Written by AI</em></small>
              <span>Four slow days in God’s own country: tea estates and misty hills in Munnar, then a private houseboat on the Alleppey backwaters, with sunset on the deck and Kerala meals cooked on board.</span></label>
          )}
          <div className="cr-photos">{[1, 2, 3].map((i) => <i key={i} style={show(t, 3000 + i * 120)}><Upload size={16} /></i>)}<small>3 photos</small></div>
          <span className={`cr-btn is-solid is-wide ${t > 3600 && t < 3900 ? 'is-pressed' : ''}`} data-c="submit">Submit for review</span>
        </div>
        <div className="cr-card">
          <h5>Status</h5>
          <div className="cr-steps" data-c="mk-status">
            {['Draft', 'In review by TripGalileo', 'Live on marketplace'].map((s, i) => (
              <span key={s} className={i < status || status === 2 ? 'is-done' : i === status ? 'is-on' : ''}><i>{i < status || status === 2 ? <Check size={13} strokeWidth={3} /> : i + 1}</i>{s}</span>
            ))}
          </div>
          {status === 2 && (
            <div className="cr-live" data-c="mk-live" style={show(t, 5200)}>
              <div style={{ backgroundImage: 'url(https://images.unsplash.com/photo-1593693397690-362cb9666fc2?auto=format&fit=crop&w=600&q=70)' }} />
              <span><b>Kerala Backwaters</b><small>4N / 5D · from ₹24,999</small></span>
              <em><MessageSquareText size={14} /> {t > 6600 ? 2 : 1} new {t > 6600 ? 'enquiries' : 'enquiry'}</em>
            </div>
          )}
        </div>
      </div>
      <Cursor t={t} keys={[{ t: 2800, to: [500, 600] }, { t: 3500, to: 'submit' }, { t: 3600, to: 'submit', click: true }]} />
    </Shell>
  );
};

/* 9. Creative Studio (as in the CRM): pick purpose + package, flyer fills itself, share */
const Creative: React.FC<{ t: number }> = ({ t }) => {
  const filled = t > 1300;
  return (
    <Shell active="mkt">
      <div className="cs-head">
        <span className="cs-logo"><Pencil size={20} /></span>
        <div><b>Creative Studio</b><small>Flyer, Post, Greeting &amp; Ads Builder</small></div>
        <span className="cs-b is-ghost"><ArrowLeft size={15} /> Back to CRM</span>
        <div className="cs-head-r">
          <span className="cs-b is-dark"><Eye size={15} /> Preview</span>
          <span className="cs-b is-teal"><Cloud size={15} /> Save</span>
          <span className="cs-b is-orange"><FileText size={15} /> PDF</span>
          <span className="cs-b is-white" data-c="cswa"><MessageCircle size={15} /> WhatsApp</span>
        </div>
      </div>
      <div className="cs-body">
        <div className="cs-side">
          <div className="cr-card">
            <h6>PURPOSE <em>Step 1</em></h6>
            <div className="cs-opts">
              {([[Package, 'Package Flyer'], [Gift, 'Birthday'], [Sparkles, 'Festival'], [Smartphone, 'WhatsApp Status']] as Array<[LucideIcon, string]>).map(([I, n], i) => (
                <span key={n} className={i === 0 && t > 500 ? 'is-on' : ''} data-c={i === 0 ? 'purpose' : undefined}><I size={17} />{n}</span>
              ))}
            </div>
          </div>
          <div className="cr-card">
            <h6>DATA SOURCE <em>Auto fill</em></h6>
            <small className="cr-mute">Select Package / Itinerary</small>
            <span className={`cs-select ${t > 1300 ? 'is-on' : ''}`} data-c="pkg">{t > 1300 ? 'Kashmir Family Escape' : 'Choose package / itinerary'}<ChevronDown size={15} /></span>
          </div>
        </div>
        <div className="cs-stage">
          <span className="cs-size">1080 × 1080</span>
          <div className="cs-art" data-c="flyer">
            <div className="cs-art-img" style={{ backgroundImage: `url(https://images.unsplash.com/${filled ? 'photo-1595815771614-ade9d652a65d' : 'photo-1507525428034-b723cf961d3e'}?auto=format&fit=crop&w=800&q=70)` }} />
            <div className="cs-art-band">
              {filled ? (
                <>
                  <small style={show(t, 1350)}>Luxury Escape</small>
                  <h3 style={show(t, 1450)}>KASHMIR FAMILY ESCAPE</h3>
                  <p style={show(t, 1550)}>Houseboat stay · Gulmarg gondola · Pahalgam valleys</p>
                  <em style={show(t, 1650)}><small>Starting</small>₹27,000<small>5 Nights / 6 Days</small></em>
                </>
              ) : (
                <>
                  <small>Package flyer template</small>
                  <h3>YOUR PACKAGE TITLE</h3>
                  <p>Highlights, photos and price fill in from the package you pick</p>
                  <em><small>Starting</small>₹ —<small>Nights / Days</small></em>
                </>
              )}
              <span className="cs-art-foot">Galileo • tripgalileo.com</span>
            </div>
          </div>
        </div>
      </div>
      <Toast t={t} at={5000} tone="ok">Flyer ready · shared on WhatsApp</Toast>
      <Cursor t={t} keys={[{ t: 200, to: [700, 400] }, { t: 450, to: 'purpose' }, { t: 520, to: 'purpose', click: true }, { t: 1150, to: 'pkg' }, { t: 1250, to: 'pkg', click: true }, { t: 3600, to: [900, 420] }, { t: 4500, to: 'cswa' }, { t: 4600, to: 'cswa', click: true }]} />
    </Shell>
  );
};

/* 10. Bookings (as in the CRM): flight + hotel bookings, filters, ticket & invoice */
type BRow = [string, string, string, string, string, string, string, string];
const FLIGHTS: BRow[] = [
  ['FB2611281334', '28-11-2026', 'Aarav Mehta', 'IndiGo (6E)', 'DEL → SXR', 'Round Trip', '₹54,600', 'Confirmed'],
  ['FB2611271046', '27-11-2026', 'Sneha Rao', 'Air India (AI)', 'DEL → DPS', 'Round Trip', '₹68,200', 'Confirmed'],
  ['FB2611260555', '26-11-2026', 'Rahul Verma', 'Emirates (EK)', 'BOM → DXB', 'One Way', '₹22,450', 'Pending'],
  ['FB2611250921', '25-11-2026', 'Vikram Singh', 'IndiGo (6E)', 'BOM → GOI', 'One Way', '₹6,380', 'Confirmed'],
  ['FB2611241713', '24-11-2026', 'Neha Kapoor', 'Singapore Airlines (SQ)', 'BLR → SIN', 'Round Trip', '₹1,02,900', 'Confirmed'],
  ['FB2611230402', '23-11-2026', 'Meera Joshi', 'Air India (AI)', 'DEL → IXL', 'One Way', '₹9,870', 'Cancelled']
];
const HOTELS: BRow[] = [
  ['HB2611281201', '28-11-2026', 'Aarav Mehta', 'Lake View Houseboat', 'Srinagar', '2 Rooms', '₹38,400', 'Confirmed'],
  ['HB2611270830', '27-11-2026', 'Rahul Verma', 'Marina Bay Suites', 'Dubai', '1 Room', '₹41,600', 'Confirmed'],
  ['HB2611261415', '26-11-2026', 'Kavya Iyer', 'Patong Beach Resort', 'Phuket', '2 Rooms', '₹52,300', 'Pending'],
  ['HB2611250610', '25-11-2026', 'Vikram Singh', 'Candolim Sands', 'Goa', '1 Room', '₹14,900', 'Confirmed']
];
const Bookings: React.FC<{ t: number }> = ({ t }) => {
  const hotel = t > 5300;
  const filt = t > 3100 && !hotel ? 'Confirmed' : 'All';
  const src = hotel ? HOTELS : FLIGHTS;
  const rows = src.filter((r) => filt === 'All' || r[7] === filt);
  const t0 = hotel ? 5300 : t > 3100 ? 3100 : 200;
  return (
    <Shell active="book">
      <div className="cr-bar">
        <span className="cr-pill is-search is-w" data-c="bk-search">Search booking, customer, mobile, email, PNR <Search size={16} /></span>
        {['All', 'Pending', 'Confirmed', 'Cancelled'].map((f) => <span key={f} className={`cr-pill ${filt === f ? 'is-fill' : ''}`} data-c={`f-${f}`}>{f}</span>)}
        <span className="cr-seg"><i className={!hotel ? 'is-on' : ''}><Plane size={15} /> Flight Bookings</i><i className={hotel ? 'is-on' : ''} data-c="hotels"><Hotel size={15} /> Hotel Bookings</i></span>
      </div>
      <div className="cr-table is-b" data-c="bk-table">
        <div className="cr-tr cr-th"><span>Booking Date</span><span>Customer Name</span><span>{hotel ? 'Hotel / City' : 'Airline / Sector'}</span><span>{hotel ? 'Rooms' : 'Type'}</span><span>Selling</span><span>Status</span><span>Action</span></div>
        {rows.map((r, i) => (
          <div key={r[0]} data-c={i === 0 ? 'bk-row' : undefined} className="cr-tr" style={show(t, t0 + i * 120, 350)}>
            <span><small>{r[0]}</small>{r[1]}</span>
            <span><b>{r[2]}</b></span>
            <span><b>{r[3]}</b><small>{r[4]}</small></span>
            <span><em className="cr-kind">{r[5]}</em></span>
            <span><b>{r[6]}</b></span>
            <span><em className={`cr-bs is-${r[7].toLowerCase()}`}>{r[7]}</em></span>
            <span className="cr-acts-b" data-c={i === 0 ? 'bk-actions' : undefined}><i><FileText size={13} /> {hotel ? 'Voucher' : 'Ticket'}</i><i><FileText size={13} /> Invoice</i></span>
          </div>
        ))}
      </div>
      <div className="cr-foot">
        <span>Total Bookings <b>{src.length}</b></span>
        <span><i className="is-o" /> Pending <b>{src.filter((r) => r[7] === 'Pending').length}</b></span>
        <span><i className="is-g" /> Confirmed <b>{src.filter((r) => r[7] === 'Confirmed').length}</b></span>
        <span><i className="is-r" /> Cancelled <b>{src.filter((r) => r[7] === 'Cancelled').length}</b></span>
        <em>Records per page <span className="cr-mini">20 <ChevronDown size={13} /></span></em>
      </div>
      <Cursor t={t} keys={[{ t: 2200, to: [700, 500] }, { t: 2950, to: 'f-Confirmed' }, { t: 3050, to: 'f-Confirmed', click: true }, { t: 4600, to: 'hotels' }, { t: 5200, to: 'hotels', click: true }]} />
    </Shell>
  );
};

/* 11. Automation (Settings → Automation): ready-made travel rules + a rule builder */
const RULES: Array<[string, string, string]> = [
  ['Proposal Confirmation', 'When a quotation is confirmed', 'Send WhatsApp · Send Email'],
  ['Balance Payment Reminder', 'Ready-made travel rule', 'Send WhatsApp'],
  ['Trip Start Reminder', 'When travel start date arrives', 'Send WhatsApp'],
  ['Trip Complete Feedback Form', 'When travel end date arrives', 'Send Email']
];
const Automation: React.FC<{ t: number }> = ({ t }) => (
  <Shell active="none">
    <div className="cr-ph"><div><h4>Automation</h4><small>Event-based rules that follow up for you. No cron needed.</small></div>
      <div className="cr-ph-r"><span className="cr-btn is-line" data-c="au-default"><Zap size={15} /> Default Automation</span><span className="cr-btn is-solid"><Plus size={15} /> New Automation</span></div></div>
    <div className="cr-au">
      <div className="cr-au-list" data-c="au-list">
        {RULES.map(([n, w, d], i) => (
          <div key={n} className="cr-card cr-rule" style={show(t, 200 + i * 160)}>
            <span className="cr-rule-ic"><Zap size={16} /></span>
            <span><b>{n}</b><small>{w} → {d}</small></span>
            <i className="cr-tog is-on" />
          </div>
        ))}
        <div className={`cr-card cr-rule ${t > 5000 ? 'is-new' : ''}`} style={show(t, 900)}>
          <span className="cr-rule-ic"><Zap size={16} /></span>
          <span><b>New query follow-up</b><small>When a query is created → Send WhatsApp · Create call task</small></span>
          <i className={`cr-tog ${t > 5000 ? 'is-on' : ''}`} />
        </div>
      </div>
      <div className="cr-card cr-builder">
        <h5>New query follow-up</h5>
        <div className={`cr-when ${t < 1500 ? 'is-ghost' : ''}`} data-c="au-when"><em>WHEN</em>{t < 1500 ? <small>Choose an event…</small> : <span style={show(t, 1500, 300)}>Query Created</span>}</div>
        <div className={`cr-when ${t < 2400 ? 'is-ghost' : ''}`} data-c="au-if"><em>IF</em>{t < 2400 ? <small>Add a condition (optional)…</small> : <span style={show(t, 2400, 300)}>Service Type <i>equals</i> Full Package</span>}</div>
        <div className={`cr-when is-do ${t < 3300 ? 'is-ghost' : ''}`} data-c="au-do"><em>DO</em>{t < 3300 ? <small>Add actions…</small> : <><span style={show(t, 3300, 300)}><MessageCircle size={15} /> Send WhatsApp to client</span><span style={show(t, 3450, 300)}><Clock size={15} /> Create call task · after 1 day</span></>}</div>
        <span className={`cr-btn is-solid is-wide ${t > 4700 && t < 5000 ? 'is-pressed' : ''}`} data-c="au-save">Save rule</span>
      </div>
    </div>
    <Toast t={t} at={5200} tone="ok">Rule saved · runs on every new query</Toast>
  </Shell>
);

/* 12. Marketing: queue-based WhatsApp / email campaigns */
const Campaigns: React.FC<{ t: number }> = ({ t }) => {
  const launched = t > 3600;
  const sent = launched ? Math.min(240, Math.round(((t - 3600) / 3400) * 240)) : 0;
  return (
    <Shell active="mkt">
      <div className="cr-ph"><div><h4>Launch Campaign</h4><small>Safe, queue-based WhatsApp and email campaigns from one place.</small></div></div>
      <div className="cr-subtabs">{['Dashboard', 'Campaigns', 'WhatsApp', 'Email', 'Groups', 'Logs', 'Settings'].map((x) => <span key={x} className={x === 'Campaigns' ? 'is-on' : ''}>{x}</span>)}</div>
      <div className="cr-mkt">
        <div className="cr-card">
          <label className="cr-field"><small>Channel</small><span className="cr-chan" data-c="mk-channel"><i className="is-on"><MessageCircle size={15} /> WhatsApp</i><i><Mail size={15} /> Email</i></span></label>
          <label className="cr-field"><small>Audience group</small><span data-c="mk-audience">{t > 900 ? <><Users size={15} />&nbsp; Past Kashmir enquiries · 240 contacts</> : <em className="cr-mute">Choose a group…</em>}</span></label>
          <label className="cr-field"><small>Message</small>
            <span className="cr-msgbox" data-c="mk-msg">
              <i style={{ backgroundImage: 'url(https://images.unsplash.com/photo-1595815771614-ade9d652a65d?auto=format&fit=crop&w=300&q=60)' }} />
              <em>{typed('Hi {name}! Kashmir this June? Houseboat + Gulmarg, 5N/6D from ₹27,000. Reply YES for the plan 🏔️', t, 1600, 55)}</em>
            </span>
          </label>
          <span className={`cr-btn is-solid is-wide ${t > 3400 && t < 3700 ? 'is-pressed' : ''}`} data-c="mk-launch">Launch campaign</span>
        </div>
        <div className="cr-card" data-c="mk-queue">
          <h5>Queue</h5>
          <div className="cr-mstats">
            {([['Sent', sent], ['Pending', launched ? 240 - sent : 0], ['Failed', 0], ['Opt-out', launched ? 3 : 0]] as Array<[string, number]>).map(([l, v]) => <div key={l}><small>{l}</small><b>{v}</b></div>)}
          </div>
          <div className="cr-prog"><i style={{ width: `${(sent / 240) * 100}%` }} /></div>
          <small className="cr-mute">{launched ? 'Sending in a safe queue · opt-outs skipped automatically' : 'Nothing queued yet'}</small>
        </div>
      </div>
    </Shell>
  );
};

/* 13. Travel Masters: hotels with seasonal tariffs */
const MASTER_TABS = ['Day Detail', 'Hotel', 'Transfer', 'Sightseeing', 'Cruise', 'Ferry', 'Bus', 'Train', 'Visa', 'Passport', 'Supplier', 'Meal Plan', 'Room Type', 'Bank'];
const M_HOTELS: Array<[string, string, string]> = [['Lake View Houseboat', 'Srinagar', 'Houseboat'], ['Gulmarg Pine Resort', 'Gulmarg', '4 Star'], ['Pahalgam Riverside', 'Pahalgam', '4 Star']];
const Masters: React.FC<{ t: number }> = ({ t }) => {
  const open = t > 2600;
  return (
    <Shell active="masters">
      <div className="cr-subtabs is-top" data-c="ms-tabs">{MASTER_TABS.map((x) => <span key={x} className={x === 'Hotel' ? 'is-on' : ''}>{x}</span>)}</div>
      <div className="cr-ms">
        <div className="cr-ms-head"><div><h4>Hotel Masters</h4><small>3 records found. Click Prices to slide the tariff list under the master.</small></div>
          <span className="cr-btn is-line"><Upload size={15} /> Import</span><span className="cr-btn is-solid" data-c="ms-add"><Plus size={15} /> Add</span></div>
        {M_HOTELS.map(([n, c, k], i) => (
          <div key={n} className="cr-card cr-hotel" style={show(t, 200 + i * 150)}>
            <div className="cr-hotel-r">
              <i style={{ backgroundImage: `url(https://images.unsplash.com/${['photo-1566837497312-7be7830ae9b1', 'photo-1605538032404-d7f061325ff8', 'photo-1597074866923-dc0589150358'][i]}?auto=format&fit=crop&w=200&q=60)` }} />
              <span><b>{n} <em className="cr-bs is-confirmed">Active</em> <em className="cr-kind">{i === 0 ? 3 : 2} Prices</em></b><small>{c} | {k}</small></span>
              <div className="cr-acts-b">
                <i data-c={i === 0 ? 'ms-prices' : undefined} className={i === 0 && open ? 'is-on' : ''}>Prices</i><i><Plus size={13} /> Add Price</i><i><Pencil size={13} /> Edit</i>
              </div>
            </div>
            {i === 0 && open && (
              <div className="cr-tariff" data-c="ms-tariff" style={show(t, 2600)}>
                <div className="cr-tariff-r is-h"><span>Room type</span><span>Meal plan</span><span>Season</span><span>Single</span><span>Double</span><span>Extra bed</span></div>
                {[['Deluxe', 'MAP', 'Apr – Jun', '₹6,500', '₹7,800', '₹2,000'], ['Premium', 'MAP', 'Apr – Jun', '₹8,200', '₹9,600', '₹2,400'], ['Deluxe', 'CP', 'Jul – Sep', '₹5,200', '₹6,300', '₹1,800']].map((r, k) => (
                  <div key={k} className="cr-tariff-r">{r.map((x, j) => <span key={j}>{x}</span>)}</div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      <Cursor t={t} keys={[{ t: 1500, to: [900, 500] }, { t: 2400, to: 'ms-prices' }, { t: 2500, to: 'ms-prices', click: true }]} />
    </Shell>
  );
};

/* 14. Reports */
const REPORT_CATS = ['Sales', 'Quotation', 'Invoice', 'Billing', 'Supplier', 'Bank / Ledger', 'Itinerary', 'Client / Company', 'Activity', 'User Performance', 'Attendance'];
const Reports: React.FC<{ t: number }> = ({ t }) => {
  const picked = t > 1700;
  const rows: Array<[string, number, number, string]> = [['Website', 164, 41, '25%'], ['Hannah AI', 143, 38, '27%'], ['WhatsApp', 117, 26, '22%'], ['Marketplace', 64, 15, '23%'], ['Phone', 42, 8, '19%']];
  return (
    <Shell active="reports">
      <div className="cr-rp">
        <div className="cr-rp-cats" data-c="rp-cats">
          <h5>Reports</h5>
          {REPORT_CATS.map((c, i) => <span key={c} className={i === 0 ? 'is-on' : ''}><BarChart3 size={15} /> {c}</span>)}
        </div>
        <div className="cr-rp-main">
          <div className="cr-rp-list">
            {['All Query Report', 'Query by Stage', 'Query by Owner', 'Query by Lead Source'].map((r, i) => (
              <span key={r} className={(picked ? i === 3 : i === 0) ? 'is-on' : ''} data-c={i === 3 ? 'rp-pick' : undefined}>{r}</span>
            ))}
          </div>
          <div className="cr-card cr-rp-out">
            <div className="cr-rp-head"><div><h5>{picked ? 'Query by Lead Source' : 'All Query Report'}</h5><small className="cr-mute">01 Jun – 30 Nov 2026 · all owners</small></div>
              <span className="cr-btn is-line is-sm" data-c="rp-export"><FileText size={14} /> Export Excel</span><span className="cr-btn is-line is-sm"><Download size={14} /> Download PDF</span></div>
            {!picked && (
              <div className="cr-rp-table is-all">
                <div className="cr-tariff-r is-h"><span>Query</span><span>Owner</span><span>Stage</span><span>Travel date</span></div>
                {([['Aarav Mehta – Kashmir', 'Priya', 'New', '12 Jun'], ['Sneha Rao – Bali', 'Rohan', 'Follow Up', '03 Jul'], ['Rahul Verma – Dubai', 'Arjun', 'Proposal Sent', '21 Mar'], ['Kavya Iyer – Thailand', 'Priya', 'Hot Lead', '09 Apr'], ['Vikram Singh – Goa', 'Rohan', 'Confirmed', '14 Feb']] as Array<[string, string, string, string]>).map((r) => (
                  <div key={r[0]} className="cr-tariff-r"><span><b>{r[0]}</b></span><span>{r[1]}</span><span><Stage s={r[2]} /></span><span>{r[3]}</span></div>
                ))}
              </div>
            )}
            {picked && (
              <div className="cr-rp-table" data-c="rp-table">
                <div className="cr-tariff-r is-h"><span>Lead source</span><span>Queries</span><span>Confirmed</span><span>Conversion</span></div>
                {rows.map((r, i) => <div key={r[0]} className="cr-tariff-r" style={show(t, 1800 + i * 120)}><span><b>{r[0]}</b></span><span>{r[1]}</span><span>{r[2]}</span><span>{r[3]}</span></div>)}
                <div className="cr-tariff-r is-tot" style={show(t, 2500)}><span><b>Total</b></span><span><b>530</b></span><span><b>128</b></span><span><b>24%</b></span></div>
              </div>
            )}
          </div>
        </div>
      </div>
      <Cursor t={t} keys={[{ t: 600, to: [800, 520] }, { t: 1500, to: 'rp-pick' }, { t: 1600, to: 'rp-pick', click: true }, { t: 3600, to: 'rp-export' }, { t: 3700, to: 'rp-export', click: true }]} />
      <Toast t={t} at={3900} tone="ok">Report exported to Excel</Toast>
    </Shell>
  );
};

/* 15. Team attendance */
const STAFF: Array<[string, string, string, string, string]> = [
  ['Priya Sharma', 'Sales', '09:42 am', '—', 'Present'],
  ['Arjun Nair', 'Operations', '09:55 am', '—', 'Present'],
  ['Rohan Gupta', 'Sales', '10:21 am', '—', 'Late'],
  ['Ananya Das', 'Accounts', '—', '—', 'On leave'],
  ['Kabir Khan', 'Sales', '—', '—', 'Not in yet']
];
const Attendance: React.FC<{ t: number }> = ({ t }) => {
  const kabirIn = t > 2000;
  return (
    <Shell active="time" timer="00h 06m">
      <div className="cr-subtabs is-top">{['My Attendance', 'Team Attendance', 'Reports', 'Settings'].map((x) => <span key={x} className={x === 'Team Attendance' ? 'is-on' : ''}>{x}</span>)}</div>
      <div className="cr-at">
        <div className="cr-kpis is-flat" data-c="at-stats">
          {([['Present', kabirIn ? 4 : 3], ['Late', 1], ['On leave', 1], ['Avg. hours', '8h 12m']] as Array<[string, string | number]>).map(([l, v]) => <div key={l} className="cr-card"><small>{l}</small><b>{v}</b></div>)}
        </div>
        <div className="cr-table is-at" data-c="at-table">
          <div className="cr-tr cr-th"><span>Team member</span><span>Role</span><span>Check in</span><span>Check out</span><span>Status</span></div>
          {STAFF.map((r, i) => {
            const row = i === 4 && kabirIn ? ['Kabir Khan', 'Sales', '10:02 am', '—', 'Present'] : r;
            return (
              <div key={r[0]} className={`cr-tr ${i === 4 && kabirIn ? 'is-new' : ''}`} data-c={i === 4 ? 'at-row' : undefined}>
                <span><Av n={r[0][0]} c={['orange', 'green', 'blue', 'grey', 'blue'][i]} /> <b className="cr-inl">{row[0]}</b></span><span>{row[1]}</span><span>{row[2]}</span><span>{row[3]}</span>
                <span><em className={`cr-bs is-${row[4] === 'Present' ? 'confirmed' : row[4] === 'Late' ? 'pending' : row[4] === 'On leave' ? 'cancelled' : 'muted'}`}>{row[4]}</em></span>
              </div>
            );
          })}
        </div>
      </div>
      <Toast t={t} at={2200} until={4400} tone="ok">Kabir checked in · 10:02 am</Toast>
    </Shell>
  );
};

/* 16. Live flight search */
const FARES: Array<[string, string, string, string, string, string]> = [
  ['IndiGo', '6E 2135', '06:10', '07:40', '1h 30m · Non-stop', '₹6,240'],
  ['Air India', 'AI 821', '08:35', '10:10', '1h 35m · Non-stop', '₹7,180'],
  ['Akasa Air', 'QP 1611', '12:05', '13:40', '1h 35m · Non-stop', '₹6,590'],
  ['IndiGo', '6E 6045', '17:20', '20:55', '3h 35m · 1 stop', '₹5,870']
];
const Flights: React.FC<{ t: number }> = ({ t }) => {
  const results = t > 2200;
  return (
    <Shell active="book">
      <div className="cr-ph"><div><h4>Flight Search</h4><small>Search and book flights from inside the CRM.</small></div><span className="cr-seg is-sm"><i className="is-on"><Plane size={15} /> Flights</i><i><Hotel size={15} /> Hotels</i></span></div>
      <div className="cr-fl">
        <div className="cr-card cr-fl-form" data-c="fl-form">
          {([['From', 'DEL · New Delhi', 200], ['To', 'SXR · Srinagar', 600], ['Departure', '12 Jun 2026', 1000], ['Travellers', '4 Adults, 2 Children', 1300]] as Array<[string, string, number]>).map(([l, v, at]) => (
            <label key={l} className="cr-field"><small>{l}</small><span>{t > at ? v : ''}</span></label>
          ))}
          <span className={`cr-btn is-solid ${t > 1900 && t < 2200 ? 'is-pressed' : ''}`} data-c="fl-search"><Search size={16} /> Search</span>
        </div>
        <div className="cr-fl-res" data-c="fl-results">
          {!results && FARES.map((f) => (
            <div key={f[1]} className="cr-card cr-fare is-ghost"><i className="cr-sk" /><i className="cr-sk" /><i className="cr-sk" /><i className="cr-sk" /><i className="cr-sk" /><i className="cr-sk is-pill" /></div>
          ))}
          {results && FARES.map((f, i) => (
            <div key={f[1]} className={`cr-card cr-fare ${i === 0 && t > 4600 ? 'is-picked' : ''}`} style={show(t, 2300 + i * 160)}>
              <span className="cr-air"><b>{f[0]}</b><small>{f[1]}</small></span>
              <span className="cr-time"><b>{f[2]}</b><small>DEL</small></span>
              <span className="cr-dur"><small>{f[4]}</small><i /></span>
              <span className="cr-time"><b>{f[3]}</b><small>SXR</small></span>
              <b className="cr-fare-p">{f[5]}<small>per adult</small></b>
              <span className="cr-btn is-solid is-sm" data-c={i === 0 ? 'fl-book' : undefined}>Book</span>
            </div>
          ))}
        </div>
      </div>
      <Toast t={t} at={4900} tone="ok">Booked · ticket and invoice saved to Bookings</Toast>
      <Cursor t={t} keys={[{ t: 1500, to: [700, 400] }, { t: 1900, to: 'fl-search' }, { t: 2000, to: 'fl-search', click: true }, { t: 4300, to: 'fl-book' }, { t: 4500, to: 'fl-book', click: true }]} />
    </Shell>
  );
};

/* 17. Roles & permissions */
const PERM_MODS = ['Queries', 'Clients', 'Itineraries', 'Payments', 'Bookings', 'Reports', 'Marketing'];
const PERMS = ['View', 'Create', 'Edit', 'Delete', 'Export'];
const Roles: React.FC<{ t: number }> = ({ t }) => {
  // Sales: everything except delete, and no export on payments/reports until toggled
  const on = (m: number, c: number) => {
    if (c === 3) return false;
    if ((m === 3 || m === 5) && c >= 1) return c === 4 && t > 2600 && m === 5;
    if (m === 6 && c >= 2) return false;
    return true;
  };
  return (
    <Shell active="none">
      <div className="cr-ph"><div><h4>Roles &amp; Permissions</h4><small>Decide exactly what each role can see and do.</small></div><span className="cr-btn is-solid" data-c="rl-save">Save changes</span></div>
      <div className="cr-rl">
        <div className="cr-card cr-rl-roles" data-c="rl-roles">
          {['Owner', 'Admin', 'Sales', 'Operations', 'Accounts'].map((r, i) => <span key={r} className={i === 2 ? 'is-on' : ''}><ShieldCheck size={15} /> {r}<small>{[1, 2, 6, 3, 2][i]} users</small></span>)}
        </div>
        <div className="cr-card cr-rl-matrix" data-c="rl-matrix">
          <div className="cr-perm is-h"><span>Sales · module access</span>{PERMS.map((x) => <span key={x}>{x}</span>)}</div>
          {PERM_MODS.map((m, i) => (
            <div key={m} className="cr-perm"><span><b>{m}</b></span>{PERMS.map((x, c) => <span key={x}><i className={`cr-tog is-sm ${on(i, c) ? 'is-on' : ''}`} data-c={i === 5 && c === 4 ? 'rl-toggle' : undefined} /></span>)}</div>
          ))}
        </div>
      </div>
      <Cursor t={t} keys={[{ t: 1200, to: [800, 420] }, { t: 2400, to: 'rl-toggle' }, { t: 2500, to: 'rl-toggle', click: true }]} />
    </Shell>
  );
};

/* ═════════ charts for Hannah's product tour (sample data) ═════════
 * One brand hue for single-series charts; lead sources use the validated categorical order
 * (blue, orange, aqua, yellow, magenta) and always carry a visible name + share; status colours
 * (paid / due / overdue) only mean status and always come with an icon and a label. */
const BRAND = '#5D5699';
const GRID = '#EFEEF4';
const SRC_COLORS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac'];
const STATUS = { good: '#0aac23', warning: '#fbb315', critical: '#dc3c3d' };
const lakh = (v: number) => `₹${v.toFixed(1)}L`;

/** a tiny line, for a KPI tile */
const Spark: React.FC<{ d: number[]; k: number }> = ({ d, k }) => {
  const w = 104, h = 34, lo = Math.min(...d), hi = Math.max(...d);
  const pts = d.map((v, i) => [(i / (d.length - 1)) * w, h - 3 - ((v - lo) / (hi - lo || 1)) * (h - 8)]);
  const path = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('');
  const [lx, ly] = pts[pts.length - 1];
  return (
    <svg className="ov-spark" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <path d={path} fill="none" stroke={BRAND} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - k} />
      {k > 0.98 && <circle cx={lx} cy={ly} r={3.5} fill={BRAND} stroke="#fff" strokeWidth={2} />}
    </svg>
  );
};

/** line + soft area over 12 months, with a crosshair tooltip (scripted by the tour, or the visitor's mouse) */
const AreaChart: React.FC<{ months: string[]; series: Array<{ name: string; d: number[]; color: string; area?: boolean; dash?: boolean }>; max: number; ticks: number[]; fmt: (v: number) => string; k: number; tip: number | null; w?: number; h?: number }> = ({ months, series, max, ticks, fmt, k, tip, w: w0 = 700, h: h0 = 236 }) => {
  const [hover, setHover] = useState<number | null>(null);
  // in a full-height portal the chart takes its card's whole size (the card's box is measured)
  const fit = useContext(Room) > 0;
  const boxRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<[number, number] | null>(null);
  useEffect(() => {
    const el = boxRef.current;
    if (!fit || !el) return;
    const measure = () => setSize([Math.max(320, el.clientWidth), Math.max(h0, el.clientHeight)]);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [fit, h0]);
  const [w, h] = fit && size ? size : [w0, h0];
  const L = 50, R = 58, T = 12, B = 26;
  const pw = w - L - R, ph = h - T - B;
  const x = (i: number) => L + (i / (months.length - 1)) * pw;
  const y = (v: number) => T + ph - (v / max) * ph;
  const at = hover ?? tip;
  return (
    <div ref={boxRef} className={fit ? 'ov-chart-box' : undefined} style={fit ? { minHeight: h0 } : undefined}>
    <svg viewBox={`0 0 ${w} ${h}`} className="ov-chart" onMouseLeave={() => setHover(null)}>
      {ticks.map((v) => (
        <g key={v}>
          <line x1={L} x2={w - R} y1={y(v)} y2={y(v)} stroke={GRID} strokeWidth={1} />
          <text x={L - 10} y={y(v) + 4} textAnchor="end" className="ov-axis">{fmt(v)}</text>
        </g>
      ))}
      {months.map((m, i) => <text key={m} x={x(i)} y={h - 6} textAnchor="middle" className="ov-axis">{m}</text>)}
      {series.map((s) => {
        const pts = s.d.map((v, i) => [x(i), y(v)] as const);
        const line = pts.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)},${py.toFixed(1)}`).join('');
        return (
          <g key={s.name}>
            {s.area && <path d={`${line}L${x(s.d.length - 1)},${y(0)}L${x(0)},${y(0)}Z`} fill={s.color} opacity={0.1 * k} />}
            <path d={line} fill="none" stroke={s.color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={s.dash ? '5 5' : undefined}
              pathLength={s.dash ? undefined : 1} {...(s.dash ? { opacity: k } : { strokeDasharray: '1', strokeDashoffset: 1 - k })} />
            {k > 0.98 && (
              <>
                <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r={4.5} fill={s.color} stroke="#fff" strokeWidth={2} />
                <text x={pts[pts.length - 1][0] + 10} y={pts[pts.length - 1][1] + 4} className="ov-end">{series.length > 1 ? s.name : fmt(s.d[s.d.length - 1])}</text>
              </>
            )}
          </g>
        );
      })}
      {at != null && k > 0.98 && (
        <g pointerEvents="none">
          <line x1={x(at)} x2={x(at)} y1={T} y2={T + ph} stroke="#C9C6DA" strokeWidth={1} />
          {series.map((s) => <circle key={s.name} cx={x(at)} cy={y(s.d[at])} r={4.5} fill={s.color} stroke="#fff" strokeWidth={2} />)}
          <foreignObject x={Math.min(x(at) + 12, w - R - 150)} y={T + 4} width={150} height={24 + series.length * 22}>
            <div className="ov-tip">
              <b>{months[at]} 2026</b>
              {series.map((s) => <span key={s.name}><i style={{ background: s.color }} />{s.name}<em>{fmt(s.d[at])}</em></span>)}
            </div>
          </foreignObject>
        </g>
      )}
      {months.map((m, i) => (
        <rect key={m} x={x(i) - pw / (months.length - 1) / 2} y={T} width={pw / (months.length - 1)} height={ph} fill="transparent" onMouseEnter={() => setHover(i)} />
      ))}
    </svg>
    </div>
  );
};

/** donut with a 2px surface gap between slices */
const Donut: React.FC<{ parts: Array<[string, number]>; k: number; label: string; sub: string }> = ({ parts, k, label, sub }) => {
  const r = 66, c = 2 * Math.PI * r, total = parts.reduce((a, [, v]) => a + v, 0);
  let acc = 0;
  return (
    <svg width={176} height={176} viewBox="0 0 176 176" className="ov-donut">
      <circle cx={88} cy={88} r={r} fill="none" stroke="#F4F3F8" strokeWidth={22} />
      {parts.map(([name, v], i) => {
        const len = Math.max(0, (v / total) * c * k - 2);
        const off = -(acc / total) * c * k;
        acc += v;
        return <circle key={name} cx={88} cy={88} r={r} fill="none" stroke={SRC_COLORS[i]} strokeWidth={22} strokeDasharray={`${len} ${c}`} strokeDashoffset={off} transform="rotate(-90 88 88)"><title>{`${name}: ${v}%`}</title></circle>;
      })}
      <text x={88} y={86} textAnchor="middle" className="ov-donut-n">{label}</text>
      <text x={88} y={106} textAnchor="middle" className="ov-axis">{sub}</text>
    </svg>
  );
};

/* 18. Business overview: revenue, bookings, where enquiries come from, upcoming trips */
const REV_M = ['Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'];
const REV = [18.2, 21.5, 19.8, 24.6, 28.1, 26.4, 31.2, 35.8, 33.9, 41.5, 46.2, 52.7];
const SOURCES: Array<[string, number]> = [['Website', 31], ['Hannah AI', 27], ['WhatsApp', 22], ['Marketplace', 12], ['Phone', 8]];
const FUNNEL: Array<[string, number]> = [['Enquiries', 530], ['Quoted', 312], ['Confirmed', 128], ['Fully paid', 96]];
const TRIPS: Array<[string, string, string, string, 'good' | 'warning' | 'critical', string]> = [
  ['Riya & Kabir', 'Bali · 5N', 'Departs 05 Dec', '₹1,24,000', 'good', 'Fully paid'],
  ['Mehta family (6)', 'Kashmir · 5N', 'Departs 09 Dec', '₹1,62,000', 'warning', '80% paid'],
  ['Sharma group (12)', 'Dubai · 4N', 'Departs 14 Dec', '₹5,40,000', 'critical', 'Visa docs due'],
  ['Nair couple', 'Goa · 3N', 'Departs 18 Dec', '₹46,000', 'warning', 'Balance due'],
  ['Iyer family (4)', 'Kerala · 4N', 'Departs 22 Dec', '₹99,996', 'good', 'Fully paid']
];
const StatusChip: React.FC<{ s: 'good' | 'warning' | 'critical'; children: React.ReactNode }> = ({ s, children }) => (
  <span className={`ov-status is-${s}`}>{s === 'good' ? <Check size={13} strokeWidth={3} /> : s === 'warning' ? <Clock size={13} strokeWidth={2.5} /> : <Bell size={13} strokeWidth={2.5} />}{children}</span>
);
const Overview: React.FC<{ t: number }> = ({ t }) => {
  const room = useContext(Room);
  const k = p(t, 200, 1600);
  const kpis: Array<[string, string, string, number[]]> = [
    ['Revenue this month', lakh(52.7 * k), '+14%', REV.slice(-8)],
    ['Bookings confirmed', `${Math.round(128 * k)}`, '+11%', [84, 92, 88, 101, 97, 109, 118, 128]],
    ['Conversion rate', `${Math.round(24 * k)}%`, '+3 pts', [18, 19, 21, 20, 22, 21, 23, 24]],
    ['Avg. trip value', `₹${Math.round(41170 * k).toLocaleString('en-IN')}`, '+6%', [36.1, 37.0, 38.2, 37.6, 39.0, 39.8, 40.5, 41.2]]
  ];
  return (
    <Shell active="dash">
      <div className="cr-ph"><div><h4>Good morning, Priya</h4><small>Here is how Himalayan Trails is doing · sample data</small></div><span className="cr-btn is-line"><CalendarDays size={15} /> Last 12 months</span></div>
      <div className="cr-kpis ov-kpis" data-c="kpis">
        {kpis.map(([l, v, d, sp]) => (
          <div key={l} className="cr-card"><small>{l}</small><b>{v}</b><em>{d}</em><Spark d={sp} k={p(t, 600, 2000)} /></div>
        ))}
      </div>
      <div className="ov-grid">
        <div className="cr-card ov-rev" data-c="rev">
          <div className="ov-h"><h5>Revenue by month</h5><span className="ov-total"><small>12 months</small><b>₹3.80 Cr</b></span></div>
          <AreaChart months={REV_M} series={[{ name: 'Revenue', d: REV, color: BRAND, area: true }]} max={60} ticks={[0, 20, 40, 60]} fmt={(v) => (!v ? '0' : Number.isInteger(v) ? `₹${v}L` : lakh(v))} k={p(t, 700, 2600)} tip={t > 3300 && t < 5600 ? 7 : null} h={206} />
        </div>
        <div className="cr-card ov-src" data-c="src">
          <h5>Where enquiries come from</h5>
          <div className="ov-src-in">
            <Donut parts={SOURCES} k={p(t, 1200, 2900)} label={`${Math.round(530 * p(t, 1200, 2900))}`} sub="enquiries" />
            <ul className="ov-legend">
              {SOURCES.map(([n, v], i) => (
                <li key={n} className={i === 1 && t > 5600 ? 'is-hi' : ''} data-c={i === 1 ? 'src-hannah' : undefined} style={show(t, 1800 + i * 120)}><i style={{ background: SRC_COLORS[i] }} /><span>{n}</span><b>{v}%</b></li>
              ))}
            </ul>
          </div>
        </div>
        <div className="cr-card ov-fun" data-c="funnel">
          <h5>Sales funnel <small>this month</small></h5>
          {FUNNEL.map(([n, v], i) => (
            <div key={n} className="ov-fun-r" title={`${n}: ${v}`}>
              <span>{n}</span>
              <i><b style={{ width: `${(v / 530) * 100 * p(t, 2000 + i * 200, 2900 + i * 200)}%` }} /></i>
              <em>{v}</em><small>{i ? `${Math.round((v / 530) * 100)}%` : ''}</small>
            </div>
          ))}
        </div>
        <div className="cr-card ov-trips" data-c="trips">
          <h5>Upcoming trips</h5>
          {TRIPS.slice(0, room > 120 ? 5 : 3).map(([n, d, when, amt, s, label], i) => (
            <div key={n} className="ov-trip" style={show(t, 2600 + i * 160)}>
              <Av n={n[0]} c={['orange', 'green', 'blue', 'orange', 'green'][i]} />
              <span><b>{n}</b><small>{d} · {when}</small></span>
              <em>{amt}</em>
              <StatusChip s={s}>{label}</StatusChip>
            </div>
          ))}
        </div>
      </div>
      <Toast t={t} at={5900} tone="ai">Hannah AI brought in 27% of this month’s enquiries</Toast>
      <Cursor t={t} keys={[{ t: 2600, to: [640, 420] }, { t: 3300, to: [560, 360] }, { t: 5000, to: 'src-hannah' }, { t: 5600, to: 'src-hannah', click: true }]} />
    </Shell>
  );
};

/* 19. Sales insights: this year vs last, best destinations, team, payments due */
const BK_25 = [29, 34, 31, 39, 46, 40, 49, 57, 53, 64, 74, 83];
const BK_26 = [40, 47, 43, 55, 64, 59, 72, 82, 78, 96, 112, 128];
// this month: ₹52.7L across 128 bookings
const DESTS: Array<[string, number, number]> = [['Kashmir', 13.1, 31], ['Bali', 10.9, 26], ['Dubai', 8.8, 21], ['Kerala', 6.6, 16], ['Thailand', 5.0, 12], ['Goa', 4.3, 10], ['Andaman', 2.3, 7], ['Rajasthan', 1.7, 5]];
const TEAM: Array<[string, number, number, number, string]> = [['Priya Sharma', 38, 15.6, 31, 'orange'], ['Rohan Gupta', 31, 12.9, 27, 'blue'], ['Arjun Nair', 27, 11.4, 24, 'green'], ['Kavya Iyer', 22, 8.8, 21, 'grey'], ['Sana Khan', 6, 2.4, 18, 'blue'], ['Dev Patel', 4, 1.6, 15, 'green']];
const PAY: Array<[keyof typeof STATUS, string, number, string]> = [['good', 'Collected', 78, '₹41.1L'], ['warning', 'Due this week', 14, '₹7.4L'], ['critical', 'Overdue', 8, '₹4.2L']];
const DUES: Array<[string, string, string, 'warning' | 'critical', string]> = [
  ['Sharma group (12)', 'Dubai · invoice 0119', '₹1,80,000', 'critical', '4 days late'],
  ['Mehta family (6)', 'Kashmir · balance', '₹32,400', 'warning', 'Due Fri'],
  ['Nair couple', 'Goa · balance', '₹46,000', 'warning', 'Due Mon']
];
const Insights: React.FC<{ t: number }> = ({ t }) => {
  const room = useContext(Room);
  const more = room > 120;
  const [hb, setHb] = useState<number | null>(null);
  const bar = hb ?? (t > 3400 && t < 5400 ? 0 : null);
  return (
    <Shell active="reports">
      <div className="cr-ph"><div><h4>Sales insights</h4><small>What is working, at a glance · sample data</small></div>
        <span className="cr-seg is-sm"><i>Month</i><i>Quarter</i><i className="is-on">Year</i></span></div>
      <div className="ov-grid is-ins">
        <div className="cr-card" data-c="yoy">
          <div className="ov-h"><h5>Bookings per month</h5>
            <span className="ov-key"><i style={{ background: BRAND }} />2026<i className="is-dash" />2025</span></div>
          <AreaChart months={REV_M} series={[{ name: '2025', d: BK_25, color: '#A9A6B8', dash: true }, { name: '2026', d: BK_26, color: BRAND, area: true }]} max={140} ticks={[0, 40, 80, 120]} fmt={(v) => `${Math.round(v)}`} k={p(t, 300, 2200)} tip={t > 2400 && t < 3300 ? 11 : null} w={700} h={224} />
        </div>
        <div className="cr-card ov-dest" data-c="dest" onMouseLeave={() => setHb(null)}>
          <div className="ov-h"><h5>Revenue by destination</h5><small className="cr-mute">this month</small></div>
          {DESTS.slice(0, more ? 8 : 6).map(([n, v, trips], i) => (
            <div key={n} className={`ov-bar ${bar === i ? 'is-hi' : ''}`} data-c={i === 0 ? 'dest-top' : undefined} onMouseEnter={() => setHb(i)}>
              <span>{n}</span><i><b style={{ width: `${(v / DESTS[0][1]) * 100 * p(t, 900 + i * 140, 1800 + i * 140)}%` }} /></i><em>{lakh(v)}</em>
              {bar === i && <span className="ov-bar-tip">{n}: {lakh(v)} · {trips} trips</span>}
            </div>
          ))}
        </div>
        <div className="cr-card ov-team" data-c="team">
          <div className="ov-h"><h5>Team leaderboard</h5><small className="cr-mute">bookings · revenue · conversion</small></div>
          {TEAM.slice(0, more ? 6 : 4).map(([n, b, rv, cv, col], i) => (
            <div key={n} className="ov-tm" style={show(t, 1600 + i * 140)}>
              <b className="ov-rank">{i + 1}</b><Av n={n[0]} c={col} /><span className="ov-tm-n">{n}</span>
              <span>{b} trips</span><span>{lakh(rv)}</span>
              <span className="ov-meter"><i><b style={{ width: `${(cv / 40) * 100 * p(t, 1800 + i * 140, 2600 + i * 140)}%` }} /></i>{cv}%</span>
            </div>
          ))}
        </div>
        <div className="cr-card ov-pay" data-c="pay">
          <div className="ov-h"><h5>Payments this month</h5><small className="cr-mute">₹52.7L invoiced</small></div>
          <div className="ov-seg" role="img" aria-label="Collected 78%, due this week 14%, overdue 8%">
            {PAY.map(([s, l, v]) => <b key={l} title={`${l}: ${v}%`} style={{ width: `${v * p(t, 2200, 3200)}%`, background: STATUS[s] }}>{v >= 12 ? `${v}%` : ''}</b>)}
          </div>
          {PAY.map(([s, l, v, amt]) => (
            <div key={l} className="ov-pay-r"><StatusChip s={s}>{l}</StatusChip><em>{amt}</em><small>{v}%</small></div>
          ))}
          {more && (
            <div className="ov-dues">
              <small className="cr-mute">Follow up first</small>
              {DUES.map(([n, d, amt, st, label], i) => (
                <div key={n} className="ov-trip" style={show(t, 3000 + i * 160)}>
                  <Av n={n[0]} c={['blue', 'green', 'orange'][i]} />
                  <span><b>{n}</b><small>{d}</small></span>
                  <em>{amt}</em>
                  <StatusChip s={st}>{label}</StatusChip>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      <Cursor t={t} keys={[{ t: 2300, to: [560, 280] }, { t: 3300, to: 'dest-top' }, { t: 5200, to: [900, 560] }]} />
    </Shell>
  );
};

export type SceneKey = 'website' | 'queries' | 'query' | 'whatsapp' | 'ai' | 'payments' | 'dashboard' | 'marketplace' | 'creative' | 'bookings'
  | 'automation' | 'campaigns' | 'masters' | 'reports' | 'attendance' | 'flights' | 'roles' | 'overview' | 'insights';
export const SCENES: Record<SceneKey, { url: string; C: React.FC<{ t: number }> }> = {
  website: { url: 'tripgalileo.com/explore', C: Website },
  queries: { url: 'tripgalileo.com/crm/queries', C: Queries },
  query: { url: 'tripgalileo.com/crm/query/TB-2026-27-0126', C: QueryDetail },
  whatsapp: { url: 'tripgalileo.com/crm/query/TB-2026-27-0126 · WhatsApp', C: WhatsApp },
  ai: { url: 'tripgalileo.com/crm/itinerary-designer', C: AIBuilder },
  payments: { url: 'tripgalileo.com/crm/query/TB-2026-27-0126 · Billing', C: Payments },
  dashboard: { url: 'tripgalileo.com/crm/dashboard', C: Dashboard },
  marketplace: { url: 'tripgalileo.com/partner/packages/new', C: Marketplace },
  creative: { url: 'tripgalileo.com/crm/creative-studio', C: Creative },
  bookings: { url: 'tripgalileo.com/crm/bookings', C: Bookings },
  automation: { url: 'tripgalileo.com/crm/settings/automation', C: Automation },
  campaigns: { url: 'tripgalileo.com/crm/marketing/campaigns', C: Campaigns },
  masters: { url: 'tripgalileo.com/crm/travel-masters/hotel', C: Masters },
  reports: { url: 'tripgalileo.com/crm/reports', C: Reports },
  attendance: { url: 'tripgalileo.com/crm/attendance/team', C: Attendance },
  flights: { url: 'tripgalileo.com/crm/flights/search', C: Flights },
  roles: { url: 'tripgalileo.com/crm/settings/roles', C: Roles },
  overview: { url: 'tripgalileo.com/crm/dashboard', C: Overview },
  insights: { url: 'tripgalileo.com/crm/reports/insights', C: Insights }
};

/** One scene inside a browser frame, scaled to fit. */
export const SceneFrame: React.FC<{ scene: SceneKey; t: number; className?: string; bare?: boolean }> = ({ scene, t, className = '', bare = false }) => {
  const S = SCENES[scene];
  // bare: just the portal, edge to edge (no browser bar), filling the whole box
  if (bare) return <ScaledCanvas className={className} fill><S.C t={t} /></ScaledCanvas>;
  return (
    <div className={`dm-browser ${className}`}>
      <div className="dm-browser-bar"><span className="dm-dots"><i /><i /><i /></span><span className="dm-url">{S.url}</span><span className="dm-sample">Sample data</span></div>
      <ScaledCanvas><S.C t={t} /></ScaledCanvas>
    </div>
  );
};
