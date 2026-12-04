import React from 'react';
import { UserPlus, ListChecks, Rocket } from 'lucide-react';
import { useInView } from '../voyage/motion';

/* ── Getting started: a line draws through three steps ── */
const STEPS = [
  { icon: UserPlus, t: 'Say hello', d: 'Book a demo or sign up as a partner.' },
  { icon: ListChecks, t: 'Add your packages', d: 'They go live on the marketplace after a quick review.' },
  { icon: Rocket, t: 'Start selling', d: 'Handle enquiries, quotes and bookings in one place.' }
];

export const StepsLine: React.FC = () => {
  const [ref, seen] = useInView<HTMLOListElement>(0.4);
  return (
    <ol ref={ref} className={`sl ${seen ? 'is-in' : ''}`}>
      {STEPS.map((s, k) => {
        const I = s.icon;
        return (
          <li key={s.t} style={{ ['--k' as string]: k } as React.CSSProperties}>
            <span className="sl-ic"><I size={22} /></span>
            <b>{s.t}</b>
            <p>{s.d}</p>
          </li>
        );
      })}
    </ol>
  );
};
