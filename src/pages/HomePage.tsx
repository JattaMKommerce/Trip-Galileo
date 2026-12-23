import React, { useMemo, useRef, useState } from 'react';
import { SuperSearch, Tab } from '../components/explore/SuperSearch';
import { ExploreBelow } from '../components/explore/ExploreBelow';
import { HomeExtras } from '../components/explore/HomeExtras';
import { useSite } from '../context/SiteContext';
import { usePageTitle } from '../router';
import { featuredPackages } from '../data/catalog';
import { HolidayPackage } from '../types/travel';
import { QuickView } from '../components/lux/QuickView';
import { useSiteContent } from '../services/siteContent';
import { TravelHero } from '../components/explore/TravelHero';
import '../styles/travel-hero.css';
import '../styles/search-glass.css';



export const HomePage: React.FC = () => {
  const { tenant } = useSite();
  const content = useSiteContent();
  // SEO from CRM → Website Settings → General (falls back to our own title/description).
  usePageTitle(
    content.settings.home_meta_title || content.settings.seo_meta_title || `${tenant.agencyName} | Domestic & International Holiday Packages`,
    content.settings.home_meta_description || content.settings.seo_meta_description || undefined
  );
  const [preview, setPreview] = useState<HolidayPackage | null>(null);
  const [tab, setTab] = useState<Tab>('flights');
  const search = useRef<HTMLDivElement>(null);

  const featured = useMemo(() => featuredPackages(), []);

  return (
    <>
      {/* Section 1 — sign up free, then one large travel photo with the promise (in place of the globe) */}
      {/* the yellow "Sign up free" ribbon was removed at the owner's request (2026-12-23) */}
      <TravelHero onExplore={() => { setTab('holidays'); search.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} />

      <div className="site-content-white" ref={search}>
        {/* Section 2 — search: flights, hotels, holidays, visa, group tours */}
        <SuperSearch tab={tab} onTabChange={setTab} />
        {/* Your recent activity (only when there is some) + Good to know about TripGalileo */}
        <HomeExtras />
        {/* Everything below follows the selected tab, travel-portal style */}
        <ExploreBelow tab={tab} packages={featured} onOpen={setPreview} picks={content.destinations} testimonials={content.testimonials} faqs={content.faqs} />
      </div>

      {preview && <QuickView pkg={preview} onClose={() => setPreview(null)} />}
    </>
  );
};
