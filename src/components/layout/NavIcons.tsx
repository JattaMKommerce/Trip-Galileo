import React from 'react';

/**
 * Illustrated icons for the travel categories under the menu bar (TripGalileo's own drawings,
 * in the summer colours: blue, navy, sunshine yellow and pale blue). Each is a small 48 × 48 picture with soft
 * shading and a floor shadow, so the row reads like a set of objects rather than line icons.
 */
type P = { className?: string };
const Svg: React.FC<React.PropsWithChildren<P & { id: string }>> = ({ className, id, children }) => (
  <svg className={className} viewBox="0 0 48 48" width="48" height="48" aria-hidden="true" focusable="false" data-icon={id}>
    {children}
  </svg>
);
const Shadow = () => <ellipse cx="24" cy="43" rx="15" ry="2.4" fill="#191E3B" opacity=".13" />;
const Coral = ({ id }: { id: string }) => (
  <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stopColor="#8DB6F2" />
    <stop offset="1" stopColor="#1668E3" />
  </linearGradient>
);

export const StaysIcon: React.FC<P> = ({ className }) => (
  <Svg className={className} id="stays">
    <defs>
      <Coral id="ni-bed" />
      <linearGradient id="ni-head" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3A4266" /><stop offset="1" stopColor="#191E3B" /></linearGradient>
    </defs>
    <Shadow />
    <rect x="8" y="37" width="3.4" height="5" rx="1.2" fill="#191E3B" />
    <rect x="36.6" y="37" width="3.4" height="5" rx="1.2" fill="#191E3B" />
    <rect x="7" y="9" width="34" height="22" rx="6" fill="url(#ni-head)" />
    <rect x="10" y="12" width="28" height="3" rx="1.5" fill="#fff" opacity=".16" />
    <rect x="10.5" y="18" width="12" height="8.5" rx="3.6" fill="#F3F7FC" />
    <rect x="25.5" y="18" width="12" height="8.5" rx="3.6" fill="#F3F7FC" />
    <path d="M11 24.6h11M26 24.6h11" stroke="#D7E2F1" strokeWidth="1.4" strokeLinecap="round" />
    <rect x="5" y="25" width="38" height="13" rx="4.5" fill="url(#ni-bed)" />
    <rect x="5" y="25" width="38" height="4.2" rx="2.1" fill="#BBD3F7" opacity=".75" />
    <path d="M22 29.5v8.5" stroke="#0F4FB5" strokeWidth="1.2" opacity=".45" />
  </Svg>
);

export const FlightsIcon: React.FC<P> = ({ className }) => (
  <Svg className={className} id="flights">
    <defs>
      <linearGradient id="ni-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFFFFF" /><stop offset="1" stopColor="#DCE3EC" /></linearGradient>
      <Coral id="ni-wing" />
    </defs>
    <Shadow />
    <g transform="rotate(-38 24 23)">
      <path d="M18.5 21 H27 L17.5 6.5 H13.6 Z" fill="url(#ni-wing)" />
      <path d="M18.5 26 H27 L17.5 40.5 H13.6 Z" fill="#3F84E8" />
      <path d="M8.6 21.4 H12.6 L9.6 14.5 H7.4 Z" fill="url(#ni-wing)" />
      <path d="M8.6 25.6 H12.6 L9.6 31.5 H7.4 Z" fill="#3F84E8" />
      <rect x="5.5" y="20.2" width="36.5" height="6.6" rx="3.3" fill="url(#ni-body)" stroke="#C3CBD8" strokeWidth=".6" />
      <path d="M37.6 21.2 Q41.2 21.6 41.6 23.5 L37.6 23.5 Z" fill="#191E3B" />
      {[20, 23.5, 27, 30.5, 34].map((x) => <circle key={x} cx={x} cy="23" r="1" fill="#6FB7E8" />)}
      <rect x="6" y="25" width="35" height="1.2" rx=".6" fill="#4A8BE9" opacity=".55" />
    </g>
  </Svg>
);

export const CarsIcon: React.FC<P> = ({ className }) => (
  <Svg className={className} id="cars">
    <defs>
      <Coral id="ni-car" />
      <linearGradient id="ni-glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#D8F0FF" /><stop offset="1" stopColor="#79BDEB" /></linearGradient>
    </defs>
    <Shadow />
    <rect x="9" y="34" width="7.5" height="8" rx="2.4" fill="#191E3B" />
    <rect x="31.5" y="34" width="7.5" height="8" rx="2.4" fill="#191E3B" />
    <path d="M12.5 23 L15.6 13.2 Q16.4 10.8 19 10.8 H29 Q31.6 10.8 32.4 13.2 L35.5 23 Z" fill="#2E78E6" />
    <path d="M15.6 22 L18 14.4 Q18.4 13.4 19.5 13.4 H28.5 Q29.6 13.4 30 14.4 L32.4 22 Z" fill="url(#ni-glass)" />
    <path d="M19.5 14.6 L22.5 14.6 L20 21" stroke="#fff" strokeWidth="1.2" opacity=".6" strokeLinecap="round" fill="none" />
    <ellipse cx="7.4" cy="21.8" rx="2.6" ry="1.7" fill="#2E78E6" />
    <ellipse cx="40.6" cy="21.8" rx="2.6" ry="1.7" fill="#2E78E6" />
    <rect x="6" y="21.5" width="36" height="15" rx="5.5" fill="url(#ni-car)" />
    <rect x="8" y="22.6" width="32" height="2.4" rx="1.2" fill="#BBD3F7" opacity=".7" />
    <rect x="9" y="26.6" width="7.4" height="4.4" rx="2.2" fill="#FEF0A8" />
    <rect x="31.6" y="26.6" width="7.4" height="4.4" rx="2.2" fill="#FEF0A8" />
    <rect x="19" y="27.4" width="10" height="3" rx="1.5" fill="#191E3B" />
    <rect x="8" y="32.6" width="32" height="3.2" rx="1.6" fill="#1257C7" />
    <rect x="20.6" y="32.9" width="6.8" height="2.6" rx=".8" fill="#FCDB32" />
  </Svg>
);

