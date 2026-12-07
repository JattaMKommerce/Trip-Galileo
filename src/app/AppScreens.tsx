import React, { Suspense, lazy, useMemo, useState } from 'react';
import {
  Search, Palmtree, Plane, BedDouble, Stamp, Users, TrainFront, Bus, Map, Heart, ChevronRight, Phone,
  MessageCircle, Mail, Sparkles, Briefcase, UserRound, Info, FileText, ShieldCheck, ReceiptText, LogOut, Globe2, Download, X, Building2
} from 'lucide-react';
import { navigate, usePageTitle } from '../router';
import { useSite } from '../context/SiteContext';
import { useSiteContent } from '../services/siteContent';
import { featuredPackages, destinationsWithPackages, getPackage } from '../data/catalog';
import { useTripBoard } from '../components/voyage/tripBoard';
import { clientDisplayName } from '../services/clientAuth';
import { generateWhatsAppLink } from '../utils/whatsapp';
import { ANDROID_APP } from '../data/appRelease';
import { APP_SHELL_VERSION } from '../services/apiBase';
import { HolidayPackage } from '../types/travel';
import { AppPackageCard, SaveButton, price } from './AppCards';
import type { Tab } from '../components/explore/SuperSearch';

const SuperSearch = lazy(() => import('../components/explore/SuperSearch').then((m) => ({ default: m.SuperSearch })));
const ExploreBelow = lazy(() => import('../components/explore/ExploreBelow').then((m) => ({ default: m.ExploreBelow })));
const WorldExplorer = lazy(() => import('../components/explore/WorldExplorer').then((m) => ({ default: m.WorldExplorer })));

const openLexi = () => window.dispatchEvent(new CustomEvent('tg:open-chat', { detail: {} }));

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

/* ───────────── shared pieces ───────────── */

const Section: React.FC<{ title: string; action?: { label: string; to: string }; children: React.ReactNode }> = ({ title, action, children }) => (
  <section className="app-sec">
    <div className="app-sec-head">
      <h2>{title}</h2>
      {action && <button type="button" onClick={() => navigate(action.to)}>{action.label}</button>}
    </div>
    {children}
  </section>
);

const DestRow: React.FC<{ region: 'domestic' | 'international' }> = ({ region }) => {
  const list = useMemo(() => destinationsWithPackages(region).slice(0, 10), [region]);
  if (!list.length) return null;
  return (
    <div className="app-rail">
      {list.map((d) => (
        <button key={d.slug} type="button" className="app-dcard" onClick={() => navigate(`/${region}/${d.slug}`)}>
          <img src={d.image} alt="" loading="lazy" />
          <span><b>{d.name}</b>{d.count} {d.count === 1 ? 'holiday' : 'holidays'}</span>
        </button>
      ))}
    </div>
  );
};

const QUICK: Array<{ label: string; to: string; icon: React.ElementType }> = [
  { label: 'Holidays', to: '/packages', icon: Palmtree },
  { label: 'Flights', to: '/book/flights', icon: Plane },
  { label: 'Hotels', to: '/book/hotels', icon: BedDouble },
  { label: 'Visa', to: '/visa', icon: Stamp },
  { label: 'Group tours', to: '/group-tours', icon: Users },
  { label: 'Trains', to: '/book/trains', icon: TrainFront },
  { label: 'Buses', to: '/book/buses', icon: Bus },
  { label: 'Plan a trip', to: '/enquiry', icon: Map }
];

/* ───────────── Home ───────────── */

/** "1.3" < "1.10" etc. */
const older = (a: string, b: string) => {
  const x = a.split('.').map(Number), y = b.split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0);
  return false;
};

/**
 * Screens and content update by themselves (the app opens the live site). Only when the app itself
 * changes (a new APK on tripgalileo.com/app) does this note offer the one-tap update.
 */
const UpdateNote: React.FC = () => {
  const key = `tg.app.update.${ANDROID_APP.version}`;
  const [hidden, setHidden] = useState(() => { try { return sessionStorage.getItem(key) === '1'; } catch { return false; } });
  if (!APP_SHELL_VERSION || hidden || !older(APP_SHELL_VERSION, ANDROID_APP.version)) return null;
  return (
    <div className="app-update">
      <span className="app-update-icon"><Download size={18} /></span>
      <span className="app-update-text"><b>New version available</b>Update TripGalileo to version {ANDROID_APP.version}</span>
      <a className="app-update-go" href={`https://tripgalileo.com${ANDROID_APP.file}`}>Update</a>
      <button type="button" aria-label="Not now" onClick={() => { setHidden(true); try { sessionStorage.setItem(key, '1'); } catch { /* ignore */ } }}><X size={16} /></button>
    </div>
  );
};

