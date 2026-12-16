import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, BadgeCheck, Check, Globe2, Map as MapIcon, MapPin, Moon, Plane, Sun, Sunrise } from 'lucide-react';
import { airportForCountry } from '../../services/nearMe';
import { useSite } from '../../context/SiteContext';
import { Link } from '../../router';
import { ALL_PACKAGES } from '../../data/catalog';
import type { HolidayPackage } from '../../types/travel';
import { niceTitle } from '../voyage/travelMeta';
import { GlobeScene, HOME, Pin } from '../explore/globe/GlobeScene';
import { CITY, PIN_AT, Place, displayName, placesFrom } from '../explore/globe/places';
import { daylight, distanceKm, subsolar } from '../explore/globe/sun';

/**
 * The B2B landing opens on the live Earth (the same satellite globe as /explore), shown in daylight
 * on a light "big screen". The globe never stops turning: whichever country with live packages
 * comes round to the front lights up, a flight is drawn to it from New Delhi, and the traveller's
 * phone beside it books that trip (a labelled sample flow) until the flight ticket slides out.
 * Small square travel photos sit around it (never on the globe) and a plane crosses the sky.
 * Tap the globe and it unfolds into the world map.
 */

const DWELL_MS = 6400;                       // each country stays lit at least this long
const FLOW_MS = [700, 1500, 2300, 3100];     // the phone's booking steps, after a country lights up
const FLOW = ['Enquiry sent', 'AI itinerary ready', 'Quote on WhatsApp', 'Booked · tickets ready'];

/** the world's great places, nature only (each photo checked by eye to show the place named) */
const WONDERS = [
  { id: '1490806843957-31f4c9a91c65', name: 'Mount Fuji', where: 'Japan' },
  { id: '1503614472-8c93d56e92ce', name: 'Moraine Lake', where: 'Canada' },
  { id: '1528127269322-539801943592', name: 'Ha Long Bay', where: 'Vietnam' },
  { id: '1589394815804-964ed0be2eb5', name: 'Phi Phi Islands', where: 'Thailand' },
  { id: '1504829857797-ddff29c27927', name: 'Vestrahorn', where: 'Iceland' },
  { id: '1476514525535-07fb3b4ae5f1', name: 'Lago di Braies', where: 'Italy' },
  { id: '1506744038136-46273834b3fb', name: 'Yosemite', where: 'USA' },
  { id: '1586500036706-41963de24d8b', name: 'Andaman Islands', where: 'India' },
  { id: '1516426122078-c23e76319801', name: 'Safari plains', where: 'Kenya' },
  { id: '1602216056096-3b40cc0c9944', name: 'Kerala backwaters', where: 'India' },
  { id: '1544735716-392fe2489ffa', name: 'The Himalayas', where: 'Nepal' },
  { id: '1509316785289-025f5b846b35', name: 'Monument Valley', where: 'USA' }
];
const SNAPS = 3;              // photo cards in the row
const SNAP_MS = 2600;         // one card swipes to its next place this often, in turn
const wonderPhoto = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=320&h=320&q=72`;
const wonderAt = (card: number, step: number) => WONDERS[(step * SNAPS + card) % WONDERS.length];

const pad = (n: number) => String(n).padStart(2, '0');
const utcClock = (d: Date) => `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
const timeIn = (d: Date, tz: string) => d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: tz });
/** signed degrees from a to b, -180..180 */
const lonGap = (a: number, b: number) => ((b - a + 540) % 360) - 180;

function useWidth() {
  const [w, setW] = useState(() => window.innerWidth);
  useEffect(() => {
    const on = () => setW(window.innerWidth);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return w;
}

function useClock(ms: number) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), ms); return () => clearInterval(t); }, [ms]);
  return now;
}

