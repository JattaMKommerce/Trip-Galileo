import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight, Inbox, Sparkles, BarChart3, Smartphone, MessageCircle, ShieldCheck, Plane,
  Users, Check, Bell, CalendarCheck, Globe2, Play
} from 'lucide-react';
import { Link, navigate, usePageTitle } from '../router';
import { ALL_PACKAGES, destinationsWithPackages } from '../data/catalog';
import { partnerApi } from '../services/crm';
import { useSiteContent } from '../services/siteContent';
import { useInView, CountUp } from '../components/voyage/motion';
import { niceTitle } from '../components/voyage/travelMeta';
import { ProductDemo } from '../components/biz/ProductDemo';
import { BookDemo, DemoPrefill } from '../components/biz/BookDemo';
import { StepsLine } from '../components/biz/Explainers';
import { IntroVideo } from '../components/biz/IntroVideo';
import { InteractiveDemos } from '../components/biz/InteractiveDemos';
import { BizNav } from '../components/biz/BizNav';
import { IS_APP } from '../services/apiBase';
import { useSite } from '../context/SiteContext';
import { HeroShowcase } from '../components/biz/HeroShowcase';
import '../styles/biz-globe.css';
import { WordRotator, useParallax, Tilt, SkyRoute, JourneyScroll, JourneyList, AiPlayground } from '../components/biz/Playful';

// the live Earth (three.js) opens the page, like a film on a big screen; its code loads separately
const BizGlobe = lazy(() => import('../components/biz/BizGlobe'));
const screenWaiting = <section className="bgw is-waiting" aria-hidden><div className="bgw-panel"><div className="bgw-stars" /></div></section>;

export const BrandMark: React.FC<{ size?: number }> = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" fill="#fff" aria-hidden>
    <path d="M20 17.205L13.6095 13.6996C12.4133 12.9782 11.6823 11.6852 11.6823 10.2906L11.6823 9.70778C11.6823 8.31409 12.4124 7.02172 13.6074 6.30002C15.3397 5.25382 20 2.82159 20 2.82159L20 7.68382L16.3212 9.34147C16.0543 9.46172 15.8827 9.72688 15.8827 10.0191C15.8828 10.3084 16.051 10.5714 16.314 10.6933L20 12.4016L20 17.205Z" />
    <path d="M0 17.205L6.39049 13.6996C7.5867 12.9782 8.31769 11.6852 8.31769 10.2906L8.31769 9.70778C8.31769 8.31409 7.5876 7.02172 6.3926 6.30002C4.66027 5.25382 0 2.82159 0 2.82159L0 7.68382L3.67879 9.34147C3.94569 9.46172 4.11726 9.72688 4.11726 10.0191C4.11724 10.3084 3.94899 10.5714 3.68602 10.6933L0 12.4016L0 17.205Z" />
    <path d="M17.1936 0L13.6802 6.37594C12.9571 7.56942 11.6612 8.29875 10.2634 8.29876H9.67924C8.28237 8.29875 6.98705 7.57032 6.26371 6.37805C5.21512 4.64966 2.77734 0 2.77734 0H7.65067L9.31209 3.67042C9.43262 3.9367 9.69839 4.10788 9.99123 4.10788C10.2812 4.10787 10.5448 3.94 10.667 3.67763L12.3792 0H17.1936Z" />
    <path d="M2.75172 20L6.26513 13.6241C6.98819 12.4306 8.28413 11.7012 9.68189 11.7012L10.2661 11.7012C11.6629 11.7012 12.9583 12.4297 13.6816 13.622C14.7302 15.3503 17.168 20 17.168 20L12.2946 20L10.6332 16.3296C10.5127 16.0633 10.2469 15.8921 9.95408 15.8921C9.66412 15.8921 9.4005 16.06 9.27835 16.3224L7.56607 20L2.75172 20Z" />
  </svg>
);

/** Scroll-in wrapper for landing blocks. */
const In: React.FC<{ className?: string; children: React.ReactNode; id?: string }> = ({ className = '', children, id }) => {
  const [ref, seen] = useInView<HTMLDivElement>(0.15);
  return <div ref={ref} id={id} className={`bz-in ${seen ? 'is-in' : ''} ${className}`}>{children}</div>;
};

