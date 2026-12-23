import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, BadgeCheck, Check, FileCheck2, Globe2, LayoutDashboard, Map as MapIcon, MapPin, MessageCircle, Moon, Plane, Sparkles, Sun, Sunrise } from 'lucide-react';
import { formatPrice } from '../../utils/currency';
import { airportForCountry } from '../../services/nearMe';
import { useSite } from '../../context/SiteContext';
import { Link } from '../../router';
import { ALL_PACKAGES } from '../../data/catalog';
import { destinationImage, img, placeImageFromTitle } from '../../data/images';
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

/** the phone shows the site's own checked photo of the country (CRM trip photos vary a lot); null = none, use the trip's */
const COUNTRY_SLUG: Record<string, string> = {
  uae: 'dubai', unitedarabemirates: 'dubai', unitedstates: 'usa', unitedstatesofamerica: 'usa', unitedkingdom: 'uk',
  southkorea: 'seoul', korea: 'seoul', indonesia: 'bali'
};
/** countries the site's list has no photo of its own for (checked by eye: Neuschwanstein Castle) */
const OWN_PHOTO: Record<string, string> = { germany: '1534313314376-a72289b6181e' };
/** these share another country's photo in the site's list: keep the trip's own photo for them */
const BORROWED = new Set(['germany', 'austria', 'philippines', 'seychelles']);
const countryPhoto = (country: string): string | null => {
  const key = displayName(country).toLowerCase().replace(/[^a-z]/g, '');
  if (OWN_PHOTO[key]) return `https://images.unsplash.com/photo-${OWN_PHOTO[key]}?auto=format&fit=crop&w=700&q=75`;
  if (BORROWED.has(key)) return null;
  const url = destinationImage(COUNTRY_SLUG[key] || key, 700);
  return url === img('plane', 700) ? null : url;
};

/** sample enquiries Hannah answers while the globe crosses open sea (labelled Sample on the phone) */
const CHATS: Array<[string, string]> = [
  ['Hi! 2 of us, 6 nights in March. Somewhere with beaches?', 'Lovely! I have 3 beach trips that fit your dates. Sending the quotes to your WhatsApp now.'],
  ['Family of 4, kids 8 and 11. Mountains in May?', 'Great pick! Here are 2 family trips with hotels and transfers included. Want me to hold the dates?'],
  ['Honeymoon in October, around 7 nights?', 'Congratulations! I have put together 3 honeymoon plans. Quotes are on their way.']
];

/** what the AI does for an agency (features the product has today) */
const AUTOPILOT = [
  { icon: MessageCircle, t: 'Replies in seconds', d: 'Hannah, our AI, answers every new enquiry on WhatsApp and your website, day or night.' },
  { icon: Sparkles, t: 'Itineraries in one click', d: 'Day-by-day plans with hotels and photos, ready to edit and send.' },
  { icon: FileCheck2, t: 'Quotes and vouchers on WhatsApp', d: 'Travellers get prices, vouchers and updates where they already chat.' },
  { icon: LayoutDashboard, t: 'One place for every booking', d: 'Enquiries from your site, WhatsApp and the marketplace land in one pipeline.' }
];

const DWELL_MS = 6400;                       // each country stays lit at least this long
const FLOW_MS = [700, 1500, 2300, 3100];     // the phone's booking steps, after a country lights up
const FLOW = ['Enquiry sent', 'AI itinerary ready', 'Quote on WhatsApp', 'Booked · tickets ready'];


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

/* ── the passport: ink stamps for real countries with live packages ── */
type PassStamp = { id: number; country: string; code: string; date: string; kind: number; ink: number; slot: number; fresh: boolean };
const INKS = ['#22409C', '#A3262F', '#583A98', '#1E2A44'];
/** where stamps land: which page, where on it (% of the page), their tilt and how strongly the ink took */
const SLOTS = [
  { p: 0, x: 8, y: 12, r: -11, a: 0.86 }, { p: 0, x: 36, y: 50, r: 7, a: 0.7 }, { p: 1, x: 10, y: 9, r: 6, a: 0.82 },
  { p: 1, x: 38, y: 42, r: -8, a: 0.9 }, { p: 1, x: 4, y: 56, r: 13, a: 0.62 }, { p: 0, x: 5, y: 60, r: -4, a: 0.78 }
];
const stampDate = (d: Date) => d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' }).toUpperCase();
const hashOf = (t: string) => [...t].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);

