import React, { useState, useEffect, useMemo, useCallback, lazy, Suspense } from 'react';
import { useSupportCall } from './services/tester';
import { PageWait, RouteLoader } from './components/common/PageLoader';
import { useCurrency } from './utils/currency';
import { trackPage, trackSignup } from './services/analytics';
import { TenantSwitcherBar } from './components/saas/TenantSwitcherBar';
import { Navbar } from './components/layout/Navbar';
import { LeadEnquiryModal } from './components/forms/LeadEnquiryModal';
import { AppEnquirySheet } from './app/AppEnquiry';
import { Footer } from './components/layout/Footer';
import { ContactDock } from './components/common/ContactDock';
import { AskLexi } from './components/common/AskLexi';
import { LanguageSuggest } from './components/layout/LocalePicker';
import { TripBoardDock } from './components/voyage/TripBoardDock';
import { CrmPopup } from './components/voyage/CrmPopup';
import { useSiteContent } from './services/siteContent';

import { DEMO_TENANTS } from './data/tenants';
import { destinationsWithPackages, findDestination, setCatalog } from './data/catalog';
import { CRM_ENABLED, fetchCrmPackages, partnerPortalAvailable } from './services/crm';
import { TenantConfig, Destination } from './types/travel';
import { SiteContext, LeadModalOptions } from './context/SiteContext';
import { useRoute, matchPath, navigate } from './router';
import { clientAuth, Client, clientDisplayName } from './services/clientAuth';
import { SignInModal } from './components/auth/SignInModal';
import { WelcomeCard } from './components/auth/WelcomeCard';

import { BusinessLanding } from './pages/BusinessLanding';
import { SignupNudge } from './components/explore/SignupNudge';
import { FirstTour } from './components/explore/FirstTour';
import { submitLead, resendPendingLeads } from './services/leads';
import { NotFoundPage } from './pages/NotFoundPage';

import { IS_APP } from './services/apiBase';
import { MARKETPLACE_LIVE } from './services/marketplace';
import { b2bOptions, b2bSend } from './services/b2b';
import { enterAccount, leaveAccount } from './services/accountData';
import { claimTester, testerOff } from './services/tester';
import { AppTopBar, AppTabBar, appHidesTabs } from './app/AppChrome';
import { AppOffline, preloadOfflineDog } from './app/AppOffline';
import { reportOpen, reportSignIn } from './services/appTelemetry';
import { googleNativeSignOut } from './services/googleSignIn';
import { onboardingDone, markOnboarded, locationAsked } from './app/onboardingFlags';
// Loaded on demand so first-time visitors download less.
const SupportCall = lazy(() => import('./components/support/SupportCall'));
const BookDemo = lazy(() => import('./components/biz/BookDemo').then((m) => ({ default: m.BookDemo })));
const AgencyPortalModal = lazy(() => import('./components/saas/AgencyPortalModal').then((m) => ({ default: m.AgencyPortalModal })));
const AccountPage = lazy(() => import('./pages/AccountPage').then((m) => ({ default: m.AccountPage })));
const RewardsPage = lazy(() => import('./pages/RewardsPage').then((m) => ({ default: m.RewardsPage })));
// Pages other than the landing page load when first opened, so the first visit downloads less.
const HomePage = lazy(() => import('./pages/HomePage').then((m) => ({ default: m.HomePage })));
const EnquiryPage = lazy(() => import('./pages/EnquiryPage').then((m) => ({ default: m.EnquiryPage })));
const SightseeingPage = lazy(() => import('./pages/SightseeingPage').then((m) => ({ default: m.SightseeingPage })));
const CruisesPage = lazy(() => import('./pages/CruisesPage').then((m) => ({ default: m.CruisesPage })));
const TripPlannerPage = lazy(() => import('./pages/TripPlannerPage').then((m) => ({ default: m.TripPlannerPage })));
const InteractiveDemoPage = lazy(() => import('./pages/InteractiveDemoPage').then((m) => ({ default: m.InteractiveDemoPage })));
const HannahDemoPage = lazy(() => import('./pages/HannahDemoPage').then((m) => ({ default: m.HannahDemoPage })));
const PackagesListPage = lazy(() => import('./pages/PackagesListPage').then((m) => ({ default: m.PackagesListPage })));
const PackageDetailPage = lazy(() => import('./pages/PackageDetailPage').then((m) => ({ default: m.PackageDetailPage })));
const HolidayLockPage = lazy(() => import('./pages/HolidayLockPage').then((m) => ({ default: m.HolidayLockPage })));
const GroupToursPage = lazy(() => import('./pages/GroupToursPage').then((m) => ({ default: m.GroupToursPage })));
const VisaPage = lazy(() => import('./pages/VisaPage').then((m) => ({ default: m.VisaPage })));
const CabsPage = lazy(() => import('./pages/CabsPage').then((m) => ({ default: m.CabsPage })));
const PetFriendlyPage = lazy(() => import('./pages/PetFriendlyPage').then((m) => ({ default: m.PetFriendlyPage })));
const QuotesPage = lazy(() => import('./pages/QuotesPage').then((m) => ({ default: m.QuotesPage })));
const HotelsPage = lazy(() => import('./pages/HotelsPage').then((m) => ({ default: m.HotelsPage })));
const FlightsPage = lazy(() => import('./pages/FlightsPage').then((m) => ({ default: m.FlightsPage })));
const FlightBookingPage = lazy(() => import('./pages/FlightsPage').then((m) => ({ default: m.FlightBookingPage })));
const WorldBookingPage = lazy(() => import('./pages/WorldHotels').then((m) => ({ default: m.WorldBookingPage })));
const HolidayCartPage = lazy(() => import('./pages/HolidayCartPage').then((m) => ({ default: m.HolidayCartPage })));
const ManageBookingPage = lazy(() => import('./pages/ManageBookingPage').then((m) => ({ default: m.ManageBookingPage })));
const infoPages = () => import('./pages/InfoPages');
const MicePage = lazy(() => infoPages().then((m) => ({ default: m.MicePage })));
const AboutPage = lazy(() => infoPages().then((m) => ({ default: m.AboutPage })));
const ContactPage = lazy(() => infoPages().then((m) => ({ default: m.ContactPage })));
const BlogListPage = lazy(() => infoPages().then((m) => ({ default: m.BlogListPage })));
const BlogPostPage = lazy(() => infoPages().then((m) => ({ default: m.BlogPostPage })));
const LegalPage = lazy(() => infoPages().then((m) => ({ default: m.LegalPage })));
const AppPage = lazy(() => import('./pages/AppPage').then((m) => ({ default: m.AppPage })));
// the mobile app's own screens (home, saved, account, booking, globe)
const appScreens = () => import('./app/AppScreens');
const AppHome = lazy(() => appScreens().then((m) => ({ default: m.AppHome })));
const AppSaved = lazy(() => appScreens().then((m) => ({ default: m.AppSaved })));
const AppProfile = lazy(() => appScreens().then((m) => ({ default: m.AppProfile })));
const AppBook = lazy(() => appScreens().then((m) => ({ default: m.AppBook })));
const B2bPage = lazy(() => import('./pages/B2bPage').then((m) => ({ default: m.B2bPage })));
const EnquirePage = lazy(() => import('./pages/EnquirePage').then((m) => ({ default: m.EnquirePage })));
const BizSitePage = lazy(() => import('./pages/BizSitePage').then((m) => ({ default: m.BizSitePage })));
const AppGlobe = lazy(() => appScreens().then((m) => ({ default: m.AppGlobe })));
const AppTrips = lazy(() => import('./app/AppTrips').then((m) => ({ default: m.AppTrips })));
const appOnboarding = () => import('./app/AppOnboarding');
const AppWelcomeScreen = lazy(() => appOnboarding().then((m) => ({ default: m.AppWelcomeScreen })));
const AppLocationAsk = lazy(() => appOnboarding().then((m) => ({ default: m.AppLocationAsk })));

