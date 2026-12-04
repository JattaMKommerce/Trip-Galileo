import React, { Suspense, lazy, useMemo, useRef, useState } from 'react';
import { SuperSearch, Tab } from '../components/explore/SuperSearch';
import { ExploreBelow } from '../components/explore/ExploreBelow';
import { useSite } from '../context/SiteContext';
import { usePageTitle } from '../router';
import { ALL_PACKAGES } from '../data/catalog';
import { HolidayPackage } from '../types/travel';
import { QuickView } from '../components/lux/QuickView';
import { useSiteContent } from '../services/siteContent';

// three.js and the world map load only on this page
const WorldExplorer = lazy(() => import('../components/explore/WorldExplorer').then((m) => ({ default: m.WorldExplorer })));

/** Featured first; CRM packages that aren't in this list follow in their CRM order. */
const FEATURED_ORDER = [
  'thailand-bangkok-pattaya-phuket',
  'maldives-overwater-villa',
  'paradise-kashmir-srinagar-gulmarg-pahalgam',
  'bali-ubud-kintamani-seminyak',
  'europe-paris-switzerland',
  'leh-ladakh-nubra-pangong',
  'glamorous-dubai-burj-desert-safari',
  'kerala-munnar-thekkady-alleppey',
  'turkey-istanbul-cappadocia',
  'sikkim-gangtok-pelling-darjeeling'
];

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

  const featured = useMemo(
    () => [
      ...(FEATURED_ORDER.map((s) => ALL_PACKAGES.find((p) => p.slug === s)).filter(Boolean) as HolidayPackage[]),
      ...ALL_PACKAGES.filter((p) => !FEATURED_ORDER.includes(p.slug))
    ],
    []
  );

  return (
    <>
      {/* Section 1 — the globe: tap it for the world map, tap a country for its tours */}
      <Suspense fallback={<section className="wx" aria-hidden="true"><div className="wx-stars" /></section>}>
        <WorldExplorer onSeeAll={() => search.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })} />
      </Suspense>

      <div className="site-content-white" ref={search}>
        {/* Section 2 — search: flights, hotels, holidays, trains, buses, visa, group tours */}
        <SuperSearch tab={tab} onTabChange={setTab} />
        {/* Everything below follows the selected tab, travel-portal style */}
        <ExploreBelow tab={tab} packages={featured} onOpen={setPreview} picks={content.destinations} testimonials={content.testimonials} faqs={content.faqs} />
      </div>

      {preview && <QuickView pkg={preview} onClose={() => setPreview(null)} />}
    </>
  );
};
