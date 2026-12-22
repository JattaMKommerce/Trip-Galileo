import React from 'react';
import { Link } from '../../router';
import '../../styles/logo-flag.css';

/** the TripGalileo logo exactly as the brand file gives it (gold on its deep purple ground) */
export const LOGO_SRC = '/images/brand/tripgalileo-logo-flag.png';
const STRIPS = 60;

/**
 * The logo as a flag moving gently in the wind. The image itself is never changed: it is cut into thin
 * vertical strips (each shows its own slice of the same picture) that rise and fall a pixel or two in a
 * wave travelling away from the "pole" on the left, with a faint light and shade on each fold. Only
 * transform and opacity move, so it stays smooth; with reduced motion the logo stands still.
 */
export const LogoFlag: React.FC<{ height: number; className?: string }> = ({ height, className = '' }) => (
  <span className={`tg-flag ${className}`} role="img" aria-label="TripGalileo" style={{ '--h': `${height}px`, '--n': STRIPS } as React.CSSProperties}>
    <span className="tg-flag-cloth">{Array.from({ length: STRIPS }, (_, i) => <i key={i} style={{ '--i': i } as React.CSSProperties} />)}</span>
    <span className="tg-flag-light" aria-hidden />
  </span>
);

/** the logo in the navbars and footer, linking home (the name is kept so every page using it stays the same) */
export const ShiningLogo: React.FC<{ to?: string; height?: number; className?: string; id?: string }> = ({ to = '/', height = 52, className = '', id }) => (
  <Link to={to} id={id} className={`shine-logo ${className}`} aria-label="TripGalileo home">
    <LogoFlag height={height} />
  </Link>
);
