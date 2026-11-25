import React from 'react';
import { ChevronRight } from 'lucide-react';
import { Link } from '../../router';

export interface Crumb {
  label: string;
  to?: string;
}

interface PageHeroProps {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  image: string;
  crumbs?: Crumb[];
  children?: React.ReactNode;
  tall?: boolean;
}

/**
 * Dark photo banner used at the top of every inner page.
 * It carries id="home" so the existing Navbar keeps its transparent → glass → white scroll behaviour.
 */
export const PageHero: React.FC<PageHeroProps> = ({ title, subtitle, eyebrow, image, crumbs, children, tall }) => (
  <section id="home" className={`page-hero ${tall ? 'is-tall' : ''}`}>
    <img src={image} alt="" className="page-hero-bg ken-burns-active" />
    <div className="page-hero-overlay" />
    <div className="container page-hero-inner">
      {crumbs && crumbs.length > 0 && (
        <nav aria-label="Breadcrumb" className="breadcrumbs">
          {crumbs.map((c, i) => (
            <React.Fragment key={c.label}>
              {i > 0 && <ChevronRight size={13} />}
              {c.to ? <Link to={c.to}>{c.label}</Link> : <span aria-current="page">{c.label}</span>}
            </React.Fragment>
          ))}
        </nav>
      )}
      {eyebrow && <div className="page-hero-eyebrow">{eyebrow}</div>}
      <h1 className="page-hero-title">{title}</h1>
      {subtitle && <p className="page-hero-subtitle">{subtitle}</p>}
      {children}
    </div>
  </section>
);
