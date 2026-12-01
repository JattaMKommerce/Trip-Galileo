import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight, ArrowUpRight, Check, CircleDashed, Download, FileText, Heart, Pause, Play, Plane, ShieldCheck,
  Stamp, Store, UserRound, Users, MessageCircle, Plus, Minus, TrainFront
} from 'lucide-react';
import { HolidayPackage } from '../../types/travel';
import { ALL_PACKAGES, updatePackage } from '../../data/catalog';
import { CrmPackage, fetchCrmPackageDetail } from '../../services/crm';
import { VISA_GUIDES } from '../../data/visaGuides';
import { img } from '../../data/images';
import { CrmFaq } from '../../services/siteContent';
import { useSite } from '../../context/SiteContext';
import { Link, navigate } from '../../router';
import { formatPrice } from '../../utils/currency';
import { TripCard } from './TripCard';
import { openTripBoard } from './tripBoard';
import { niceTitle } from './travelMeta';
import { Reveal, useInView } from './motion';
import { Section, Segmented } from './Shell';

type Open = (p: HolidayPackage) => void;

const scrollToId = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

/* ══════════════════════════════════════════════════════════════════════════
   1. Trip finder — the visitor sets who / mood / budget / length,
      and real packages from the catalogue re-rank live.
   ══════════════════════════════════════════════════════════════════════════ */
const WHO = [
  { k: 'couple', l: 'Couple', themes: ['honeymoon'] },
  { k: 'family', l: 'Family', themes: ['family'] },
  { k: 'friends', l: 'Friends', themes: ['adventure', 'beach'] },
  { k: 'solo', l: 'Just me', themes: [] as string[] }
];
const MOODS = [
  { k: 'beach', l: 'Beaches' },
  { k: 'hills', l: 'Mountains' },
  { k: 'adventure', l: 'Adventure' },
  { k: 'luxury', l: 'Luxury' },
  { k: 'spiritual', l: 'Pilgrimage' }
];
const BUDGETS = [25000, 40000, 60000, 80000, 100000, 150000, 200000, Infinity];
const LENGTHS: Array<[string, string, (d: number) => boolean]> = [
  ['any', 'Any length', () => true],
  ['short', 'Up to 5 days', (d) => d <= 5],
  ['mid', '6 – 8 days', (d) => d >= 6 && d <= 8],
  ['long', '9+ days', (d) => d >= 9]
];

const Chip: React.FC<{ on: boolean; onClick: () => void; disabled?: boolean; children: React.ReactNode }> = ({ on, onClick, disabled, children }) => (
  <button type="button" className={`xp-chip ${on ? 'is-on' : ''}`} aria-pressed={on} onClick={onClick} disabled={disabled}>
    {on && <Check size={14} />}
    {children}
  </button>
);

interface FinderState { region: 'all' | 'domestic' | 'international'; who: string; moods: string[]; budget: number; len: string }

/** Real packages that fit the visitor's choices, best fit first. */
function findTrips(packages: HolidayPackage[], st: FinderState): HolidayPackage[] {
  const lenFn = LENGTHS.find((l) => l[0] === st.len)![2];
  const whoThemes = WHO.find((w) => w.k === st.who)?.themes || [];
  return packages
    .filter((p) => st.region === 'all' || p.region === st.region)
    .filter((p) => lenFn(p.durationDays))
    .filter((p) => !isFinite(st.budget) || (p.startingPrice > 0 && p.startingPrice <= st.budget))
    .map((p, i) => {
      const t = p.themes || [];
      const moodHits = st.moods.filter((m) => t.includes(m)).length;
      const whoHit = whoThemes.some((w) => t.includes(w)) ? 1 : 0;
      return { p, i, moodHits, whoHit, score: moodHits * 3 + whoHit * 2 };
    })
    .filter((x) => st.moods.length === 0 || x.moodHits > 0)
    .filter((x) => !st.who || whoThemes.length === 0 || x.whoHit > 0)
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .map((x) => x.p);
}

