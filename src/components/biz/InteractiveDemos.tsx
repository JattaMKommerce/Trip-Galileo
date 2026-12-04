import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Play } from 'lucide-react';
import { navigate } from '../../router';
import { SceneFrame, SceneKey, SCENE_MS } from './DemoScenes';

/**
 * Click-through product tours (Storylane style, like yellow.ai's interactive demos).
 * Each step freezes a CRM scene at time `t` and points a hotspot at the element marked data-c={at}.
 * Everything shown is sample data; every feature named here exists in the TripGalileo CRM.
 */
export interface TourStep { scene: SceneKey; t: number; at: string; tip: string; spot?: boolean }
export interface Tour {
  slug: string;
  module: string;
  /** headline as [before, highlighted word, after] */
  headline: [string, string, string];
  blurb: string;
  steps: TourStep[];
}

export const TOURS: Tour[] = [
  {
    slug: 'hannah-ai-concierge',
    module: 'Queries & Hannah AI',
    headline: ["TripGalileo's ", 'Queries', ' Module: Your 24×7 enquiry desk'],
    blurb: 'Hannah answers travellers on your website day and night, and every enquiry lands in Queries with an owner, a stage and the full trip details.',
    steps: [
      { scene: 'website', t: 2300, at: 'msg-1', tip: 'A traveller asks Hannah, your AI assistant, about a Kashmir trip on your website.' },
      { scene: 'website', t: 5300, at: 'msg-3', tip: 'Hannah replies like a travel expert and politely collects their number.' },
      { scene: 'website', t: 7300, at: 'toast', tip: 'The moment they share their details, a new query is created in your CRM.', spot: true },
      { scene: 'queries', t: 1800, at: 'newq', tip: 'Here it is in Queries: name, service and destination already filled in.', spot: true },
      { scene: 'queries', t: 3100, at: 'owner-new', tip: 'It is assigned to the right person in your team automatically.' },
      { scene: 'queries', t: 3100, at: 'adv', tip: 'Filter by owner, stage or service, or use Advance Search to find any query.' },
      { scene: 'query', t: 300, at: 'stages', tip: 'Open it and every query moves through clear stages, from New to Confirmed.', spot: true },
      { scene: 'query', t: 300, at: 'travelinfo', tip: 'Trip details, dates and travellers stay in view while you work.', spot: true },
      { scene: 'query', t: 300, at: 'tabs', tip: 'Quotation, Activity, WhatsApp, Notes, Invoice, Billing, Documents and Timeline: the whole trip on one page.', spot: true }
    ]
  },
  {
    slug: 'ai-itinerary-builder',
    module: 'Itineraries & Quotations',
    headline: ["TripGalileo's ", 'Itinerary', ' Designer: From one line to a quote'],
    blurb: 'Describe a trip in a sentence. AI drafts every day using hotels from your own Travel Masters, and you turn it into a quotation to share on WhatsApp or email.',
    steps: [
      { scene: 'ai', t: 2000, at: 'prompt', tip: 'Describe the trip in one line, the way you would to a colleague.' },
      { scene: 'ai', t: 2150, at: 'gen', tip: 'Click Generate.' },
      { scene: 'ai', t: 4300, at: 'days', tip: 'Every day is drafted: places, activities and where they stay.', spot: true },
      { scene: 'ai', t: 5300, at: 'sum', tip: 'Hotels are picked from your own Travel Masters, so the prices are yours.', spot: true },
      { scene: 'masters', t: 1200, at: 'ms-tabs', tip: 'Travel Masters hold your hotels, transfers, sightseeing, cruises, visas, suppliers and more.', spot: true },
      { scene: 'masters', t: 3800, at: 'ms-tariff', tip: 'Seasonal tariffs by room type and meal plan feed straight into quotations.', spot: true },
      { scene: 'query', t: 2400, at: 'quote', tip: 'The quotation sits on the query, with photos, places and the price.', spot: true },
      { scene: 'query', t: 3500, at: 'share', tip: 'Share it with the customer on WhatsApp in one tap.' },
      { scene: 'query', t: 6300, at: 'stages', tip: 'When the customer says yes, confirm it, and the stage moves to Confirmed. They get a confirmation on WhatsApp and email.', spot: true }
    ]
  },
  {
    slug: 'whatsapp-crm-copilot',
    module: 'WhatsApp, Campaigns & Automation',
    headline: ["TripGalileo's ", 'WhatsApp', ' CRM: Every chat, on the query'],
    blurb: 'Two-way WhatsApp inside every query, campaigns to your past travellers, and automations that follow up for you.',
    steps: [
      { scene: 'whatsapp', t: 900, at: 'wa-head', tip: 'WhatsApp is connected right inside the query.', spot: true },
      { scene: 'whatsapp', t: 1700, at: 'wa-pdf', tip: 'Send the itinerary PDF without leaving the CRM.' },
      { scene: 'whatsapp', t: 6300, at: 'toast', tip: 'Every message is saved on the query, so anyone in your team can pick it up.' },
      { scene: 'automation', t: 1000, at: 'au-list', tip: 'Ready-made travel automations: proposal confirmation, balance reminders, trip start and feedback.', spot: true },
      { scene: 'automation', t: 2800, at: 'au-if', tip: 'Or build your own: when a query is created, and the service is a full package…', spot: true },
      { scene: 'automation', t: 5600, at: 'au-do', tip: '…send a WhatsApp and create a call task for tomorrow. It runs on its own.', spot: true },
      { scene: 'campaigns', t: 1400, at: 'mk-audience', tip: 'Campaigns: pick WhatsApp or email and a group of contacts.' },
      { scene: 'campaigns', t: 3300, at: 'mk-msg', tip: 'Write the message once, with each traveller’s name filled in.' },
      { scene: 'campaigns', t: 6200, at: 'mk-queue', tip: 'Messages go out in a safe queue, with logs, failures and opt-outs tracked.', spot: true }
    ]
  },
  {
    slug: 'analytics-and-bookings',
    module: 'Bookings & Payments',
    headline: ["TripGalileo's ", 'Bookings', ': Book, track and get paid'],
    blurb: 'Flight and hotel bookings with their tickets and invoices in one place, and payments collected in parts with reminders.',
    steps: [
      { scene: 'flights', t: 1700, at: 'fl-form', tip: 'Flight search sits inside the CRM, ready once your supplier account is connected.', spot: true },
      { scene: 'flights', t: 3400, at: 'fl-results', tip: 'Compare options side by side.', spot: true },
      { scene: 'flights', t: 5200, at: 'fl-book', tip: 'Book it, and the ticket and invoice are saved to Bookings.' },
      { scene: 'bookings', t: 1600, at: 'bk-table', tip: 'Every booking, with the customer, sector, price and status.', spot: true },
      { scene: 'bookings', t: 3700, at: 'f-Confirmed', tip: 'Filter by Pending, Confirmed or Cancelled.' },
      { scene: 'bookings', t: 4200, at: 'bk-actions', tip: 'Ticket and invoice, one click away.' },
      { scene: 'bookings', t: 6300, at: 'hotels', tip: 'Hotel bookings sit right next to flights.' },
      { scene: 'payments', t: 900, at: 'paysched', tip: 'Every trip has a payment schedule: advance, instalments and balance.', spot: true },
      { scene: 'payments', t: 2400, at: 'paylink', tip: 'Send a payment link on WhatsApp.' },
      { scene: 'payments', t: 6000, at: 'pay-acts', tip: 'Payments are recorded, and receipts and reminders go out by themselves.', spot: true }
    ]
  },
  {
    slug: 'marketplace-seller-central',
    module: 'Marketplace & Creative Studio',
    headline: ['TripGalileo ', 'Marketplace', ': List it, promote it, sell it'],
    blurb: 'Partner agencies publish packages on the TripGalileo marketplace, design flyers in one click, and get enquiries straight into Queries.',
    steps: [
      { scene: 'marketplace', t: 3100, at: 'mk-form', tip: 'Partners add a package: title, places, price, inclusions and photos.', spot: true },
      { scene: 'marketplace', t: 3700, at: 'submit', tip: 'Submit it for a quick review by TripGalileo.' },
      { scene: 'marketplace', t: 7000, at: 'mk-live', tip: 'Approved and live on the marketplace, and the enquiries start coming in.', spot: true },
      { scene: 'creative', t: 800, at: 'purpose', tip: 'Creative Studio: choose what you are making, like a package flyer.' },
      { scene: 'creative', t: 2600, at: 'pkg', tip: 'Pick a package, and the flyer fills itself in.' },
      { scene: 'creative', t: 3200, at: 'flyer', tip: 'Title, photo, highlights and price, all in your brand.', spot: true },
      { scene: 'creative', t: 5300, at: 'cswa', tip: 'Download it as PNG or PDF, or send it on WhatsApp.' }
    ]
  },
  {
    slug: 'reports-and-team',
    module: 'Reports & Team',
    headline: ['TripGalileo for ', 'Owners', ': Your whole business, at a glance'],
    blurb: 'A live dashboard, ready-made reports, team attendance and role-based access, so you always know what is happening.',
    steps: [
      { scene: 'dashboard', t: 2600, at: 'kpis', tip: 'Queries, confirmations, conversion and collections, live.', spot: true },
      { scene: 'dashboard', t: 3000, at: 'chart', tip: 'See how queries turn into bookings, month by month.', spot: true },
      { scene: 'dashboard', t: 4600, at: 'sources', tip: 'Know exactly where your business comes from.', spot: true },
      { scene: 'reports', t: 900, at: 'rp-cats', tip: 'Reports for sales, quotations, invoices, billing, suppliers, ledgers, team performance and more.', spot: true },
      { scene: 'reports', t: 2900, at: 'rp-table', tip: 'Pick a report and the numbers are ready.', spot: true },
      { scene: 'reports', t: 4300, at: 'rp-export', tip: 'Export to Excel or PDF in one click.' },
      { scene: 'attendance', t: 2500, at: 'at-table', tip: 'Team attendance: who is in, when they checked in, and who is on leave.', spot: true },
      { scene: 'roles', t: 2800, at: 'rl-matrix', tip: 'Roles and permissions: decide who can view, create, edit, delete or export in each module.', spot: true }
    ]
  }
];

