import React, { useMemo, useState } from 'react';
import { Search, FileCheck2, Clock, Wallet, Check, Info, ArrowRight, MessageCircle } from 'lucide-react';
import { PageHero } from '../components/site/PageHero';
import { SectionHeader } from '../components/site/ui';
import { EnquiryForm } from '../components/site/EnquiryForm';
import { Link, usePageTitle } from '../router';
import { useSite } from '../context/SiteContext';
import { VISA_GUIDES, VISA_LAST_CHECKED, visaFeeLabel } from '../data/visaGuides';
import { img } from '../data/images';
import { generateWhatsAppLink, createVisaWhatsAppMessage } from '../utils/whatsapp';
import { NotFoundPage } from './NotFoundPage';

const TYPES = ['All', 'E-Visa', 'Visa on Arrival', 'Visa Free', 'Sticker Visa'] as const;

const STEPS = [
  { t: 'Share your details', d: 'Tell us the country, dates and number of travellers.' },
  { t: 'Get the checklist', d: 'We send a personalised document list on WhatsApp.' },
  { t: 'We prepare the file', d: 'Forms, cover letter, itinerary and hotel bookings.' },
  { t: 'Submit & track', d: 'We book the appointment and update you until it is approved.' }
];

const shortName = (c: string) => c.replace(/\s*\(.*\)/, '');