export const TripFinder: React.FC<{ packages: HolidayPackage[]; onOpen: Open }> = ({ packages, onOpen }) => {
  // Nothing is shown until the visitor picks India or International.
  const [region, setRegion] = useState<FinderState['region']>('all');
  const [picked, setPicked] = useState(false);
  const pickRegion = (r: FinderState['region']) => { setRegion(r); setPicked(true); };
  const [who, setWho] = useState('');
  const [moods, setMoods] = useState<string[]>([]);
  const [budgetIx, setBudgetIx] = useState(BUDGETS.length - 1);
  const [len, setLen] = useState('any');
  const budget = BUDGETS[budgetIx];
  const st: FinderState = { region, who, moods, budget, len };
  const matches = useMemo(() => findTrips(packages, st), [packages, region, who, moods, budget, len]); // eslint-disable-line react-hooks/exhaustive-deps
  // How many trips each choice would give, so a chip never leads to an empty result.
  const count = (patch: Partial<FinderState>) => findTrips(packages, { ...st, ...patch }).length;
  // Most CRM packages are "price on request"; only offer a budget slider when enough trips have a price.
  const pricedCount = useMemo(() => packages.filter((p) => p.startingPrice > 0).length, [packages]);
  const showBudget = pricedCount >= 6;

  const touched = who !== '' || moods.length > 0 || isFinite(budget) || len !== 'any';
  const reset = () => { setWho(''); setMoods([]); setBudgetIx(BUDGETS.length - 1); setLen('any'); };
  const enquiryUrl = () => {
    const q = new URLSearchParams();
    if (moods.length) q.set('theme', moods.join(','));
    if (who) q.set('who', who);
    if (isFinite(budget)) q.set('budget', String(budget));
    if (region !== 'all') q.set('region', region);
    return `/enquiry${q.toString() ? `?${q}` : ''}`;
  };
  const allUrl = () => {
    const q = new URLSearchParams();
    if (moods.length === 1) q.set('theme', moods[0]);
    if (region !== 'all') q.set('region', region);
    return `/packages${q.toString() ? `?${q}` : ''}`;
  };

  const group = (label: string, chips: React.ReactNode) => (
    <div className="xp-group">
      <span className="xp-label">{label}</span>
      <div className="xp-chips">{chips}</div>
    </div>
  );

  return (
    <Section
      id="packages-section"
      tone="white"
      kicker="Holiday packages"
      title="Find a trip that fits you"
      sub={picked ? 'Choose what you like. The trips below change as you tap.' : 'Start by choosing where you want to travel.'}
      controls={
        <Segmented
          label="Where"
          value={picked ? region : ('none' as FinderState['region'])}
          onChange={pickRegion}
          options={[['domestic', `India · ${count({ region: 'domestic' })}`], ['international', `International · ${count({ region: 'international' })}`]]}
        />
      }
      foot={
        picked && matches.length > 0 ? (
          <>
            {matches.length > 6 && <Link to={allUrl()} className="hs-btn">See all {matches.length} trips <ArrowRight size={16} /></Link>}
            <button type="button" className="hs-btn is-ghost" onClick={() => navigate(enquiryUrl())}>Get a custom plan</button>
          </>
        ) : undefined
      }
    >
      {!picked ? (
        <div className="xp-pick">
          {([['domestic', 'India', 'Hills, beaches, heritage and pilgrimages across India.', 'kashmir'], ['international', 'International', 'Beaches, cities and islands abroad, visa help included.', 'maldives2']] as const).map(([k, l, d, im]) => (
            <button key={k} type="button" className="xp-pick-card" onClick={() => pickRegion(k)}>
              <img src={img(im, 900)} alt="" loading="lazy" />
              <span><b>{l}</b><small>{d}</small><em>{count({ region: k })} trips <ArrowRight size={15} /></em></span>
            </button>
          ))}
        </div>
      ) : (<>
      <div className="xp-filters">
        {group("Who's going", WHO.map((w) => {
          const n = count({ who: w.k });
          if (n === 0 && who !== w.k) return null;
          return <Chip key={w.k} on={who === w.k} onClick={() => setWho(who === w.k ? '' : w.k)}>{w.l} <em>{n}</em></Chip>;
        }))}
        {group('In the mood for', MOODS.map((m) => {
          const on = moods.includes(m.k);
          const n = count({ moods: on ? moods : [...moods, m.k] });
          if (n === 0 && !on) return null;
          return <Chip key={m.k} on={on} onClick={() => setMoods(on ? moods.filter((x) => x !== m.k) : [...moods, m.k])}>{m.l} <em>{n}</em></Chip>;
        }))}
        {group('Trip length', LENGTHS.map(([k, l]) => {
          const n = count({ len: k });
          if (n === 0 && len !== k) return null;
          return <Chip key={k} on={len === k} onClick={() => setLen(k)}>{l} <em>{n}</em></Chip>;
        }))}
        {showBudget && (
          <div className="xp-group xp-budget">
            <span className="xp-label">Budget per person <b>{isFinite(budget) ? `up to ${formatPrice(budget)}` : 'any'}</b></span>
            <input
              type="range" min={0} max={BUDGETS.length - 1} step={1} value={budgetIx}
              onChange={(e) => setBudgetIx(Number(e.target.value))}
              style={{ ['--p' as string]: `${(budgetIx / (BUDGETS.length - 1)) * 100}%` } as React.CSSProperties}
              aria-label="Budget per person"
            />
          </div>
        )}
      </div>

      <div className="xp-result-bar" aria-live="polite">
        <span><b key={matches.length} className="xp-count">{matches.length}</b> {matches.length === 1 ? 'trip matches' : 'trips match'}</span>
        {touched && <button type="button" className="xp-reset" onClick={reset}>Clear choices</button>}
      </div>

      {matches.length > 0 ? (
        <div className="hs-grid3">
          {matches.slice(0, 6).map((p, i) => (
            <div key={p.id} className="xp-result" style={{ ['--i' as string]: i } as React.CSSProperties}>
              <TripCard pkg={p} onOpen={onOpen} />
            </div>
          ))}
        </div>
      ) : (
        <div className="xp-empty">
          <strong>No ready-made trip matches exactly.</strong>
          <span>Tell us what you want and our team will plan one around it.</span>
          <button type="button" className="hs-btn" onClick={() => navigate(enquiryUrl())}>Plan my trip <ArrowRight size={16} /></button>
        </div>
      )}
      </>)}
    </Section>
  );
};