const Head: React.FC<{ kicker: string; title: React.ReactNode; sub?: string }> = ({ kicker, title, sub }) => (
  <In className="bz-head">
    <span className="bz-kicker">{kicker}</span>
    <h2>{title}</h2>
    {sub && <p>{sub}</p>}
  </In>
);

const WHY = [
  { icon: MessageCircle, t: 'WhatsApp-first', d: 'Chats, quotes and receipts where your customers already are.' },
  { icon: Sparkles, t: 'AI built in', d: 'Itineraries and replies drafted for you, ready to edit.' },
  { icon: ShieldCheck, t: 'Your team, your rules', d: 'Roles and permissions for sales, operations and accounts.' },
  { icon: Smartphone, t: 'Web and mobile', d: 'Work from any browser today. A staff mobile app is coming soon.' }
];

export const BusinessLanding: React.FC = () => {
  const content = useSiteContent();
  const { openAgencyPortal } = useSite();
  usePageTitle('TripGalileo for Business | Travel marketplace, CRM & AI for travel companies', 'List holiday packages on the TripGalileo marketplace and run your travel business with our CRM and AI itineraries.');

  const [demo, setDemo] = useState(false);
  const [demoPrefill, setDemoPrefill] = useState<DemoPrefill | null>(null);
  useEffect(() => {
    const on = (e: Event) => { setDemoPrefill(((e as CustomEvent).detail || null) as DemoPrefill | null); setDemo(true); };
    window.addEventListener('tg:hannah-demo', on);
    return () => window.removeEventListener('tg:hannah-demo', on);
  }, []);
  const [partners, setPartners] = useState(0);

  useEffect(() => {
    partnerApi.listAgencies().then((r) => setPartners((r.agencies || []).length)).catch(() => undefined);
  }, []);

  const stats = useMemo(
    () => [
      { n: ALL_PACKAGES.length, l: 'Packages live' },
      { n: destinationsWithPackages('domestic').length + destinationsWithPackages('international').length, l: 'Destinations' },
      { n: partners >= 5 ? partners : 0, l: 'Partner agencies' }
    ].filter((s) => s.n > 0),
    [partners]
  );
  const [statRef, statSeen] = useInView<HTMLDivElement>(0.4);

  const preview = useMemo(() => ALL_PACKAGES.slice(0, 8), []);
  const heroRef = useParallax<HTMLElement>();
  const [mobile, setMobile] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 860px)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 860px)');
    const on = () => setMobile(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  const go = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const getStarted = () => navigate('/explore');

  return (
    <div className="bz">
      <div className="bz-glow" aria-hidden><i /><i /><i /></div>

      {/* ── Header ── */}
      {/* in the app, the app's own top bar is the header */}
      {!IS_APP && <BizNav onBookDemo={() => setDemo(true)} onProduct={() => go('product')} />}

      {/* ── A thin red strip under the menu: sign up ── */}
      {!IS_APP && (
        <div className="bgw-strip" role="note">
          <div className="bgw-strip-in">
            <span className="is-long"><b>Free for travel agencies:</b> list your packages and start getting bookings from travellers worldwide.</span>
            <span className="is-short"><b>Agencies:</b> list your packages free</span>
            <button type="button" onClick={() => openAgencyPortal('signup')}>Sign up free <ArrowRight size={14} /></button>
          </div>
        </div>
      )}

      {/* ── The live Earth, on the big screen: where partners' packages are sold ── */}
      <Suspense fallback={screenWaiting}><BizGlobe /></Suspense>

      {/* ── Hero ── */}
      <section className="bz-hero" ref={heroRef}>
        <SkyRoute />
        <div className="bz-wrap bz-hero-grid">
          <In className="bz-hero-text">
            <span className="bz-pill"><Sparkles size={14} /> For travel agencies, tour operators & DMCs</span>
            <h1>
              Sell more <WordRotator words={['holidays', 'honeymoons', 'tours', 'getaways']} /><br />
              <em>Run your business</em><br />in one place.
            </h1>
            <p>Put your packages on the TripGalileo marketplace, handle every enquiry in one CRM, and plan trips faster with AI.</p>
            <div className="bz-hero-cta">
              <button type="button" className="bz-btn is-primary is-lg" onClick={getStarted}>Get started <ArrowRight size={18} /></button>
              <button type="button" className="bz-btn is-glass is-lg" onClick={() => setDemo(true)}><CalendarCheck size={18} /> Book a demo</button>
            </div>
            <ul className="bz-ticks">
              <li><Check size={15} /> AI built in</li>
              <li><Check size={15} /> WhatsApp-ready</li>
              <li><Check size={15} /> Mobile app coming soon</li>
            </ul>
          </In>
          <In className="bz-hero-demo">
            {content.settings.demo_video_url || content.settings.product_video_url
              ? <ProductDemo videoUrl={content.settings.demo_video_url || content.settings.product_video_url} />
              : <HeroShowcase />}
          </In>
        </div>
        <div className="bz-wrap">
          <div className="bz-yellow-agent">
            <div className="bz-yellow-bubble">
              Hi, I&apos;m Hannah, TripGalileo&apos;s AI guide. I&apos;ll walk you through TripGalileo in a short presentation.
            </div>
            <button type="button" className="bz-yellow-bar" onClick={() => navigate('/hannah')}>
              <span className="bz-yellow-thumb">
                <video src="/hannah-ai/video/idle.mp4" poster="/hannah-ai/video/profile.jpg" autoPlay loop muted playsInline />
              </span>
              <span className="bz-yellow-input">Watch Hannah&apos;s guided tour</span>
              <span className="bz-yellow-mic" aria-hidden="true"><Play size={18} /></span>
            </button>
            <p className="bz-yellow-note">
              Have a question? <button type="button" onClick={() => window.dispatchEvent(new CustomEvent('tg:open-chat', { detail: {} }))}>Ask Lexi</button>, our chat assistant.
            </p>
          </div>
        </div>

        {stats.length > 0 && (
          <div className="bz-wrap">
            <div ref={statRef} className="bz-stats">
              {stats.map((s) => (
                <div key={s.l}><b><CountUp to={s.n} start={statSeen} /></b><span>{s.l}</span></div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* ── 20-second brand film ── */}
      <section className="bz-sec bz-video" id="video">
        <div className="bz-wrap">
          <Head kicker="Watch" title={<>TripGalileo <em>in 20 seconds</em></>} sub="Marketplace, CRM, AI, quotes and payments, connected in one place." />
          <In>
            <IntroVideo
              src={content.settings.brand_video_url || '/videos/tripgalileo-intro.mp4'}
              poster="/videos/tripgalileo-intro-poster.jpg"
              onBookDemo={() => setDemo(true)}
              onGetStarted={getStarted}
            />
          </In>
        </div>
      </section>

      {/* ── Product journey (scroll-driven) ── */}
      <section className="bz-sec bz-journey" id="product">
        {mobile ? (
          <div className="bz-wrap">
            <Head kicker="What we offer" title={<>Follow one booking <em>through TripGalileo</em></>} sub="Tap a stop to see what happens there." />
            <JourneyList />
          </div>
        ) : (
          <JourneyScroll head={<Head kicker="What we offer" title={<>Follow one booking <em>through TripGalileo</em></>} sub="Scroll, and watch it travel from first click to final report." />} />
        )}
      </section>

      {/* ── On-demand Interactive Demos ── */}
      <section className="bz-sec bz-demos" id="demos">
        <div className="bz-wrap">
          <InteractiveDemos
            onBookDemo={() => setDemo(true)}
            head={<Head kicker="On-demand Interactive Demos" title={<>Experience our <em>Agentic AI platform</em></>} sub="Scroll to see each part of the product. Click a screen to try it." />}
          />
        </div>
      </section>

      {/* ── AI playground ── */}
      <section className="bz-sec" id="ai">
        <div className="bz-wrap">
          <Head kicker="TripGalileo AI" title={<>Go on, <em>give it a try</em></>} sub="Pick a place and who’s travelling. Watch a draft itinerary build itself." />
          <AiPlayground />
          <In className="bz-ai-notes">
            <div><Sparkles size={18} /><span><b>AI itinerary builder</b>Day-by-day plans with hotels and photos, ready to edit.</span></div>
            <div><MessageCircle size={18} /><span><b>AI on WhatsApp</b>Instant first replies to new enquiries.</span></div>
            <div><Globe2 size={18} /><span><b>Real places</b>Hotel options and photos from live place data.</span></div>
          </In>
        </div>
      </section>

      {/* ── How to start ── */}
      <section className="bz-sec" id="how">
        <div className="bz-wrap">
          <Head kicker="How to start" title={<>Three steps <em>to go live</em></>} />
          <StepsLine />
          <div className="bz-why">
            {WHY.map((w) => {
              const I = w.icon;
              return (
                <In key={w.t} className="bz-why-item">
                  <I size={20} />
                  <div><h4>{w.t}</h4><p>{w.d}</p></div>
                </In>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── App ── */}
      <section className="bz-sec" id="app">
        <div className="bz-wrap bz-split is-rev">
          <In className="bz-phone-wrap">
            <Tilt className="bz-phone-tilt" max={14}>
              <div className="bz-phone">
                <div className="bz-phone-notch" />
                <div className="bz-phone-screen">
                  <div className="bz-app-top"><BrandMark size={16} /> <b>TripGalileo</b><Bell size={15} /></div>
                  <small className="bz-app-hi">Good morning 👋</small>
                  <div className="bz-app-kpis">
                    <div><small>New leads</small><b>12</b></div>
                    <div><small>Follow-ups</small><b>7</b></div>
                  </div>
                  {['Call Riya · Bali quote', 'Send Kashmir itinerary', 'Collect advance · Dubai'].map((t, i) => (
                    <div key={t} className="bz-app-task" style={{ ['--i' as string]: i } as React.CSSProperties}><span /> {t}</div>
                  ))}
                  <div className="bz-app-bar"><Inbox size={16} /><Users size={16} /><CalendarCheck size={16} /><BarChart3 size={16} /></div>
                </div>
              </div>
              <span className="bz-phone-ping">+1 new lead</span>
            </Tilt>
          </In>
          <div>
            <Head kicker="Mobile app · coming soon" title={<>Your CRM, <em>in your pocket</em></>} />
            <In className="bz-list">
              <div><Smartphone size={18} /><span><b>For your whole team</b>Leads, follow-ups and bookings on the go.</span></div>
              <div><Bell size={18} /><span><b>Today at a glance</b>New enquiries and tasks the moment you open the app.</span></div>
              <div><BarChart3 size={18} /><span><b>Owner view</b>Bookings and collections wherever you are.</span></div>
            </In>
            <In><button type="button" className="bz-btn is-glass" onClick={() => setDemo(true)}>Get early access <ArrowRight size={16} /></button></In>
          </div>
        </div>
      </section>

      {/* ── Marketplace preview ── */}
      {preview.length > 0 && (
        <section className="bz-sec" id="marketplace">
          <div className="bz-wrap">
            <Head kicker="The marketplace" title={<>Where travellers <em>discover trips</em></>} sub="A look at what’s live right now." />
          </div>
          <div className="bz-marquee" aria-label="Packages on the marketplace">
            <div className="bz-marquee-track">
              {[...preview, ...preview].map((p, i) => (
                <Tilt key={`${p.id}-${i}`} className="bz-tile-tilt" max={12}>
                  <Link to={`/package/${p.slug}`} className="bz-tile" tabIndex={i >= preview.length ? -1 : 0}>
                    <img src={p.imageUrl} alt="" loading="lazy" />
                    <span><b>{niceTitle(p.title)}</b><small>{p.durationNights}N / {p.durationDays}D</small></span>
                  </Link>
                </Tilt>
              ))}
            </div>
          </div>
          <div className="bz-wrap bz-center">
            <button type="button" className="bz-btn is-primary is-lg" onClick={getStarted}>Open the marketplace <ArrowRight size={18} /></button>
          </div>
        </section>
      )}

      {/* ── Final CTA ── */}
      <section className="bz-sec bz-last">
        <div className="bz-wrap">
          <In className="bz-cta">
            <span className="bz-cta-orbit" aria-hidden><i><Plane size={18} /></i><b><Globe2 size={44} strokeWidth={1.4} /></b></span>
            <h2>Let’s see what TripGalileo <em>can do for you</em></h2>
            <p>Book a live demo with your own packages, or jump straight into the marketplace.</p>
            <div className="bz-hero-cta">
              <button type="button" className="bz-btn is-primary is-lg" onClick={() => setDemo(true)}><CalendarCheck size={18} /> Book a demo</button>
              <button type="button" className="bz-btn is-glass is-lg" onClick={getStarted}>Get started <ArrowRight size={18} /></button>
            </div>
          </In>
        </div>
      </section>

      <BookDemo open={demo} onClose={() => setDemo(false)} prefill={demoPrefill} />
    </div>
  );
};
