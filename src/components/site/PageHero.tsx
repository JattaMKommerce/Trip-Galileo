import React from 'react';
import { ChevronRight } from 'lucide-react';
import { Link } from '../../router';
import { IS_APP } from '../../services/apiBase';

export interface Crumb {
  label: string;
  to?: string;
}

interface PageHeroProps {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  image?: string;
  crumbs?: Crumb[];
  children?: React.ReactNode;
  tall?: boolean;
}

/**
 * Clean deep-teal header used at the top of inner pages (no cover photo; only HomePage uses a cover photo).
 * It carries id="home" so the existing Navbar keeps its transparent → glass → white scroll behaviour.
 */
export const PageHero: React.FC<PageHeroProps> = ({ title, subtitle, eyebrow, crumbs, children, image, tall }) => (
  <section className={`page-hero${tall ? ' is-tall' : ''}`}>
    {/* in the app, a holiday's page opens on its photo, edge to edge */}
    {IS_APP && tall && image && <img className="app-hero-img" src={image} alt="" />}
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