/* ══════════════════════════════════════════════════════════════════════════
   2. Booking demo — a phone that plays through the five steps of a booking.
   ══════════════════════════════════════════════════════════════════════════ */
const DEMO_STEPS = [
  { t: 'Pick a trip', d: 'Browse packages, or start from your own idea.' },
  { t: 'Send your plan', d: 'Dates, travellers and budget. Takes a minute.' },
  { t: 'Get your quote', d: 'On WhatsApp and email. Approve it, or ask for changes.' },
  { t: 'Pay in parts', d: 'An advance to confirm, the rest closer to travel.' },
  { t: 'Travel ready', d: 'Vouchers, tickets and itinerary in My Account.' }
];
const STEP_MS = 4200;

export const BookingDemo: React.FC = () => {
  const [ref, seen] = useInView<HTMLDivElement>(0.3);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);
  // Use a real Maldives package if there is one (its photo matches); otherwise the first international trip and its own photo.
  const demoPkg = useMemo(() => ALL_PACKAGES.find((p) => /maldives/i.test(`${p.title} ${p.destinationName}`)) || ALL_PACKAGES.find((p) => p.region === 'international') || ALL_PACKAGES[0], []);
  const demoImg = demoPkg && /maldives/i.test(`${demoPkg.title} ${demoPkg.destinationName}`) ? img('maldives2', 600) : demoPkg?.imageUrl || img('maldives2', 600);
  const payLines = (demoPkg?.policies?.payment || []).slice(0, 3);

  useEffect(() => {
    if (!seen || !playing) return;
    const t = window.setTimeout(() => setStep((s) => (s + 1) % DEMO_STEPS.length), STEP_MS);
    return () => window.clearTimeout(t);
  }, [seen, playing, step]);

  const pick = (i: number) => { setStep(i); setPlaying(false); };
  const name = demoPkg ? niceTitle(demoPkg.title) : 'Your trip';

  return (
    <Section tone="white" kicker="Demo" title="How booking works" sub="From first idea to boarding pass in five steps. Tap any step to see it.">
      <div className={`xp-demo ${seen ? 'is-in' : ''}`} ref={ref}>
        <div className="xp-demo-text">
          <ol className="xp-steps">
            {DEMO_STEPS.map((s, i) => (
              <li key={s.t} className={i === step ? 'is-on' : i < step ? 'is-done' : ''}>
                <button type="button" onClick={() => pick(i)}>
                  <span className="xp-step-no">{i < step ? <Check size={15} /> : i + 1}</span>
                  <span><strong>{s.t}</strong><small>{s.d}</small></span>
                </button>
                {i === step && <i className="xp-step-bar" style={{ animationDuration: `${STEP_MS}ms`, animationPlayState: playing && seen ? 'running' : 'paused' }} />}
              </li>
            ))}
          </ol>
          <div className="xp-demo-actions">
            <button type="button" className="xp-play" onClick={() => setPlaying(!playing)} aria-label={playing ? 'Pause demo' : 'Play demo'}>
              {playing ? <Pause size={16} /> : <Play size={16} />} {playing ? 'Pause' : 'Play'}
            </button>
            <button type="button" className="hs-btn" onClick={() => navigate('/enquiry')}>Try it: plan my trip <ArrowRight size={16} /></button>
          </div>
        </div>

        <div className="xp-phone" aria-label={`Demo screen: ${DEMO_STEPS[step].t}`}>
          <div className="xp-phone-notch" />
          <div className="xp-screen" key={step}>
            <div className="xp-app-bar"><span className="xp-app-logo">T</span> TripGalileo <em>Demo</em></div>

            {step === 0 && (
              <div className="xp-s">
                <div className="xp-s-search">Maldives, Bali, Kashmir…</div>
                <div className="xp-s-card is-pop">
                  <img src={demoImg} alt="" />
                  <div><small>{demoPkg?.destinationName} · {demoPkg?.durationNights}N / {demoPkg?.durationDays}D</small><strong>{name}</strong>
                    {demoPkg && demoPkg.startingPrice > 0 && <span>from <b>{formatPrice(demoPkg.startingPrice, demoPkg.currency)}</b></span>}
                  </div>
                </div>
                <div className="xp-s-card is-dim"><img src={img('bali', 400)} alt="" /><div><small>Indonesia</small><strong>Bali</strong></div></div>
                <div className="xp-tap" style={{ top: '38%', left: '62%' }} />
              </div>
            )}

            {step === 1 && (
              <div className="xp-s">
                <h4>Plan your trip</h4>
                <div className="xp-s-field"><small>Going to</small><span className="xp-type" style={{ ['--n' as string]: 8 } as React.CSSProperties}>{demoPkg?.destinationName || 'Maldives'}</span></div>
                <div className="xp-s-field"><small>When</small><span className="xp-type d2" style={{ ['--n' as string]: 10 } as React.CSSProperties}>March 2027</span></div>
                <div className="xp-s-two">
                  <div className="xp-s-field"><small>Adults</small><span className="xp-type d3" style={{ ['--n' as string]: 1 } as React.CSSProperties}>2</span></div>
                  <div className="xp-s-field"><small>Children</small><span className="xp-type d3" style={{ ['--n' as string]: 1 } as React.CSSProperties}>0</span></div>
                </div>
                <div className="xp-s-btn is-press">Send enquiry</div>
              </div>
            )}

            {step === 2 && (
              <div className="xp-s">
                <div className="xp-bubble"><MessageCircle size={14} /> Hi! Your {demoPkg?.destinationName || 'trip'} quote is ready. Tap to view.</div>
                <div className="xp-quote is-pop">
                  <small>Quotation</small>
                  <strong>{name}</strong>
                  <ul>
                    <li><Check size={13} /> Hotel & meals</li>
                    <li><Check size={13} /> Airport transfers</li>
                    <li><Check size={13} /> Day-by-day plan</li>
                  </ul>
                  <div className="xp-quote-btns"><span className="is-ok">Approve</span><span>Ask for changes</span></div>
                </div>
                <div className="xp-tap" style={{ top: '78%', left: '30%' }} />
              </div>
            )}

            {step === 3 && (
              <div className="xp-s">
                <h4>Payment schedule</h4>
                {(payLines.length ? payLines : ['Advance to confirm your booking', 'Balance before travel']).map((l, i) => (
                  <div key={i} className={`xp-pay ${i === 0 ? 'is-paid' : ''}`} style={{ ['--i' as string]: i } as React.CSSProperties}>
                    {i === 0 ? <Check size={15} /> : <CircleDashed size={15} />}
                    <span>{l}</span>
                  </div>
                ))}
                <div className="xp-s-note"><ShieldCheck size={14} /> Receipts for every payment in My Account</div>
              </div>
            )}

            {step === 4 && (
              <div className="xp-s">
                <h4>Your documents</h4>
                {['Hotel vouchers', 'Flight tickets', 'Day-by-day itinerary', 'Payment receipts'].map((d, i) => (
                  <div key={d} className="xp-doc" style={{ ['--i' as string]: i } as React.CSSProperties}><FileText size={15} /><span>{d}</span><Download size={14} /></div>
                ))}
                <div className="xp-s-ready"><Plane size={16} /> All set. Have a great trip!</div>
              </div>
            )}
          </div>
        </div>
      </div>
    </Section>
  );
};