export const VisaPage: React.FC<{ slug?: string }> = ({ slug }) => {
  const { tenant } = useSite();
  const [q, setQ] = useState('');
  const [type, setType] = useState<(typeof TYPES)[number]>('All');

  const guide = slug ? VISA_GUIDES.find((g) => g.slug === slug) : undefined;
  usePageTitle(
    guide ? `${shortName(guide.country)} Visa for Indians – Documents, Fees & Processing | ${tenant.agencyName}` : `Visa Desk – Tourist Visa Assistance | ${tenant.agencyName}`,
    guide?.overview
  );

  const list = useMemo(
    () =>
      VISA_GUIDES.filter((g) => (type === 'All' || g.entryType === type) && g.country.toLowerCase().includes(q.trim().toLowerCase())),
    [q, type]
  );

  if (slug && !guide) return <NotFoundPage />;

  if (guide) {
    const wa = generateWhatsAppLink(tenant.whatsappNumber, createVisaWhatsAppMessage(tenant.agencyName, guide.country, guide.entryType));
    return (
      <>
        <PageHero
          title={`${shortName(guide.country)} Visa`}
          subtitle={guide.overview}
          eyebrow={`${guide.flag}  ${guide.entryType}`}
          image={img('planeTakeoff', 1800)}
          crumbs={[{ label: 'Home', to: '/' }, { label: 'Visa Desk', to: '/visa' }, { label: shortName(guide.country) }]}
        />
        <div className="site-content-white">
          <div className="container detail-layout" style={{ paddingTop: 48, paddingBottom: 80 }}>
            <div className="detail-main">
              <div className="fact-grid">
                <div><FileCheck2 size={18} /><span>Visa type</span><strong>{guide.entryType}</strong></div>
                <div><Clock size={18} /><span>Processing</span><strong>{guide.processingDays}</strong></div>
                <div><Wallet size={18} /><span>{guide.feeNote ? 'Fee' : 'Fee from'}</span><strong>{visaFeeLabel(guide, false)}</strong></div>
              </div>

              <section className="detail-section">
                <h2>Documents required</h2>
                <ul className="doc-list">
                  {guide.mandatoryDocuments.map((d) => <li key={d}><Check size={16} /> {d}</li>)}
                </ul>
              </section>

              <section className="detail-section">
                <h2>Good to know</h2>
                <ul className="doc-list is-info">
                  {guide.eligibilityNotes.map((d) => <li key={d}><Info size={16} /> {d}</li>)}
                </ul>
                <p className="detail-muted" style={{ marginTop: 16 }}>
                  Visa rules and fees change often. This guide was last checked in {VISA_LAST_CHECKED}. Fees shown are indicative and
                  include our service charge; we confirm the latest embassy rules and the final fee before you apply or pay.
                </p>
              </section>

              <section className="detail-section">
                <h2>How it works</h2>
                <ol className="step-list">
                  {STEPS.map((s, i) => <li key={s.t}><span>{i + 1}</span><div><strong>{s.t}</strong><p>{s.d}</p></div></li>)}
                </ol>
              </section>
            </div>
            <aside>
              <EnquiryForm
                source="visa"
                idPrefix="visa"
                title={`Apply for ${shortName(guide.country)} visa`}
                subtitle="Our visa expert will call you with the checklist."
                defaults={{ destination: `${guide.country} visa` }}
                fields={['email', 'date', 'travellers', 'notes']}
                submitLabel="Start My Visa"
                notesPlaceholder="Passport city, previous travel history, any refusals…"
              />
              <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp" style={{ width: '100%', marginTop: 12 }}>
                <MessageCircle size={16} /> Ask the visa desk on WhatsApp
              </a>
            </aside>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHero
        title="Visa Desk"
        subtitle="Tourist visa help for Indian passport holders — checklists, forms, appointments and follow-up, handled by our visa team."
        image={img('planeTakeoff', 1800)}
        crumbs={[{ label: 'Home', to: '/' }, { label: 'Visa Desk' }]}
      />
      <div className="site-content-white">
        <section className="section-wrapper" style={{ paddingTop: 48 }}>
          <div className="container">
            <div className="visa-toolbar">
              <div className="search-input">
                <Search size={16} />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a country" aria-label="Search a country" />
              </div>
              <div className="pill-tabs" role="tablist" aria-label="Visa type">
                {TYPES.map((t) => (
                  <button key={t} type="button" role="tab" aria-selected={type === t} className={`pill-tab ${type === t ? 'is-active' : ''}`} onClick={() => setType(t)}>
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div className="visa-card-grid">
              {list.map((g) => (
                <Link key={g.id} to={`/visa/${g.slug}`} className="visa-card white-card">
                  <div className="visa-card-top">
                    <span className="visa-flag" aria-hidden>{g.flag}</span>
                    <span className={`visa-type t-${g.entryType.replace(/\s+/g, '-').toLowerCase()}`}>{g.entryType}</span>
                  </div>
                  <strong>{shortName(g.country)}</strong>
                  <span className="visa-meta"><Clock size={13} /> {g.processingDays}</span>
                  <div className="visa-card-foot">
                    <span><b>{visaFeeLabel(g)}</b></span>
                    <ArrowRight size={16} />
                  </div>
                </Link>
              ))}
            </div>
            <p className="detail-muted visa-checked">
              <Info size={14} /> Visa rules change often. These guides were last checked in {VISA_LAST_CHECKED}; fees are indicative and include our
              service charge. Our visa team confirms the latest rules and the final fee before you apply.
            </p>
            {list.length === 0 && (
              <div className="empty-state">
                <h3>We didn't find that country here</h3>
                <p>We handle visas for most countries — send us an enquiry below.</p>
              </div>
            )}
          </div>
        </section>

        <section className="section-wrapper section-wrapper-alt">
          <div className="container listing-empty-dest">
            <div>
              <SectionHeader align="left" eyebrow="How it works" title="Visa in 4 simple steps" />
              <ol className="step-list">
                {STEPS.map((s, i) => <li key={s.t}><span>{i + 1}</span><div><strong>{s.t}</strong><p>{s.d}</p></div></li>)}
              </ol>
            </div>
            <EnquiryForm
              source="visa"
              idPrefix="visa-gen"
              title="Visa enquiry"
              fields={['email', 'destination', 'date', 'travellers', 'notes']}
              destinationOptions={[...VISA_GUIDES.map((g) => shortName(g.country)), 'Other country']}
              submitLabel="Get Visa Help"
            />
          </div>
        </section>
      </div>
    </>
  );
};
