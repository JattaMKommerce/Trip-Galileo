import React from 'react';
import { ArrowRight, CalendarCheck, Plane } from 'lucide-react';

/** The closing call to action, as a boarding pass from spreadsheets to TripGalileo. */
export const BoardingPass: React.FC<{ onBookDemo: () => void; onGetStarted: () => void }> = ({ onBookDemo, onGetStarted }) => (
  <div className="bp">
    <div className="bp-main">
      <div className="bp-head">
        <span className="bp-brand">TripGalileo <small>Boarding pass</small></span>
        <span className="bp-class">First class</span>
      </div>
      <div className="bp-route">
        <div><small>From</small><b>Chats &amp; sheets</b><span>Where your trips live today</span></div>
        <span className="bp-fly" aria-hidden><i /><Plane size={22} /><i /></span>
        <div className="is-to"><small>To</small><b>TripGalileo</b><span>Marketplace · CRM · AI</span></div>
      </div>
      <h2>Let’s see what TripGalileo <em>can do for you</em></h2>
      <p>Book a live demo with your own packages, or jump straight into the marketplace.</p>
      <div className="bp-meta">
        <div><small>Passenger</small><b>Your agency</b></div>
        <div><small>Gate</small><b>Demo</b></div>
        <div><small>Seat</small><b>1A</b></div>
        <div><small>Boarding</small><b>Now</b></div>
      </div>
    </div>
    <div className="bp-stub">
      <span className="bp-stamp" aria-hidden>Ready<br />to fly</span>
      <button type="button" className="bz-btn is-primary is-lg" onClick={onBookDemo}><CalendarCheck size={18} /> Book a demo</button>
      <button type="button" className="bz-btn is-glass is-lg" onClick={onGetStarted}>Get started <ArrowRight size={18} /></button>
      <span className="bp-code" aria-hidden />
    </div>
  </div>
);
