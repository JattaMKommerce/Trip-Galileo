import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown, CalendarCheck, ChevronDown, Clock, Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudMoon, CloudRain, CloudSnow, CloudSun,
  Droplets, Globe2, Map as MapIcon, Minus, Moon, Pause, Plane, Play, Plus, RotateCcw, Search, Sun, Sunrise, Sunset, Wind, X
} from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { navigate } from '../../router';
import { ALL_PACKAGES } from '../../data/catalog';
import { formatPrice } from '../../utils/currency';
import { GlobeScene, HOME, Layers } from './globe/GlobeScene';
import { CITY, PIN_AT, Place, bestMonths, displayName, placesFrom } from './globe/places';
import { daylight, distanceKm, subsolar, sunTimes } from './globe/sun';

/**
 * The top of /explore: a live satellite Earth. Day and night are where they really are now, the
 * clouds drift, and it turns by itself. Tap a gold pin and the globe turns to it; tap the globe and it
 * breaks apart into a flat world map. The panel on the left tells the time around the world; the one
 * on the right shows the chosen country: its local time, sun, weather, climate, best months and tours.
 */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (n: number) => String(n).padStart(2, '0');
const utcClock = (d: Date) => `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
const timeIn = (d: Date, tz?: string) => d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', ...(tz ? { timeZone: tz } : {}) });
const dayIn = (d: Date, tz?: string) => d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', ...(tz ? { timeZone: tz } : {}) });
const dayTime = (d: Date) => d.toLocaleString('en-IN', { weekday: 'short', hour: 'numeric', minute: '2-digit' });
const latLon = (lat: number, lon: number) => `${Math.abs(lat).toFixed(1)}°${lat >= 0 ? 'N' : 'S'} ${Math.abs(lon).toFixed(1)}°${lon >= 0 ? 'E' : 'W'}`;

/** month ranges, e.g. [11,12,1,2] → "Nov – Feb" */
function monthRanges(ms: number[]) {
  if (!ms.length) return '';
  const set = new Set(ms);
  const starts = ms.filter((m) => !set.has(m === 1 ? 12 : m - 1));
  if (!starts.length) return 'All year';
  return starts.map((s) => {
    let e = s;
    while (set.has(e === 12 ? 1 : e + 1)) e = e === 12 ? 1 : e + 1;
    return s === e ? MONTHS[s - 1] : `${MONTHS[s - 1]} – ${MONTHS[e - 1]}`;
  }).join(', ');
}

/** the open sea under the Sun, roughly (it only ever stands over the tropics) */
function oceanAt(lat: number, lon: number) {
  if ((lon > -80 && lon < 20) || (lat > 15 && lon > -98 && lon <= -80)) return 'the Atlantic Ocean';
  if ((lon >= 20 && lon < 100) || (lon >= 100 && lon < 130 && lat < -8)) return 'the Indian Ocean';
  return 'the Pacific Ocean';
}

/* ── weather (MET Norway, through /api/weather.php) ── */

interface WxPoint { time: string; temp: number | null; wind: number | null; humidity: number | null; symbol: string | null }
interface Wx { now: WxPoint; next: WxPoint[] }
const wxCache = new Map<string, Promise<Wx | null>>();
function getWeather(lat: number, lon: number) {
  const key = `${lat.toFixed(1)},${lon.toFixed(1)}`;
  if (!wxCache.has(key)) {
    wxCache.set(key, fetch(`/api/weather.php?lat=${lat.toFixed(2)}&lon=${lon.toFixed(2)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => (j && j.now ? (j as Wx) : null))
      .catch(() => null)
      .then((w) => { if (!w) wxCache.delete(key); return w; }));
  }
  return wxCache.get(key)!;
}
const wxWords = (s: string | null) => {
  if (!s) return '';
  const base = s.replace(/_(day|night|polartwilight)$/, '');
  const named: Record<string, string> = { clearsky: 'Clear sky', fair: 'Mostly clear', partlycloudy: 'Partly cloudy', cloudy: 'Cloudy', fog: 'Fog' };
  if (named[base]) return named[base];
  const w = base.replace('andthunder', ' and thunder').replace('showers', ' showers').replace(/^(light|heavy)ss/, '$1 s').replace(/^(light|heavy)(?! )/, '$1 ').replace(/\s+/g, ' ').trim();
  return w.charAt(0).toUpperCase() + w.slice(1);
};
function WxIcon({ s, size = 18 }: { s: string | null; size?: number }) {
  const night = !!s && /_night$/.test(s);
  if (!s) return <Cloud size={size} />;
  if (/thunder/.test(s)) return <CloudLightning size={size} />;
  if (/snow|sleet/.test(s)) return <CloudSnow size={size} />;
  if (/heavyrain|rainshowers|^rain/.test(s)) return <CloudRain size={size} />;
  if (/rain/.test(s)) return <CloudDrizzle size={size} />;
  if (/fog/.test(s)) return <CloudFog size={size} />;
  if (/cloudy/.test(s) && !/partly/.test(s)) return <Cloud size={size} />;
  if (/partly|fair/.test(s)) return night ? <CloudMoon size={size} /> : <CloudSun size={size} />;
  return night ? <Moon size={size} /> : <Sun size={size} />;
}

