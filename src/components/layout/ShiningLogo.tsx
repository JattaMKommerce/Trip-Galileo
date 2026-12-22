import React from 'react';
import { Link } from '../../router';
import '../../styles/logo-flag.css';

/** the TripGalileo logo exactly as the brand file gives it: the gold-and-navy shield with the name, on a clear ground */
export const LOGO_SRC = '/images/brand/tripgalileo-logo-shield.png';
const LOGO_WEBP = '/images/brand/tripgalileo-logo-shield.webp';
/** the brand file is 1488 x 381 */
const RATIO = 1488 / 381;

/**
 * The logo, unchanged, with a soft band of light that sweeps across it every few seconds and a faint glow
 * on the gold. The light is cut to the logo's own shape, so the page around it is never touched; with
 * reduced motion the logo stands still. (Named LogoFlag so the pages that use it stay the same.)
 */
export const LogoFlag: React.FC<{ height: number; className?: string }> = ({ height, className = '' }) => (
  <span className={`tg-logo ${className}`} role="img" aria-label="TripGalileo" style={{ '--h': `${height}px`, '--r': RATIO } as React.CSSProperties}>
    <picture>
      <source srcSet={LOGO_WEBP} type="image/webp" />
      <img src={LOGO_SRC} alt="" width={Math.round(height * RATIO)} height={height} decoding="async" draggable={false} />
    </picture>
    <span className="tg-logo-shine" aria-hidden />
  </span>
);

/** the logo in the navbars and footer, linking home (the name is kept so every page using it stays the same) */
export const ShiningLogo: React.FC<{ to?: string; height?: number; className?: string; id?: string }> = ({ to = '/', height = 52, className = '', id }) => (
  <Link to={to} id={id} className={`shine-logo ${className}`} aria-label="TripGalileo home">
    <LogoFlag height={height} />
  </Link>
);
