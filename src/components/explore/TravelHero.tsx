import React, { useEffect, useRef, useState } from 'react';

const SLOGAN_STEP = 0.035;

/**
 * The slogan moves like a wave, letter by letter, and a small dog takes the place of the full stop (we are pet
 * friendly). It plays every time the page opens or is reloaded, when the visitor comes back to the page or the tab,
 * and when they scroll back up to it.
 */
const WaveLine: React.FC<{ text: string }> = ({ text }) => {
  const [play, setPlay] = useState(0);
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const again = () => setPlay((n) => n + 1);
    // back to the tab, or back to the page from the browser history
    const seen = () => { if (document.visibilityState === 'visible') again(); };
    const shown = (e: PageTransitionEvent) => { if (e.persisted) again(); };
    document.addEventListener('visibilitychange', seen);
    window.addEventListener('pageshow', shown);
    // scrolled away and back up again
    let away = false;
    const io = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(([e]) => {
      if (!e) return;
      if (!e.isIntersecting) away = true;
      else if (away) { away = false; again(); }
    }, { threshold: 0.2 });
    if (ref.current && io) io.observe(ref.current);
    return () => { document.removeEventListener('visibilitychange', seen); window.removeEventListener('pageshow', shown); io?.disconnect(); };
  }, []);
  let i = 0;
  const words = text.split(' ');
  return (
    <h1 ref={ref} className="th-wave" aria-label={`${text}.`}>
      <span key={play} aria-hidden="true" className="th-wave-in">
        {words.map((w, wi) => (
          <React.Fragment key={wi}>
            <span className="th-wave-w">
              {[...w].map((c) => <span key={i} className="th-wave-c" style={{ animationDelay: `${(i++) * SLOGAN_STEP}s` }}>{c}</span>)}
              {wi === words.length - 1 && <span className="th-wave-dog" style={{ animationDelay: `${i * SLOGAN_STEP + 0.35}s` }}><picture><source type="image/webp" srcSet="/images/home/dog-mark.webp" /><img src="/images/home/dog-mark.png" alt="" width={261} height={200} /></picture></span>}
            </span>
            {wi < words.length - 1 && ' '}
          </React.Fragment>
        ))}
      </span>
    </h1>
  );
};

/**
 * The first screen of the traveller site, laid out like Expedia's: one wide photo (Mount Fuji, the
 * Chureito pagoda and cherry blossom) in a box with large rounded corners on all four sides, a centred
 * headline, and the search box overlapping its bottom edge (SuperSearch, unchanged). No slideshow.
 */
export const TravelHero: React.FC<{ onExplore: () => void }> = () => (
  <section className="th th-one th-ex" aria-label="TripGalileo">
    <div className="th-frame">
      <picture>
        <source type="image/webp" srcSet="/images/hero/japan-fuji.webp" />
        <img className="th-photo is-on" src="/images/hero/japan-fuji.jpg" alt="Mount Fuji behind a red pagoda and cherry blossom in Japan" loading="eager" {...{ fetchpriority: 'high' }} width={1672} height={941} />
      </picture>
      <div className="th-shade" aria-hidden="true" />
      <div className="th-in">
        <div className="th-copy">
          <WaveLine text="See the world, your way, with us" />
        </div>
      </div>
    </div>
  </section>
);

/** why it is worth signing up: plain benefits that are all real on the site today */