/* ── decor pieces (drawn, no images) ── */
const Cloud: React.FC<{ className: string }> = ({ className }) => (
  <svg className={className} viewBox="0 0 120 52"><path d="M22 50h78a20 20 0 0 0 1-40 26 26 0 0 0-48-4 18 18 0 0 0-27 14A15 15 0 0 0 22 50z" /></svg>
);
const Balloon: React.FC<{ id: string; className: string }> = ({ id, className }) => (
  <svg className={className} viewBox="0 0 60 92">
    <defs><clipPath id={id}><path d="M30 2C14 2 3 14 3 29c0 16 15 30 22 39h10c7-9 22-23 22-39C57 14 46 2 30 2z" /></clipPath></defs>
    <g clipPath={`url(#${id})`}>
      <rect x="0" y="0" width="60" height="70" fill="#C2185B" />
      <rect x="12" y="0" width="12" height="70" fill="#F2B93B" />
      <rect x="36" y="0" width="12" height="70" fill="#6A3FD0" />
      <ellipse cx="22" cy="20" rx="7" ry="12" fill="#fff" opacity="0.25" />
    </g>
    <path d="M25 68l2 12M35 68l-2 12" stroke="#4A2FA8" strokeWidth="1.4" />
    <rect x="25" y="80" width="10" height="9" rx="2" fill="#8A5A2B" />
  </svg>
);
const Stamp: React.FC<{ className: string; top: string; mid: string; low: string }> = ({ className, top, mid, low }) => (
  <svg className={className} viewBox="0 0 120 120">
    <circle cx="60" cy="60" r="56" fill="none" strokeWidth="3" />
    <circle cx="60" cy="60" r="47" fill="none" strokeWidth="1.2" strokeDasharray="3 4" />
    <text x="60" y="36" textAnchor="middle" fontSize="10" fontWeight="800" letterSpacing="2">{top}</text>
    <text x="60" y="68" textAnchor="middle" fontSize="22" fontWeight="900" letterSpacing="1">{mid}</text>
    <text x="60" y="90" textAnchor="middle" fontSize="9" fontWeight="800" letterSpacing="2">{low}</text>
    <path d="M24 76h72M24 46h72" strokeWidth="1.2" />
  </svg>
);
const Compass: React.FC<{ className: string }> = ({ className }) => (
  <svg className={className} viewBox="0 0 200 200">
    <circle cx="100" cy="100" r="92" fill="none" strokeWidth="1.5" />
    <circle cx="100" cy="100" r="74" fill="none" strokeWidth="1" strokeDasharray="2 6" />
    <path d="M100 14l12 74 74 12-74 12-12 74-12-74-74-12 74-12z" />
    <path d="M100 52l6 42 42 6-42 6-6 42-6-42-42-6 42-6z" transform="rotate(45 100 100)" opacity="0.6" />
  </svg>
);

/** barcode bars for the sample ticket's stub (a pattern, not a real code) */
const Bars: React.FC<{ seed: string }> = ({ seed }) => {
  const bars = useMemo(() => {
    let h = 2166136261;
    for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    return Array.from({ length: 22 }, () => { h = Math.imul(h ^ (h >>> 13), 1274126177); return 1 + ((h >>> 4) % 3); });
  }, [seed]);
  return <span className="bgw-bars" aria-hidden>{bars.map((w, i) => <i key={i} style={{ height: w }} />)}</span>;
};

