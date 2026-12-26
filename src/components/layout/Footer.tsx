import React from 'react';
import { Phone, Mail, ArrowUp, Briefcase, Instagram, Facebook, Youtube, MessageCircle, Download, Tag } from 'lucide-react';
import { PROMO } from '../../data/promo';
import { prefillSearch } from '../explore/SuperSearch';
import { TenantConfig, Destination } from '../../types/travel';
import { Link, navigate } from '../../router';
import { useSite } from '../../context/SiteContext';
import { generateWhatsAppLink } from '../../utils/whatsapp';
import { ShiningLogo } from './ShiningLogo';
import { IS_APP } from '../../services/apiBase';
import { ANDROID_APP } from '../../data/appRelease';
import { useTester } from '../auth/TesterAccess';
export { ShiningLogo };

/** business queries, then support: shown on every page */
const FOOTER_MAILS = ['ops.tripgalileo@gmail.com', 'support.tripgalileo@gmail.com'];

interface FooterProps {
  tenant: TenantConfig;
  destinations: Destination[];
  onSelectDestination: (slug: string) => void;
  onOpenVisaModal: () => void;
  onOpenLeadModal: () => void;
}

const HUBS: Array<[string, string]> = [
  ['Dubai', '/international/dubai'], ['Bali', '/international/bali'], ['Thailand', '/international/thailand'], ['Maldives', '/international/maldives'],
  ['Kashmir', '/domestic/kashmir'], ['Kerala', '/domestic/munnar'], ['Goa', '/domestic/goa'], ['Rajasthan', '/domestic/rajasthan']
];

