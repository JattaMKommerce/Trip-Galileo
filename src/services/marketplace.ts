import { apiUrl } from './apiBase';

/**
 * Cabs, Hotels and custom quotes come from the TripGalileo_Platform server (/cab-api, /stay-api,
 * /cab-partner). Until that server is running on the live site, a live build hides them all (the
 * nav links, the pages, "Cabs for this trip", the vendor sign-up link), so no one meets a broken page.
 * Turn them on with VITE_MARKETPLACE_LIVE=1 in the build (.github/workflows/deploy.yml).
 * The dev server always shows them, for testing.
 */
export const MARKETPLACE_LIVE = import.meta.env.DEV || import.meta.env.VITE_MARKETPLACE_LIVE === '1';

/**
 * Where that server is: empty when it shares the site's address (the web server sends those paths to
 * it), or its own address, e.g. https://partners.tripgalileo.com (its SITE_URL is then this site).
 */
export const MARKETPLACE_ORIGIN = ((import.meta.env.VITE_MARKETPLACE_ORIGIN as string | undefined) || '').replace(/\/+$/, '');

export const marketplaceUrl = (path: string) => (MARKETPLACE_ORIGIN ? MARKETPLACE_ORIGIN + path : apiUrl(path));
