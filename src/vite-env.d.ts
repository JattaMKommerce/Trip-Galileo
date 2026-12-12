/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Optional CRM endpoint that receives enquiries as JSON (POST). */
  readonly VITE_LEADS_ENDPOINT?: string;
  /** '1' = load packages/blogs from the CRM and send enquiries into it (via /api/crm.php). */
  readonly VITE_CRM_ENABLED?: string;
  /** Customer login endpoint (default /api/client-auth.php). */
  readonly VITE_CLIENT_AUTH_URL?: string;
  /** Customer document download endpoint (default /api/client-document.php). */
  readonly VITE_CLIENT_DOCUMENT_URL?: string;
  /** Mobile app builds only: the live site that serves /api/*.php and Hannah's videos (e.g. https://tripgalileo.com). */
  readonly VITE_API_ORIGIN?: string;
  /** "1" = show the mobile-app look on the dev server (no app build needed) */
  readonly VITE_APP_PREVIEW?: string;
  /** "1" = show Cabs, Hotels and quotes on the live build (needs the TripGalileo_Platform server live) */
  readonly VITE_MARKETPLACE_LIVE?: string;
  /** that server's own address when it has one (e.g. https://partners.tripgalileo.com); empty: same as the site */
  readonly VITE_MARKETPLACE_ORIGIN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
