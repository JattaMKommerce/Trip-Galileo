import React from 'react';
import { Phone, Mail, ArrowUp, Instagram, Facebook, Youtube, MessageCircle } from 'lucide-react';
import { TenantConfig, Destination } from '../../types/travel';
import { Link } from '../../router';
import { useSite } from '../../context/SiteContext';
import { generateWhatsAppLink } from '../../utils/whatsapp';
import { ShiningLogo } from './ShiningLogo';
export { ShiningLogo };

interface FooterProps {
  tenant: TenantConfig;
  destinations: Destination[];
  onSelectDestination: (slug: string) => void;
  onOpenVisaModal: () => void;
  onOpenLeadModal: () => void;
}

/** Slim footer: logo, a few links, contact, and one bottom line. */
export const Footer: React.FC<FooterProps> = ({ tenant }) => {
  const { openAgencyPortal } = useSite();
  const social = [
    { href: tenant.socialLinks?.instagram, icon: <Instagram size={16} />, label: 'Instagram' },
    { href: tenant.socialLinks?.facebook, icon: <Facebook size={16} />, label: 'Facebook' },
    { href: tenant.socialLinks?.youtube, icon: <Youtube size={16} />, label: 'YouTube' }
  ].filter((s) => s.href && !/^https?:\/\/(www\.)?(instagram|facebook|youtube)\.com\/?$/.test(s.href));

  return (
    <footer className="ft" id="contact">
      <div className="container">
        <div className="ft-top">
          <ShiningLogo />
          <nav className="ft-links" aria-label="Footer">
            <Link to="/explore">Marketplace</Link>
            <Link to="/">For business</Link>
            <Link to="/group-tours">Group tours</Link>
            <Link to="/visa">Visa</Link>
            <Link to="/about">About</Link>
            <Link to="/contact">Contact</Link>
            <button type="button" onClick={openAgencyPortal}>Partner sign in</button>
          </nav>
        </div>
        <div className="ft-bottom">
          <span>© {new Date().getFullYear()} TripGalileo</span>
          <nav aria-label="Legal">
            <Link to="/terms">Terms</Link>
            <Link to="/privacy">Privacy</Link>
            <Link to="/refund">Refunds</Link>
          </nav>
          <div className="ft-contact">
            {tenant.contactPhone && <a href={`tel:${tenant.contactPhone.replace(/\s/g, '')}`}><Phone size={15} /> {tenant.contactPhone}</a>}
            {tenant.contactEmail && <a href={`mailto:${tenant.contactEmail}`}><Mail size={15} /> {tenant.contactEmail}</a>}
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
