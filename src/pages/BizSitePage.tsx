import React, { useEffect, useState } from 'react';
import { BizSite } from '../components/bizsite/BizSite';
import { Link, usePageTitle } from '../router';
import { CabApiError } from '../services/cabApi';
import { PublicSite, getSite } from '../services/bizsite';

/** /w/<name>: a business's own website, without TripGalileo's menu, footer or chat. */
export const BizSitePage: React.FC<{ slug: string }> = ({ slug }) => {
  const [s, setS] = useState<PublicSite | null>(null);
  const [err, setErr] = useState<'' | 'gone' | 'failed'>('');
  const load = () => { setErr(''); setS(null); getSite(slug).then(setS).catch((e) => setErr(e instanceof CabApiError && e.status === 404 ? 'gone' : 'failed')); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [slug]);
  usePageTitle(s ? `${s.site.name}${s.site.tagline ? ` | ${s.site.tagline}` : ''}` : 'Website', s ? s.site.about.slice(0, 160) || s.site.tagline : undefined);
  if (s) return <>{s.preview && <p className="bs-draft" role="status">Only you can see this page. <Link to="/b2b?tab=website&step=online">Put it online</Link></p>}<BizSite site={s.site} slug={s.slug} type={s.type} packages={s.packages} /></>;
  return <div className="bs-none">{err === 'gone' ? <><h1>This website is not online</h1><p>Check the address, or visit <a href="/">TripGalileo</a>.</p></> : err ? <><h1>This page could not load</h1><button type="button" onClick={load}>Try again</button></> : <p>Loading…</p>}</div>;
};
