import React, { useEffect, useRef, useState } from 'react';
import { Play, CalendarCheck, ArrowRight } from 'lucide-react';

/**
 * 20-second brand film that plays on a continuous loop (muted, no controls).
 * It starts loading when it comes near the screen and never stops after that.
 * A play button appears only if the browser blocks autoplay (e.g. phone battery-saver mode).
 */
export const IntroVideo: React.FC<{ src: string; poster: string; onBookDemo: () => void; onGetStarted: () => void }> = ({ src, poster, onBookDemo, onGetStarted }) => {
  const wrap = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [load, setLoad] = useState(false);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    const el = wrap.current;
    if (!el || !('IntersectionObserver' in window)) { setLoad(true); return; }
    const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setLoad(true); near.disconnect(); } }, { rootMargin: '600px 0px' });
    near.observe(el);
    return () => near.disconnect();
  }, []);

  useEffect(() => {
    const v = video.current;
    if (!load || !v) return;
    v.muted = true;
    v.play().then(() => setBlocked(false)).catch(() => setBlocked(true));
    // If anything pauses it (tab switch, OS), start again as soon as possible.
    const resume = () => { if (v.paused && document.visibilityState === 'visible') v.play().catch(() => setBlocked(true)); };
    v.addEventListener('pause', resume);
    document.addEventListener('visibilitychange', resume);
    return () => { v.removeEventListener('pause', resume); document.removeEventListener('visibilitychange', resume); };
  }, [load]);

  const start = () => video.current?.play().then(() => setBlocked(false)).catch(() => undefined);

  return (
    <div className="iv">
      <div ref={wrap} className="iv-frame is-playing">
        <video
          ref={video}
          src={load ? src : undefined}
          poster={poster}
          muted
          loop
          autoPlay
          playsInline
          preload="none"
          disablePictureInPicture
          aria-label="TripGalileo in 20 seconds"
        />
        {blocked && (
          <button type="button" className="iv-big" onClick={start} aria-label="Play video"><Play size={28} fill="currentColor" /></button>
        )}
      </div>
      <div className="iv-cta">
        <button type="button" className="bz-btn is-primary is-lg" onClick={onBookDemo}><CalendarCheck size={18} /> Book a demo</button>
        <button type="button" className="bz-btn is-glass is-lg" onClick={onGetStarted}>Explore the marketplace <ArrowRight size={18} /></button>
      </div>
    </div>
  );
};