export const BizGlobe: React.FC = () => {
  const { catalogStatus, openAgencyPortal } = useSite();
  const stage = useRef<HTMLDivElement>(null);
  const pinLayer = useRef<HTMLDivElement>(null);
  const scene = useRef<GlobeScene | null>(null);
  const pinEls = useRef(new Map<string, HTMLElement>());
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [mode, setMode] = useState<'globe' | 'map'>('globe');
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const [picked, setPicked] = useState<string | null>(null);
  const [flow, setFlow] = useState(0);
  const section = useRef<HTMLElement>(null);
  const [shown, setShown] = useState(false);
  const [settled, setSettled] = useState(false);
  useEffect(() => { if (!shown) return; const t = setTimeout(() => setSettled(true), 1700); return () => clearTimeout(t); }, [shown]);
  // the screen rises into place, then leans back a little as the visitor scrolls on (like a cinema screen)
  useEffect(() => {
    const t = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const el = section.current;
        if (!el) return;
        const p = Math.min(1, Math.max(0, window.scrollY / Math.max(1, el.offsetHeight)));
        el.style.setProperty('--away', p.toFixed(3));
      });
    };
    window.addEventListener('scroll', on, { passive: true });
    on();
    return () => { cancelAnimationFrame(t); cancelAnimationFrame(raf); window.removeEventListener('scroll', on); };
  }, []);
  const width = useWidth();
  const wide = width >= 1000;
  const now = useClock(20000);
  const reduced = useMemo(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false, []);

  // the CRM's packages replace the built-in ones once they arrive (catalogStatus changes then)
  const places = useMemo(() => placesFrom(ALL_PACKAGES), [catalogStatus]);
  const tourCountries = useMemo(() => new Set(places.map((p) => p.country)), [places]);
  // the flights leave from New Delhi, so the tour lights every country but India
  const stops = useMemo(() => places.filter((p) => p.country !== 'India'), [places]);
  const totalTours = useMemo(() => ALL_PACKAGES.length, [catalogStatus]);

  const spotOf = useCallback((country: string) => {
    const pin = PIN_AT[country];
    if (pin) return { lat: pin[0], lon: pin[1] };
    const c = CITY[country];
    if (c) return { lat: c.lat, lon: c.lon };
    return scene.current?.centerOf(country) || null;
  }, []);

  /** on the globe a country only lights up (the globe keeps turning); on the map it is zoomed to */
  const show = useCallback((country: string | null) => {
    setPicked(country);
    const at = country ? spotOf(country) || undefined : undefined;
    if (modeRef.current === 'map' || reduced) scene.current?.select(country, at);
    else scene.current?.highlight(country, at);
  }, [spotOf, reduced]);
  const showRef = useRef(show);
  showRef.current = show;

  // the globe
  useEffect(() => {
    if (!stage.current) return;
    let s: GlobeScene;
    try {
      s = new GlobeScene(stage.current, {
        tourCountries,
        reducedMotion: reduced,
        touchAction: 'pan-y',
        maxPixelRatio: 1.5,
        onPick: (c) => showRef.current(c),
        onMode: (m) => { setMode(m); if (m === 'map') { setPicked(null); scene.current?.select(null); } },
        onReady: () => setReady(true)
      });
    } catch {
      setFailed(true);
      return;
    }
    // the landing shows the whole Earth in daylight (no night side), so the page stays bright
    s.setLayers({ night: false });
    s.spinRate = 0.11;
    scene.current = s;
    return () => { s.dispose(); scene.current = null; };
  }, []);

  useEffect(() => { scene.current?.setTourCountries(tourCountries); }, [tourCountries]);

  // a gold dot on every country with tours; the lit one carries its name
  useEffect(() => {
    const layer = pinLayer.current;
    if (!layer || !scene.current) return;
    layer.textContent = '';
    pinEls.current.clear();
    const pins: Pin[] = places.map((p) => {
      const el = document.createElement('span');
      el.className = 'bgw-pin';
      el.innerHTML = '<i></i><b></b>';
      el.querySelector('b')!.textContent = displayName(p.country);
      layer.appendChild(el);
      pinEls.current.set(p.country, el);
      return { el, country: p.country, lat: p.lat, lon: p.lon, weight: p.tours.length };
    });
    scene.current.setPins(pins);
  }, [places, failed]);
  useEffect(() => {
    pinEls.current.forEach((el, c) => el.classList.toggle('is-on', c === picked));
  }, [picked, places]);

  // one layout grid: words | phone with its ticket | globe. The words, the phone and the globe share a top line,
  // and the photos under the words share a bottom line with the ticket. On phones the globe has its own box.
  useEffect(() => {
    const s = scene.current;
    const panelEl = section.current?.querySelector<HTMLElement>('.bgw-panel');
    if (!s || !panelEl) return;
    const W = panelEl.clientWidth, H = panelEl.clientHeight;
    const top = Math.round(H * 0.09), bottom = Math.round(H * 0.08);
    // the phone (508) + gap (16) + ticket (~116) fill the height between the lines; a little smaller on narrower screens
    const k = Math.max(0.66, Math.min(W >= 1240 ? 1 : 0.8, (H - top - bottom) / 640));
    panelEl.style.setProperty('--dev-s', k.toFixed(3));
    panelEl.style.setProperty('--line-top', `${top}px`);
    panelEl.style.setProperty('--line-bottom', `${bottom}px`);
    if (mode === 'map') s.setInsets({ left: 0, right: 0, top: 10, bottom: 10 });
    else if (wide) s.setInsets({ left: Math.round(W * 0.355 + 252 * k + 40), right: Math.round(W * 0.03), top, bottom });
    else s.setInsets({ left: 0, right: 0, top: 6, bottom: 6 });
  }, [wide, width, mode, ready]);

  // the turning globe lights the country with tours that is coming round to the front;
  // it turns gently past countries with tours and quicker over the open sea
  useEffect(() => {
    if (!ready || failed || mode !== 'globe' || !stops.length) return;
    if (reduced) {
      let i = 0;
      showRef.current(stops[0].country);
      const t = setInterval(() => { i = (i + 1) % stops.length; showRef.current(stops[i].country); }, DWELL_MS + 800);
      return () => clearInterval(t);
    }
    let lastAt = 0;
    const recent: string[] = [];
    const t = setInterval(() => {
      const s = scene.current;
      if (!s || s.viewMode !== 'globe') return;
      const front = s.frontLon();
      const busy = stops.some((p) => Math.abs(lonGap(front, p.lon)) < 38);
      const target = busy ? 0.09 : 0.34;
      s.spinRate += (target - s.spinRate) * 0.12;
      if (performance.now() - lastAt < DWELL_MS) return;
      // the globe turns west to east under the viewer, so the next place in view is a little west of the front
      let best: Place | null = null, score = 99;
      for (const p of stops) {
        if (recent.includes(p.country)) continue;
        const g = lonGap(front, p.lon);
        if (g < -32 || g > 10) continue;
        const sc = Math.abs(g + 8) + Math.abs(p.lat - 25) * 0.15;
        if (sc < score) { score = sc; best = p; }
      }
      if (!best) return;
      lastAt = performance.now();
      recent.push(best.country);
      if (recent.length > Math.min(6, stops.length - 1)) recent.shift();
      showRef.current(best.country);
    }, 160);
    return () => clearInterval(t);
  }, [ready, failed, mode, stops, reduced]);

  // the phone books the lit trip, step by step
  useEffect(() => {
    setFlow(0);
    if (!picked || mode !== 'globe') return;
    const ts = FLOW_MS.map((ms, i) => setTimeout(() => setFlow(i + 1), ms));
    return () => ts.forEach(clearTimeout);
  }, [picked, mode]);

  const toMap = () => { show(null); scene.current?.toMap(); };
  const toGlobe = () => { scene.current?.toGlobe(); setPicked(null); };

  /* ── what it says ── */

  const sun = subsolar(now);
  const sunOver = useMemo(() => {
    const c = scene.current?.countryAtPoint(sun.lat, sun.lon);
    return c ? displayName(c) : null;
  }, [sun.lat.toFixed(1), sun.lon.toFixed(1), ready]);

  const place: Place | null = picked ? places.find((p) => p.country === picked) || null : null;
  const at = picked ? spotOf(picked) : null;
  const city = picked ? CITY[picked] : undefined;
  const light = at ? daylight(now, at.lat, at.lon) : null;
  const km = at && picked !== 'India' ? Math.round(distanceKm(HOME, at) / 10) * 10 : 0;
  const LightIcon = light === 'day' ? Sun : light === 'twilight' ? Sunrise : Moon;
  // two of the place's tours: no repeats, and none that is plainly about somewhere else
  const shownTours = useMemo(() => {
    if (!place) return [] as HolidayPackage[];
    const elsewhere = places.filter((p) => p.country !== place.country)
      .flatMap((p) => [displayName(p.country), CITY[p.country]?.city].filter(Boolean) as string[])
      .map((n) => n.toLowerCase());
    const seen = new Set<string>();
    return place.tours.filter((t) => {
      const name = niceTitle(t.title).toLowerCase();
      if (seen.has(name)) return false;
      seen.add(name);
      return !elsewhere.some((n) => name.includes(n));
    }).slice(0, 2);
  }, [place, places]);
  const lead = shownTours[0] || place?.tours[0] || null;

  /* the traveller's phone, booking the lit trip (sample flow) */
  const phone = (
    <div className={`bgw-phone${lead ? '' : ' is-empty'}`} aria-hidden={!lead}>
      <div className="bgw-phone-screen">
        <div className="bgw-phone-bar"><b>9:41</b><span className="bgw-phone-island" /><em>Sample</em></div>
        {lead && picked ? (
          <div className="bgw-phone-trip" key={picked}>
            <div className="bgw-phone-photo">
              <img src={lead.imageUrl} alt="" />
              <span className="bgw-phone-chip">{lead.durationNights}N / {lead.durationDays}D</span>
              <div className="bgw-phone-place"><small>Flying to</small><b>{displayName(picked)}</b></div>
            </div>
            <Link to={`/package/${lead.slug}`} className="bgw-phone-title">{niceTitle(lead.title)}</Link>
            <p className="bgw-phone-sub">
              <span><Plane size={11} /> {km ? `${km.toLocaleString('en-IN')} km from Delhi` : 'From New Delhi'}</span>
              {city && <span><LightIcon size={11} /> {timeIn(now, city.tz)}</span>}
            </p>
            <ol className="bgw-flow">
              {FLOW.map((f, i) => <li key={f} className={flow > i ? 'is-done' : flow === i ? 'is-now' : ''}><i>{flow > i && <Check size={10} strokeWidth={3} />}</i>{f}</li>)}
            </ol>
            <span className={`bgw-phone-btn${flow >= 4 ? ' is-on' : ''}`}>{flow >= 4 ? <><BadgeCheck size={14} /> Tickets ready</> : 'Booking…'}</span>
          </div>
        ) : (
          <div className="bgw-phone-wait"><Globe2 size={26} /><span>Finding your next trip…</span></div>
        )}
      </div>
    </div>
  );

  const toCode = picked ? (airportForCountry(picked, city?.city)?.code || (city?.city || displayName(picked)).slice(0, 3).toUpperCase()) : '';
  const ticket = lead && picked ? (
    <div className={`bgw-ticket${flow >= 4 ? ' is-out' : ''}`} key={`t-${picked}`} aria-hidden>
      <div className="bgw-ticket-main">
        <small><Plane size={11} /> Boarding pass · <em>sample</em></small>
        <div className="bgw-ticket-route">
          <b>DEL</b>
          <span className="bgw-ticket-line"><Plane size={13} /></span>
          <b>{toCode}</b>
        </div>
        <div className="bgw-ticket-cities"><span>New Delhi</span><span>{city?.city || displayName(picked)}</span></div>
        <div className="bgw-ticket-meta"><span><i>Seat</i>12A</span><span><i>Gate</i>4</span><span><i>Trip</i>{lead.durationNights}N</span></div>
      </div>
      <div className="bgw-ticket-stub"><Bars seed={lead.slug} /><span>TG</span></div>
    </div>
  ) : null;

  /* photo cards: each swipes to the next great place in turn, so one is always moving */
  const [snapSteps, setSnapSteps] = useState<number[]>(() => Array(SNAPS).fill(0));
  useEffect(() => {
    WONDERS.forEach((w) => { const im = new Image(); im.src = wonderPhoto(w.id); });
    if (reduced) return;
    let turn = 0;
    const t = window.setInterval(() => {
      if (document.hidden) return;
      const card = turn++ % SNAPS;
      setSnapSteps((st) => st.map((n, c) => (c === card ? n + 1 : n)));
    }, SNAP_MS);
    return () => window.clearInterval(t);
  }, [reduced]);
  const snaps = (
    <div className="bgw-snaps">
      {snapSteps.map((step, c) => {
        const cur = wonderAt(c, step);
        const before = step > 0 ? wonderAt(c, step - 1) : null;
        return (
          <figure className="bgw-snap" key={c} style={{ ['--i' as string]: c } as React.CSSProperties}>
            <div className="bgw-snap-card">
              <div className="bgw-snap-photo">
                {before && <img key={`o${step}`} className="is-out" src={wonderPhoto(before.id)} alt="" />}
                <img key={`i${step}`} className={step > 0 ? 'is-in' : ''} src={wonderPhoto(cur.id)} alt={`${cur.name}, ${cur.where}`} />
              </div>
              <figcaption key={`c${step}`}><b>{cur.name}</b><span><MapPin size={10} /> {cur.where}</span></figcaption>
            </div>
          </figure>
        );
      })}
    </div>
  );

  /* on the map: the place you tapped */
  const card = mode === 'map' ? (picked ? (
    <div className="bgw-card" key={picked}>
      {lead && <img src={lead.imageUrl} alt="" />}
      <div className="bgw-card-body">
        <small>You picked</small>
        <h3>{displayName(picked)}{city && city.city !== displayName(picked) ? <span> · {city.city}</span> : null}</h3>
        <p className="bgw-facts">
          {city && <span><LightIcon size={14} /> {timeIn(now, city.tz)} there</span>}
          {km > 0 && <span><Plane size={14} /> {km.toLocaleString('en-IN')} km</span>}
        </p>
        {place ? (
          <>
            <p className="bgw-count"><b>{place.tours.length}</b> {place.tours.length === 1 ? 'package' : 'packages'} live on the marketplace</p>
            <ul>
              {shownTours.map((t) => (
                <li key={t.id}><Link to={`/package/${t.slug}`}>{niceTitle(t.title)}<em>{t.durationNights}N / {t.durationDays}D</em></Link></li>
              ))}
            </ul>
          </>
        ) : (
          <p className="bgw-count">No packages here yet. <b>Be the first partner to sell it.</b></p>
        )}
      </div>
    </div>
  ) : (
    <div className="bgw-card is-hint"><MapIcon size={18} /><p>Tap a <b>gold</b> country to see what partners sell there.</p></div>
  )) : null;

  return (
    <section
      ref={section}
      className={`bgw${mode === 'map' ? ' is-map' : ''}${ready ? ' is-ready' : ''}${shown ? ' is-shown' : ''}${settled ? ' is-settled' : ''}`}
      id="world" aria-label="TripGalileo around the world"
    >
      <div className="bgw-panel">
        {/* travel decor: soft clouds, hot-air balloons, passport stamps, a compass */}
        <div className="bgw-decor" aria-hidden>
          <Cloud className="bgw-cloud is-a" />
          <Cloud className="bgw-cloud is-b" />
          <Cloud className="bgw-cloud is-c" />
          <Balloon id="bgw-bal-a" className="bgw-balloon is-a" />
          <Balloon id="bgw-bal-b" className="bgw-balloon is-b" />
          <Stamp className="bgw-stamp is-a" top="WORLD TOUR" mid="TOKYO" low="JAPAN" />
          <Stamp className="bgw-stamp is-b" top="ARRIVED" mid="BALI" low="INDONESIA" />
          <Compass className="bgw-compass" />
        </div>
        {/* a plane flying between the words and the phone, then over the globe */}
        <div className="bgw-sky" aria-hidden>
          <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
            <defs>
              <linearGradient id="bgw-trail" x1="0" x2="1"><stop offset="0" stopColor="#C2185B" stopOpacity="0" /><stop offset="1" stopColor="#6A3FD0" stopOpacity="0.7" /></linearGradient>
            </defs>
            <path id="bgw-route" className="bgw-route" d="M-60 880 C 260 800, 470 600, 560 420 S 760 130, 1060 96 S 1500 150, 1700 40" />
            <g className="bgw-jet">
              <animateMotion dur="16s" repeatCount="indefinite" rotate="auto"><mpath href="#bgw-route" /></animateMotion>
              <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.04;0.94;1" dur="16s" repeatCount="indefinite" />
              <rect x="-240" y="-2" width="214" height="4" rx="2" fill="url(#bgw-trail)" />
              <path transform="translate(-22 -22) scale(1.85)" d="M21.5 12c0-.9-.8-1.5-1.7-1.5H14L9.4 3H7.5l2.5 7.5H5.1L3.4 8H1.8L3 12l-1.2 4h1.6l1.7-2.5H10L7.5 21h1.9l4.6-7.5h5.8c.9 0 1.7-.6 1.7-1.5z" />
            </g>
          </svg>
        </div>

        <div className="bgw-stage" ref={stage}>
          <div className="bgw-pins" ref={pinLayer} aria-hidden />
        </div>

        <div className="bgw-deco">
          {!failed && <div className="bgw-device">{phone}{ticket}</div>}
        </div>

        <div className="bgw-copy">
          <div className="bgw-head">
            <span className="bgw-kicker"><i /> For travel agencies</span>
            <h1>Sell your trips <span>to the whole world.</span></h1>
            <p>Add your packages once. Travellers anywhere can find and book them, and you manage every booking in one simple place.</p>
            {places.length > 0 && (
              <p className="bgw-proof"><span className="bgw-dot" /> <b>{totalTours}</b> packages live in <b>{places.length}</b> countries</p>
            )}
          </div>

          {card}

          {failed && (
            <ul className="bgw-chips">
              {places.map((p) => <li key={p.country}>{displayName(p.country)} <small>{p.tours.length}</small></li>)}
            </ul>
          )}

          <div className="bgw-cta">
            <button type="button" className="bgw-btn is-gold" onClick={() => openAgencyPortal('signup')}>Sign up free <ArrowRight size={17} /></button>
            {mode === 'globe'
              ? !failed && <button type="button" className="bgw-btn is-glass" onClick={toMap}><MapIcon size={17} /> <span><span className="bgw-long">See the </span>world map</span></button>
              : <button type="button" className="bgw-btn is-glass" onClick={toGlobe}><Globe2 size={17} /> Back to the globe</button>}
          </div>
          <div className="bgw-snaps-slot">{snaps}</div>
        </div>

        <div className="bgw-foot">
          <p className="bgw-live">
            Live Earth · <b>{utcClock(now)}</b> UTC{sunOver && <> · Sun over {sunOver}</>} · Imagery NASA
          </p>
        </div>
      </div>
    </section>
  );
};

export default BizGlobe;
