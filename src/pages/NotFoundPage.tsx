import React from 'react';
import { ArrowRight } from 'lucide-react';
import { PageHero } from '../components/site/PageHero';
import { Link, usePageTitle } from '../router';
import { img } from '../data/images';

export const NotFoundPage: React.FC = () => {
  usePageTitle('Page not found');
  return (
    <>
      <PageHero tall title="We couldn't find that page" subtitle="The link may be old or mistyped. Try one of these instead." image={img('plane', 1800)} crumbs={[{ label: 'Home', to: '/' }, { label: 'Not found' }]}>
        <div className="btn-row" style={{ marginTop: 24 }}>
          <Link to="/" className="btn-vita-pill">Go to home <ArrowRight size={18} className="icon-box" aria-hidden="true" /></Link>
          <Link to="/packages" className="btn btn-outline hero-outline">Browse packages</Link>
        </div>
      </PageHero>
      <div className="site-content-white" style={{ minHeight: 40 }} />
    </>
  );
};