const InkStamp: React.FC<{ s: PassStamp }> = ({ s }) => {
  const name = displayName(s.country).toUpperCase();
  const at = SLOTS[s.slot];
  const style = { left: `${at.x}%`, top: `${at.y}%`, color: INKS[s.ink], ['--r' as string]: `${at.r}deg`, ['--a' as string]: at.a } as React.CSSProperties;
  const fit = (max: number, size: number) => Math.min(size, (max / Math.max(name.length, 1)) * 1.7);
  const cls = `bgw-ink${s.fresh ? ' is-fresh' : ''}`;
  if (s.kind === 0) return (
    <svg className={cls} style={{ ...style, width: '46%' }} viewBox="0 0 100 100">
      <circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" strokeWidth="3.2" />
      <circle cx="50" cy="50" r="38" fill="none" stroke="currentColor" strokeWidth="1.3" />
      <text x="50" y="31" fontSize="9" letterSpacing="2">ARRIVAL</text>
      <text x="50" y="57" fontSize={fit(70, 15)}>{name}</text>
      <text x="50" y="74" fontSize="9">{s.date}</text>
    </svg>
  );
  if (s.kind === 1) return (
    <svg className={cls} style={{ ...style, width: '58%' }} viewBox="0 0 120 76">
      <rect x="3" y="3" width="114" height="70" rx="8" fill="none" stroke="currentColor" strokeWidth="3.2" />
      <rect x="9" y="9" width="102" height="58" rx="4" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <text x="60" y="23" fontSize="8.5" letterSpacing="2">IMMIGRATION</text>
      <text x="60" y="47" fontSize="22" letterSpacing="2">{s.code}</text>
      <text x="60" y="61" fontSize={fit(90, 8.5)}>{name} · {s.date}</text>
    </svg>
  );
  if (s.kind === 2) return (
    <svg className={cls} style={{ ...style, width: '60%' }} viewBox="0 0 124 80">
      <ellipse cx="62" cy="40" rx="58" ry="36" fill="none" stroke="currentColor" strokeWidth="3" />
      <ellipse cx="62" cy="40" rx="50" ry="29" fill="none" stroke="currentColor" strokeWidth="1.1" strokeDasharray="3 3" />
      <text x="62" y="27" fontSize="8.5" letterSpacing="2">DEPARTED</text>
      <text x="62" y="46" fontSize={fit(84, 14)}>{name}</text>
      <text x="62" y="61" fontSize="8.5">{s.date}</text>
    </svg>
  );
  return (
    <svg className={cls} style={{ ...style, width: '55%' }} viewBox="0 0 116 72">
      <path d="M10 3h96l7 7v52l-7 7H10l-7-7V10z" fill="none" stroke="currentColor" strokeWidth="3" />
      <text x="58" y="22" fontSize="9" letterSpacing="3">ENTRY</text>
      <text x="58" y="44" fontSize={fit(84, 15)}>{name}</text>
      <text x="58" y="60" fontSize="8.5">{s.code} · {s.date}</text>
    </svg>
  );
};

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
  const [chatTurn, setChatTurn] = useState(0);
  useEffect(() => { if (!picked) setChatTurn((n) => n + 1); }, [picked]);
  const pickedRef = useRef<string | null>(null);
  pickedRef.current = picked;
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
      // a lit country that has turned away goes dark, so the phone never names a place you can't see
      const lit = pickedRef.current ? spotOf(pickedRef.current) : null;
      if (lit && Math.abs(lonGap(front, lit.lon)) > 54) { showRef.current(null); lastAt = 0; }
      const busy = stops.some((p) => Math.abs(lonGap(front, p.lon)) < 38);
      const target = busy ? 0.09 : 0.5;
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
  }, [ready, failed, mode, stops, reduced, spotOf]);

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
        <div className="bgw-phone-bar"><b>9:41</b><span className="bgw-phone-island" /><em>TripGalileo</em></div>
        {lead && picked ? (
          <div className="bgw-phone-trip" key={picked}>
            <div className="bgw-phone-photo">
              <img src={countryPhoto(picked) || lead.imageUrl} alt="" />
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
          <div className="bgw-chat" key={`chat-${chatTurn}`}>
            <div className="bgw-chat-head"><span className="bgw-chat-av">H</span><div><b>Hannah</b><small>AI assistant · replies in seconds</small></div></div>
            <div className="bgw-chat-body">
              <p className="bgw-msg is-them">{CHATS[chatTurn % CHATS.length][0]}</p>
              <p className="bgw-msg is-typing" aria-hidden><i /><i /><i /></p>
              <p className="bgw-msg is-ai">{CHATS[chatTurn % CHATS.length][1]}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  /* trending trips: a real package from each of the countries partners sell most, with its real price */
  const trending = useMemo(() => {
    const out: Array<{ t: HolidayPackage; country: string; photo: string }> = [];
    const seen = new Set<string>();
    /* names of every other country and its main city, so an India-listed "Dubai trip" is not shown as India */
    const abroad = (country: string) => places.filter((q) => q.country !== country)
      .flatMap((q) => [displayName(q.country), CITY[q.country]?.city || ''])
      .filter((n) => n.length > 2).map((n) => n.toLowerCase());
    for (const p of [...places].sort((a, b) => b.tours.length - a.tours.length)) {
      const other = abroad(p.country);
      const own = p.tours.filter((x) => !other.some((n) => x.title.toLowerCase().includes(n)));
      const t = own.find((x) => x.startingPrice > 0) || own[0];
      if (!t) continue;
      const indiaPhoto = p.country === 'India' ? (placeImageFromTitle(t.title, 600) || img('keralaHouseboat', 600)) : null;
      const photo = (p.country === 'India' ? (indiaPhoto !== img('plane', 600) ? indiaPhoto : null) : countryPhoto(p.country)) || t.imageUrl;
      const src = photo.replace(/w=\d+/, 'w=600');
      if (seen.has(src)) continue;
      seen.add(src);
      out.push({ t, country: p.country, photo: src });
      if (out.length === 6) break;
    }
    return out;
  }, [places]);

  /* the passport: seeded with countries partners sell most, then stamped each time the phone books a trip */
  const [stamps, setStamps] = useState<PassStamp[]>([]);
  useEffect(() => {
    if (stamps.length || places.length === 0) return;
    const top = [...places].filter((p) => p.country !== 'India').sort((a, b) => b.tours.length - a.tours.length).slice(0, 4);
    setStamps(top.map((p, i) => ({
      id: i, country: p.country, code: airportForCountry(p.country, CITY[p.country]?.city)?.code || p.country.slice(0, 3).toUpperCase(),
      date: stampDate(new Date(Date.now() - (i + 1) * 23 * 86400000)), kind: hashOf(p.country) % 4, ink: i % INKS.length, slot: i, fresh: false
    })));
  }, [places, stamps.length]);

  const toCode = picked ? (airportForCountry(picked, city?.city)?.code || (city?.city || displayName(picked)).slice(0, 3).toUpperCase()) : '';
  useEffect(() => {
    if (flow < 4 || !picked || picked === 'India' || mode !== 'globe') return;   // travellers leave from India: stamps are for abroad
    setStamps((st) => {
      if (st.some((x) => x.country === picked)) return st;
      const n = (st.length ? st[st.length - 1].id : 0) + 1;
      const slot = n % SLOTS.length;
      const next: PassStamp = { id: n, country: picked, code: toCode, date: stampDate(new Date()), kind: hashOf(picked) % 4, ink: n % INKS.length, slot, fresh: true };
      return [...st.filter((x) => x.slot !== slot).map((x) => ({ ...x, fresh: false })), next];
    });
  }, [flow, picked, mode, toCode]);
  const passport = stamps.length > 0 ? (
    <div className="bgw-passport" aria-hidden>
      <svg width="0" height="0" className="bgw-ink-defs">
        <filter id="bgw-ink-rough" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="4" result="grain" />
          <feDisplacementMap in="SourceGraphic" in2="grain" scale="1.8" result="wobble" />
          <feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="1" seed="9" result="speck" />
          <feColorMatrix in="speck" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -2.6 0 0 0 2.05" result="mask" />
          <feComposite in="wobble" in2="mask" operator="in" />
        </filter>
      </svg>
      <div className="bgw-pp-book">
        {[0, 1].map((pg) => (
          <div key={pg} className={`bgw-pp-page ${pg ? 'is-r' : 'is-l'}`}>
            <span className="bgw-pp-frame" />
            <span className="bgw-pp-head">VISAS</span>
            <span className="bgw-pp-num">{14 + pg}</span>
            {stamps.filter((st) => SLOTS[st.slot].p === pg).map((st) => <InkStamp key={st.id} s={st} />)}
          </div>
        ))}
      </div>
    </div>
  ) : null;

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

  /* on the map: the place you tapped */
  const card = mode === 'map' ? (picked ? (
    <div className="bgw-card" key={picked}>
      {lead && <img src={countryPhoto(picked) || lead.imageUrl} alt="" />}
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
        {/* a plane rising from behind the phone and flying on over the globe */}
        <div className="bgw-sky" aria-hidden>
          <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
            <defs>
              <linearGradient id="bgw-trail" x1="0" x2="1"><stop offset="0" stopColor="#5D5699" stopOpacity="0" /><stop offset="1" stopColor="#5D5699" stopOpacity="0.5" /></linearGradient>
            </defs>
            <path id="bgw-route" className="bgw-route" d="M700 560 C 700 420, 720 300, 780 230 S 880 120, 1060 96 S 1500 150, 1700 40" />
            <g className="bgw-jet">
              <animateMotion dur="13s" repeatCount="indefinite" rotate="auto"><mpath href="#bgw-route" /></animateMotion>
              <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.04;0.94;1" dur="13s" repeatCount="indefinite" />
              <rect x="-200" y="-1.5" width="180" height="3" rx="1.5" fill="url(#bgw-trail)" />
              <path transform="translate(-18 -18) scale(1.5)" d="M21.5 12c0-.9-.8-1.5-1.7-1.5H14L9.4 3H7.5l2.5 7.5H5.1L3.4 8H1.8L3 12l-1.2 4h1.6l1.7-2.5H10L7.5 21h1.9l4.6-7.5h5.8c.9 0 1.7-.6 1.7-1.5z" />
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
            <span className="bgw-kicker"><i /> AI travel CRM <em>+</em> <span className="bgw-long">global </span>marketplace</span>
            <h1>Sell your trips <span>to the whole world.</span></h1>
            <p>Add your packages once. Travellers anywhere can find and book them, while our AI answers enquiries and sends quotes for you.</p>
            {places.length > 0 && (
              <p className="bgw-proof"><span className="bgw-dot" /><span><b>{totalTours}</b> packages live in <b>{places.length}</b> countries<span className="bgw-long is-free"> · free to list</span></span></p>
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
          <div className="bgw-pp-slot">{passport}</div>
        </div>

        <div className="bgw-foot">
          <p className="bgw-live">
            Live Earth · <b>{utcClock(now)}</b> UTC{sunOver && <> · Sun over {sunOver}</>} · Imagery NASA
          </p>
        </div>
      </div>

      {trending.length > 0 && (
        <div className="bgw-trips">
          <div className="bgw-trips-head">
            <div>
              <span className="bgw-eyebrow">Live on the TripGalileo marketplace</span>
              <h2>Trending trips <em>right now</em></h2>
            </div>
            <Link to="/explore" className="bgw-trips-all">See all {totalTours} trips <ArrowRight size={16} /></Link>
          </div>
          <div className="bgw-trips-row">
            {trending.map(({ t, country, photo }) => (
              <Link key={t.id} to={`/package/${t.slug}`} className="bgw-trip">
                <img src={photo} alt={displayName(country)} loading="lazy" />
                <span className="bgw-trip-nights">{t.durationNights}N / {t.durationDays}D</span>
                <span className="bgw-trip-body">
                  <small><MapPin size={12} /> {displayName(country)}</small>
                  <b>{niceTitle(t.title)}</b>
                  <span className="bgw-trip-price">{t.startingPrice > 0 ? <>from <strong>{formatPrice(t.startingPrice, t.currency)}</strong></> : 'Get a quote'}</span>
                </span>
              </Link>
            ))}
          </div>

          <div className="bgw-auto">
            <div className="bgw-auto-head">
              <span className="bgw-eyebrow">Runs on autopilot</span>
              <h3>Your agency, <em>automated by AI</em></h3>
            </div>
            <ul>
              {AUTOPILOT.map(({ icon: I, t, d }) => (
                <li key={t}><i><I size={20} /></i><b>{t}</b><span>{d}</span></li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
};

export default BizGlobe;