export const PackagesIcon: React.FC<P> = ({ className }) => (
  <Svg className={className} id="packages">
    <defs><Coral id="ni-case" /></defs>
    <Shadow />
    <path d="M19 12.5 V8.4 Q19 6 21.4 6 H26.6 Q29 6 29 8.4 V12.5" stroke="#191E3B" strokeWidth="2.6" fill="none" strokeLinecap="round" />
    <circle cx="16.5" cy="41" r="2.2" fill="#191E3B" />
    <circle cx="31.5" cy="41" r="2.2" fill="#191E3B" />
    <rect x="11.5" y="11.5" width="25" height="28" rx="5.5" fill="url(#ni-case)" />
    <rect x="16.4" y="11.5" width="2.6" height="28" fill="#BBD3F7" opacity=".55" />
    <rect x="29" y="11.5" width="2.6" height="28" fill="#BBD3F7" opacity=".55" />
    <rect x="11.5" y="11.5" width="25" height="4" rx="2" fill="#fff" opacity=".18" />
    <circle cx="24" cy="27" r="5.4" fill="#F3F7FC" />
    <path d="M24 31 V25.4 M24 25.4 Q21.4 23.4 19.8 24.6 M24 25.4 Q26.6 23.4 28.2 24.6 M24 25.4 Q22.6 22.2 21 22.4 M24 25.4 Q25.4 22.2 27 22.4" stroke="#2E8B57" strokeWidth="1.3" fill="none" strokeLinecap="round" />
    <g transform="rotate(14 35 19)">
      <path d="M33.5 14 V12" stroke="#191E3B" strokeWidth="1" />
      <rect x="30.5" y="14" width="7.5" height="9.5" rx="1.6" fill="#FCDB32" />
      <circle cx="34.2" cy="16.4" r="1" fill="#191E3B" />
    </g>
  </Svg>
);

export const ThingsIcon: React.FC<P> = ({ className }) => {
  const ticket = 'M10 15 H38 Q41 15 41 18 V21 A3 3 0 0 0 41 27 V30 Q41 33 38 33 H10 Q7 33 7 30 V27 A3 3 0 0 0 7 21 V18 Q7 15 10 15 Z';
  return (
    <Svg className={className} id="things">
      <defs>
        <linearGradient id="ni-tix" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FDE77A" /><stop offset="1" stopColor="#F2C200" /></linearGradient>
        <Coral id="ni-tix2" />
      </defs>
      <Shadow />
      <path d={ticket} fill="url(#ni-tix2)" transform="rotate(12 24 24) translate(1 -3)" />
      <path d={ticket} fill="url(#ni-tix)" transform="rotate(-10 24 24) translate(0 3)" />
      <g transform="rotate(-10 24 24) translate(0 3)">
        <path d="M31.5 17.5 V30.5" stroke="#fff" strokeWidth="1.4" strokeDasharray="2 2.2" strokeLinecap="round" />
        <path d="M19 18.6 l1.7 3.5 3.8.5 -2.8 2.6 .7 3.8 -3.4-1.8 -3.4 1.8 .7-3.8 -2.8-2.6 3.8-.5z" fill="#3D82E7" />
        <rect x="9.5" y="16.6" width="20" height="1.6" rx=".8" fill="#fff" opacity=".35" />
      </g>
    </Svg>
  );
};

export const PlanAiIcon: React.FC<P> = ({ className }) => (
  <Svg className={className} id="plan-ai">
    <defs>
      <linearGradient id="ni-spark" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FBD54A" /><stop offset="1" stopColor="#5C97EC" /></linearGradient>
    </defs>
    <Shadow />
    <path d="M6 16 L17 12.5 L30 16 L41 12.5 V36.5 L30 40 L17 36.5 L6 40 Z" fill="#F3F7FC" stroke="#D3DEEE" strokeWidth=".8" />
    <path d="M17 12.5 L30 16 V40 L17 36.5 Z" fill="#E3EBF6" />
    <path d="M10 33 Q15 27 21 29 T33 22" stroke="#4A8BE9" strokeWidth="1.8" strokeDasharray="2.4 2.2" fill="none" strokeLinecap="round" />
    <path d="M33 17.4 a3.6 3.6 0 0 1 3.6 3.6 c0 2.7-3.6 6.2-3.6 6.2 s-3.6-3.5-3.6-6.2 a3.6 3.6 0 0 1 3.6-3.6z" fill="#191E3B" />
    <circle cx="33" cy="21" r="1.3" fill="#F3F7FC" />
    <path d="M37 2.5 Q37.9 9.1 44.5 10 Q37.9 10.9 37 17.5 Q36.1 10.9 29.5 10 Q36.1 9.1 37 2.5 Z" fill="url(#ni-spark)" />
    <path d="M11 4.5 Q11.5 7.5 14.5 8 Q11.5 8.5 11 11.5 Q10.5 8.5 7.5 8 Q10.5 7.5 11 4.5 Z" fill="#FCDB32" />
  </Svg>
);
