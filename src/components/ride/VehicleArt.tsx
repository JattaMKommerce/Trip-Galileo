import React from 'react';

/**
 * Side-view drawings of each kind of vehicle for the ride options (like the pictures in taxi apps).
 * They show the kind, not the car itself: the real car's photos show once a driver takes the ride.
 */

const Wheel: React.FC<{ x: number; y?: number; r?: number }> = ({ x, y = 47, r = 7 }) => (
  <g>
    <circle cx={x} cy={y} r={r} fill="#1E2130" />
    <circle cx={x} cy={y} r={r * 0.45} fill="#C9CCD6" />
  </g>
);

const CARS: Record<string, { body: string; glass: string; color: string; wheels: [number, number] }> = {
  hatchback: { body: 'M14 44 L16 33 Q20 27 30 25 L44 18 Q52 15 64 15 L78 16 Q86 18 90 26 L96 30 Q104 32 105 38 L106 44 Z', glass: 'M36 26 L47 20 Q53 18 62 18 L62 27 Z M66 18 L77 19 Q83 21 86 27 L66 27 Z', color: '#F15B50', wheels: [30, 88] },
  sedan: { body: 'M8 44 L9 36 Q12 31 24 29 L40 20 Q48 16 60 16 L72 16 Q82 17 90 25 L100 29 Q110 31 112 37 L112 44 Z', glass: 'M42 27 L50 21 Q55 19 61 19 L61 27 Z M65 19 L72 19 Q79 20 85 27 L65 27 Z', color: '#2E3246', wheels: [28, 92] },
  suv: { body: 'M8 44 L8 30 Q9 24 16 22 L28 14 Q32 11 40 11 L86 11 Q94 11 98 18 L104 26 Q112 28 112 36 L112 44 Z', glass: 'M30 23 L38 15 L56 15 L56 23 Z M60 15 L84 15 Q90 15 93 23 L60 23 Z', color: '#3D6B5C', wheels: [28, 92] },
  muv: { body: 'M6 44 L6 28 Q7 22 14 20 L26 13 Q30 11 38 11 L94 11 Q101 11 104 18 L108 26 Q114 28 114 36 L114 44 Z', glass: 'M27 22 L35 15 L52 15 L52 22 Z M56 15 L74 15 L74 22 L56 22 Z M78 15 L92 15 Q97 15 99 22 L78 22 Z', color: '#B8873A', wheels: [26, 94] },
  luxury: { body: 'M6 44 L7 37 Q10 32 22 30 L40 21 Q50 16 62 16 L74 16 Q86 17 94 25 L104 29 Q113 31 114 38 L114 44 Z', glass: 'M44 27 L52 21 Q57 19 63 19 L63 27 Z M67 19 L74 19 Q82 20 88 27 L67 27 Z', color: '#111318', wheels: [27, 93] },
  tempo_traveller: { body: 'M6 44 L6 16 Q6 9 14 9 L96 9 Q104 9 108 18 L112 28 Q114 32 114 36 L114 44 Z', glass: 'M12 14 L28 14 L28 24 L12 24 Z M32 14 L48 14 L48 24 L32 24 Z M52 14 L68 14 L68 24 L52 24 Z M72 14 L90 14 L90 24 L72 24 Z M94 14 L100 14 Q104 16 106 24 L94 24 Z', color: '#5E7FA8', wheels: [24, 94] }
};

export const VehicleArt: React.FC<{ category: string; className?: string }> = ({ category, className }) => {
  if (category === 'bike')
    return (
      <svg viewBox="0 0 120 60" className={className} aria-hidden="true">
        <ellipse cx="60" cy="55" rx="44" ry="3" fill="#000" opacity=".08" />
        <path d="M34 44 Q36 30 52 30 L72 30 Q78 30 80 24 L84 14 L90 14 L86 28 Q84 36 90 42 L80 44 Z" fill="#F15B50" />
        <path d="M46 30 Q46 22 58 22 L70 22 Q74 22 74 26 L74 30 Z" fill="#2E3246" />
        <path d="M84 14 L94 12" stroke="#1E2130" strokeWidth="3" strokeLinecap="round" />
        <Wheel x={34} r={9} />
        <Wheel x={90} r={9} />
      </svg>
    );
  if (category === 'auto')
    return (
      <svg viewBox="0 0 120 60" className={className} aria-hidden="true">
        <ellipse cx="60" cy="55" rx="44" ry="3" fill="#000" opacity=".08" />
        <path d="M20 44 L20 22 Q20 10 34 10 L76 10 Q86 10 90 20 L98 36 Q100 42 96 44 Z" fill="#2F8F5B" />
        <path d="M20 22 Q20 10 34 10 L76 10 Q86 10 90 20 L20 20 Z" fill="#F4C430" />
        <path d="M28 24 L52 24 L52 36 L28 36 Z" fill="#CFE6F5" opacity=".9" />
        <path d="M58 22 L82 22 L90 36 L58 36 Z" fill="#CFE6F5" opacity=".9" />
        <Wheel x={34} r={8} />
        <Wheel x={92} r={7} />
      </svg>
    );
  const c = CARS[category] || CARS.sedan!;
  return (
    <svg viewBox="0 0 120 60" className={className} aria-hidden="true">
      <ellipse cx="60" cy="54" rx="50" ry="3" fill="#000" opacity=".08" />
      <path d={c.body} fill={c.color} />
      <path d={c.glass} fill="#CFE6F5" />
      <rect x="104" y="34" width="6" height="3" rx="1.5" fill="#FFE7A3" />
      <rect x="8" y="35" width="5" height="3" rx="1.5" fill="#FF8A80" />
      <Wheel x={c.wheels[0]} />
      <Wheel x={c.wheels[1]} />
    </svg>
  );
};

/** a small top-view car for the map (rotated to the way it is driving) */
export function carIconHtml(wheels: number, heading: number | null, me = false): string {
  const color = me ? '#F15B50' : wheels === 2 ? '#2E3246' : wheels === 3 ? '#2F8F5B' : '#1E2130';
  const shape =
    wheels === 2
      ? `<rect x="11" y="4" width="6" height="20" rx="3" fill="${color}"/><circle cx="14" cy="11" r="3" fill="#fff" opacity=".85"/>`
      : wheels === 3
        ? `<path d="M14 3 L21 10 L21 24 L7 24 L7 10 Z" fill="${color}"/><rect x="9" y="12" width="10" height="5" rx="1" fill="#F4C430"/>`
        : `<rect x="8" y="3" width="12" height="22" rx="4" fill="${color}"/><rect x="9.5" y="7" width="9" height="4.5" rx="1.2" fill="#CFE6F5"/><rect x="9.5" y="17" width="9" height="3.5" rx="1.2" fill="#CFE6F5"/>`;
  return `<div class="rd-car" style="transform: rotate(${heading ?? 0}deg)"><svg viewBox="0 0 28 28" width="28" height="28">${shape}</svg></div>`;
}