/* ══════════════════════════════════════════════════════════════════════════
   3. Know before you book — the buyer picks a real package and sees exactly
      what it includes, what it doesn't, how payment works and the cancellation rules.
   ══════════════════════════════════════════════════════════════════════════ */
const CLARITY_TABS = [
  ['days', 'Day by day'],
  ['in', "What's included"],
  ['out', 'Not included'],
  ['pay', 'Payment'],
  ['cancel', 'Cancellation']
] as const;
type ClarityTab = typeof CLARITY_TABS[number][0];

export const KnowBeforeYouBook: React.FC<{ packages: HolidayPackage[] }> = ({ packages }) => {
  const { openLead } = useSite();
  const list = useMemo(() => packages.slice(0, 5), [packages]);
  const [ix, setIx] = useState(0);
  const [tab, setTab] = useState<ClarityTab>('days');
  // CRM packages arrive as summaries; load the full plan (days, inclusions, policies) when one is picked.
  const [full, setFull] = useState<Record<string, HolidayPackage>>({});
  const [loading, setLoading] = useState(false);
  const base = list[ix];
  const pkg = base ? full[base.id] || base : undefined;

  useEffect(() => {
    const c = base as CrmPackage | undefined;
    if (!c || full[c.id] || !c.crmId || c.detailLoaded) return;
    let live = true;
    setLoading(true);
    fetchCrmPackageDetail(c)
      .then((d) => {
        if (!live) return;
        updatePackage(d);
        setFull((m) => ({ ...m, [c.id]: d }));
      })
      .catch(() => undefined)
      .finally(() => live && setLoading(false));
    return () => { live = false; };
  }, [base, full]);

  if (!pkg) return null;

  const rows: string[] =
    tab === 'days' ? pkg.dayItinerary.map((d) => (d.location && !d.title.includes(d.location) ? `${d.title} · ${d.location}` : d.title))
    : tab === 'in' ? pkg.inclusions
    : tab === 'out' ? pkg.exclusions
    : tab === 'pay' ? pkg.policies?.payment || []
    : pkg.policies?.cancellation || [];

  return (
    <Section
      tone="sand"
      kicker="No surprises"
      title="Know exactly what you pay for"
      sub="Every trip shows its full plan and rules before you enquire. Pick one and look inside."
      controls={
        <div className="xp-know-pick" role="tablist" aria-label="Choose a package">
          {list.map((p, i) => (
            <button key={p.id} type="button" role="tab" aria-selected={i === ix} className={i === ix ? 'is-on' : ''} onClick={() => setIx(i)}>
              {niceTitle(p.title)}
            </button>
          ))}
        </div>
      }
    >
        <div className="xp-know-body">
          <div className="xp-know-side">
            <div className="xp-know-img"><img src={pkg.imageUrl} alt="" loading="lazy" /><span>{pkg.durationNights}N / {pkg.durationDays}D</span></div>
            <h3>{niceTitle(pkg.title)}</h3>
            <p>{pkg.startingPrice > 0 ? <>From <b>{formatPrice(pkg.startingPrice, pkg.currency)}</b> per person</> : 'Price on request'}</p>
            <div className="xp-know-tabs" role="tablist">
              {CLARITY_TABS.map(([k, l]) => (
                <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'is-on' : ''} onClick={() => setTab(k)}>{l}</button>
              ))}
            </div>
            <div className="xp-know-cta">
              <button type="button" className="hs-btn" onClick={() => openLead({ pkg })}>Enquire about this trip</button>
              <Link to={`/package/${pkg.slug}`} className="vy-link">Full details <ArrowRight size={15} /></Link>
            </div>
          </div>
          <ul className={`xp-know-list is-${tab} ${loading && !rows.length ? 'is-loading' : ''}`} key={`${pkg.id}-${tab}-${rows.length}`}>
            {loading && !rows.length ? [0, 1, 2, 3, 4].map((i) => <li key={i} className="xp-skel" aria-hidden><span /></li>) : rows.length ? rows.map((r, i) => (
              <li key={i} style={{ ['--i' as string]: i } as React.CSSProperties}>
                <span className="xp-know-mark">{tab === 'out' ? <Minus size={14} /> : tab === 'days' ? String(i + 1).padStart(2, '0') : <Check size={14} />}</span>
                <span>{r}</span>
              </li>
            )) : <li><span>Ask us. We'll share this with your quote.</span></li>}
          </ul>
        </div>
    </Section>
  );
};

