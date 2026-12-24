import React, { useId } from 'react';

/** the owner's own icons (bed, plane, taxi, suitcase, phone ticket): pictures on white, blended into the card */
const Pic: React.FC<P & { name: string }> = ({ className, name }) => (
  <img className={`${className || ''} ni-pic`} src={`/images/icons/tab-${name}.webp`} alt="" width={48} height={48} aria-hidden="true" decoding="async" data-icon={name} />
);

/**
 * Travel category icons (search tabs and menu): one clean, solid yellow set, the way Expedia shows its
 * categories. Shapes follow Google's Material icons (Apache 2.0), filled with a sunshine-yellow gradient
 * and a soft darker-gold shadow underneath for depth: no outlines, no cartoon detail.
 */
type P = { className?: string };

const Yellow: React.FC<P & { d: string; name: string; rotate?: number }> = ({ className, d, name, rotate }) => {
  const id = `yi-${name}-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const tf = rotate ? `rotate(${rotate} 12 12)` : undefined;
  return (
    <svg className={className} viewBox="0 0 24 24" width="48" height="48" aria-hidden="true" focusable="false" data-icon={name}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFD84D" />
          <stop offset="1" stopColor="#F5B400" />
        </linearGradient>
      </defs>
      <g transform={tf}>
        <path d={d} fill="#C98A00" opacity=".28" transform="translate(0 .7)" />
        <path d={d} fill={`url(#${id})`} />
      </g>
    </svg>
  );
};

export const StaysIcon: React.FC<P> = ({ className }) => <Pic className={className} name="stays" />;

export const FlightsIcon: React.FC<P> = ({ className }) => <Pic className={className} name="flights" />;

export const CarsIcon: React.FC<P> = ({ className }) => <Pic className={className} name="cars" />;

export const PackagesIcon: React.FC<P> = ({ className }) => <Pic className={className} name="packages" />;

export const ThingsIcon: React.FC<P> = ({ className }) => <Pic className={className} name="things" />;

/** the owner's own ship picture (transparent), sized like the other tab pictures */
export const CruisesIcon: React.FC<P> = ({ className }) => <Pic className={className} name="cruises" />;

export const PlanAiIcon: React.FC<P> = ({ className }) => (
  <Yellow className={className} name="ai" d="M19 9l1.25-2.75L23 5l-2.75-1.25L19 1l-1.25 2.75L15 5l2.75 1.25L19 9zm-7.5.5L9 4 6.5 9.5 1 12l5.5 2.5L9 20l2.5-5.5L17 12l-5.5-2.5zM19 15l-1.25 2.75L15 19l2.75 1.25L19 23l1.25-2.75L23 19l-2.75-1.25L19 15z" />
);
