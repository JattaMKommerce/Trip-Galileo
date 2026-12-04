import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown, ArrowRight, Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudMoon, CloudRain, CloudSnow, CloudSun,
  Globe2, Moon, Pause, Play, Search, Sun, X
} from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { navigate } from '../../router';
import { ALL_PACKAGES } from '../../data/catalog';
import { formatPrice } from '../../utils/currency';
import { GlobeScene, HOME, Layers } from './globe/GlobeScene';
import { CITY, PIN_AT, Place, bestMonths, displayName, placesFrom } from './globe/places';
import { daylight, distanceKm, subsolar, sunTimes } from './globe/sun';
import { airportForCountry, locate, nearMe, onNearMe, Spot } from '../../services/nearMe';
import { SearchPrefill, prefillSearch, setSearch } from './SuperSearch';

/**
 * The top of /explore: the Earth as it is right now (real day and night, real clouds), turning
 * slowly on a light page. Choose a gold point and the globe turns to it and the place's details
 * open beside it; tap the globe and it unfolds into a world map.
 */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (n: number) => String(n).padStart(2, '0');
const utcClock = (d: Date) => `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
const timeIn = (d: Date, tz?: string) => d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', ...(tz ? { timeZone: tz } : {}) });
const dayIn = (d: Date, tz?: string) => d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', ...(tz ? { timeZone: tz } : {}) });
const dayTime = (d: Date) => d.toLocaleString('en-IN', { weekday: 'short', hour: 'numeric', minute: '2-digit' });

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
  if ((lon > -80 && lon < 20) || (lat > 15 && lon > -98 && lon <= -80)) return 'the Atlantic';
  if ((lon >= 20 && lon < 100) || (lon >= 100 && lon < 130 && lat < -8)) return 'the Indian Ocean';
  return 'the Pacific';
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
  const named: Record<string, string> = { clearsky: 'Clear', fair: 'Mostly clear', partlycloudy: 'Partly cloudy', cloudy: 'Cloudy', fog: 'Fog' };
  if (named[base]) return named[base];
  const w = base.replace('andthunder', ' and thunder').replace('showers', ' showers').replace(/^(light|heavy)ss/, '$1 s').replace(/^(light|heavy)(?! )/, '$1 ').replace(/\s+/g, ' ').trim();
  return w.charAt(0).toUpperCase() + w.slice(1);
};
function WxIcon({ s, size = 18 }: { s: string | null; size?: number }) {
  const night = !!s && /_night$/.test(s);
  const p = { size, strokeWidth: 1.6 };
  if (!s) return <Cloud {...p} />;
  if (/thunder/.test(s)) return <CloudLightning {...p} />;
  if (/snow|sleet/.test(s)) return <CloudSnow {...p} />;
  if (/heavyrain|rainshowers|^rain/.test(s)) return <CloudRain {...p} />;
  if (/rain/.test(s)) return <CloudDrizzle {...p} />;
  if (/fog/.test(s)) return <CloudFog {...p} />;
  if (/cloudy/.test(s) && !/partly/.test(s)) return <Cloud {...p} />;
  if (/partly|fair/.test(s)) return night ? <CloudMoon {...p} /> : <CloudSun {...p} />;
  return night ? <Moon {...p} /> : <Sun {...p} />;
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
  const [me, setMe] = useState<Spot | null>(() => nearMe());
  // the globe loads after the search box, which may already have found the traveller
  useEffect(() => { setMe(nearMe()); return onNearMe(setMe); }, []);
  const [picked, setPicked] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [layers, setLayers] = useState<Layers>({ clouds: true, borders: true, night: true });
  const [offset, setOffset] = useState(0);              // hours ahead, while "watch a day" plays
  const [playing, setPlaying] = useState(false);
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);  // phones: the search field opens on demand
  const [wx, setWx] = useState<{ key: string; data: Wx | null; loading: boolean } | null>(null);
  const vp = useViewport();
  const wide = vp.w >= 1000;
  const phone = vp.w <= 760;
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

  /** the flight search's "To" for a place: its main airport, or else its main city */
  const flightsTo = (country: string): SearchPrefill => {
    const city = CITY[country]?.city;
    const ap = airportForCountry(country, city);
    return ap ? { tab: 'flights', to: ap.code } : { tab: 'flights', toName: city || displayName(country), toSub: displayName(country) };
  };

  const choose = useCallback((country: string) => {
    const pin = PIN_AT[country];
    setPicked(country);
    // the search below follows the place: flights to it, from wherever the traveller is
    setSearch(flightsTo(country));
    locate();
    setQuery('');
    setSearchOpen(false);
    scene.current?.select(country, pin ? { lat: pin[0], lon: pin[1] } : spotOf(country) || undefined);
  }, [spotOf]);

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
    scene.current?.setPins(places.map((p) => ({ el: pinEls.current[p.country]!, country: p.country, lat: p.lat, lon: p.lon, weight: p.tours.length })).filter((p) => p.el));
  }, [places, tourCountries, phone]);

  useEffect(() => { scene.current?.setLayers(layers); }, [layers]);
  useEffect(() => { scene.current?.setTimeOffset(offset); }, [offset]);

  // keep the globe and the chosen place in the part of the screen the text and panel leave free
  useEffect(() => {
    const h = host.current?.clientHeight || vp.h;
    // top: the site's header (and the heading, on phones); bottom: the buttons and the app bar
    // on wide screens the globe's buttons sit in the left column, so the globe gets the full height
    const side = wide && mode === 'globe';
    scene.current?.setInsets({
      left: side ? 440 : 0,
      right: picked && !phone ? 432 : 0,
      top: phone && mode === 'globe' && !picked ? 226 : side ? 70 : 76,
      bottom: picked && phone ? Math.round(h * 0.6) : phone ? 134 : side ? 84 : 140
    });
  }, [wide, phone, picked, mode, vp.w, vp.h]);

  // "watch a day": the next 24 hours in about 12 seconds, then back to now
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setOffset((o) => {
      if (o >= 24) { setPlaying(false); return 0; }
      return Math.round((o + 0.25) * 100) / 100;
    }), 120);
    return () => clearInterval(t);
  }, [playing]);

  useEffect(() => {
    if (!picked && !searchOpen) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { if (searchOpen) setSearchOpen(false); else close(); } };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [picked, searchOpen, close]);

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

  /* ── what the page says ── */

  const sun = subsolar(shown);
  const sunOver = useMemo(() => {
    const c = scene.current?.countryAtPoint(sun.lat, sun.lon);
    return c ? displayName(c) : oceanAt(sun.lat, sun.lon);
  }, [sun.lat.toFixed(1), sun.lon.toFixed(1), ready]);
  const withClock = places.filter((p) => CITY[p.country]);
  const inDay = withClock.filter((p) => daylight(shown, CITY[p.country].lat, CITY[p.country].lon) === 'day').length;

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
  const km = at && picked !== 'India' ? Math.round(distanceKm(me || HOME, at) / 10) * 10 : 0;
  const fly = picked ? airportForCountry(picked, info?.city) : null;
  const weather = wx && wx.key === picked ? wx : null;
  const lightWord = light === 'day' ? 'Daytime' : light === 'twilight' ? 'Twilight' : 'Night';

  const search = (
    <div className="wx-search">
      <Search size={16} strokeWidth={1.6} aria-hidden="true" />
      <input
        type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a country or city"
        aria-label="Find a country or city" autoComplete="off" autoFocus={searchOpen}
        onKeyDown={(e) => { if (e.key === 'Enter' && matches[0]) choose(matches[0]); }}
      />
      {matches.length > 0 && (
        <ul className="wx-suggest" role="listbox">
          {matches.map((n) => {
            const p = places.find((x) => x.country === n);
            return (
              <li key={n}>
                <button type="button" onClick={() => choose(n)}>
                  <span>{displayName(n)}{CITY[n] && CITY[n].city !== displayName(n) ? <small> · {CITY[n].city}</small> : null}</span>
                  <em>{p ? `${p.tours.length} tour${p.tours.length > 1 ? 's' : ''}` : 'Plan a trip'}</em>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );

  const nowLine = (
    <p className="wx-now">
      <span><b>{utcClock(shown)}</b> UTC</span>
      <span>Sun over {sunOver}</span>
      <span>Daylight in {inDay} of {withClock.length} of our destinations</span>
    </p>
  );

  return (
    <section className={`wx is-${mode} ${moving ? 'is-moving' : ''} ${picked ? 'has-panel' : ''} ${searchOpen ? 'has-search' : ''} ${ready ? 'is-ready' : ''}`} aria-label="Explore tours on a live globe">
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
              <span>{displayName(p.country)}<small>{p.tours.length}</small></span>
            </button>
          ))}
        </div>
      </div>

      <header className="wx-intro">
        <p className="wx-eyebrow">The world, live</p>
        <h1>Where to next?</h1>
        <p className="wx-lede">Turn the Earth, choose a gold point, or open the map.</p>
        {!failed && phone && nowLine}
        {!failed && !phone && search}
        {!failed && wide && (
          <div className="wx-go">
            <button type="button" className="wx-btn" onClick={toMap} disabled={moving || mode !== 'globe'}>Open the world map <ArrowRight size={16} strokeWidth={1.8} /></button>
            <button type="button" className="wx-link" onClick={onSeeAll}>Browse all trips <ArrowDown size={14} strokeWidth={1.8} /></button>
          </div>
        )}
      </header>
      {!failed && !phone && nowLine}

      {!failed && !phone && (
        <div className="wx-tools" role="group" aria-label="Show on the globe">
          {([['clouds', 'Clouds'], ['night', 'Night'], ['borders', 'Borders']] as const).map(([k, label]) => (
            <button key={k} type="button" aria-pressed={layers[k]} onClick={() => setLayers((l) => ({ ...l, [k]: !l[k] }))}>{label}</button>
          ))}
          <span className="wx-tools-sep" aria-hidden="true" />
          <button type="button" className="wx-play" onClick={() => { if (playing) { setPlaying(false); setOffset(0); } else setPlaying(true); }} aria-pressed={playing}>
            {playing ? <Pause size={13} /> : <Play size={13} />} {playing ? `${dayIn(shown)}, ${timeIn(shown)}` : 'Watch a day go by'}
          </button>
        </div>
      )}

      {phone && searchOpen && (
        <div className="wx-search-sheet">
          {search}
          <button type="button" className="wx-x" onClick={() => setSearchOpen(false)} aria-label="Close search"><X size={18} /></button>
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

      <div className="wx-actions" hidden={wide && mode === 'globe' && !failed}>
        {mode === 'globe' && !failed && (
          <button type="button" className="wx-btn" onClick={toMap} disabled={moving}>Open the world map <ArrowRight size={16} strokeWidth={1.8} /></button>
        )}
        {mode === 'map' && (
          <button type="button" className="wx-btn" onClick={toGlobe} disabled={moving}><Globe2 size={16} strokeWidth={1.8} /> Back to the globe</button>
        )}
        {phone && !failed && (
          <button type="button" className="wx-btn is-icon" onClick={() => setSearchOpen(true)} aria-label="Find a country or city"><Search size={18} strokeWidth={1.8} /></button>
        )}
        <button type="button" className="wx-link" onClick={onSeeAll}>Browse all trips <ArrowDown size={14} strokeWidth={1.8} /></button>
      </div>

      <p className="wx-credit">Imagery NASA · Weather MET Norway</p>

      <aside className={`wx-panel ${picked ? 'is-open' : ''}`} aria-hidden={!picked} aria-label={picked ? `${displayName(picked)}: conditions and tours` : undefined}>
        {picked && (
          <>
            <div className="wx-panel-head">
              <button type="button" className="wx-x" onClick={close} aria-label="Close"><X size={18} strokeWidth={1.6} /></button>
              <p className="wx-eyebrow">{place ? `${place.tours.length} tour${place.tours.length > 1 ? 's' : ''}${place.from > 0 ? ` · from ${formatPrice(place.from)}` : ''}` : 'No tours yet'}</p>
              <h2>{displayName(picked)}</h2>
            </div>
            <div className="wx-scroll">
              <section className="wx-cond" aria-label={`Conditions in ${info?.city || displayName(picked)}`}>
                <div className="wx-cond-now">
                  <div>
                    <b>{info ? timeIn(clock, info.tz) : lightWord}</b>
                    <small>{info ? `${info.city} · ${dayIn(clock, info.tz)} · ${lightWord.toLowerCase()}` : `in ${displayName(picked)} now`}</small>
                  </div>
                  <div className="wx-cond-wx">
                    {weather?.data ? (
                      <>
                        <WxIcon s={weather.data.now.symbol} size={26} />
                        <div><b>{weather.data.now.temp ?? '–'}°</b><small>{wxWords(weather.data.now.symbol)}</small></div>
                      </>
                    ) : <small>{weather?.loading ? 'Checking the weather…' : 'Weather unavailable'}</small>}
                  </div>
                </div>
                {weather?.data && weather.data.next.length > 0 && (
                  <ol className="wx-next" aria-label="The next two days">
                    {weather.data.next.slice(0, 6).map((n) => (
                      <li key={n.time}>
                        <small>{new Date(n.time).toLocaleString('en-IN', { weekday: 'short', hour: 'numeric', ...(info ? { timeZone: info.tz } : {}) })}</small>
                        <WxIcon s={n.symbol} size={16} />
                        <b>{n.temp ?? '–'}°</b>
                      </li>
                    ))}
                  </ol>
                )}
                <dl className="wx-facts">
                  {times && (
                    <div>
                      <dt>Sun</dt>
                      <dd>{times.polar === 'day' ? 'Doesn’t set today' : times.polar === 'night' ? 'Doesn’t rise today' : info
                        ? <>Rises {timeIn(times.rise!, info.tz)} · sets {timeIn(times.set!, info.tz)}</>
                        : <>Rises {dayTime(times.rise!)} · sets {dayTime(times.set!)} <small>(your time)</small></>}</dd>
                    </div>
                  )}
                  {weather?.data && (weather.data.now.wind != null || weather.data.now.humidity != null) && (
                    <div><dt>Air</dt><dd>{[weather.data.now.wind != null && `Wind ${weather.data.now.wind} km/h`, weather.data.now.humidity != null && `humidity ${weather.data.now.humidity}%`].filter(Boolean).join(', ')}</dd></div>
                  )}
                  {info && <div><dt>Climate</dt><dd>{info.climate}</dd></div>}
                  {best.length > 0 && <div><dt>Best time</dt><dd>{monthRanges(best)}{goodNow && <em className="wx-good">In season now</em>}</dd></div>}
                  {picked === 'India' && <div><dt>Best time</dt><dd>Depends on the region: the hills in summer, the plains and beaches in winter</dd></div>}
                  {km > 0 && <div><dt>Distance</dt><dd>{km.toLocaleString('en-IN')} km from {me ? 'you' : 'New Delhi'}</dd></div>}
                  <div>
                    <dt>Fly to</dt>
                    <dd>
                      {fly ? `${fly.city.replace(/\s*\(.*\)\s*/, '')} (${fly.code})` : info?.city || displayName(picked)}
                      <button type="button" className="wx-fly" onClick={() => prefillSearch(flightsTo(picked))}>See flights</button>
                    </dd>
                  </div>
                </dl>
                {weather?.data && !info && <small className="wx-note">Forecast times are in your time zone.</small>}
              </section>

              {place ? (
                <ul className="wx-tours">
                  {place.tours.map((t) => (
                    <li key={t.slug}>
                      <button type="button" className="wx-tour" onClick={() => navigate(`/package/${t.slug}`)}>
                        <img src={t.imageUrl} alt="" loading="lazy" />
                        <span>
                          <b>{t.title}</b>
                          <small>{t.durationNights} nights · {t.destinationName}</small>
                          <em>{t.startingPrice > 0 ? <>From <strong>{formatPrice(t.startingPrice)}</strong></> : 'Price on request'}</em>
                        </span>
                      </button>
                      <button type="button" className="wx-enq" onClick={() => openLead({ pkg: t })}>Enquire</button>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="wx-empty">
                  <p>We don’t have a ready-made tour to {displayName(picked)} yet. Our team can plan one around your dates.</p>
                  <button type="button" className="wx-btn" onClick={() => openLead({ destination: displayName(picked) })}>Plan a trip to {displayName(picked)}</button>
                </div>
              )}
            </div>
          </>
        )}
      </aside>
    </section>
  );
};