/** re-render every `ms` */
function useTick(ms: number) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), ms); return () => clearInterval(t); }, [ms]);
  return now;
}

function useViewport() {
  const [vp, setVp] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  useEffect(() => {
    const on = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return vp;
}

export const WorldExplorer: React.FC<{ onSeeAll: () => void }> = ({ onSeeAll }) => {
  const { catalogStatus, openLead } = useSite();
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<GlobeScene | null>(null);
  const pinEls = useRef<Record<string, HTMLButtonElement | null>>({});
  const [mode, setMode] = useState<'globe' | 'map'>('globe');
  const [moving, setMoving] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [layers, setLayers] = useState<Layers>({ clouds: true, borders: true, night: true });
  const [offset, setOffset] = useState(0);              // hours, from the time slider
  const [playing, setPlaying] = useState(false);
  const vp = useViewport();
  const wide = vp.w >= 1000;                            // room for the live panel beside the globe
  const phone = vp.w <= 760;
  const [liveOpen, setLiveOpen] = useState(() => window.innerWidth >= 1000);
  const [query, setQuery] = useState('');
  const [wx, setWx] = useState<{ key: string; data: Wx | null; loading: boolean } | null>(null);
  const clock = useTick(15000);
  const shown = useMemo(() => new Date(clock.getTime() + offset * 3600e3), [clock, offset]);

  // the catalogue is swapped for the CRM's once it arrives (catalogStatus changes then)
  const places = useMemo(() => placesFrom(ALL_PACKAGES), [catalogStatus]);
  const tourCountries = useMemo(() => new Set(places.map((p) => p.country)), [places]);
  const place: Place | null = picked ? places.find((p) => p.country === picked) || null : null;

  /** where a country is: its city, its pin, or the middle of it on the map */
  const spotOf = useCallback((country: string) => {
    const c = CITY[country];
    if (c) return { lat: c.lat, lon: c.lon };
    const pin = PIN_AT[country];
    if (pin) return { lat: pin[0], lon: pin[1] };
    return scene.current?.centerOf(country) || null;
  }, []);

  const choose = useCallback((country: string) => {
    const pin = PIN_AT[country];
    setPicked(country);
    setQuery('');
    if (!wide) setLiveOpen(false);
    scene.current?.select(country, pin ? { lat: pin[0], lon: pin[1] } : spotOf(country) || undefined);
  }, [spotOf, wide]);

  const close = useCallback(() => {
    setPicked(null);
    scene.current?.select(null);
  }, []);

  const chooseRef = useRef(choose);
  chooseRef.current = choose;

  useEffect(() => {
    if (!host.current) return;
    let s: GlobeScene;
    try {
      s = new GlobeScene(host.current, {
        tourCountries,
        reducedMotion: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
        onPick: (c) => chooseRef.current(c),
        onMode: (m) => { setMode(m); setMoving(false); },
        onReady: () => setReady(true)
      });
    } catch {
      setFailed(true);            // no WebGL: the destinations are listed as buttons instead
      return;
    }
    scene.current = s;
    return () => { s.dispose(); scene.current = null; };
  }, []);

  useEffect(() => {
    scene.current?.setTourCountries(tourCountries);
    const labelW = (p: Place) => {
      const name = displayName(p.country).length * (phone ? 6.6 : 7.4) + 20;
      return phone ? name : Math.max(name, `${p.tours.length} tours · from ${formatPrice(p.from)}`.length * 6.2 + 20);
    };
    scene.current?.setPins(places.map((p) => ({ el: pinEls.current[p.country]!, country: p.country, lat: p.lat, lon: p.lon, weight: p.tours.length, labelW: labelW(p) })).filter((p) => p.el));
  }, [places, tourCountries, phone]);

  useEffect(() => { scene.current?.setLayers(layers); }, [layers]);
  useEffect(() => { scene.current?.setTimeOffset(offset); }, [offset]);

  // keep the globe and the chosen place in the part of the screen the panels leave free
  useEffect(() => {
    const h = host.current?.clientHeight || vp.h;
    scene.current?.setInsets({
      left: wide && liveOpen ? 372 : 0,
      right: picked && !phone ? 440 : 0,
      bottom: picked && phone ? Math.round(h * 0.62) : 0
    });
  }, [wide, phone, liveOpen, picked, vp.w, vp.h]);

  // the map is wide: fold the live panel away while it is open (it can be opened again); it comes
  // back beside the globe on wide screens
  useEffect(() => { setLiveOpen(mode === 'globe' && window.innerWidth >= 1000); }, [mode]);

  // "watch a day go by": 24 hours in about 12 seconds
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setOffset((o) => {
      if (o >= 24) { setPlaying(false); return 0; }
      return Math.round((o + 0.25) * 100) / 100;
    }), 120);
    return () => clearInterval(t);
  }, [playing]);

  useEffect(() => {
    if (!picked) return;
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [picked, close]);

  // the weather where the chosen place is
  useEffect(() => {
    if (!picked) return;
    const at = spotOf(picked);
    if (!at) return;
    let live = true;
    setWx({ key: picked, data: null, loading: true });
    getWeather(at.lat, at.lon).then((data) => { if (live) setWx({ key: picked, data, loading: false }); });
    return () => { live = false; };
  }, [picked, spotOf]);

  const toMap = () => { setMoving(true); scene.current?.toMap(); };
  const toGlobe = () => { close(); setMoving(true); scene.current?.toGlobe(); };

  const pinClick = (country: string) => {
    if (mode === 'map' && scene.current?.crowded(country)) scene.current.focus(country);   // two pins under one finger: zoom in first
    else choose(country);
  };

  /* ── what the panels say ── */

  const sun = subsolar(shown);
  const sunOver = useMemo(() => {
    const c = scene.current?.countryAtPoint(sun.lat, sun.lon);
    return c ? displayName(c) : oceanAt(sun.lat, sun.lon);
  }, [sun.lat.toFixed(1), sun.lon.toFixed(1), ready]);
  const live = places.filter((p) => CITY[p.country]).map((p) => {
    const c = CITY[p.country];
    return { p, c, light: daylight(shown, c.lat, c.lon) };
  });
  const inDay = live.filter((x) => x.light === 'day').length;

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || !ready) return [];
    const names = new Set([...(scene.current?.countryNames() || []), ...Object.keys(PIN_AT)]);
    return [...names]
      .filter((n) => displayName(n).toLowerCase().includes(q) || n.toLowerCase().includes(q) || (CITY[n]?.city.toLowerCase().includes(q) ?? false))
      .sort((a, b) => Number(tourCountries.has(b)) - Number(tourCountries.has(a)) || Number(!displayName(a).toLowerCase().startsWith(q)) - Number(!displayName(b).toLowerCase().startsWith(q)) || a.localeCompare(b))
      .slice(0, 6);
  }, [query, ready, tourCountries]);

  const info = picked ? CITY[picked] : undefined;
  const at = picked ? spotOf(picked) : null;
  const times = at ? sunTimes(clock, at.lat, at.lon) : null;
  const light = at ? daylight(clock, at.lat, at.lon) : null;
  const best = picked ? bestMonths(picked) : [];
  const goodNow = best.includes(clock.getMonth() + 1);
  const km = at && picked !== 'India' ? Math.round(distanceKm(HOME, at) / 10) * 10 : 0;
  const weather = wx && wx.key === picked ? wx : null;

  const search = (
    <div className="wx-search">
      <Search size={16} aria-hidden="true" />
      <input
        type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search a country or city"
        aria-label="Search a country or city" autoComplete="off"
        onKeyDown={(e) => { if (e.key === 'Enter' && matches[0]) choose(matches[0]); if (e.key === 'Escape') setQuery(''); }}
      />
      {matches.length > 0 && (
        <ul className="wx-suggest" role="listbox">
          {matches.map((n) => {
            const p = places.find((x) => x.country === n);
            return (
              <li key={n}>
                <button type="button" onClick={() => choose(n)}>
                  <span>{displayName(n)}{CITY[n] ? <small> · {CITY[n].city}</small> : null}</span>
                  {p ? <em>{p.tours.length} tour{p.tours.length > 1 ? 's' : ''}</em> : <em className="is-plan">Plan a trip</em>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );

  return (
    <section className={`wx is-${mode} ${moving ? 'is-moving' : ''} ${picked ? 'has-panel' : ''} ${liveOpen ? 'has-live' : ''} ${ready ? 'is-ready' : ''}`} aria-label="Explore tours on a live globe">
      <div className="wx-stars" aria-hidden="true" />

      <div className="wx-stage" ref={host}>
        <div className="wx-pins">
          {places.map((p) => (
            <button
              key={p.country}
              ref={(el) => { pinEls.current[p.country] = el; }}
              type="button"
              className={`wx-pin ${picked === p.country ? 'is-on' : ''}`}
              style={{ visibility: 'hidden' }}
              onClick={() => pinClick(p.country)}
              aria-label={`${displayName(p.country)}: ${p.tours.length} tour${p.tours.length > 1 ? 's' : ''}${p.from ? `, from ${formatPrice(p.from)}` : ''}`}
            >
              <i />
              <span><b>{displayName(p.country)}</b><small>{p.tours.length} tour{p.tours.length > 1 ? 's' : ''}{p.from ? ` · from ${formatPrice(p.from)}` : ''}</small></span>
            </button>
          ))}
        </div>
      </div>

      <div className="wx-head">
        <span className="wx-kicker"><i className="wx-live-dot" aria-hidden="true" /> Live Earth</span>
        <h1>Where to next?</h1>
        <p>{mode === 'map' ? 'Tap a gold country to see its tours.' : 'Day and night as they are right now. Tap a gold pin, or the globe for the world map.'}</p>
      </div>

      {/* the live panel: time around the world, the Sun, layers, every destination's clock */}
      {!failed && (
        <aside className={`wx-live ${liveOpen ? 'is-open' : ''}`} aria-label="Live Earth">
          <button type="button" className="wx-live-top" onClick={() => setLiveOpen((o) => !o)} aria-expanded={liveOpen}>
            <span className="wx-live-clock"><b>{utcClock(shown)}</b> UTC</span>
            <span className="wx-live-sum"><Sun size={14} aria-hidden="true" /> Day in {inDay} of {live.length} destinations</span>
            <ChevronDown size={18} className="wx-chev" aria-hidden="true" />
          </button>
          {liveOpen && (
            <div className="wx-live-body">
              {search}
              <dl className="wx-facts">
                <div><dt>Your time</dt><dd>{timeIn(shown)} <small>{dayIn(shown)}</small></dd></div>
                <div><dt>Sun overhead</dt><dd>{sunOver} <small>{latLon(sun.lat, sun.lon)}</small></dd></div>
              </dl>
              <div className="wx-time">
                <label htmlFor="wx-offset">{offset === 0 ? 'Showing now' : `Showing ${offset > 0 ? '+' : '−'}${Math.abs(offset)} h · ${dayIn(shown)} ${timeIn(shown)}`}</label>
                <div className="wx-time-row">
                  <button type="button" onClick={() => setPlaying((p) => !p)} aria-label={playing ? 'Pause' : 'Play the next 24 hours'}>{playing ? <Pause size={15} /> : <Play size={15} />}</button>
                  <input id="wx-offset" type="range" min={-24} max={24} step={0.25} value={offset} onChange={(e) => { setPlaying(false); setOffset(Number(e.target.value)); }} />
                  <button type="button" onClick={() => { setPlaying(false); setOffset(0); }} disabled={offset === 0} aria-label="Back to now"><RotateCcw size={15} /></button>
                </div>
              </div>
              <div className="wx-layers" role="group" aria-label="Show on the globe">
                {([['clouds', 'Clouds'], ['night', 'Day & night'], ['borders', 'Borders']] as const).map(([k, label]) => (
                  <button key={k} type="button" aria-pressed={layers[k]} onClick={() => setLayers((l) => ({ ...l, [k]: !l[k] }))}>{label}</button>
                ))}
              </div>
              <h3>{offset === 0 ? 'Right now at our destinations' : 'At our destinations, at the time shown'}</h3>
              <ul className="wx-clocks">
                {live.map(({ p, c, light: l }) => (
                  <li key={p.country}>
                    <button type="button" onClick={() => choose(p.country)} className={picked === p.country ? 'is-on' : ''}>
                      {l === 'day' ? <Sun size={15} className="is-day" aria-label="Daytime" /> : l === 'twilight' ? <Sunset size={15} className="is-dusk" aria-label="Twilight" /> : <Moon size={15} className="is-night" aria-label="Night" />}
                      <span><b>{displayName(p.country)}</b><small>{c.city}</small></span>
                      <time>{timeIn(shown, c.tz)}</time>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      )}

      {!failed && !liveOpen && <div className="wx-search-float">{search}</div>}

      {!failed && (
        <div className="wx-zoom">
          <button type="button" onClick={() => scene.current?.zoom(0.7)} aria-label="Zoom in"><Plus size={18} /></button>
          <button type="button" onClick={() => scene.current?.zoom(1 / 0.7)} aria-label="Zoom out"><Minus size={18} /></button>
        </div>
      )}

      {failed && (
        <div className="wx-fallback">
          {places.map((p) => (
            <button key={p.country} type="button" onClick={() => choose(p.country)}>
              {displayName(p.country)} <small>{p.tours.length}</small>
            </button>
          ))}
        </div>
      )}

      <div className="wx-actions">
        {mode === 'globe' && !failed && (
          <button type="button" className="wx-btn is-gold" onClick={toMap} disabled={moving}><MapIcon size={16} /> Open the world map</button>
        )}
        {mode === 'map' && (
          <button type="button" className="wx-btn" onClick={toGlobe} disabled={moving}><Globe2 size={16} /> Back to the globe</button>
        )}
        <button type="button" className="wx-btn is-ghost" onClick={onSeeAll}>Search all trips <ArrowDown size={16} /></button>
      </div>

      <p className="wx-credit">Imagery: NASA Blue Marble, Black Marble &amp; VIIRS · Weather: MET Norway</p>

      <aside className={`wx-panel ${picked ? 'is-open' : ''}`} aria-hidden={!picked} aria-label={picked ? `${displayName(picked)}: conditions and tours` : undefined}>
        {picked && (
          <>
            <div className="wx-panel-head">
              <button type="button" className="wx-x" onClick={close} aria-label="Close"><X size={18} /></button>
              <span className="wx-kicker">{place ? `${place.tours.length} tour${place.tours.length > 1 ? 's' : ''}` : 'No tours yet'}</span>
              <h2>{displayName(picked)}</h2>
              {place && place.from > 0 && <p>From {formatPrice(place.from)} per person</p>}
            </div>
            <div className="wx-scroll">
              <section className="wx-cond" aria-label={`Conditions in ${info?.city || displayName(picked)}`}>
                <div className="wx-cond-now">
                  <div className="wx-cond-time">
                    {light === 'day' ? <Sun size={20} className="is-day" /> : light === 'twilight' ? <Sunset size={20} className="is-dusk" /> : <Moon size={20} className="is-night" />}
                    <div>
                      {info
                        ? <><b>{timeIn(clock, info.tz)}</b><small>{info.city} · {dayIn(clock, info.tz)} · {light === 'day' ? 'daytime' : light === 'twilight' ? 'twilight' : 'night'}</small></>
                        : <><b>{light === 'day' ? 'Daytime' : light === 'twilight' ? 'Twilight' : 'Night'}</b><small>{displayName(picked)}, right now</small></>}
                    </div>
                  </div>
                  <div className="wx-cond-wx">
                    {weather?.data ? (
                      <>
                        <WxIcon s={weather.data.now.symbol} size={22} />
                        <div><b>{weather.data.now.temp ?? '–'}°C</b><small>{wxWords(weather.data.now.symbol)}</small></div>
                      </>
                    ) : <small className="wx-muted">{weather?.loading ? 'Checking the weather…' : 'Weather unavailable right now'}</small>}
                  </div>
                </div>
                {weather?.data && (
                  <div className="wx-cond-meta">
                    {weather.data.now.wind != null && <span><Wind size={13} /> {weather.data.now.wind} km/h</span>}
                    {weather.data.now.humidity != null && <span><Droplets size={13} /> {weather.data.now.humidity}% humidity</span>}
                  </div>
                )}
                {weather?.data && weather.data.next.length > 0 && (
                  <ol className="wx-next" aria-label="The next two days">
                    {weather.data.next.slice(0, 6).map((n) => (
                      <li key={n.time}>
                        <small>{info ? new Date(n.time).toLocaleString('en-IN', { weekday: 'short', hour: 'numeric', timeZone: info.tz }) : new Date(n.time).toLocaleString('en-IN', { weekday: 'short', hour: 'numeric' })}</small>
                        <WxIcon s={n.symbol} size={16} />
                        <b>{n.temp ?? '–'}°</b>
                      </li>
                    ))}
                  </ol>
                )}
                {weather?.data && !info && <small className="wx-tz-note">Times in your time zone</small>}
                <dl className="wx-cond-list">
                  {times && (
                    <div>
                      <dt>{times.polar ? (times.polar === 'day' ? <Sun size={14} /> : <Moon size={14} />) : <Sunrise size={14} />}</dt>
                      <dd>{times.polar === 'day' ? 'The Sun doesn’t set today' : times.polar === 'night' ? 'The Sun doesn’t rise today' : info
                        ? <>Sunrise {timeIn(times.rise!, info.tz)} · Sunset {timeIn(times.set!, info.tz)}</>
                        : <>Sunrise {dayTime(times.rise!)} · Sunset {dayTime(times.set!)} <small>(your time)</small></>}</dd>
                    </div>
                  )}
                  {info && <div><dt><Cloud size={14} /></dt><dd>{info.climate}</dd></div>}
                  {best.length > 0 && (
                    <div><dt><CalendarCheck size={14} /></dt><dd>Best time: {monthRanges(best)}{goodNow && <em className="wx-good"> · a good time to go now</em>}</dd></div>
                  )}
                  {picked === 'India' && <div><dt><CalendarCheck size={14} /></dt><dd>Best time depends on the region: hills in summer, the plains and beaches in winter</dd></div>}
                  {km > 0 && <div><dt><Plane size={14} /></dt><dd>{km.toLocaleString('en-IN')} km from New Delhi</dd></div>}
                </dl>
              </section>
              {place ? (
                <ul className="wx-tours">
                  {place.tours.map((t) => (
                    <li key={t.slug}>
                      <button type="button" className="wx-tour" onClick={() => navigate(`/package/${t.slug}`)}>
                        <img src={t.imageUrl} alt="" loading="lazy" />
                        <span className="wx-tour-body">
                          <b>{t.title}</b>
                          <small><Clock size={12} /> {t.durationNights}N / {t.durationDays}D · {t.destinationName}</small>
                          <em>{t.startingPrice > 0 ? <>from <strong>{formatPrice(t.startingPrice)}</strong></> : 'Price on request'}</em>
                        </span>
                      </button>
                      <button type="button" className="wx-enq" onClick={() => openLead({ pkg: t })}>Enquire</button>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="wx-empty">
                  <p>We don’t have a ready-made tour to {displayName(picked)} yet, but our team can plan one around your dates.</p>
                  <button type="button" className="wx-btn is-gold" onClick={() => openLead({ destination: displayName(picked) })}>Plan a trip to {displayName(picked)}</button>
                </div>
              )}
            </div>
            <button type="button" className="wx-back" onClick={close}><X size={15} /> Close</button>
          </>
        )}
      </aside>
    </section>
  );
};
