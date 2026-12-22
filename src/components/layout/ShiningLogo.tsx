import React from 'react';
import { Link } from '../../router';

export const LOGO_SRC = '/images/brand/tripgalileo-logo-gold.png';

/** TripGalileo logo (gold on transparent, from the brand file) with a light sweep that keeps running across it (used in navbars and footer). */
export const ShiningLogo: React.FC<{ to?: string; height?: number; className?: string; id?: string }> = ({ to = '/', height = 44, className = '', id }) => (
  <Link to={to} id={id} className={`shine-logo ${className}`} aria-label="TripGalileo home" style={{ height }}>
    <img src={LOGO_SRC} alt="TripGalileo" height={height} />
    <img src={LOGO_SRC} alt="" aria-hidden className="shine-logo-glint" height={height} />
  </Link>
);