/* ── business page: auto-moving carousel of tours (yellow.ai style) ── */

/** The front card plays its first screen while on screen. */
const LiveThumb: React.FC<{ tour: Tour; run: boolean }> = ({ tour, run }) => {
  const [ms, setMs] = useState(0);
  useEffect(() => {
    if (!run || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0, last = 0;
    const tick = (now: number) => {
      if (last) { const dt = Math.min(64, now - last); setMs((m) => (m + dt) % SCENE_MS); }
      last = now;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [run]);
  return <SceneFrame scene={tour.steps[0].scene} t={run ? ms : tour.steps[0].t} className="is-card" />;
};

export const Headline: React.FC<{ tour: Tour }> = ({ tour }) => <>{tour.headline[0]}<em>{tour.headline[1]}</em>{tour.headline[2]}</>;

const NAV_H = 68; // the sticky business navbar

/**
 * Scroll-driven carousel: the section pins under the navbar and each stretch of scrolling brings the next demo
 * to the front. Arrows, dots and side cards scroll the page to that demo, so scroll and cards never disagree.
 */
/** Phones: no pinned scrolling, just a row of demo cards to swipe through (tap one to open it). */
const DemoSwipe: React.FC<{ head?: React.ReactNode }> = ({ head }) => {
  const row = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const onScroll = () => {
    const el = row.current;
    if (!el) return;
    const w = (el.firstElementChild as HTMLElement | null)?.offsetWidth || el.clientWidth;
    setActive(Math.max(0, Math.min(TOURS.length - 1, Math.round(el.scrollLeft / (w + 14)))));
  };
  const go = (i: number) => {
    const el = row.current;
    const card = el?.children[i] as HTMLElement | undefined;
    if (el && card) el.scrollTo({ left: card.offsetLeft - el.offsetLeft - 20, behavior: 'smooth' });
  };
  return (
    <div className="tgc-m">
      {head}
      <div className="tgc-m-row" ref={row} onScroll={onScroll}>
        {TOURS.map((d) => (
          <button key={d.slug} type="button" className="tgc-m-card" onClick={() => navigate(`/interactive-demo/${d.slug}`)} aria-label={`Open the ${d.module} demo`}>
            <SceneFrame scene={d.steps[0].scene} t={d.steps[0].t} className="is-card" />
            <span className="tgc-m-cap">
              <b><Headline tour={d} /></b>
              <small>{d.blurb}</small>
              <span className="tgc-m-go"><Play size={13} fill="currentColor" /> Try this demo</span>
            </span>
          </button>
        ))}
      </div>
      <div className="tgc-dots" role="tablist" aria-label="Demos">
        {TOURS.map((d, i) => (
          <button key={d.slug} type="button" role="tab" aria-selected={i === active} aria-label={d.module} className={i === active ? 'is-on is-full' : i < active ? 'is-done' : ''} onClick={() => go(i)} />
        ))}
      </div>
    </div>
  );
};

const usePhone = () => {
  const q = '(max-width: 760px)';
  const [phone, setPhone] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const on = () => setPhone(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return phone;
};

export const InteractiveDemos: React.FC<{ onBookDemo?: () => void; head?: React.ReactNode }> = ({ head }) =>
  usePhone() ? <DemoSwipe head={head} /> : <PinnedDemos head={head} />;

const PinnedDemos: React.FC<{ head?: React.ReactNode }> = ({ head }) => {
  const outer = useRef<HTMLDivElement>(null);
  const [p, setP] = useState(0);          // 0..1 through the pinned stretch
  const [seen, setSeen] = useState(false);
  const n = TOURS.length;

  useEffect(() => {
    let raf = 0;
    const measure = () => {
      raf = 0;
      const el = outer.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const travel = r.height - (window.innerHeight - NAV_H);
      setP(Math.max(0, Math.min(1, (NAV_H - r.top) / (travel || 1))));
      setSeen(r.top < window.innerHeight && r.bottom > NAV_H);
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(measure); };
    measure();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => { window.removeEventListener('scroll', on); window.removeEventListener('resize', on); if (raf) cancelAnimationFrame(raf); };
  }, []);

  const pos = p * n;
  const active = Math.min(n - 1, Math.floor(pos));
  const within = Math.min(1, pos - active);

  // bring demo i to the front by scrolling to the middle of its stretch
  const go = (i: number) => {
    const el = outer.current;
    if (!el) return;
    const k = Math.max(0, Math.min(n - 1, i));
    const top = el.getBoundingClientRect().top + window.scrollY - NAV_H;
    const travel = el.offsetHeight - (window.innerHeight - NAV_H);
    window.scrollTo({ top: top + ((k + 0.5) / n) * travel, behavior: 'smooth' });
  };
  const tour = TOURS[active];
  const open = (slug: string) => navigate(`/interactive-demo/${slug}`);

  return (
    <div ref={outer} className="tgc-scroll" style={{ ['--n' as string]: n } as React.CSSProperties}>
      <div className="tgc-pin">
        {head}
        <div className="tgc">
          <div className="tgc-stage">
            {TOURS.map((d, i) => {
              const off = i - active;
              const a = Math.abs(off);
              return (
                <article
                  key={d.slug}
                  className={`tgc-card ${off === 0 ? 'is-on' : ''}`}
                  style={{ transform: `translateX(${off * 64}%) scale(${off === 0 ? 1 : 0.8})`, zIndex: 10 - a, opacity: a > 1 ? 0 : 1, visibility: a > 1 ? 'hidden' : 'visible' }}
                  onClick={() => (off === 0 ? open(d.slug) : go(i))}
                  aria-label={off === 0 ? `Open the ${d.module} demo` : d.module}
                >
                  {off === 0 ? <LiveThumb tour={d} run={seen} /> : <SceneFrame scene={d.steps[0].scene} t={d.steps[0].t} className="is-card" />}
                  {off === 0 && <span className="tgc-play" aria-hidden><Play size={26} fill="currentColor" /></span>}
                </article>
              );
            })}
            <button type="button" className="tgc-nav is-prev" onClick={() => go(active - 1)} disabled={active === 0} aria-label="Previous demo"><ChevronLeft size={22} /></button>
            <button type="button" className="tgc-nav is-next" onClick={() => go(active + 1)} disabled={active === n - 1} aria-label="Next demo"><ChevronRight size={22} /></button>
          </div>

          <div className="tgc-cap" key={tour.slug}>
            <h3><Headline tour={tour} /></h3>
            <p>{tour.blurb}</p>
          </div>

          <div className="tgc-dots" role="tablist" aria-label="Demos">
            {TOURS.map((d, i) => (
              <button key={d.slug} type="button" role="tab" aria-selected={i === active} aria-label={d.module} className={i === active ? 'is-on' : i < active ? 'is-done' : ''} onClick={() => go(i)}>
                {i === active && <i style={{ transform: `scaleX(${within})` }} />}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