/* ══════════════════════════════════════════════════════════════════════════
   4. New on TripGalileo — each feature can be tried right away.
   ══════════════════════════════════════════════════════════════════════════ */
export const WhatsNew: React.FC = () => {
  const { client, openSignIn, openAgencyPortal } = useSite();
  const [active, setActive] = useState(0);
  const features = [
    {
      icon: UserRound, t: 'My Account', d: 'Every enquiry, quote and booking in one place.',
      points: ['Approve a quote or ask for changes', 'Download vouchers, tickets and receipts', 'Save traveller and passport details once'],
      cta: client ? 'Open My Account' : 'Sign in with your mobile', go: () => (client ? navigate('/account') : openSignIn())
    },
    {
      icon: Heart, t: 'Wishlist', d: 'Save trips you like and come back to them later.',
      points: ['Tap ♥ on any trip', 'Compare saved trips side by side', 'Enquire when you are ready'],
      cta: 'Open my wishlist', go: () => openTripBoard()
    },
    {
      icon: TrainFront, t: 'Flights, hotels, trains & buses', d: 'Tell us your route and dates, we share the options.',
      points: ['One search box for everything', 'Options and fares shared on WhatsApp', 'Track requests in My Account'],
      cta: 'Start a search', go: () => scrollToId('live-transit-engine')
    },
    {
      icon: Users, t: 'Group departures', d: 'Fixed-date trips with live seat counts.',
      points: ['See exactly how many seats are left', 'Book a seat and travel with a group', 'Price per person shown upfront'],
      cta: 'See departures', go: () => navigate('/group-tours')
    },
    {
      icon: Stamp, t: 'Visa help', d: `Guides for ${VISA_GUIDES.length} countries, and we handle the paperwork.`,
      points: ['Documents checklist', 'Fees and processing time', 'Application support from our team'],
      cta: 'Check a visa', go: () => navigate('/visa')
    },
    {
      icon: Store, t: 'For travel agencies', d: 'Partner agencies can list their packages on TripGalileo.',
      points: ['Sign up and get approved', 'Publish packages after review', 'Get enquiries from our travellers'],
      cta: 'Partner sign-in', go: () => openAgencyPortal()
    }
  ];
  const f = features[active];
  const Icon = f.icon;
  return (
    <Section tone="white" kicker="New on TripGalileo" title="More than a booking site" sub="Useful tools for every traveller. Try any of them now.">
        <Reveal className="xp-new-grid">
          <ul className="xp-new-list">
            {features.map((x, i) => {
              const I = x.icon;
              return (
                <li key={x.t} className={`mo-item ${i === active ? 'is-on' : ''}`} style={{ ['--i' as string]: i } as React.CSSProperties}>
                  <button type="button" onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)} onClick={() => setActive(i)} aria-expanded={i === active}>
                    <I size={20} />
                    <span><strong>{x.t}</strong><small>{x.d}</small></span>
                    <ArrowUpRight size={18} className="xp-new-arrow" />
                  </button>
                  {/* on phones the details open under the item */}
                  {i === active && (
                    <div className="xp-new-inline">
                      <ul>{x.points.map((p) => <li key={p}><Check size={14} /> {p}</li>)}</ul>
                      <button type="button" className="hs-btn" onClick={x.go}>{x.cta} <ArrowRight size={15} /></button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="xp-new-panel" key={active}>
            <span className="xp-new-icon"><Icon size={30} /></span>
            <h3>{f.t}</h3>
            <p>{f.d}</p>
            <ul>{f.points.map((p, i) => <li key={p} style={{ ['--i' as string]: i } as React.CSSProperties}><Check size={16} /> {p}</li>)}</ul>
            <button type="button" className="hs-btn" onClick={f.go}>{f.cta} <ArrowRight size={16} /></button>
          </div>
        </Reveal>
    </Section>
  );
};

/* ══════════════════════════════════════════════════════════════════════════
   5. Questions — from CRM → Website Settings → FAQ (hidden when there are none).
   ══════════════════════════════════════════════════════════════════════════ */
export const Faq: React.FC<{ items?: CrmFaq[] }> = ({ items = [] }) => {
  const [open, setOpen] = useState(0);
  if (!items.length) return null;
  return (
    <Section tone="white" kicker="Questions" title="Good to know before you book" sub={<>Still unsure? <Link to="/enquiry">Send us your question</Link>.</>}>
      <div className="xp-faq">
        <ul>
          {items.slice(0, 8).map((q, i) => (
            <li key={i} className={open === i ? 'is-open' : ''}>
              <button type="button" onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i}>
                <span>{q.q}</span>{open === i ? <Minus size={18} /> : <Plus size={18} />}
              </button>
              <div className="xp-faq-a"><div><p>{q.a}</p></div></div>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
};
