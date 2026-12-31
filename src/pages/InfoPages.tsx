import React from 'react';
import {
  Building2, Plane, Hotel, Mic2, Trophy, Mountain, PartyPopper, Phone, Mail, MapPin, Clock, MessageCircle,
  ShieldCheck, HeartHandshake, Compass, Users, ArrowRight, CalendarDays
} from 'lucide-react';
import { PageHero } from '../components/site/PageHero';
import { SectionHeader } from '../components/site/ui';
import { EnquiryForm } from '../components/site/EnquiryForm';
import { Link, usePageTitle } from '../router';
import { useSite } from '../context/SiteContext';
import { img } from '../data/images';
import { useBlogs } from '../data/useBlogs';
import { sanitizeHtml } from '../services/crm';
import { ALL_PACKAGES, packagesForDestination, destinationsWithPackages } from '../data/catalog';
import { useSiteContent } from '../services/siteContent';
import { PackageGrid } from '../components/site/ui';
import { generateWhatsAppLink } from '../utils/whatsapp';
import { NotFoundPage } from './NotFoundPage';

/* ───────────────────────── Corporate & MICE ───────────────────────── */

const MICE_SERVICES = [
  { icon: <Mountain size={22} />, t: 'Team offsites', d: 'Two- to four-day retreats with team-building, workshops and venues near your city.' },
  { icon: <Trophy size={22} />, t: 'Incentive trips', d: 'Reward top performers with Dubai, Thailand, Bali or Europe — fully hosted.' },
  { icon: <Mic2 size={22} />, t: 'Conferences', d: 'Venue sourcing, AV, delegate registration, stage and on-site coordination.' },
  { icon: <PartyPopper size={22} />, t: 'Events & annual days', d: 'Dealer meets, product launches, gala dinners and award nights.' },
  { icon: <Plane size={22} />, t: 'Group air & rail', d: 'Group fares, block seats and visas for 20 to 500 travellers.' },
  { icon: <Hotel size={22} />, t: 'Corporate hotel rates', d: 'Negotiated rates and room blocks across India and abroad.' }
];