/** Video call support: mounted once so a call goes on while the customer moves between pages. */
const SupportCallHost: React.FC = () => {
  const allowed = useSupportCall();
  const [on, setOn] = useState(false);
  useEffect(() => {
    const start = () => setOn(true);
    window.addEventListener('tg:support-call', start);
    return () => window.removeEventListener('tg:support-call', start);
  }, []);
  return allowed && on ? <Suspense fallback={null}><SupportCall onClose={() => setOn(false)} /></Suspense> : null;
};


/** the phone can ask for location (app 1.4 and later have the location permission) */
async function canAskLocation() {
  try {
    const { Capacitor } = await import('@capacitor/core');
    return Capacitor.isPluginAvailable('Geolocation');
  } catch {
    return false;
  }
}
const APP_BOOK_TABS = ['flights', 'hotels'];
// Pages showing packages are rebuilt when the live CRM catalogue arrives. These pages don't use it and
// hold what the visitor is typing (or a notice), so they must never be rebuilt under them.
const HOLDS_INPUT = /^\/(visa|enquiry|pet-friendly|sightseeing|cruises|plan-my-trip|contact|account|hannah|cabs|quotes|hotels|trip|booking|flights|make-your-own-package|holiday-lock|b2b)(\/|$)/;
// a page's code arrives in a moment (and is usually fetched in the background already): keep the space, no flash
const PageLoading = () => <PageWait />;
/** After the first page is up, fetch the other pages' code while the browser is idle. */
function preloadPages() {
  const load = () => {
    void import('./pages/HomePage');
    void import('./pages/PackagesListPage');
    void import('./pages/PackageDetailPage');
    void import('./pages/VisaPage');
    void import('./pages/EnquiryPage');
    void import('./pages/GroupToursPage');
    void infoPages();
  };
  const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
  if (w.requestIdleCallback) w.requestIdleCallback(load, { timeout: 4000 });
  else setTimeout(load, 2500);
}

const HOSTED_CRM_BASE = (import.meta.env.VITE_CRM_PORTAL_URL as string | undefined)?.replace(/\/+$/, '') || 'https://tripgalileo.com/crm';

