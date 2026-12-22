import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { X, ChevronDown, ArrowRight, ArrowLeft, Play, Pause } from 'lucide-react';
import { TOURS } from '../components/biz/InteractiveDemos';
import { SceneFrame } from '../components/biz/DemoScenes';
import { BookDemo } from '../components/biz/BookDemo';
import { BizNav } from '../components/biz/BizNav';
import { navigate, usePageTitle } from '../router';

/**
 * Click-through product tour (Storylane style, like yellow.ai's interactive demos):
 * an intro box, then one screen per step with a pulsing hotspot and a tooltip — click it (or press →) for the next.
 * No assistant on this page: the product speaks for itself.
 */
export const InteractiveDemoPage: React.FC<{ slug: string }> = ({ slug }) => {
  const tour = TOURS.find((d) => d.slug === slug) || TOURS[0];
  const idx = TOURS.indexOf(tour);
  const next = TOURS[(idx + 1) % TOURS.length];
  const prevTour = TOURS[(idx - 1 + TOURS.length) % TOURS.length];
  const steps = tour.steps;
  const n = steps.length;
  usePageTitle(`${tour.module} · Interactive demo | TripGalileo`);

  // the step on screen; the tour plays by itself and rolls on into the next demo
  const [i, setI] = useState(0);
  const [auto, setAuto] = useState(true);   // autoplay on/off (pause button, space bar)
  const [hold, setHold] = useState(false);  // paused while the pointer rests on the tooltip
  const [t, setT] = useState(steps[0].t);
  const [settled, setSettled] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const prev = useRef(-1);

  const win = useRef<HTMLDivElement>(null);
  const spot = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLButtonElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const [, bump] = useState(0);

  // ?step=3 opens the tour at step 3 (handy for sharing one feature)
  useEffect(() => {
    const s = Number(new URLSearchParams(window.location.search).get('step'));
    prev.current = -1;
    setI(s > 0 ? Math.min(n - 1, s - 1) : 0);
  }, [tour.slug, n]);

  // play the scene forward to the step's moment, then show the hotspot
  const step = steps[Math.max(0, Math.min(n - 1, i))];
  useEffect(() => {
    const p = prev.current >= 0 && prev.current < n ? steps[prev.current] : null;
    const from = p && p.scene === step.scene && p.t <= step.t ? p.t : Math.max(0, step.t - 1400);
    const dur = Math.min(1800, Math.max(350, step.t - from));
    prev.current = i;
    setSettled(false);
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / dur);
      setT(from + (step.t - from) * k);
      if (k < 1) raf = requestAnimationFrame(tick);
      else setSettled(true);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [i, n, step, steps]);

  // past the last step: straight into the next demo (no end screen)
  const go = useCallback((k: number) => {
    if (k >= n) { navigate(`/interactive-demo/${next.slug}`); return; }
    // before the first step: back into the previous demo, at its last step
    if (k < 0) { navigate(`/interactive-demo/${prevTour.slug}?step=${prevTour.steps.length}`); return; }
    setI(k);
  }, [n, next.slug, prevTour]);

  // autoplay: each step stays long enough to read its note, then moves on
  const dwell = 3200 + step.tip.length * 40;
  useEffect(() => {
    if (!settled || !auto || hold || demoOpen) return;
    const id = window.setTimeout(() => go(i + 1), dwell);
    return () => window.clearTimeout(id);
  }, [settled, auto, hold, demoOpen, dwell, go, i]);

  // keyboard
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (demoOpen) return;
      if (e.key === ' ') { e.preventDefault(); setAuto((a) => !a); }
      if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); go(i + 1); }
      if (e.key === 'ArrowLeft') go(i - 1);
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [go, i, demoOpen]);

  // hide the floating assistant and WhatsApp bubble here
  useEffect(() => {
    document.documentElement.classList.add('tg-demo-page');
    return () => document.documentElement.classList.remove('tg-demo-page');
  }, []);

  // re-place the hotspot when the window resizes
  useEffect(() => {
    const el = win.current;
    if (!el) return;
    const ro = new ResizeObserver(() => bump((x) => x + 1));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // place spotlight, hotspot and tooltip on the target element (screen pixels, outside the scaled canvas)
  useLayoutEffect(() => {
    const w = win.current, s = spot.current, d = dot.current, tp = tip.current;
    if (!w || !s || !d || !tp) return;
    const target = w.querySelector(`[data-c="${step.at}"]`) as HTMLElement | null;
    if (!target) return;
    const wr = w.getBoundingClientRect();
    const r = target.getBoundingClientRect();
    const x = r.left - wr.left, y = r.top - wr.top;
    const pad = 6;
    Object.assign(s.style, { left: `${x - pad}px`, top: `${y - pad}px`, width: `${r.width + pad * 2}px`, height: `${r.height + pad * 2}px` });
    const big = r.width > 280 || r.height > 140;
    const tw = tp.offsetWidth, th = tp.offsetHeight;
    const W = wr.width, H = wr.height, gap = 20, m = 10;
    let cx: number, cy: number, left: number, top: number, side: 'below' | 'above' | 'right' | 'left';
    const besideTop = (yy: number) => Math.max(m, Math.min(H - th - m, yy));
    if (big && W - (x + r.width) > tw + gap + m) {
      // room on the right of a big area: sit beside it, never on top of what it describes
      side = 'right'; cx = x + r.width; cy = y + Math.min(48, r.height / 2);
      left = cx + gap; top = besideTop(cy - 28);
    } else if (big && x > tw + gap + m) {
      side = 'left'; cx = x; cy = y + Math.min(48, r.height / 2);
      left = cx - gap - tw; top = besideTop(cy - 28);
    } else if (big && y + r.height + gap + th < H - m) {
      side = 'below'; cx = x + r.width / 2; cy = y + r.height;
      left = Math.max(m, Math.min(W - tw - m, cx - tw / 2)); top = cy + gap;
    } else if (big && y - gap - th > m) {
      side = 'above'; cx = x + r.width / 2; cy = y;
      left = Math.max(m, Math.min(W - tw - m, cx - tw / 2)); top = cy - gap - th;
    } else {
      // small element (or no room around a big one): the dot sits on its edge, tooltip above or below
      cx = big ? x + r.width / 2 : r.width > 90 ? x + r.width - 4 : x + r.width / 2;
      cy = big ? y + 2 : y + r.height / 2;
      const below = cy + gap + th < H - m && (cy < H * 0.62 || cy - gap - th < m);
      side = below ? 'below' : 'above';
      left = Math.max(m, Math.min(W - tw - m, cx - tw / 2));
      top = below ? cy + gap : cy - gap - th;
    }
    Object.assign(d.style, { left: `${cx}px`, top: `${cy}px` });
    Object.assign(tp.style, { left: `${left}px`, top: `${top}px` });
    tp.style.setProperty('--ax', `${cx - left}px`);
    tp.style.setProperty('--ay', `${cy - top}px`);
    tp.dataset.side = side;
  });


  return (
    <div className="tp-tour">
      <div className="bz tp-nav-wrap"><BizNav solid onBookDemo={() => setDemoOpen(true)} /></div>
      <div className="dmp-top">
        <div className="dmp-switch">
          <button type="button" className="dmp-switch-btn" onClick={() => setMenu(!menu)} aria-expanded={menu}>
            <small>Interactive demo</small><b>{tour.module}</b><ChevronDown size={16} />
          </button>
          {menu && (
            <div className="dmp-menu" onMouseLeave={() => setMenu(false)}>
              {TOURS.map((d) => (
                <button key={d.slug} type="button" className={d.slug === tour.slug ? 'is-on' : ''} onClick={() => { setMenu(false); navigate(`/interactive-demo/${d.slug}`); }}>
                  <b>{d.module}</b><small>{d.steps.length} steps</small>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="dmp-top-r">
          <button type="button" className="dmp-back" onClick={() => navigate('/business')}><X size={16} /> Close demo</button>
        </div>
      </div>

      <div className="tp-stage">
        <div ref={win} className="tp-win">
          <SceneFrame scene={step.scene} t={t} />

          <div className={`tp-layer ${settled ? 'is-on' : ''}`} key={`${tour.slug}-${i}`}>
            <div ref={spot} className={`tp-spot ${step.spot ? 'is-dim' : ''}`} />
            <button ref={dot} type="button" className="tp-dot" onClick={() => go(i + 1)} aria-label="Next step"><i /></button>
            <div ref={tip} className={`tp-tip ${step.tip.length > 80 ? 'is-wide' : ''}`} onClick={() => go(i + 1)} onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} role="button" tabIndex={0}>
              <p>{step.tip}</p>
              <span className="tp-tip-f">
                <small>{i + 1} / {n}</small>
                <button type="button" className="tp-back" onClick={(e) => { e.stopPropagation(); go(i - 1); }}><ArrowLeft size={14} /> Back</button>
                <b>{i === n - 1 ? `Next: ${next.module}` : 'Next'} <ArrowRight size={14} /></b>
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="tp-bar">
        <button type="button" className="tp-nav" onClick={() => go(i - 1)} aria-label="Back" title={i === 0 ? `Back to ${prevTour.module}` : 'Back'}><ArrowLeft size={17} /></button>
        <button type="button" className="tp-nav" onClick={() => setAuto(!auto)} aria-label={auto ? 'Pause' : 'Play'} title={auto ? 'Pause' : 'Play'}>{auto ? <Pause size={16} /> : <Play size={16} />}</button>
        <div className="tp-segs">
          {steps.map((s, k) => (
            <button key={k} type="button" title={s.tip} onClick={() => go(k)} className={k < i ? 'is-done' : k === i ? 'is-on' : ''}>
              <i>{k === i && <b key={`${tour.slug}-${i}-${settled}`} className={settled && auto && !hold && !demoOpen ? 'is-run' : ''} style={{ animationDuration: `${dwell}ms` }} />}</i>
            </button>
          ))}
        </div>
        <span className="tp-count">{i + 1} / {n}</span>
        <button type="button" className="tp-nav is-next" onClick={() => go(i + 1)}>{i === n - 1 ? 'Next demo' : 'Next'} <ArrowRight size={17} /></button>
      </div>

      <BookDemo open={demoOpen} onClose={() => setDemoOpen(false)} />
    </div>
  );
};