export const MicePage: React.FC = () => {
  const { tenant } = useSite();
  usePageTitle(`Corporate Travel & MICE | ${tenant.agencyName}`, 'Corporate offsites, incentive trips, conferences and events planned end to end.');
  return (
    <>
      <PageHero
        title="Corporate Travel & MICE"
        subtitle="Offsites, incentive trips, conferences and events for 20 to 500 people — one team handles flights, hotels, venues and the on-ground show."
        image={img('conference', 1800)}
        eyebrow="Meetings · Incentives · Conferences · Events"
        crumbs={[{ label: 'Home', to: '/' }, { label: 'Services' }, { label: 'Corporate & MICE' }]}
      />
      <div className="site-content-white">
        <section className="section-wrapper">
          <div className="container">
            <SectionHeader eyebrow="What we do" icon={<Building2 size={14} />} title="Everything for your company trip" />
            <div className="service-grid">
              {MICE_SERVICES.map((s) => (
                <div key={s.t} className="service-card white-card">
                  <div className="service-icon">{s.icon}</div>
                  <strong>{s.t}</strong>
                  <p>{s.d}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="section-wrapper section-wrapper-alt">
          <div className="container listing-empty-dest">
            <div>
              <SectionHeader align="left" eyebrow="How we work" title="From brief to boarding pass" />
              <ol className="step-list">
                <li><span>1</span><div><strong>Share the brief</strong><p>Group size, dates, budget and the goal of the trip.</p></div></li>
                <li><span>2</span><div><strong>Get 2–3 proposals</strong><p>Destinations, venues and a costed plan within 48 hours.</p></div></li>
                <li><span>3</span><div><strong>One point of contact</strong><p>A dedicated manager for bookings, rooming lists and changes.</p></div></li>
                <li><span>4</span><div><strong>On-ground team</strong><p>Our team travels with you and handles everything on the day.</p></div></li>
              </ol>
              <ul className="tick-list" style={{ marginTop: 20 }}>
                <li>GST invoice with input credit</li>
                <li>Single consolidated bill</li>
                <li>Credit terms for registered companies</li>
              </ul>
            </div>
            <EnquiryForm
              source="mice"
              idPrefix="mice"
              title="Request a corporate proposal"
              subtitle="We reply with options within 48 hours."
              fields={['company', 'email', 'destination', 'date', 'groupSize', 'budget', 'notes']}
              submitLabel="Request Proposal"
              notesPlaceholder="Type of event, city preference, hotel category, activities…"
            />
          </div>
        </section>
      </div>
    </>
  );
};

/* ───────────────────────── About ───────────────────────── */

export const AboutPage: React.FC = () => {
  const { tenant } = useSite();
  usePageTitle(`About Us | ${tenant.agencyName}`);
  const destCount = destinationsWithPackages('domestic').length + destinationsWithPackages('international').length;
  const domestic = ALL_PACKAGES.filter((p) => p.region === 'domestic').length;
  const intl = ALL_PACKAGES.length - domestic;
  return (
    <>
      <PageHero
        title={`About ${tenant.agencyName}`}
        subtitle={tenant.tagline}
        image={img('balloons', 1800)}
        crumbs={[{ label: 'Home', to: '/' }, { label: 'About us' }]}
      />
      <div className="site-content-white">
        <section className="section-wrapper">
          <div className="container about-grid">
            <div>
              <SectionHeader align="left" eyebrow="Who we are" title="A travel team that plans every trip like it's our own" />
              {/* TripGalileo's own text: the CRM's 'about-us' page describes the CRM vendor, not TripGalileo */}
              <p className="detail-lead">
                {tenant.agencyName} is a Bangalore-based travel company planning holidays across India and abroad — from weekend
                getaways and family vacations to honeymoons, group departures and corporate trips.
              </p>
              <p className="detail-lead">
                Every itinerary is built by our own destination experts, with hotels we know, drivers we trust and a trip manager
                you can reach on WhatsApp throughout your journey.
              </p>
              <div className="fact-grid" style={{ marginTop: 28 }}>
                <div><Compass size={18} /><span>India packages</span><strong>{domestic}</strong></div>
                <div><Plane size={18} /><span>International</span><strong>{intl}</strong></div>
                <div><MapPin size={18} /><span>Destinations</span><strong>{destCount}</strong></div>
                <div><CalendarDays size={18} /><span>Support</span><strong>7 days a week</strong></div>
              </div>
            </div>
            <img src={img('planning', 1000)} alt="Planning a trip" className="about-image" loading="lazy" />
          </div>
        </section>
        <section className="section-wrapper section-wrapper-alt">
          <div className="container">
            <SectionHeader eyebrow="Our promise" title="What you can expect" />
            <div className="service-grid">
              <div className="service-card white-card"><div className="service-icon"><ShieldCheck size={22} /></div><strong>Clear pricing</strong><p>Inclusions and exclusions written down before you pay — no surprises on the trip.</p></div>
              <div className="service-card white-card"><div className="service-icon"><HeartHandshake size={22} /></div><strong>A real person</strong><p>One trip manager from the first call until you're home.</p></div>
              <div className="service-card white-card"><div className="service-icon"><Users size={22} /></div><strong>Made for you</strong><p>Every package can be changed — hotels, days, pace and budget.</p></div>
            </div>
            <div className="center-action">
              <Link to="/contact" className="btn btn-primary">Talk to us <ArrowRight size={16} /></Link>
            </div>
          </div>
        </section>
      </div>
    </>
  );
};

/* ───────────────────────── Contact ───────────────────────── */

export const ContactPage: React.FC = () => {
  const { tenant } = useSite();
  usePageTitle(`Contact Us | ${tenant.agencyName}`);
  const { faqs } = useSiteContent();
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(tenant.officeAddress)}`;
  return (
    <>
      <PageHero
        title="Contact us"
        subtitle="Call, WhatsApp or send an enquiry — we usually reply within 2 working hours."
        image={img('plane', 1800)}
        crumbs={[{ label: 'Home', to: '/' }, { label: 'Contact' }]}
      />
      <div className="site-content-white">
        <section className="section-wrapper">
          <div className="container listing-empty-dest">
            <div className="contact-list">
              <a href={`tel:${tenant.contactPhone.replace(/\s/g, '')}`} className="contact-item white-card">
                <Phone size={20} /><div><span>Call</span><strong>{tenant.contactPhone}</strong></div>
              </a>
              <a href={generateWhatsAppLink(tenant.whatsappNumber, `Hi ${tenant.agencyName}!`)} target="_blank" rel="noopener noreferrer" className="contact-item white-card">
                <MessageCircle size={20} /><div><span>WhatsApp</span><strong>Chat with a travel expert</strong></div>
              </a>
              <a href={`mailto:${tenant.contactEmail}`} className="contact-item white-card">
                <Mail size={20} /><div><span>Email</span><strong>{tenant.contactEmail}</strong></div>
              </a>
              <a href={mapUrl} target="_blank" rel="noopener noreferrer" className="contact-item white-card">
                <MapPin size={20} /><div><span>Office · Get directions</span><strong>{tenant.officeAddress}</strong></div>
              </a>
              <div className="contact-item white-card">
                <Clock size={20} /><div><span>Hours</span><strong>Mon–Sat 9:30 am – 7:30 pm · WhatsApp 7 days</strong></div>
              </div>
            </div>
            <EnquiryForm source="contact" idPrefix="contact" title="Send us a message" fields={['email', 'destination', 'date', 'travellers', 'notes']} submitLabel="Send Message" />
          </div>
        </section>
        {faqs.length > 0 && (
          <section className="section-wrapper">
            <div className="container faq-simple">
              <h2 className="vy-title">Frequently asked questions</h2>
              {faqs.map((f) => (
                <details key={f.q}>
                  <summary>{f.q}</summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          </section>
        )}
      </div>
    </>
  );
};

/* ───────────────────────── Blog ───────────────────────── */

const fmtDate = (iso: string) => new Date((iso || '').slice(0, 10) + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export const BlogListPage: React.FC = () => {
  const { tenant } = useSite();
  const { posts, loading } = useBlogs();
  usePageTitle(`Travel Guides & Tips | ${tenant.agencyName}`);
  return (
    <>
      <PageHero title="Travel guides" subtitle="Seasons, visas, packing and planning tips from our destination experts." image={img('planning', 1800)} crumbs={[{ label: 'Home', to: '/' }, { label: 'Travel guides' }]} />
      <div className="site-content-white">
        <section className="section-wrapper">
          <div className="container">
            <div className="blog-grid">
              {loading && <p className="detail-muted">Loading guides…</p>}
              {posts.map((p) => (
                <Link key={p.slug} to={`/blog/${p.slug}`} className="blog-card white-card">
                  <img src={p.imageUrl} alt="" loading="lazy" />
                  <div className="blog-card-body">
                    <span className="blog-cat">{p.category} · {fmtDate(p.date)}</span>
                    <strong>{p.title}</strong>
                    <p>{p.excerpt}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </div>
    </>
  );
};

export const BlogPostPage: React.FC<{ slug: string }> = ({ slug }) => {
  const { tenant } = useSite();
  const { posts, loading } = useBlogs();
  const post = posts.find((p) => p.slug === slug);
  usePageTitle(post ? `${post.title} | ${tenant.agencyName}` : 'Travel guide', post?.excerpt);
  if (!post && loading) {
    return (
      <div className="page-loading">
        <div className="spinner" aria-hidden />
        <p>Loading guide…</p>
      </div>
    );
  }
  if (!post) return <NotFoundPage />;
  const related = post.relatedDestination ? packagesForDestination(post.relatedDestination).slice(0, 3) : [];
  return (
    <>
      <PageHero
        keep
        title={post.title}
        subtitle={post.excerpt}
        eyebrow={`${post.category} · ${post.readMinutes} min read · ${fmtDate(post.date)}`}
        image={post.imageUrl}
        crumbs={[{ label: 'Home', to: '/' }, { label: 'Travel guides', to: '/blog' }, { label: post.category }]}
      />
      <div className="site-content-white">
        <article className="container article">
          {post.html ? (
            <div className="article-html" dangerouslySetInnerHTML={{ __html: sanitizeHtml(post.html) }} />
          ) : (
            (post.sections || []).map((s, i) => (
              <section key={i}>
                {s.heading && <h2>{s.heading}</h2>}
                {s.paragraphs.map((p, j) => <p key={j}>{p}</p>)}
                {s.bullets && <ul>{s.bullets.map((b) => <li key={b}>{b}</li>)}</ul>}
              </section>
            ))
          )}
          <div className="article-cta">
            <strong>Planning this trip?</strong>
            <span>Get a free itinerary with prices from our team.</span>
            <Link to="/contact" className="btn btn-primary">Get a free quote <ArrowRight size={16} /></Link>
          </div>
        </article>
        {related.length > 0 && (
          <section className="section-wrapper section-wrapper-alt">
            <div className="container">
              <SectionHeader align="left" eyebrow="Ready-made trips" title="Packages for this destination" />
              <PackageGrid packages={related} />
            </div>
          </section>
        )}
      </div>
    </>
  );
};

/* ───────────────────────── Legal ───────────────────────── */

const LEGAL: Record<string, { title: string; sections: Array<[string, string[]]> }> = {
  terms: {
    title: 'Terms & Conditions',
    sections: [
      ['Bookings', ['A booking is confirmed only after we receive the advance payment and send a written confirmation.', 'Prices on the website are indicative "starting from" prices per person on twin sharing and may change until the booking is confirmed.']],
      ['Payments', ['An advance (normally 25%) confirms the booking. The balance is due 15 days before travel unless stated otherwise in your quote.', 'Vouchers and tickets are issued after full payment.']],
      ['Changes', ['Changes after confirmation depend on hotel, airline and supplier policies and may carry charges.', 'Itineraries may be changed for reasons beyond our control, such as weather, road closures or government orders.']],
      ['Special fares', [
        'Student, armed forces, senior citizen, and doctors and nurses fares are offered by some airlines, on some flights only. The airline decides who can use them, the price, the baggage and the change and cancellation rules, and can change or stop them at any time.',
        'Prices on our website are regular fares unless we say otherwise. When you ask for a special fare, you send us a request. It is not a booking, no seat or price is held, and nothing is charged. We check with the airline and tell you the fare, if there is one, before you pay. We cannot promise that a special fare will be available or lower than the regular fare.',
        'Who can usually use them: students aged 12 or older in full-time study with a valid student ID; serving and retired armed forces and paramilitary personnel and their dependants with a valid service or dependant card; travellers aged 60 or older with a photo ID showing their date of birth; doctors and nurses with a valid hospital ID or registration certificate. The airline\'s own rules always apply.',
        'Every traveller on a special fare must carry their own original, valid ID at check-in and boarding. If the ID is missing, expired or does not match, the airline may charge the fare difference, cancel the ticket or refuse boarding. The traveller is responsible for these costs.',
        'You must give true and correct details. We are not responsible for losses caused by wrong or false details.'
      ]],
      ['Travel documents', ['Travellers are responsible for valid passports, visas, permits and identity documents.', 'Visa approval is at the sole discretion of the embassy; visa fees are non-refundable.']],
      ['Liability', ['We act as an agent for hotels, transporters, airlines and other suppliers and are not liable for their acts or omissions.']]
    ]
  },
  privacy: {
    title: 'Privacy Policy',
    sections: [
      ['What we collect', [
        'Name, phone, email, travel dates and preferences you share through our forms, WhatsApp or calls.',
        'Passport and identity details only when needed for bookings or visas.',
        'If you ask for a special flight fare: your ID number or date of birth and, for some fares, your college or hospital name. We use these only to check that fare with the airline and to help with that booking.',
        'If you run a travel business: your name, mobile number, email and company details when you book a demo, sign up as a partner or unlock our product tour.',
        'What you type or say to Hannah or Lexi, our AI assistants.'
      ]],
      ['How we use it', [
        'To prepare quotes, make bookings, process visas and contact you about your trip.',
        'For travel businesses: to show you TripGalileo, arrange a demo and get in touch about our platform.',
        'To send offers, only if you have agreed to receive them. You can opt out at any time.'
      ]],
      ['Hannah and Lexi, our AI assistants', [
        'Hannah is an AI, not a person. Her face, voice and replies are made by AI, and she answers from information about TripGalileo.',
        'To reply, Hannah\'s messages and the recent conversation are sent to our AI provider, Groq. Lexi\'s are sent to our chat provider, Kratu (iamkratu.ai). Please do not share passport, payment or other sensitive details in a chat.',
        'We save each conversation with Hannah or Lexi in our CRM, so our team can follow up on your question and improve our answers. If you share your mobile number or email in a chat, the conversation is kept with your enquiries.',
        'If you talk to Hannah, your browser turns your speech into text. In some browsers (for example Chrome) the browser maker\'s speech service does this.',
        'When you talk to Hannah, we also record each question you ask and save the recording in our CRM, with the conversation. Hannah tells you this when you first turn on the microphone, and you can choose "Don\'t record my voice" at any time; what you say is then saved only as text. Only our staff can listen to recordings, and we delete them after 180 days.',
        'Hannah learns from the questions people ask her: our team reviews them and approves better answers for her. She never learns anything a visitor says unless our team has checked and approved it.'
      ]],
      ['Saved on your device', [
        'Our website saves a few things in your browser so it works smoothly: a copy of an enquiry you send (so it is not lost if your connection drops), your product tour sign-up (so you are not asked twice), whether you have already met Hannah and whether you asked Hannah not to record your voice. You can clear them at any time in your browser settings.',
        'We use a sign-in cookie only when you log in to My Account. We do not use advertising or tracking cookies.'
      ]],
      ['Keeping the service safe', [
        'To stop spam and abuse, we count requests from each IP address for a short time, stored in a scrambled (hashed) form.'
      ]],
      ['Sharing', [
        'We share details only with the hotels, airlines, transporters and embassies needed for your booking. We do not sell your data.',
        'We use service providers to run the website: our web host, Groq for Hannah\'s AI replies and Kratu for Lexi\'s.'
      ]],
      ['Your rights', [
        'You can ask us to see, correct or delete your data, or to stop contacting you, by writing to our email address.'
      ]],
      ['Changes to this policy', ['We will update this page if anything changes. Last updated: 4 December 2026.']]
    ]
  },
  refund: {
    title: 'Cancellation & Refund Policy',
    sections: [
      ['Cancellation charges (unless your quote says otherwise)', ['30 days or more before travel: 10% of the package cost.', '15–29 days before travel: 50% of the package cost.', 'Less than 15 days before travel or no-show: no refund.']],
      ['Non-refundable items', ['Flight tickets, train tickets, visa fees, permits and peak-season hotel deposits follow the supplier\'s rules and may be non-refundable.']],
      ['How refunds are paid', ['Approved refunds are paid to the original payment method within 7–14 working days after we receive the supplier refund.']],
      ['How to cancel', ['Cancellations must be sent in writing by email or WhatsApp to your trip manager.']]
    ]
  }
};

export const LegalPage: React.FC<{ kind: 'terms' | 'privacy' | 'refund' }> = ({ kind }) => {
  const { tenant } = useSite();
  const doc = LEGAL[kind];
  usePageTitle(`${doc.title} | ${tenant.agencyName}`);
  // a link to one section, e.g. /terms#special-fares
  React.useEffect(() => {
    const id = window.location.hash.slice(1);
    if (!id) return;
    const t = window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }), 300);
    return () => window.clearTimeout(t);
  }, [kind]);
  return (
    <>
      <PageHero title={doc.title} image={img('plane', 1800)} crumbs={[{ label: 'Home', to: '/' }, { label: doc.title }]} />
      <div className="site-content-white">
        <article className="container article">
          {/* always TripGalileo's own policies: the CRM's legal pages are the CRM vendor's, not TripGalileo's */}
          {doc.sections.map(([h, ps]) => (
            <section key={h} id={h.toLowerCase().replace(/[^a-z0-9]+/g, '-')} style={{ scrollMarginTop: 110 }}>
              <h2>{h}</h2>
              <ul>{ps.map((p) => <li key={p}>{p}</li>)}</ul>
            </section>
          ))}
          <p className="detail-muted">Questions? Email {tenant.contactEmail} or call {tenant.contactPhone}.</p>
        </article>
      </div>
    </>
  );
};
