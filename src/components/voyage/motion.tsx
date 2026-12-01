import React, { useEffect, useRef, useState } from 'react';

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** True once the element has scrolled into view (stays true). */
export function useInView<T extends Element>(threshold = 0.18): [React.RefObject<T>, boolean] {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    if (!('IntersectionObserver' in window) || reduced()) {
      setSeen(true);
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold, rootMargin: '0px 0px -6% 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [seen, threshold]);
  return [ref, seen];
}

/** Wrapper that adds `.is-in` when scrolled into view; children animate via CSS. */
export const Reveal: React.FC<{ className?: string; as?: keyof JSX.IntrinsicElements; children: React.ReactNode; id?: string }> = ({
  className = '',
  as = 'div',
  children,
  id
}) => {
  const [ref, seen] = useInView<HTMLElement>();
  const Tag = as as React.ElementType;
  return (
    <Tag ref={ref} id={id} className={`mo ${seen ? 'is-in' : ''} ${className}`}>
      {children}
    </Tag>
  );
};

/** Headline whose words rise into place one after another. */
export const SplitWords: React.FC<{ text: string; className?: string; accent?: string[] }> = ({ text, className = '', accent = [] }) => (
  <span className={`mo-words ${className}`} aria-label={text}>
    {text.split(' ').map((w, i) => (
      <span key={i} className="mo-word" aria-hidden>
        <span style={{ ['--i' as string]: i } as React.CSSProperties} className={accent.includes(w.replace(/[.,]/g, '')) ? 'is-accent' : ''}>
          {w}
        </span>
      </span>
    ))}
  </span>
);

/** Number that counts up from 0 when `start` becomes true. */
export const CountUp: React.FC<{ to: number; start: boolean; ms?: number }> = ({ to, start, ms = 1400 }) => {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!start) return;
    if (reduced()) {
      setN(to);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / ms);
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [start, to, ms]);
  return <>{n}</>;
};