function buildHostedCrmUrl(path: string, search: string): string {
  const sub = path.replace(/^\/crm\/?/, '');
  return `${HOSTED_CRM_BASE}/${sub}${search || ''}`;
}

const HostedCrmRedirect: React.FC<{ path: string }> = ({ path }) => {
  const targetUrl = buildHostedCrmUrl(path, typeof window !== 'undefined' ? window.location.search : '');

  useEffect(() => {
    window.location.replace(targetUrl);
  }, [targetUrl]);

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#211F34', color: '#FFFFFF', padding: '24px', textAlign: 'center' }}>
      <div style={{ maxWidth: '420px', background: '#FFFFFF', color: 'var(--sm-navy)', borderRadius: '14px', padding: '28px', boxShadow: '0 20px 45px rgba(0,0,0,0.3)' }}>
        <h1 style={{ fontSize: '1.2rem', fontWeight: 800, margin: '0 0 8px' }}>Redirecting to TripGalileo CRM…</h1>
        <p style={{ fontSize: '0.88rem', color: '#6F6C83', margin: '0 0 18px' }}>
          Opening the hosted TripGalileo CRM portal.
        </p>
        <a
          href={targetUrl}
          style={{ display: 'inline-block', padding: '10px 18px', borderRadius: '8px', background: '#4E4881', color: '#FFFFFF', fontWeight: 700, textDecoration: 'none', fontSize: '0.88rem' }}
        >
          Open TripGalileo CRM →
        </a>
      </div>
    </div>
  );
};

// Old tripgalileo.com URLs → new ones, so existing Google links and shared links keep working.
const LEGACY_REDIRECTS: Record<string, string> = {
  '/visa-assistance': '/visa',
  '/corporate-mice-travel': '/corporate-mice',
  '/contact-us': '/contact',
  '/about-us': '/about',
  '/terms-and-conditions': '/terms',
  '/privacy-policy': '/privacy',
  '/refund-policy': '/refund',
  '/client-account': '/account/profile',
  '/client-package-bookings': '/account',
  '/client-flight-bookings': '/account',
  '/client-hotel-bookings': '/account',
  '/domestic/ladak': '/domestic/ladak',
  '/international/sinagpore': '/international/singapore',
  '/international/b-li': '/international/bali',
  '/international/bangkok': '/international/thailand',
  '/international/pattaya': '/international/thailand',
  '/international/phuket': '/international/thailand',
  '/international/abu-dhabi': '/international/dubai',
  '/international/colombo': '/international/srilanka',
  '/international/bentota': '/international/srilanka',
  '/international/kandy': '/international/srilanka',
  '/international/kathmandu': '/international/nepal',
  '/international/pokhara': '/international/nepal',
  '/international/tbilisi': '/international/batumi',
  '/international/kuala-lumpur': '/international/malaysia',
  '/international/langkawi': '/international/malaysia',
  '/international/seoul': '/international/seoul',
  '/international/busan': '/international/seoul',
  '/international/hanoi': '/international/vietnam',
  '/international/da-nang': '/international/vietnam',
  '/international/halong': '/international/vietnam',
  '/international/phu-quoc': '/international/vietnam',
  '/international/ho-chi-minh-city': '/international/vietnam',
  '/domestic/kerala': '/domestic/munnar',
  '/domestic/srinagar': '/domestic/kashmir',
  '/domestic/gulmarg': '/domestic/kashmir',
  '/domestic/pahalgam': '/domestic/kashmir',
  '/domestic/sonmargh': '/domestic/kashmir',
  '/domestic/jammu': '/domestic/kashmir',
  '/domestic/katra': '/domestic/kashmir',
  '/domestic/leh': '/domestic/ladak',
  '/domestic/shimla': '/domestic/manali',
  '/domestic/alleppey': '/domestic/munnar'
};

