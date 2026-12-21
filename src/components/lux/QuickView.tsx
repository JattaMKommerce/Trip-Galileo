import React, { useEffect } from 'react';
import { X, Check, ArrowRight, MessageCircle } from 'lucide-react';
import { HolidayPackage } from '../../types/travel';
import { useSite } from '../../context/SiteContext';
import { navigate } from '../../router';
import { generateWhatsAppLink, createPackageWhatsAppMessage } from '../../utils/whatsapp';
import { priceLabel, routeOf, pad2 } from './util';
import { formatPrice } from '../../utils/currency';
import { demoPackagePrice } from '../../data/demoPrices';

/** Side drawer to preview a journey without leaving the page. */
export const QuickView: React.FC<{ pkg: HolidayPackage; onClose: () => void }> = ({ pkg, onClose }) => {
  const { tenant, openLead } = useSite();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const wa = generateWhatsAppLink(
    tenant.whatsappNumber,
    createPackageWhatsAppMessage(tenant.agencyName, pkg.title, `${pkg.durationNights}N/${pkg.durationDays}D`, undefined, pkg.startingPrice > 0 ? priceLabel(pkg) : undefined)
  );
  const go = () => {
    onClose();
    navigate(`/package/${pkg.slug}`);
  };

  return (
    <>
      <div className="qv-backdrop" onClick={onClose} />
      <aside className="qv" role="dialog" aria-modal="true" aria-label={pkg.title}>
        <div className="qv-hero">
          <img src={pkg.imageUrl} alt="" />
          <button type="button" className="glass-icon qv-close" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
          <div className="qv-hero-body">
            <span className="journey-card-place">{pkg.destinationName}</span>
            <h2>{pkg.title}</h2>
          </div>
        </div>

        <div className="qv-body">
          <div className="qv-meta">
            <div><span>Nights</span><strong>{pkg.durationNights}</strong></div>
            <div><span>Days</span><strong>{pkg.durationDays}</strong></div>
            <div><span>From</span><strong>{priceLabel(pkg)}</strong></div>
          </div>

          <p style={{ color: '#626070', lineHeight: 1.7 }}>{pkg.overview}</p>

          {pkg.dayItinerary.length > 0 && (
            <>
              <h3>The route</h3>
              <ol className="qv-route">
                {pkg.dayItinerary.map((d) => (
                  <li key={d.dayNumber}>
                    <em>Day {pad2(d.dayNumber)}</em>
                    <strong>{d.title}</strong>
                    <small>{d.location}</small>
                  </li>
                ))}
              </ol>
            </>
          )}

          {(pkg.highlights?.length || pkg.inclusions.length) > 0 && (
            <>
              <h3>{pkg.highlights?.length ? 'Highlights' : 'Included'}</h3>
              <ul className="qv-incl">
                {(pkg.highlights?.length ? pkg.highlights : pkg.inclusions).slice(0, 6).map((h) => (
                  <li key={h}><Check size={16} /> {h}</li>
                ))}
              </ul>
            </>
          )}
          {routeOf(pkg) && <p style={{ marginTop: 22, fontSize: '0.85rem', color: '#908F9C' }}>{routeOf(pkg, 8)}</p>}
        </div>
      </aside>
      <div className="qv-bar">
        <div className="journey-price">
          <span>{pkg.startingPrice > 0 ? 'From / person' : 'Sample price / person'}</span>
          <strong>{pkg.startingPrice > 0 ? priceLabel(pkg) : formatPrice(demoPackagePrice(pkg))}</strong>
        </div>
        <a href={wa} target="_blank" rel="noopener noreferrer" className="icon-btn is-wa" aria-label="Ask on WhatsApp"><MessageCircle size={18} /></a>
        <button type="button" className="lux-btn lux-btn-line" style={{ padding: '12px 18px' }} onClick={() => { onClose(); openLead({ pkg }); }}>Enquire</button>
        <button type="button" className="lux-btn lux-btn-ink" style={{ padding: '12px 18px' }} onClick={go}>Full journey <ArrowRight size={16} /></button>
      </div>
    </>
  );
};
