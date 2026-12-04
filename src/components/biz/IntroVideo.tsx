import React, { useEffect, useRef, useState } from 'react';
import { Play, CalendarCheck, ArrowRight, Volume2, VolumeX } from 'lucide-react';

/**
 * 20-second brand film on a loop, with its sound.
 * Browsers only allow sound after the visitor has tapped or clicked on the site, so:
 *  - if they already have, it plays with sound;
 *  - if not, it plays muted with a "Tap for sound" button (one tap turns the sound on from the start).
 * A sound on / off button is always there. With sound on, it pauses while it is off screen,
 * so nothing plays where the visitor can't see it. It loads only when it comes near the screen.
 */
export const IntroVideo: React.FC<{ src: string; poster: string; onBookDemo: () => void; onGetStarted: () => void }> = ({ src, poster, onBookDemo, onGetStarted }) => {
  const wrap = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [load, setLoad] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [muted, setMuted] = useState(true);
  const inView = useRef(false);
  const wantSound = useRef(false);        // sound has been on (so later starts keep their place)
  const userMuted = useRef(false);        // the visitor pressed mute: never turn sound on for them again

  /** play with sound if the browser allows it (the visitor has tapped or clicked on the site), else stay muted */
  const tryWithSound = (v: HTMLVideoElement) => {
    const active = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive;
    if (userMuted.current || !v.muted || !active) return;
    if (!wantSound.current) v.currentTime = 0;                      // first time with sound: from the start
    v.muted = false;
    v.play().then(() => { wantSound.current = true; setBlocked(false); }).catch(() => { v.muted = true; v.play().catch(() => undefined); });
  };

  // load when near, and know when it is on screen
  useEffect(() => {
    const el = wrap.current;
    if (!el || !('IntersectionObserver' in window)) { setLoad(true); inView.current = true; return; }
    const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setLoad(true); near.disconnect(); } }, { rootMargin: '600px 0px' });
    const seen = new IntersectionObserver(([e]) => {
      inView.current = e.isIntersecting;
      const v = video.current;
      if (!v) return;
      if (e.isIntersecting) { tryWithSound(v); v.play().catch(() => undefined); }
      else if (!v.muted) v.pause();       // sound never plays off screen
    }, { threshold: 0.35 });
    near.observe(el);
    seen.observe(el);
    return () => { near.disconnect(); seen.disconnect(); };
  }, []);

  useEffect(() => {
    const v = video.current;
    if (!load || !v) return;
    const sync = () => setMuted(v.muted);
    v.addEventListener('volumechange', sync);
    // start muted (always allowed); sound comes on when it is in view and the browser allows it
    v.muted = true;
    v.play().then(() => { setBlocked(false); if (inView.current) tryWithSound(v); }).catch(() => setBlocked(true));
    // if something else pauses it (tab switch, OS), carry on when it is visible again
    const resume = () => {
      if (v.paused && document.visibilityState === 'visible' && (v.muted || inView.current)) v.play().catch(() => undefined);
    };
    v.addEventListener('pause', resume);
    document.addEventListener('visibilitychange', resume);
    return () => { v.removeEventListener('volumechange', sync); v.removeEventListener('pause', resume); document.removeEventListener('visibilitychange', resume); };
  }, [load]);

  const start = () => video.current?.play().then(() => setBlocked(false)).catch(() => undefined);

  const toggleSound = () => {
    const v = video.current;
    if (!v) return;
    if (v.muted) {
      v.muted = false;
      userMuted.current = false;
      if (!wantSound.current) { wantSound.current = true; v.currentTime = 0; }   // first time: hear it from the start
      v.play().then(() => setBlocked(false)).catch(() => undefined);
    } else { v.muted = true; userMuted.current = true; }
  };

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
          <button type="button" className="iv-big" onClick={() => { start(); toggleSound(); }} aria-label="Play video with sound"><Play size={28} fill="currentColor" /></button>
        )}
        {!blocked && (
          <button type="button" className={`iv-sound ${muted ? 'is-muted' : ''}`} onClick={toggleSound} aria-pressed={!muted} aria-label={muted ? 'Turn sound on' : 'Mute'}>
            {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
            <span>{muted ? 'Tap for sound' : 'Sound on'}</span>
          </button>
        )}
      </div>
      <div className="iv-cta">
        <button type="button" className="bz-btn is-primary is-lg" onClick={onBookDemo}><CalendarCheck size={18} /> Book a demo</button>
        <button type="button" className="bz-btn is-glass is-lg" onClick={onGetStarted}>Explore the marketplace <ArrowRight size={18} /></button>
      </div>
    </div>
  );
};
