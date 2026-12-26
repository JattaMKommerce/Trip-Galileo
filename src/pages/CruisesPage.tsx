import React, { useEffect, useState } from 'react';
import { navigate, usePageTitle } from '../router';
import { PageHero } from '../components/site/PageHero';
import { InnerSearch } from '../components/explore/InnerSearch';
import { CruisePortFields } from '../components/cruises/CruisePortFields';
import { CruiseTours } from '../components/cruises/CruiseTours';
import { ActivityOptions, activityOptions, cruisesOpen } from '../services/activities';
import { CruiseQuery, cruiseUrl, readCruise } from '../services/cruises';

/**
 * /cruises: every cruise, with a port search, filters and prices (Viator day, river and dinner cruises).
 * The old cruise request form was taken off on the owner's word (2026-12-26).
 */
export const CruisesPage: React.FC<{ query: URLSearchParams }> = ({ query }) => {
  const [q, setQ] = useState<CruiseQuery>(() => readCruise(query.toString()));
  const [sent, setSent] = useState<CruiseQuery>(q);
  const [opts, setOpts] = useState<ActivityOptions | null>(null);
  useEffect(() => { let live = true; activityOptions().then((o) => { if (live) setOpts(o); }); return () => { live = false; }; }, []);
  useEffect(() => { const c = readCruise(query.toString()); setQ(c); setSent(c); }, [query]);
  usePageTitle('Cruises | TripGalileo');
  const search = () => { navigate(cruiseUrl(q)); setSent(q); };

  return (
    <>
    <PageHero title="Cruises" subtitle="Ocean and river cruises from India and around the world." crumbs={[{ label: 'Home', to: '/' }, { label: 'Cruises' }]} />
    <div className="site-content-white cr-page has-tours">
     <section className="section-wrapper">
      <div className="container stay-wrap cr-wrap">
      <InnerSearch kind="cruises" onSearch={search} testId="cr-search">
        <CruisePortFields value={q} onChange={setQ} idPrefix="crp" />
      </InnerSearch>

      <div className="cr-main" style={opts ? undefined : { minHeight: '60vh' }}>
        {opts && cruisesOpen(opts) && <CruiseTours sent={sent} sandbox={opts.sandbox} />}
        {opts && !cruisesOpen(opts) && (
          <div className="act-empty" data-testid="cr-off"><b>Cruises could not load right now.</b><span>Please try again in a few minutes.</span><button type="button" onClick={() => window.location.reload()}>Try again</button></div>
        )}
      </div>
      </div>
     </section>
    </div>
    </>
  );
};
