import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, Clock, Globe2, Map as MapIcon, Minus, Plus, X } from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { navigate } from '../../router';
import { ALL_PACKAGES } from '../../data/catalog';
import { formatPrice } from '../../utils/currency';
import { GlobeScene } from './globe/GlobeScene';
import { Place, displayName, placesFrom } from './globe/places';

/**
 * The top of /explore: a 3D globe that turns by itself. Tap it and it breaks apart into a flat world
 * map; tap a country (or its pin) and its tours slide in. Tours come from the live CRM catalogue.
 */
export const WorldExplorer: React.FC<{ onSeeAll: () => void }> = ({ onSeeAll }) => {
  const { catalogStatus, openLead } = useSite();
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<GlobeScene | null>(null);
  const pinEls = useRef<Record<string, HTMLButtonElement | null>>({});
  const [mode, setMode] = useState<'globe' | 'map'>('globe');
  const [moving, setMoving] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  // the catalogue is swapped for the CRM's once it arrives (catalogStatus changes then)
  const places = useMemo(() => placesFrom(ALL_PACKAGES), [catalogStatus]);
  const tourCountries = useMemo(() => new Set(places.map((p) => p.country)), [places]);
  const place: Place | null = picked ? places.find((p) => p.country === picked) || null : null;

  const pick = (country: string) => {
    setPicked(country);
    scene.current?.select(country);
  };
  const close = () => {
    setPicked(null);
    scene.current?.select(null);
  };

  useEffect(() => {
    if (!host.current) return;
    let s: GlobeScene;
    try {
      s = new GlobeScene(host.current, {
        tourCountries,
        reducedMotion: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
        onPick: (c) => pick(c),
        onMode: (m) => { setMode(m); setMoving(false); }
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
    const phone = window.innerWidth <= 760;
    const labelW = (p: Place) => {
      const name = displayName(p.country).length * (phone ? 6.6 : 7.4) + 20;
      return phone ? name : Math.max(name, `${p.tours.length} tours · from ${formatPrice(p.from)}`.length * 6.2 + 20);
    };
    scene.current?.setPins(places.map((p) => ({ el: pinEls.current[p.country]!, country: p.country, lat: p.lat, lon: p.lon, weight: p.tours.length, labelW: labelW(p) })).filter((p) => p.el));
  }, [places, tourCountries]);

  useEffect(() => {
    if (!picked) return;
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  });

  const toMap = () => { setMoving(true); scene.current?.toMap(); };
  const toGlobe = () => { close(); setMoving(true); scene.current?.toGlobe(); };

  const pinClick = (country: string) => {
    if (mode === 'globe') { toMap(); setTimeout(() => pick(country), 900); }
    else if (scene.current?.crowded(country)) scene.current.focus(country);   // two pins under one finger: zoom in first
    else pick(country);
  };

  return (
    <section className={`wx is-${mode} ${moving ? 'is-moving' : ''} ${picked ? 'has-panel' : ''}`} aria-label="Explore tours on the world map">
      <div className="wx-stars" aria-hidden="true" />
      <div className="wx-head">
        <span className="wx-kicker">Explore the world</span>
        <h1>Where to next?</h1>
        <p>{mode === 'map' ? 'Tap a gold country to see its tours.' : 'Spin the globe, then tap it to open the world map.'}</p>
      </div>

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

      {mode === 'map' && (
        <div className="wx-zoom">
          <button type="button" onClick={() => scene.current?.zoom(0.7)} aria-label="Zoom in"><Plus size={18} /></button>
          <button type="button" onClick={() => scene.current?.zoom(1 / 0.7)} aria-label="Zoom out"><Minus size={18} /></button>
        </div>
      )}

      {failed && (
        <div className="wx-fallback">
          {places.map((p) => (
            <button key={p.country} type="button" onClick={() => pick(p.country)}>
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

      <aside className={`wx-panel ${place || picked ? 'is-open' : ''}`} aria-hidden={!picked} aria-label={picked ? `Tours in ${displayName(picked)}` : undefined}>
        {picked && (
          <>
            <div className="wx-panel-head">
              <button type="button" className="wx-x" onClick={close} aria-label="Close"><X size={18} /></button>
              <span className="wx-kicker">{place ? `${place.tours.length} tour${place.tours.length > 1 ? 's' : ''}` : 'No tours yet'}</span>
              <h2>{displayName(picked)}</h2>
              {place && place.from > 0 && <p>From {formatPrice(place.from)} per person</p>}
            </div>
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
            <button type="button" className="wx-back" onClick={close}><ArrowLeft size={15} /> Back to the map</button>
          </>
        )}
      </aside>
    </section>
  );
};
