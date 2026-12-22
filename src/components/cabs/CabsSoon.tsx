import React from 'react';
import { Car, Clock, MapPin, MessageCircle, Plane, ShieldCheck } from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import '../../styles/cabs-soon.css';

/** Cabs are not open to customers yet: a "launching soon" page; a cab for a trip can still be asked for */
export const CabsSoon: React.FC = () => {
  const { openLead } = useSite();
  return (
    <section className="cs" data-testid="cabs-soon">
      <div className="cs-road" aria-hidden="true">
        <span className="cs-sun" />
        <span className="cs-car"><Car size={44} strokeWidth={2} /></span>
        <span className="cs-lane" />
      </div>
      <span className="cs-tag">Launching soon</span>
      <h1>TripGalileo Cabs are on the way</h1>
      <p className="cs-lead">Airport transfers, local sightseeing and outstation trips with verified drivers, live tracking and a fixed price before you book. We are bringing cab partners on board city by city.</p>
      <ul className="cs-list">
        <li><Plane size={18} /> Airport pick-up &amp; drop</li>
        <li><MapPin size={18} /> Local &amp; outstation trips</li>
        <li><ShieldCheck size={18} /> Verified drivers, trip OTP</li>
        <li><Clock size={18} /> Book now or for later</li>
      </ul>
      <button type="button" className="btn btn-primary cs-ask" onClick={() => openLead({ notes: 'I need a cab: ' })} data-testid="cabs-ask">
        <MessageCircle size={17} /> Need a cab for your trip? Ask us
      </button>
      <small className="cs-note">Our travel team can still arrange a cab with your hotel or holiday.</small>
    </section>
  );
};
