import React, { useMemo, useState } from 'react';
import { CalendarDays, Users, ShieldCheck, UserCheck, Wallet, ArrowRight } from 'lucide-react';
import { PageHero } from '../components/site/PageHero';
import { SectionHeader, Tabs } from '../components/site/ui';
import { EnquiryForm } from '../components/site/EnquiryForm';
import { Link, usePageTitle } from '../router';
import { useSite } from '../context/SiteContext';
import { allUpcomingDepartures } from '../data/catalog';
import { img } from '../data/images';
import { formatPrice } from '../utils/currency';

export const GroupToursPage: React.FC = () => {
  const { tenant, openLead } = useSite();
  usePageTitle(`Group Tours & Fixed Departures | ${tenant.agencyName}`, 'Join small-group tours with fixed dates, a tour manager and all-inclusive pricing.');
  const [region, setRegion] = useState('all');

  const departures = useMemo(() => allUpcomingDepartures().filter(({ pkg }) => region === 'all' || pkg.region === region), [region]);

  const byMonth = useMemo(() => {
    const groups: Record<string, typeof departures> = {};
    departures.forEach((d) => {
      const key = new Date(d.slot.startDate + 'T00:00:00').toLocaleString('en-IN', { month: 'long', year: 'numeric' });
      (groups[key] = groups[key] || []).push(d);
    });
    return Object.entries(groups);
  }, [departures]);

  return (
    <>
      <PageHero
        title="Group Tours & Fixed Departures"
        subtitle="Fixed dates, a tour manager from start to finish and one all-inclusive price. Perfect for solo travellers, couples and families who like company."
        image={img('friends', 1800)}
        crumbs={[{ label: 'Home', to: '/' }, { label: 'Group Tours' }]}
      />

      <div className="site-content-white">
        <section className="section-wrapper" style={{ paddingTop: 56 }}>
          <div className="container">
            <div className="usp-row">
              <div><UserCheck size={22} /><strong>Tour manager</strong><span>Travels with the group</span></div>
              <div><Wallet size={22} /><strong>One fixed price</strong><span>Hotels, transfers, sightseeing & meals</span></div>
              <div><Users size={22} /><strong>Small groups</strong><span>20–30 travellers per batch</span></div>
              <div><ShieldCheck size={22} /><strong>Guaranteed dates</strong><span>Departs once the minimum is met</span></div>
            </div>

            <SectionHeader
              align="left"
              eyebrow="Upcoming batches"
              icon={<CalendarDays size={14} />}
              title="Choose your departure"
              action={
                <Tabs
                  ariaLabel="Region"
                  value={region}
                  onChange={setRegion}
                  options={[{ value: 'all', label: 'All' }, { value: 'domestic', label: 'India' }, { value: 'international', label: 'International' }]}
                />
              }
            />

            {byMonth.length === 0 && (
              <div className="empty-state">
                <h3>New batches are being scheduled</h3>
                <p>Leave your details below and we'll tell you as soon as the next dates open.</p>
              </div>
            )}

            {byMonth.map(([month, list]) => (
              <div key={month} className="month-group">
                <h3 className="month-title">{month}</h3>
                <div className="departure-list">
                  {list.map(({ pkg, slot }) => {
                    const d = new Date(slot.startDate + 'T00:00:00');
                    const filled = slot.totalSeats - slot.remainingSeats;
                    return (
                      <div key={slot.id} className="departure-row is-static">
                        <img src={pkg.imageUrl.replace('w=1000', 'w=300')} alt="" className="departure-thumb" loading="lazy" />
                        <div className="departure-date">
                          <span>{d.toLocaleString('en-IN', { month: 'short' })}</span>
                          <strong>{d.getDate()}</strong>
                        </div>
                        <div className="departure-main">
                          <Link to={`/package/${pkg.slug}`}><strong>{pkg.title}</strong></Link>
                          <span><CalendarDays size={13} /> {slot.startLabel} – {slot.endLabel} · {pkg.durationNights}N/{pkg.durationDays}D</span>
                          <div className="seat-bar"><div style={{ width: `${(filled / slot.totalSeats) * 100}%` }} /></div>
                          <span className={slot.remainingSeats <= 8 ? 'seat-warn' : 'seat-ok'}>
                            {slot.remainingSeats <= 8 ? `Only ${slot.remainingSeats} of ${slot.totalSeats} seats left` : `${slot.remainingSeats} of ${slot.totalSeats} seats available`}
                          </span>
                        </div>
                        <div className="departure-price">
                          <span>per person</span>
                          <strong>{formatPrice(slot.prices[0].amount)}</strong>
                          <div className="departure-actions">
                            <Link to={`/package/${pkg.slug}#departures`} className="btn btn-outline btn-sm">Itinerary</Link>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => openLead({ pkg, slotInfo: { slot, totalAmount: slot.prices[0].amount * 2, summaryText: `2 adults twin sharing (${formatPrice(slot.prices[0].amount)} each)` } })}
                            >
                              Reserve <ArrowRight size={14} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="section-wrapper section-wrapper-alt">
          <div className="container listing-empty-dest">
            <div>
              <SectionHeader
                align="left"
                eyebrow="Private groups"
                title="Travelling as a family, college or society group?"
                subtitle="We plan private group tours for 10 to 200 people — school and college trips, RWA and community tours, pilgrimages and friends' getaways — with group rates on hotels and transport."
              />
              <ul className="tick-list">
                <li>Special group pricing and free tour-leader seat</li>
                <li>Private coach or tempo traveller</li>
                <li>Custom dates, meals and activities</li>
              </ul>
            </div>
            <EnquiryForm source="general" idPrefix="grp" title="Get a group quote" fields={['email', 'destination', 'date', 'groupSize', 'notes']} submitLabel="Get Group Quote" defaults={{ notes: '' }} />
          </div>
        </section>
      </div>
    </>
  );
};