export const App: React.FC = () => {
  useCurrency(); // a new display currency re-renders every price on the page
  const [currentTenant, setCurrentTenant] = useState<TenantConfig>(DEMO_TENANTS[0]);
  const siteContent = useSiteContent();
  // Contact details come from CRM → Website Settings → Contact Settings (main brand only; demo tenants keep their own).
  const siteTenant = useMemo<TenantConfig>(() => {
    const c = siteContent.settings;
    if (currentTenant.id !== DEMO_TENANTS[0].id || !Object.keys(c).length) return currentTenant;
    return {
      ...currentTenant,
      contactPhone: c.contact_phone || c.support_phone || currentTenant.contactPhone,
      contactEmail: c.contact_email || c.support_email || currentTenant.contactEmail,
      officeAddress: c.contact_address || currentTenant.officeAddress
    };
  }, [currentTenant, siteContent.settings]);
  const route = useRoute();

  const [leadOptions, setLeadOptions] = useState<LeadModalOptions | null>(null);
  const [isAgencyPortalOpen, setIsAgencyPortalOpen] = useState(false);
  const [partnerForm, setPartnerForm] = useState(false);
  // "Partner sign in": the partner portal when the CRM offers partner accounts, otherwise a request form
  // (a lead in the CRM) so an agency is never sent to a sign-in that cannot work
  const [agencyMode, setAgencyMode] = useState<'login' | 'signup'>('login');
  const openAgencyPortal = useCallback((mode?: 'login' | 'signup') => {
    setAgencyMode(mode === 'signup' ? 'signup' : 'login');
    void (async () => {
      // TripGalileo for Business is open: its own sign-up and sign-in pages, never the request form
      if (!IS_APP && MARKETPLACE_LIVE && (await b2bOptions().then((o) => o.on, () => true))) return navigate(mode === 'signup' ? '/b2b/join' : '/b2b/login');
      if (await partnerPortalAvailable()) setIsAgencyPortalOpen(true); else setPartnerForm(true);
    })();
  }, []);

  // Dynamic theme tokens per tenant
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--accent', currentTenant.brandColors.accent);
    root.style.setProperty('--accent-hover', currentTenant.brandColors.accentHover);
    root.style.setProperty('--primary', currentTenant.brandColors.primary);
    root.style.setProperty('--primary-light', currentTenant.brandColors.primaryLight);
  }, [currentTenant]);

  // Hannah (public/hannah-ai, plain JS) talks to the React site through window events.
  useEffect(() => {
    const sent = new Set<string>();
    const onLead = (e: Event) => {
      const d = ((e as CustomEvent).detail || {}) as Record<string, string>;
      const key = `${d.phone || ''}|${d.email || ''}`;
      if (!d.phone || sent.has(key)) return;
      sent.add(key);
      const roles: Record<string, string> = { developer: 'Travel business', buyer: 'Traveller', explorer: 'Exploring' };
      submitLead(
        {
          source: 'demo-request',
          name: d.name || 'Website visitor',
          mobile: d.phone,
          email: d.email || undefined,
          company: d.company || undefined,
          destination: 'Demo request – TripGalileo platform',
          notes: ['DEMO REQUEST via Hannah (virtual receptionist)', d.role && `Visitor: ${roles[d.role] || d.role}`, d.purpose && `What brought them: ${d.purpose}`].filter(Boolean).join(' | ')
        },
        currentTenant.subdomain
      ).catch(() => undefined);
    };
    const onNavigate = (e: Event) => {
      const to = String(((e as CustomEvent).detail || {}).to || '');
      if (/^\/[a-z0-9\-/]*(\?[^#]*)?$/i.test(to)) navigate(to);
    };
    // enquiries that could not reach the CRM on an earlier visit
    void resendPendingLeads();
    preloadPages();
    window.addEventListener('tg:hannah-lead', onLead);
    window.addEventListener('tg:hannah-navigate', onNavigate);
    return () => {
      window.removeEventListener('tg:hannah-lead', onLead);
      window.removeEventListener('tg:hannah-navigate', onNavigate);
    };
  }, [currentTenant.subdomain]);

  // visitor analytics (no cookies, nothing personal: services/analytics.ts)
  useEffect(() => {
    trackPage(route.path);
  }, [route.path]);

  // Legacy URL redirects
  useEffect(() => {
    const target = LEGACY_REDIRECTS[route.path];
    if (target && target !== route.path) navigate(target, { replace: true });
  }, [route.path]);

  // Packages: live from the CRM when VITE_CRM_ENABLED=1, otherwise the built-in catalogue.
  // Lexi searched again from the Hotels or Flights page: open it afresh with the new search
  const [again, setAgain] = useState(0);
  useEffect(() => { const on = () => setAgain((n) => n + 1); window.addEventListener('tg:search-again', on); return () => window.removeEventListener('tg:search-again', on); }, []);
  const [catalogStatus, setCatalogStatus] = useState<'local' | 'loading' | 'crm' | 'error'>(CRM_ENABLED ? 'loading' : 'local');
  const [catalogVersion, setCatalogVersion] = useState(0);
  useEffect(() => {
    if (!CRM_ENABLED) return;
    let cancelled = false;
    fetchCrmPackages()
      .then((list) => {
        if (cancelled) return;
        if (list.length > 0) {
          setCatalog(list);
          setCatalogStatus('crm');
        } else {
          setCatalogStatus('error');
        }
        setCatalogVersion((v) => v + 1);
      })
      .catch((err) => {
        console.error('CRM packages could not be loaded, showing built-in catalogue:', err);
        if (!cancelled) setCatalogStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Customer login (client portal)
  const [client, setClient] = useState<Client | null>(null);
  const [clientReady, setClientReady] = useState(false);
  const [signIn, setSignIn] = useState<{
    onDone?: (c: Client) => void;
    start?: 'otp' | 'email' | 'signup';
    google?: { client: Client; isNew: boolean };
    vendor?: { mode: 'signup' | 'login'; error?: string };
  } | null>(null);

  // The cab partner portal sends vendors here (?vendor=login|signup&err=...) to sign in or sign up in
  // this same window: there is no separate vendor sign-in page.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const mode = q.get('vendor');
    // after the private tester link: open the sign-in window, where "Tester quick access" is
    if (MARKETPLACE_LIVE && q.get('tester') === 'on') {
      setSignIn({});
      q.delete('tester');
      const rest = q.toString();
      window.history.replaceState(window.history.state, '', window.location.pathname + (rest ? `?${rest}` : '') + window.location.hash);
      return;
    }
    if (!MARKETPLACE_LIVE || (mode !== 'login' && mode !== 'signup')) return;
    setSignIn({ vendor: { mode, error: (q.get('err') || '').slice(0, 200) || undefined } });
    q.delete('vendor');
    q.delete('err');
    const rest = q.toString();
    window.history.replaceState(window.history.state, '', window.location.pathname + (rest ? `?${rest}` : '') + window.location.hash);
  }, []);
  // the app's first screens on a new phone: welcome (ways to sign in, or look around as a guest), then location
  const [onboard, setOnboard] = useState<'welcome' | 'location' | null>(null);
  // signing in brings the customer's saved trips, cart and activity; signing out puts them away (accountData.ts)
  const [visitor, setVisitor] = useState(0);
  const left = useCallback(() => { if (leaveAccount()) setVisitor((n) => n + 1); }, []);
  useEffect(() => { if (client) enterAccount(client); }, [client]);
  const [authToast, setAuthToast] = useState<string | null>(null);
  // after sign up: "Hi Aishwarya, welcome to TripGalileo"
  const [welcome, setWelcome] = useState<{ firstName: string; needsDetails: boolean; onDone?: () => void } | null>(null);
  useEffect(() => {
    clientAuth.session().then((r) => {
      const signedInNow = r.status === 'success' && r.authenticated && r.client;
      if (signedInNow) setClient(r.client as Client);
      else if (r.status === 'success' && r.authenticated === false) left();
      setClientReady(true);
      // someone the owner added, already signed in: tester mode each time the site opens (customers: no change)
      if (signedInNow) claimTester().then((on) => on && window.location.reload());
      if (!IS_APP) return;
      if (!signedInNow && !onboardingDone()) setOnboard('welcome');
      else {
        markOnboarded();
        if (!locationAsked()) canAskLocation().then((ok) => ok && setOnboard((o) => o || 'location'));
      }
    });
  }, []);

  // the app reports itself to the CRM ("Mobile app" page): opened, and again when it comes back after a while
  useEffect(() => {
    if (!IS_APP) return;
    preloadOfflineDog();
    void reportOpen();
    const onShow = () => { if (document.visibilityState === 'visible') void reportOpen(); };
    document.addEventListener('visibilitychange', onShow);
    return () => document.removeEventListener('visibilitychange', onShow);
  }, []);

  // after the welcome screen: the location note (only on app versions that can ask)
  const afterWelcome = useCallback(() => {
    markOnboarded();
    setOnboard(null);
    if (!locationAsked()) canAskLocation().then((ok) => ok && setOnboard('location'));
  }, []);

  // A signed-in customer who is using the site is never signed out by the server: while they have
  // moved, touched, typed or scrolled in the last 8 minutes, their login is refreshed every 4 minutes.
  const signedIn = !!client;
  useEffect(() => {
    if (!signedIn) return;
    let last = Date.now();
    const touch = () => { last = Date.now(); };
    const events = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'];
    events.forEach((e) => window.addEventListener(e, touch, { capture: true, passive: true }));
    const keep = window.setInterval(() => {
      if (Date.now() - last > 8 * 60 * 1000 || document.visibilityState !== 'visible') return;
      clientAuth.session().then((r) => {
        if (r.status === 'success' && r.authenticated === false) { setClient(null); left(); }
      }).catch(() => { /* offline: try again next time */ });
    }, 4 * 60 * 1000);
    return () => {
      events.forEach((e) => window.removeEventListener(e, touch, { capture: true }));
      clearInterval(keep);
    };
  }, [signedIn]);

  // Keep Hannah aware of which part of TripGalileo the user is on + their name if signed in.
  useEffect(() => {
    const page = route.path === '/business' ? 'business' : route.path === '/hannah' ? 'demo' : route.path.startsWith('/account') ? 'customer' : 'marketplace';
    const name = client ? String(client.first_name || client.display_name || client.name || '') : '';
    (window as unknown as { HANNAH_CONTEXT?: { page: string; name: string } }).HANNAH_CONTEXT = { page, name };
  }, [route.path, client]);

  const openSignIn = useCallback((onDone?: (c: Client) => void, start?: 'otp' | 'email' | 'signup') => setSignIn({ onDone, start }), []);
  const signOut = useCallback(async () => {
    await clientAuth.logout();
    await testerOff();
    void googleNativeSignOut();
    // the business portal in this browser is signed out too, so the next person never lands inside it
    if (!IS_APP) await b2bSend('/logout').catch(() => undefined);
    setClient(null);
    left();
    if (window.location.pathname.startsWith('/account')) navigate('/');
    setAuthToast('You signed out of TripGalileo.');
    setTimeout(() => setAuthToast(null), 4000);
  }, []);

  const openLead = useCallback(
    (opts: LeadModalOptions = {}) => {
      // guests ask straight away (name and mobile in the form); signing in is offered, never forced
      setLeadOptions(opts);
    },
    []
  );
  const siteValue = useMemo(
    () => ({
      tenant: siteTenant,
      openLead,
      openAgencyPortal,
      catalogStatus,
      client,
      clientReady,
      setClient,
      openSignIn,
      signOut
    }),
    [siteTenant, openLead, catalogStatus, client, clientReady, openSignIn, signOut]
  );

  // Footer destination lists = destinations that actually have packages.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const footerDestinations: Destination[] = useMemo(
    () =>
      (['domestic', 'international'] as const).flatMap((region) =>
        destinationsWithPackages(region).map((d) => ({
          id: d.slug,
          name: d.name,
          slug: d.slug,
          region,
          category: d.place,
          packageCount: d.count,
          imageUrl: d.image
        }))
      ),
    // recompute when the CRM catalogue arrives
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [catalogVersion]
  );

  const goToDestination = (slug: string) => {
    const d = findDestination(slug);
    navigate(d ? `/${d.region}/${slug}` : '/packages');
  };

  // the multi-agency switcher pill is retired (the user asked to remove it everywhere)
  const showTenantDemo = false;

  const activeFilter = route.path.startsWith('/domestic') ? 'domestic' : route.path.startsWith('/international') ? 'international' : 'all';

  // the business portal and the businesses' own websites (/w/<name>) stand alone: no TripGalileo menu, footer or chat
  const onB2b = /^\/(b2b|w|enquire)(\/|$)/.test(route.path);
  const page = (() => {
    const p = route.path;
    let m: Record<string, string> | null;
    // the mobile app is the traveller app: it opens on the marketplace, not the page for travel businesses
    if (IS_APP) {
      if (p === '/' || p === '/explore' || p === '/marketplace') return <AppHome />;
      if (p === '/saved') return <AppSaved />;
      if (p === '/profile') return <AppProfile />;
      if (p === '/globe') return <AppGlobe />;
      if (p === '/account') return <AppTrips />;
      if ((m = matchPath('/book/:tab', p)) && APP_BOOK_TABS.includes(m.tab)) return <AppBook tab={m.tab as 'flights'} />;
    }
    // B2C is the main product: travellers land on the marketplace; the page for travel businesses lives at /business
    if (p === '/business') return <BusinessLanding />;
    // TripGalileo for Business: "List your business" sign-up, sign-in and the business's own page
    if (p === '/b2b' || p === '/b2b/join' || p === '/b2b/login' || p === '/b2b/confirm' || p === '/b2b/approve') return <B2bPage view={p === '/b2b/approve' ? 'approve' : p === '/b2b' ? 'home' : p === '/b2b/join' ? 'join' : p === '/b2b/confirm' ? 'confirm' : 'login'} />;
    if ((m = matchPath('/enquire/:key', p))) return <EnquirePage id={m.key} />;
    if ((m = matchPath('/w/:slug', p))) return <BizSitePage slug={m.slug} />;
    if (p === '/' || p === '/explore' || p === '/marketplace') return <HomePage />;
    if ((m = matchPath('/interactive-demo/:slug', p))) return <InteractiveDemoPage slug={m.slug} />;
    if (p === '/hannah') return <HannahDemoPage question={route.query.get('q') || undefined} />;
    if (p === '/holiday-lock') return <HolidayLockPage query={route.query} />;
    if (p === '/packages') return <PackagesListPage query={route.query} />;
    if (p === '/domestic') return <PackagesListPage region="domestic" query={route.query} />;
    if (p === '/international') return <PackagesListPage region="international" query={route.query} />;
    if ((m = matchPath('/domestic/:slug', p))) return <PackagesListPage region="domestic" destinationSlug={m.slug} query={route.query} />;
    if ((m = matchPath('/international/:slug', p))) return <PackagesListPage region="international" destinationSlug={m.slug} query={route.query} />;
    if ((m = matchPath('/package/:slug', p))) return <PackageDetailPage slug={m.slug} />;
    if (p === '/group-tours') return <GroupToursPage />;
    if (p === '/pet-friendly') return <PetFriendlyPage />;
    if (MARKETPLACE_LIVE) {
      if (p === '/cabs') return <CabsPage />;
      if (p === '/hotels') return <HotelsPage key={again} />;
      if (p === '/hotels/world/booking') return <WorldBookingPage />;
      if (p === '/flights') return <FlightsPage key={again} />;
      if (p === '/flights/booking') return <FlightBookingPage />;
      if (p === '/quotes/new') return <QuotesPage />;
      if ((m = matchPath('/quotes/:token', p))) return <QuotesPage token={m.token} />;
      if (p === '/trip') return <HolidayCartPage />;
      if ((m = matchPath('/trip/:token', p))) return <HolidayCartPage token={m.token} />;
      if ((m = matchPath('/booking/:token', p))) return <ManageBookingPage token={m.token} />;
    }
    if (p === '/visa') return <VisaPage />;
    if ((m = matchPath('/visa/:slug', p))) return <VisaPage slug={m.slug} />;
    if (p === '/corporate-mice') return <MicePage />;
    if (p === '/account') return <AccountPage tab="bookings" />;
    if (p === '/account/profile') return <AccountPage tab="profile" />;
    if (p === '/account/pets') return <AccountPage tab="pets" />;
    if (p === '/account/rewards') return <RewardsPage />;
    if (p === '/about') return <AboutPage />;
    if (p === '/contact') return <ContactPage />;
    if (p === '/app') return <AppPage />;
    if (p === '/enquiry') return <EnquiryPage />;
    if (p === '/plan-my-trip' || p === '/make-your-own-package') return <TripPlannerPage />;
    if (p === '/sightseeing') return <SightseeingPage query={route.query} />;
    if (p === '/sightseeing/tour') return <SightseeingPage query={route.query} tour />;
    if (p === '/cruises') return <CruisesPage query={route.query} />;
    if (p === '/blog') return <BlogListPage />;
    if ((m = matchPath('/blog/:slug', p))) return <BlogPostPage slug={m.slug} />;
    if (p === '/terms' || p === '/privacy' || p === '/refund') return <LegalPage kind={p.slice(1) as 'terms' | 'privacy' | 'refund'} />;
    if (LEGACY_REDIRECTS[p]) return null;
    return <NotFoundPage />;
  })();

  if (route.path === '/crm' || route.path.startsWith('/crm/')) {
    return <HostedCrmRedirect path={route.path} />;
  }

  return (
    <SiteContext.Provider value={siteValue}>
      <div className={IS_APP ? `app-frame${appHidesTabs(route.path) ? ' no-tabs' : ''}` : undefined} style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
        {IS_APP && <AppTopBar path={route.path} />}
        {!IS_APP && !onB2b && route.path !== '/business' && route.path !== '/hannah' && !route.path.startsWith('/interactive-demo') && <Navbar
          tenant={siteTenant}
          destinations={footerDestinations}
          onSelectDestination={goToDestination}
          onOpenVisaModal={() => navigate('/visa')}
          onOpenLeadModal={() => navigate('/enquiry')}
          onOpenAgencyPortal={() => openAgencyPortal()}
          activeFilter={activeFilter}
          setActiveFilter={() => undefined}
        />}

        <main key={onB2b ? '/b2b' : HOLDS_INPUT.test(route.path) ? `${route.path}#${visitor}` : `${route.path}#${catalogVersion}#${visitor}`} className="page-root"><Suspense fallback={<PageLoading />}>{page}</Suspense></main>
        <RouteLoader path={route.path} />

        {IS_APP && !appHidesTabs(route.path) && <AppTabBar path={route.path} />}

        {!IS_APP && !onB2b && !route.path.startsWith('/interactive-demo') && route.path !== '/hannah' && <Footer
          tenant={siteTenant}
          destinations={footerDestinations}
          onSelectDestination={goToDestination}
          onOpenVisaModal={() => navigate('/visa')}
          onOpenLeadModal={() => navigate('/enquiry')}
        />}

        {/* Multi-agency demo switcher: visible on the dev server or with ?demo=1, hidden for real visitors. */}
        {showTenantDemo && !route.path.startsWith('/interactive-demo') && (
          <TenantSwitcherBar
            currentTenant={currentTenant}
            onSelectTenant={(t) => setCurrentTenant(t)}
            onOpenAgencyPortal={openAgencyPortal}
          />
        )}

        {/* Hannah's product tour is a page of its own: no other floating helpers there */}
        {/* in the app, Lexi opens from the top bar instead of a floating button */}
        <ContactDock key={visitor} tenant={siteTenant} launcher={!IS_APP && !onB2b && route.path !== '/hannah'} />
        {!onB2b && route.path !== '/hannah' && <SupportCallHost />}
        {/* Ask Lexi: select text on any customer page to ask Lexi about it (one listener for the whole site) */}
        {!/^\/(business|crm|interactive-demo|hannah|dev-portal|driver|b2b|w)(\/|$)/.test(route.path) && <AskLexi />}
        {!IS_APP && !onB2b && route.path !== '/hannah' && <TripBoardDock />}
        {!IS_APP && !onB2b && route.path !== '/hannah' && <SignupNudge />}
        {!IS_APP && <FirstTour active={route.path === '/'} />}
        {!IS_APP && !/^\/w\//.test(route.path) && <LanguageSuggest />}
        {!IS_APP && (route.path === '/' || route.path === '/explore') && <CrmPopup settings={siteContent.settings} />}

        {leadOptions && IS_APP && (
          <AppEnquirySheet
            tenant={siteTenant}
            initialPackage={leadOptions.pkg || null}
            initialSlotInfo={leadOptions.slotInfo || null}
            initialDestination={leadOptions.destination}
            initialTravelDate={leadOptions.travelDate}
            initialAdults={leadOptions.adults}
            initialChildren={leadOptions.children}
            initialNotes={leadOptions.notes}
            onClose={() => setLeadOptions(null)}
          />
        )}
        {leadOptions && !IS_APP && (
          <LeadEnquiryModal
            tenant={siteTenant}
            initialPackage={leadOptions.pkg || null}
            initialSlotInfo={leadOptions.slotInfo || null}
            initialDestination={leadOptions.destination}
            initialTravelDate={leadOptions.travelDate}
            initialAdults={leadOptions.adults}
            initialChildren={leadOptions.children}
            initialNotes={leadOptions.notes}
            onClose={() => setLeadOptions(null)}
          />
        )}

        {IS_APP && <AppOffline />}

        {IS_APP && onboard && (
          <Suspense fallback={<div className="ob" />}>
            {onboard === 'welcome' ? (
              <AppWelcomeScreen
                onGuest={afterWelcome}
                onSignIn={(start) => setSignIn({ start, onDone: () => afterWelcome() })}
                onGoogle={(idToken) => {
                  clientAuth.google(idToken).then((r) => {
                    if (r.status !== 'success' || !r.client) {
                      setAuthToast(r.message || 'Google sign-in did not work. Please try again.');
                      setTimeout(() => setAuthToast(null), 4000);
                      return;
                    }
                    if (r.needs_mobile) { setSignIn({ google: { client: r.client, isNew: !!r.is_new }, onDone: () => afterWelcome() }); return; }
                    setClient(r.client);
                    reportSignIn();
                    const first = clientDisplayName(r.client).split(/[\s@]/)[0] || '';
                    if (r.is_new) setWelcome({ firstName: first, needsDetails: false, onDone: afterWelcome });
                    else { afterWelcome(); setAuthToast(first ? `Welcome back, ${first}` : 'You are signed in.'); setTimeout(() => setAuthToast(null), 3500); }
                  });
                }}
              />
            ) : (
              <AppLocationAsk onDone={() => setOnboard(null)} />
            )}
          </Suspense>
        )}

        {signIn && (
          <SignInModal
            start={signIn.start}
            afterGoogle={signIn.google}
            vendor={signIn.vendor}
            onClose={() => setSignIn(null)}
            onPartner={() => {
              setSignIn(null);
              openAgencyPortal();
            }}
            onSuccess={(c, isNew) => {
              setClient(c);
              setSignIn(null);
              if (IS_APP) reportSignIn();
              const needsDetails = !(
                String(c.date_of_birth || '').trim() &&
                String(c.city || c.address || '').trim() &&
                String(c.mobile || '').trim() &&
                String(c.email || '').trim()
              );
              const firstName = clientDisplayName(c).split(/[\s@]/)[0] || '';
              const goProfile = () => {
                // after the profile is saved (or skipped) the customer goes back to the page they were on
                const here = window.location.pathname + window.location.search;
                try { sessionStorage.setItem('tg-after-profile', here.startsWith('/account') && !here.startsWith('/account/pets') ? '/account' : here); } catch { /* private mode */ }
                navigate('/account/profile?complete=1');
              };
              const onDone = signIn.onDone;
              // someone the owner added (Developer Portal): tester mode now, and this page again with it
              claimTester().then((on) => on && !isNew && !onDone && window.location.reload());
              if (isNew) {
                trackSignup();
                // a new account: welcome them first, then carry on with what they were doing
                setWelcome({ firstName, needsDetails, onDone: onDone ? () => onDone(c) : undefined });
                return;
              }
              setAuthToast(firstName ? `Welcome back, ${firstName}` : 'You are signed in.');
              setTimeout(() => setAuthToast(null), 3500);
              if (onDone) onDone(c);
              else if (needsDetails) goProfile();
            }}
          />
        )}
        {welcome && (
          <WelcomeCard
            firstName={welcome.firstName}
            agencyName={siteTenant.agencyName}
            onContinue={() => { const w = welcome; setWelcome(null); w.onDone?.(); }}
            onProfile={welcome.needsDetails && !welcome.onDone ? () => {
              setWelcome(null);
              const here = window.location.pathname + window.location.search;
              try { sessionStorage.setItem('tg-after-profile', here.startsWith('/account') && !here.startsWith('/account/pets') ? '/account' : here); } catch { /* private mode */ }
              navigate('/account/profile?complete=1');
            } : undefined}
          />
        )}
        {authToast && (
          <div role="status" style={{ position: 'fixed', bottom: IS_APP ? 'calc(var(--a-tab) + var(--a-safe-bottom) + 14px)' : 24, left: '50%', transform: 'translateX(-50%)', background: '#27243B', color: '#fff', padding: '10px 18px', borderRadius: 10, fontSize: 14, fontWeight: 600, zIndex: 2000, boxShadow: '0 8px 24px rgba(39, 36, 59, 0.25)' }}>
            {authToast}
          </div>
        )}

        {isAgencyPortalOpen && <Suspense fallback={null}><AgencyPortalModal tenant={siteTenant} initialMode={agencyMode} onClose={() => setIsAgencyPortalOpen(false)} /></Suspense>}
        {partnerForm && <Suspense fallback={null}><BookDemo open partner onClose={() => setPartnerForm(false)} /></Suspense>}
      </div>
    </SiteContext.Provider>
  );
};
