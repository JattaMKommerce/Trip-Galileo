import React, { useEffect, useState } from 'react';
import { Anchor, BedDouble, CalendarDays, MapPin, Ship, Users } from 'lucide-react';
import { navigate, usePageTitle } from '../router';
import { PageHero } from '../components/site/PageHero';
import { InnerSearch } from '../components/explore/InnerSearch';
import { CruiseFields } from '../components/cruises/CruiseFields';
import { CruisePortFields } from '../components/cruises/CruisePortFields';
import { EnquiryForm } from '../components/site/EnquiryForm';
import { CruiseTours } from '../components/cruises/CruiseTours';
import { activityOptions } from '../services/activities';
import { CABIN_TYPES, CruiseQuery, cruiseNotes, cruiseUrl, guestsName, lengthName, monthName, readCruise } from '../services/cruises';

/**
 * /cruises: the cruise search and the request to the travel team.
 * The cruise partner's API is not connected yet (services/cruises.ts, CRUISES_LIVE), so no ships, sailings,
 * cabins or prices are shown: the search becomes a CRM request, and the team shares real sailings.
 */
export const CruisesPage: React.FC<{ query: URLSearchParams }> = ({ query }) => {
  const [q, setQ] = useState<CruiseQuery>(() => readCruise(query.toString()));
  const [sent, setSent] = useState<CruiseQuery>(q);
  const [cabin, setCabin] = useState('');
  // Viator day, river and dinner cruises: only when tours are open to this visitor (testers for now)
  const [tours, setTours] = useState<{ on: boolean; sandbox: boolean }>({ on: false, sandbox: false });
  useEffect(() => { let live = true; activityOptions().then((o) => { if (live) setTours({ on: o.on, sandbox: o.sandbox }); }); return () => { live = false; }; }, []);
  useEffect(() => { const c = readCruise(query.toString()); setQ(c); setSent(c); }, [query]);
  usePageTitle('Cruises | TripGalileo');
  const search = () => { navigate(cruiseUrl(q)); setSent(q); };

  return (
    <>
    <PageHero title="Cruises" subtitle="Ocean and river cruises from India and around the world." crumbs={[{ label: 'Home', to: '/' }, { label: 'Cruises' }]} />
    <div className={`site-content-white cr-page${tours.on ? ' has-tours' : ''}`}>
     <section className="section-wrapper">
      <div className="container stay-wrap cr-wrap">
      <InnerSearch kind="cruises" onSearch={search} testId="cr-search">
        {tours.on ? <CruisePortFields value={q} onChange={setQ} idPrefix="crp" /> : <CruiseFields value={q} onChange={setQ} idPrefix="crp" />}
      </InnerSearch>

      <div className="cr-main">
        {/* testers: real cruises like Stays and Flights; everyone else: the cruise request (live today) */}
        {tours.on ? <CruiseTours sent={sent} sandbox={tours.sandbox} /> : (
        <section className="cr-req" data-testid="cr-request">
          <div className="cr-req-l">
            <div className="cr-req-h">
              <img src="/images/icons/tab-cruises.webp" alt="" width={72} height={72} aria-hidden="true" />
              <div>
                <h1>{sent.where ? `Cruises from ${sent.where}` : 'Find your cruise'}</h1>
                <p>Tell us your cruise and our cruise team sends you real sailings, cabins and prices from the cruise lines.</p>
              </div>
            </div>
            <ul className="cr-sum" data-testid="cr-summary">
              <li><MapPin size={16} /><span>Sailing from or region</span><b>{sent.where || 'Open to ideas'}</b></li>
              <li><CalendarDays size={16} /><span>When</span><b>{monthName(sent.month, true)} · {lengthName(sent.nights)}</b></li>
              <li><Users size={16} /><span>Guests</span><b>{guestsName(sent)}</b></li>
            </ul>
            <p className="cr-pop-h">Cabin you prefer</p>
            <div className="ss-chips cr-cabins" data-testid="cr-cabins">
              <button type="button" className={!cabin ? 'is-on' : ''} onClick={() => setCabin('')}>Any</button>
              {CABIN_TYPES.map((t) => <button key={t} type="button" className={cabin === t ? 'is-on' : ''} onClick={() => setCabin(t)}>{t}</button>)}
            </div>
            <ol className="cr-steps">
              <li><MapPin size={16} /><div><b>Tell us where and when</b>Port or sea, month, length and guests.</div></li>
              <li><Ship size={16} /><div><b>Get real sailings</b>Ships, routes and prices from the cruise lines.</div></li>
              <li><BedDouble size={16} /><div><b>Pick your cabin</b>Inside, ocean view, balcony or suite.</div></li>
              <li><Anchor size={16} /><div><b>Our team books it</b>Nothing is booked or charged until you approve.</div></li>
            </ol>
          </div>
          <div className="cr-req-r">
            <EnquiryForm
              key={cruiseUrl(sent) + cabin}
              source="transit"
              idPrefix="cr"
              title="Send my cruise request"
              subtitle="Free, no payment. Our cruise team calls or WhatsApps you with sailings that fit."
              fields={['email', 'notes']}
              submitLabel="Send cruise request"
              notesPlaceholder="Cruise line or ship you like, occasion, budget per person, flights to the port…"
              defaults={{ destination: sent.where || 'Cruise', travelDate: sent.month ? `${sent.month}-01` : undefined, adults: sent.a, children: sent.c, packageTitle: `Cruise: ${sent.where || 'any port'}${sent.month ? `, ${monthName(sent.month)}` : ''}` }}
              appendNotes={cruiseNotes(sent, cabin)}
            />
          </div>
        </section>
        )}
      </div>
      </div>
     </section>
    </div>
    </>
  );
};
