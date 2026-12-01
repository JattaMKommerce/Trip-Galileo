import React from 'react';
import { useInView } from './motion';

export type Tone = 'white' | 'sand' | 'sky' | 'mist';

interface SectionProps {
  id?: string;
  tone?: Tone;
  kicker?: string;
  title: React.ReactNode;
  sub?: React.ReactNode;
  /** Tabs / filters shown centred under the heading */
  controls?: React.ReactNode;
  /** Buttons / links centred under the content */
  foot?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

/**
 * One layout for every homepage section: a centred heading (kicker, title, one line),
 * optional controls under it, the content, and an optional centred footer.
 * Sections alternate background tones so each one reads as its own block.
 */
export const Section: React.FC<SectionProps> = ({ id, tone = 'white', kicker, title, sub, controls, foot, className = '', children }) => {
  const [ref, seen] = useInView<HTMLDivElement>(0.25);
  return (
    <section id={id} className={`hs hs-${tone} ${className}`}>
      <div className="container">
        <header ref={ref} className={`hs-head ${seen ? 'is-in' : ''}`}>
          {kicker && <span className="hs-kicker">{kicker}</span>}
          <h2 className="hs-title">{title}</h2>
          {sub && <p className="hs-sub">{sub}</p>}
          {controls && <div className="hs-controls">{controls}</div>}
        </header>
        {children}
        {foot && <div className="hs-foot">{foot}</div>}
      </div>
    </section>
  );
};

/** Centred segmented tabs (used for region switches). */
export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: Array<[T, string]>; onChange: (v: T) => void; label: string }) {
  return (
    <div className="hs-seg" role="tablist" aria-label={label}>
      {options.map(([k, l]) => (
        <button key={k} type="button" role="tab" aria-selected={value === k} className={value === k ? 'is-on' : ''} onClick={() => onChange(k)}>
          {l}
        </button>
      ))}
    </div>
  );
}
