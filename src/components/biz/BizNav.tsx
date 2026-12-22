import React, { useEffect, useState } from 'react';
import { ArrowRight, Menu, X } from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { Link, navigate } from '../../router';
import { ShiningLogo } from '../layout/ShiningLogo';

/**
 * The business site's navbar, shared by the landing page and the interactive demo pages,
 * so every business page opens with the same navigation.
 * `solid` keeps the frosted background from the start (pages that do not scroll).
 */
export const BizNav: React.FC<{ onBookDemo: () => void; onProduct?: () => void; solid?: boolean }> = ({ onBookDemo, onProduct, solid }) => {
  const { openAgencyPortal } = useSite();
  const [menu, setMenu] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    if (solid) return;
    const on = () => setScrolled(window.scrollY > 20);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, [solid]);

  const product = () => {
    setMenu(false);
    if (onProduct) { onProduct(); return; }
    navigate('/business');
    window.setTimeout(() => document.getElementById('product')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 350);
  };

  return (
    <header className={`bz-nav ${solid || scrolled ? 'is-scrolled' : ''}`}>
      <div className="bz-wrap bz-nav-in">
        <ShiningLogo to="/business" height={52} className="bz-brand nav-logo" />
        <nav className={`bz-links ${menu ? 'is-open' : ''}`}>
          <button type="button" onClick={product}>Product</button>
          <Link to="/" onClick={() => setMenu(false)}>Marketplace</Link>
          <button type="button" onClick={() => { setMenu(false); openAgencyPortal(); }}>Partner sign in</button>
        </nav>
        <div className="bz-nav-cta">
          <button type="button" className="bz-btn is-glass bz-hide-sm" onClick={onBookDemo}>Book a demo</button>
          <button type="button" className="bz-btn is-primary" onClick={() => openAgencyPortal('signup')}>Get started <ArrowRight size={16} /></button>
          <button type="button" className="bz-burger" onClick={() => setMenu(!menu)} aria-label="Menu">{menu ? <X size={20} /> : <Menu size={20} />}</button>
        </div>
      </div>
    </header>
  );
};