export const AppHome: React.FC = () => {
  const { client, tenant } = useSite();
  usePageTitle(tenant.agencyName);
  const [q, setQ] = useState('');
  const featured = useMemo(() => featuredPackages().slice(0, 10), []);
  const name = client ? clientDisplayName(client).split(' ')[0] : '';

  return (
    <div className="app-screen">
      <UpdateNote />
      <div className="app-hello">
        <p>{greeting()}{name ? `, ${name}` : ''}</p>
        <h1>Where to next?</h1>
      </div>

      <form
        className="app-search"
        role="search"
        onSubmit={(e) => { e.preventDefault(); navigate(q.trim() ? `/packages?q=${encodeURIComponent(q.trim())}` : '/packages'); }}
      >
        <Search size={19} strokeWidth={2.2} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search destinations or holidays" enterKeyHint="search" aria-label="Search" />
      </form>

      <div className="app-quick">
        {QUICK.map(({ label, to, icon: Icon }) => (
          <button key={label} type="button" onClick={() => navigate(to)}>
            <span><Icon size={23} strokeWidth={1.9} /></span>
            {label}
          </button>
        ))}
      </div>

      <button type="button" className="app-globe-card" onClick={() => navigate('/globe')}>
        <span className="app-globe-planet" aria-hidden="true" />
        <span className="app-globe-text">
          <b>The world, live</b>
          Spin the Earth and see where it's daytime in our destinations
        </span>
        <ChevronRight size={20} />
      </button>

      <Section title="Featured holidays" action={{ label: 'See all', to: '/packages' }}>
        <div className="app-rail">
          {featured.map((p) => <AppPackageCard key={p.slug} pkg={p} />)}
        </div>
      </Section>

      <Section title="International" action={{ label: 'See all', to: '/international' }}>
        <DestRow region="international" />
      </Section>

      <Section title="Explore India" action={{ label: 'See all', to: '/domestic' }}>
        <DestRow region="domestic" />
      </Section>

      <button type="button" className="app-biz" onClick={() => navigate('/business')}>
        <span className="app-biz-icon"><Building2 size={22} /></span>
        <span className="app-biz-text">
          <b>TripGalileo for Business</b>
          Travel agencies and corporates: our CRM, white-label site and AI assistant
        </span>
        <ChevronRight size={20} />
      </button>

      <section className="app-help">
        <h2>Need help planning?</h2>
        <p>Our travel experts reply on WhatsApp, usually within 2 working hours.</p>
        <div>
          <a className="app-btn is-primary" href={generateWhatsAppLink(tenant.whatsappNumber, `Hi ${tenant.agencyName}! I'd like help planning a trip.`)} target="_blank" rel="noopener noreferrer">
            <MessageCircle size={18} /> WhatsApp
          </a>
          <a className="app-btn" href={`tel:${tenant.contactPhone.replace(/\s/g, '')}`}><Phone size={18} /> Call</a>
        </div>
      </section>
    </div>
  );
};

/* ───────────── Saved ───────────── */

export const AppSaved: React.FC = () => {
  usePageTitle('Saved');
  const board = useTripBoard();
  const items = board.ids.map((s) => getPackage(s)).filter(Boolean) as HolidayPackage[];
  if (!items.length) {
    return (
      <div className="app-screen app-empty">
        <span className="app-empty-icon"><Heart size={30} /></span>
        <h2>No saved holidays yet</h2>
        <p>Tap the heart on any holiday to keep it here.</p>
        <button type="button" className="app-btn is-primary" onClick={() => navigate('/packages')}>Explore holidays</button>
      </div>
    );
  }
  return (
    <div className="app-screen">
      <p className="app-count">{items.length} saved {items.length === 1 ? 'holiday' : 'holidays'}</p>
      <ul className="app-list-cards">
        {items.map((p) => (
          <li key={p.slug} onClick={() => navigate(`/package/${p.slug}`)}>
            <img src={p.imageUrl} alt="" loading="lazy" />
            <div>
              <h3>{p.title}</h3>
              <p className="app-muted">{p.destinationName} · {p.durationNights}N/{p.durationDays}D</p>
              <p className="app-price">{price(p)}</p>
            </div>
            <SaveButton slug={p.slug} />
          </li>
        ))}
      </ul>
    </div>
  );
};

/* ───────────── Account ───────────── */

