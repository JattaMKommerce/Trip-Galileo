import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Globe2, Map as MapIcon, Moon, Plane, Sun, Sunrise } from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { Link, navigate } from '../../router';
import { ALL_PACKAGES } from '../../data/catalog';
import { niceTitle } from '../voyage/travelMeta';
import { GlobeScene, HOME, Pin } from '../explore/globe/GlobeScene';
import { CITY, PIN_AT, Place, displayName, placesFrom } from '../explore/globe/places';
import { daylight, distanceKm, subsolar } from '../explore/globe/sun';

/**
 * The B2B landing's world: the same live Earth as /explore (real day and night, real clouds),
 * on a night-sky panel. It tours the countries that have packages live on the marketplace,
 * flying from New Delhi to each one; tap it and it unfolds into the world map.
 */

const STEP_MS = 5200;
const pad = (n: number) => String(n).padStart(2, '0');
const utcClock = (d: Date) => `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
const timeIn = (d: Date, tz: string) => d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: tz });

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

export const BizGlobe: React.FC = () => {
  const { catalogStatus } = useSite();
  const stage = useRef<HTMLDivElement>(null);
  const pinLayer = useRef<HTMLDivElement>(null);
  const scene = useRef<GlobeScene | null>(null);
  const pinEls = useRef(new Map<string, HTMLElement>());
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [mode, setMode] = useState<'globe' | 'map'>('globe');
  const [picked, setPicked] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);
  const [step, setStep] = useState(0);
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
  // the tour flies out of New Delhi, so it visits every country but India
  const stops = useMemo(() => places.filter((p) => p.country !== 'India'), [places]);
  const totalTours = useMemo(() => ALL_PACKAGES.length, [catalogStatus]);

  const spotOf = useCallback((country: string) => {
    const pin = PIN_AT[country];
    if (pin) return { lat: pin[0], lon: pin[1] };
    const c = CITY[country];
    if (c) return { lat: c.lat, lon: c.lon };
    return scene.current?.centerOf(country) || null;
  }, []);

  const show = useCallback((country: string | null) => {
    setPicked(country);
    scene.current?.select(country, country ? spotOf(country) || undefined : undefined);
  }, [spotOf]);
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
        onPick: (c) => showRef.current(c),
        onMode: (m) => setMode(m),
        onReady: () => setReady(true)
      });
    } catch {
      setFailed(true);
      return;
    }
    // the landing shows the whole Earth in daylight (no night side), so the page stays bright
    s.setLayers({ night: false });
    scene.current = s;
    return () => { s.dispose(); scene.current = null; };
  }, []);

  useEffect(() => { scene.current?.setTourCountries(tourCountries); }, [tourCountries]);

  // a gold dot on every country with tours; the one being shown carries its name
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

  // keep the globe clear of the words beside it (on wide screens the map slides up, in CSS, to leave room for the buttons)
  const insetsFor = (m: 'globe' | 'map') => {
    const h = stage.current?.clientHeight || 640;
    if (m === 'map') return { left: 0, right: 0, top: 10, bottom: 10 };
    if (wide) return { left: Math.min(520, width * 0.42), right: 0, top: 50, bottom: 50 };
    return { left: 0, right: 0, top: Math.round(h * 0.04), bottom: Math.round(h * 0.04) };
  };
  useEffect(() => { scene.current?.setInsets(insetsFor(mode)); }, [wide, width, mode, ready]);

  // the tour: a new country every few seconds while the globe is shown and nobody is holding it
  const touring = ready && !failed && !reduced && mode === 'globe' && !paused && stops.length > 0;
  useEffect(() => {
    if (!touring) return;
    showRef.current(stops[step % stops.length].country);
    const t = setTimeout(() => setStep((i) => (i + 1) % stops.length), STEP_MS);
    return () => clearTimeout(t);
  }, [touring, step, stops]);

  // grabbing the globe stops the tour; it picks up again after a quiet while
  const idle = useRef<number>();
  const hold = () => {
    setPaused(true);
    window.clearTimeout(idle.current);
    idle.current = window.setTimeout(() => setPaused(false), 12000);
  };
  useEffect(() => () => window.clearTimeout(idle.current), []);

  const toMap = () => { setPaused(true); window.clearTimeout(idle.current); show(null); scene.current?.toMap(); };
  const toGlobe = () => { setPaused(false); scene.current?.toGlobe(); setPicked(null); };

  /* ── what it says ── */

  const sun = subsolar(now);
  const sunOver = useMemo(() => {
    const c = scene.current?.countryAtPoint(sun.lat, sun.lon);
    return c ? displayName(c) : null;
  }, [sun.lat.toFixed(1), sun.lon.toFixed(1), ready]);
  const inDay = places.filter((p) => daylight(now, p.lat, p.lon) === 'day').length;

  const place: Place | null = picked ? places.find((p) => p.country === picked) || null : null;
  const at = picked ? spotOf(picked) : null;
  const city = picked ? CITY[picked] : undefined;
  const light = at ? daylight(now, at.lat, at.lon) : null;
  const km = at && picked !== 'India' ? Math.round(distanceKm(HOME, at) / 10) * 10 : 0;
  // the card names two of the place's tours: no repeats, and none that is plainly about somewhere else
  const shownTours = useMemo(() => {
    if (!place) return [];
    const elsewhere = places.filter((p) => p.country !== place.country)
      .flatMap((p) => [displayName(p.country), CITY[p.country]?.city].filter(Boolean) as string[])
      .map((n) => n.toLowerCase());
    const seen = new Set<string>();
    const ok = place.tours.filter((t) => {
      const name = niceTitle(t.title).toLowerCase();
      if (seen.has(name)) return false;
      seen.add(name);
      return !elsewhere.some((n) => name.includes(n));
    });
    return ok.slice(0, 2);
  }, [place, places]);
  const LightIcon = light === 'day' ? Sun : light === 'twilight' ? Sunrise : Moon;

  const card = picked ? (
    <div className="bgw-card" key={picked}>
      {(shownTours[0] || place?.tours[0])?.imageUrl && <img src={(shownTours[0] || place!.tours[0]).imageUrl} alt="" />}
      <div className="bgw-card-body">
        <small>{mode === 'globe' && !paused ? 'Flying from New Delhi to' : 'You picked'}</small>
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
      {mode === 'globe' && touring && <i className="bgw-timer" key={`${picked}-${step}`} style={{ animationDuration: `${STEP_MS}ms` }} />}
    </div>
  ) : mode === 'map' ? (
    <div className="bgw-card is-hint"><MapIcon size={18} /><p>Tap a <b>gold</b> country to see what partners sell there.</p></div>
  ) : null;

  return (
    <section ref={section} className={`bgw${mode === 'map' ? ' is-map' : ''}${ready ? ' is-ready' : ''}${shown ? ' is-shown' : ''}${settled ? ' is-settled' : ''}`} id="world" aria-label="TripGalileo around the world">
      <div className="bgw-panel">
        <div className="bgw-stars" aria-hidden />
        <div className="bgw-stage" ref={stage} onPointerDown={hold}>
          <div className="bgw-pins" ref={pinLayer} aria-hidden />
        </div>

        <div className="bgw-copy">
          <div className="bgw-head">
            <span className="bgw-kicker"><Globe2 size={14} /> One marketplace · the whole world</span>
            <h2>Your packages, <em>in front of the world.</em></h2>
            <p>
              List a tour once and travellers everywhere can find it. Every enquiry lands in your CRM.
              {' '}Countries in <b>gold</b> have packages live right now.
            </p>
          </div>

          {card}

          {failed && (
            <ul className="bgw-chips">
              {places.map((p) => <li key={p.country}>{displayName(p.country)} <small>{p.tours.length}</small></li>)}
            </ul>
          )}

          <div className="bgw-cta">
            {mode === 'globe'
              ? !failed && <button type="button" className="bgw-btn is-glass" onClick={toMap}><MapIcon size={17} /> Unfold the world map</button>
              : <button type="button" className="bgw-btn is-glass" onClick={toGlobe}><Globe2 size={17} /> Back to the globe</button>}
            <button type="button" className="bgw-btn is-gold" onClick={() => navigate('/explore')}>Open the marketplace <ArrowRight size={17} /></button>
          </div>
        </div>

        <div className="bgw-foot">
          <p className="bgw-live">
            <span className="bgw-dot" /> Live Earth · <b>{utcClock(now)}</b> UTC
            {sunOver && <> · Sun over {sunOver}</>}
            {inDay > 0 && <> · Daytime in {inDay} of {places.length} destinations</>}
          </p>
          <div className="bgw-stats">
            <span><b>{places.length}</b> countries</span>
            <span><b>{totalTours}</b> packages</span>
          </div>
          <small className="bgw-credit">Imagery NASA</small>
        </div>
      </div>
    </section>
  );
};

export default BizGlobe;