/** Footer: brand, every way to book, top destinations, company, help & contact, legal. */
export const Footer: React.FC<FooterProps> = ({ tenant }) => {
  const { openAgencyPortal } = useSite();
  const tester = useTester();
  const social = [
    { href: tenant.socialLinks?.instagram, icon: <Instagram size={16} />, label: 'Instagram' },
    { href: tenant.socialLinks?.facebook, icon: <Facebook size={16} />, label: 'Facebook' },
    { href: tenant.socialLinks?.youtube, icon: <Youtube size={16} />, label: 'YouTube' }
  ].filter((s) => s.href && !/^https?:\/\/(www\.)?(instagram|facebook|youtube)\.com\/?$/.test(s.href));

  return (
    <footer className="ft" id="contact">
      <div className="container">
        <div className="ft-top">
          <div className="ft-brand">
            <ShiningLogo />
            <p>Holidays, hotels, cabs, flights, things to do, cruises and visas across India and the world, planned by real travel experts.</p>
            <p className="ft-promo"><Tag size={14} /> New here? <b>{PROMO.code}</b>: {PROMO.short}</p>
          </div>
          {/* B2B: travel agencies and companies (the business site lives at /business) */}
          {!IS_APP && (
            <Link to="/business" className="ft-biz" data-testid="footer-business">
              <span className="ft-biz-ico"><Briefcase size={18} /></span>
              <span className="ft-biz-txt"><b>TripGalileo for Business</b>For travel agencies &amp; companies: AI travel CRM, global marketplace, corporate &amp; MICE</span>
            </Link>
          )}
          {/* Get the app: a QR code on computers, a button on phones; not shown inside the app itself */}
          {!IS_APP && (
            <div className="ft-app">
              <Link to={ANDROID_APP.page} className="ft-app-qr" aria-label="Get the TripGalileo app for Android">
                <img src={ANDROID_APP.qr} alt="" width={76} height={76} loading="lazy" />
                <span><b>Get the app</b>Scan to download TripGalileo for Android</span>
              </Link>
              <Link to={ANDROID_APP.page} className="ft-app-btn"><Download size={16} /> Download the Android app</Link>
            </div>
          )}
        </div>

        <div className="ft-cols">
          <nav aria-label="Holidays">
            <h4>Holidays</h4>
            <Link to="/packages">All packages</Link>
            <Link to="/domestic">India holidays</Link>
            <Link to="/international">International holidays</Link>
            <Link to="/packages?theme=honeymoon">Honeymoon packages</Link>
            <Link to="/packages?theme=luxury">Luxury holidays</Link>
            <Link to="/group-tours">Group tours</Link>
            <Link to="/make-your-own-package">Make your own package (AI)</Link>
          </nav>
          <nav aria-label="Book">
            <h4>Book</h4>
            <Link to="/hotels">Hotels & stays</Link>
            <Link to="/cabs">Cabs & airport transfers</Link>
            <button type="button" onClick={() => { navigate('/'); setTimeout(() => prefillSearch({ tab: 'flights' }), 300); }}>Flights</button>
            <Link to="/sightseeing">Things to Do</Link>
            <Link to="/cruises">Cruises</Link>
            <Link to="/visa">Visa help</Link>
            <Link to="/corporate-mice">Corporate & MICE</Link>
          </nav>
          <nav aria-label="Top destinations">
            <h4>Top destinations</h4>
            {HUBS.map(([label, to]) => <Link key={to} to={to}>{label}</Link>)}
          </nav>
          <nav aria-label="Company">
            <h4>Company</h4>
            <Link to="/about">About us</Link>
            <Link to="/blog">Travel blog</Link>
            <Link to="/business">For business</Link>
            {/* TripGalileo is powered by Jatta M Kommerce: jobs are on its careers page */}
            <a href="https://jattamkommerce.com/careers" target="_blank" rel="noopener noreferrer" data-testid="footer-careers">Careers</a>
            <button type="button" onClick={() => openAgencyPortal()}>Partner sign in</button>
            <a href="/driver/login">Driver sign in</a>
            <Link to="/app">Get the app</Link>
            {/* testers only for now: the TripGalileo Cab app for drivers (rides, history, earnings) */}
            {tester && <a href="/download/TripGalileo-Driver.apk" download data-testid="footer-cabapp">Cab app (Android)</a>}
          </nav>
          <div className="ft-help">
            <h4>Help & contact</h4>
            {tenant.contactPhone && <a href={`tel:${tenant.contactPhone.replace(/\s/g, '')}`} className="ft-hotline"><Phone size={16} /><span><small>Helpline</small>{tenant.contactPhone}</span></a>}
            <a href={generateWhatsAppLink(tenant.whatsappNumber, `Hi ${tenant.agencyName}!`)} target="_blank" rel="noopener noreferrer"><MessageCircle size={15} /> Chat on WhatsApp</a>
            <a href={`mailto:${FOOTER_MAILS[1]}`}><Mail size={15} /> <span>{FOOTER_MAILS[1]}</span></a>
            <a href={`mailto:${FOOTER_MAILS[0]}`}><Mail size={15} /> <span>Business: {FOOTER_MAILS[0]}</span></a>
            <Link to="/contact">Contact us</Link>
            <Link to="/account">Manage my booking</Link>
          </div>
        </div>

        <div className="ft-bottom">
          <span>© {new Date().getFullYear()} TripGalileo</span>
          <nav aria-label="Legal">
            <Link to="/terms">Terms & conditions</Link>
            <Link to="/privacy">Privacy policy</Link>
            <Link to="/refund">Cancellation & refunds</Link>
          </nav>
          <div className="ft-contact">
            <span className="ft-icons">
              <a href={generateWhatsAppLink(tenant.whatsappNumber, `Hi ${tenant.agencyName}!`)} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp"><MessageCircle size={16} /></a>
              {social.map((s) => <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label}>{s.icon}</a>)}
            </span>
          </div>
          <span className="ft-powered">Powered by <b>Jatta M Kommerce</b></span>
          <button type="button" className="ft-up" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="Back to top"><ArrowUp size={15} /></button>
        </div>
      </div>
    </footer>
  );
};