const Row: React.FC<{ icon: React.ElementType; label: string; onClick?: () => void; href?: string; danger?: boolean }> = ({ icon: Icon, label, onClick, href, danger }) => {
  const inner = (
    <>
      <span className="app-row-icon"><Icon size={19} strokeWidth={2} /></span>
      <span className="app-row-label">{label}</span>
      {!danger && <ChevronRight size={18} className="app-row-chev" />}
    </>
  );
  return href ? (
    <a className="app-row" href={href} target={href.startsWith('http') ? '_blank' : undefined} rel="noopener noreferrer">{inner}</a>
  ) : (
    <button type="button" className={`app-row${danger ? ' is-danger' : ''}`} onClick={onClick}>{inner}</button>
  );
};

export const AppProfile: React.FC = () => {
  usePageTitle('Account');
  const { client, openSignIn, signOut, tenant } = useSite();
  const name = client ? clientDisplayName(client) : '';
  const sub = client ? String(client.email || client.mobile || '') : '';
  return (
    <div className="app-screen">
      {client ? (
        <button type="button" className="app-me" onClick={() => navigate('/account/profile')}>
          <span className="app-avatar">{name.charAt(0).toUpperCase() || 'T'}</span>
          <span className="app-me-text"><b>{name || 'Traveller'}</b>{sub || 'View and edit your profile'}</span>
          <ChevronRight size={18} className="app-row-chev" />
        </button>
      ) : (
        <div className="app-signin">
          <span className="app-avatar is-empty"><UserRound size={26} /></span>
          <h2>Sign in to TripGalileo</h2>
          <p>See your bookings, payments and travel documents.</p>
          <button type="button" className="app-btn is-primary is-block" onClick={() => openSignIn()}>Sign in or create an account</button>
        </div>
      )}

      <div className="app-group">
        <Row icon={Briefcase} label="My trips" onClick={() => navigate('/account')} />
        <Row icon={Heart} label="Saved holidays" onClick={() => navigate('/saved')} />
        <Row icon={Map} label="Plan a trip" onClick={() => navigate('/enquiry')} />
        <Row icon={Stamp} label="Visa help" onClick={() => navigate('/visa')} />
      </div>

      <p className="app-group-title">Help</p>
      <div className="app-group">
        <Row icon={Sparkles} label="Ask Lexi, our AI assistant" onClick={openLexi} />
        <Row icon={MessageCircle} label="Chat on WhatsApp" href={generateWhatsAppLink(tenant.whatsappNumber, `Hi ${tenant.agencyName}!`)} />
        <Row icon={Phone} label={`Call ${tenant.contactPhone}`} href={`tel:${tenant.contactPhone.replace(/\s/g, '')}`} />
        <Row icon={Mail} label="Email us" href={`mailto:${tenant.contactEmail}`} />
      </div>

      <p className="app-group-title">For business</p>
      <div className="app-group">
        <Row icon={Building2} label="TripGalileo for Business" onClick={() => navigate('/business')} />
      </div>

      <p className="app-group-title">About</p>
      <div className="app-group">
        <Row icon={Info} label="About TripGalileo" onClick={() => navigate('/about')} />
        <Row icon={FileText} label="Terms" onClick={() => navigate('/terms')} />
        <Row icon={ShieldCheck} label="Privacy" onClick={() => navigate('/privacy')} />
        <Row icon={ReceiptText} label="Refunds" onClick={() => navigate('/refund')} />
      </div>

      {client && (
        <div className="app-group">
          <Row icon={LogOut} label="Sign out" onClick={() => void signOut()} danger />
        </div>
      )}

      <p className="app-version">TripGalileo for Android · Version {APP_SHELL_VERSION || ANDROID_APP.version}<br />Powered by Jatta M Kommerce</p>
    </div>
  );
};

/* ───────────── Flights, hotels, trains, buses ───────────── */

export const AppBook: React.FC<{ tab: Tab }> = ({ tab }) => {
  const content = useSiteContent();
  const featured = useMemo(() => featuredPackages(), []);
  usePageTitle(tab.charAt(0).toUpperCase() + tab.slice(1));
  return (
    <div className="app-screen app-book">
      <Suspense fallback={<div className="app-loading" />}>
        <SuperSearch tab={tab} onTabChange={(t) => navigate(t === 'holidays' ? '/packages' : t === 'visa' ? '/visa' : t === 'groups' ? '/group-tours' : `/book/${t}`, { replace: true })} />
        <ExploreBelow tab={tab} packages={featured} onOpen={(p) => navigate(`/package/${p.slug}`)} picks={content.destinations} testimonials={content.testimonials} faqs={content.faqs} />
      </Suspense>
    </div>
  );
};

/* ───────────── The globe ───────────── */

export const AppGlobe: React.FC = () => {
  usePageTitle('The world, live');
  return (
    <div className="app-globe">
      <Suspense fallback={<div className="app-loading"><Globe2 size={28} /></div>}>
        <WorldExplorer onSeeAll={() => navigate('/packages')} />
      </Suspense>
    </div>
  );
};
