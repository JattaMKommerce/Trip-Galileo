import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, MessageCircle, PhoneCall } from 'lucide-react';
import { Link } from '../../router';
import { useSite } from '../../context/SiteContext';
import { InstantTripEstimator } from '../home/InstantTripEstimator';
import { ALL_PACKAGES } from '../../data/catalog';
import { VISA_GUIDES } from '../../data/visaGuides';
import { TESTIMONIALS, FAQS } from '../../data/siteContent';
import { useBlogs } from '../../data/useBlogs';
import { img } from '../../data/images';
import { formatPrice } from '../../utils/currency';
import { generateWhatsAppLink } from '../../utils/whatsapp';
import { pad2 } from './util';

/* ───────────────────────── 06 · Planner ───────────────────────── */

export const PlannerSection: React.FC = () => {
  const { tenant, openLead } = useSite();
  return (
    <section className="lux-section lux-ivory">
      <div className="container planner">
        <div className="planner-visual reveal">
          <img src={img('balloons', 900)} alt="" loading="lazy" />
          <img src={img('honeymoon', 800)} alt="" loading="lazy" />
          <div className="planner-badge"><strong>60s</strong>to your estimate</div>
        </div>
        <div className="planner-copy reveal reveal-d1">
          <span className="lux-eyebrow"><b>06</b> Plan your own</span>
          <h2 className="lux-title">Design it <em>your</em> way</h2>
          <p className="lux-lead">Choose a destination, travel style and hotel category to see an instant estimate — then our specialist tailors every detail.</p>
          <InstantTripEstimator tenant={tenant} onRequestQuote={(d) => openLead({ destination: d.destination })} />
        </div>
      </div>
    </section>
  );
};

/* ───────────────────────── 07 · Promise ───────────────────────── */

const PROMISES = [
  { t: 'Tailor-made, never templated', d: 'Every day planned around your pace — change hotels, add nights or slow down.' },
  { t: 'Stays we know personally', d: 'Handpicked hotels and resorts, chosen for location, comfort and service.' },
  { t: 'Honest, itemised pricing', d: 'What is included is written down before you pay. No surprises on the trip.' },
  { t: 'A trip manager on call', d: 'One person on WhatsApp from your first question until you are home.' }
];

export const PromiseSection: React.FC = () => (
  <section className="lux-section">
    <div className="container">
      <div className="promise">
        <div className="promise-media reveal">
          <img src={img('hotel', 1100)} alt="" loading="lazy" />
        </div>
        <div className="reveal reveal-d1">
          <span className="lux-eyebrow"><b>07</b> The TripGalileo promise</span>
          <h2 className="lux-title">Quiet luxury, <em>carefully</em> arranged</h2>
          <ul className="promise-list">
            {PROMISES.map((p, i) => (
              <li key={p.t}>
                <em>{pad2(i + 1)}</em>
                <div><strong>{p.t}</strong><p>{p.d}</p></div>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="stats-band reveal">
        <div><strong>{ALL_PACKAGES.length}</strong><span>Curated journeys</span></div>
        <div><strong>72</strong><span>Destinations</span></div>
        <div><strong>{VISA_GUIDES.length}</strong><span>Visa countries</span></div>
        <div><strong>24/7</strong><span>On-trip support</span></div>
      </div>
    </div>
  </section>
);

/* ───────────────────────── 08 · Voices ───────────────────────── */

export const VoicesSection: React.FC = () => {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const n = TESTIMONIALS.length;
  useEffect(() => {
    if (paused) return;
    const t = setTimeout(() => setI((x) => (x + 1) % n), 7000);
    return () => clearTimeout(t);
  }, [i, paused, n]);
  const r = TESTIMONIALS[i];

  return (
    <section className="lux-section lux-ivory" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <div className="container voices">
        <div className="voices-media reveal">
          {TESTIMONIALS.map((t, k) => <img key={t.author} src={img(t.image, 900)} alt="" className={k === i ? 'is-active' : ''} loading="lazy" />)}
        </div>
        <div className="reveal reveal-d1">
          <span className="lux-eyebrow"><b>08</b> Traveller stories</span>
          <span className="voices-quote-mark" aria-hidden>“</span>
          <blockquote className="voices-quote" aria-live="polite">{r.quote}</blockquote>
          <div className="voices-author">
            <div>
              <strong>{r.author}</strong>
              <span>{r.trip}</span>
            </div>
            <span className="voices-stars" aria-label="5 out of 5">★★★★★</span>
          </div>
          <div className="voices-nav">
            <button type="button" className="round-btn" onClick={() => setI((i - 1 + n) % n)} aria-label="Previous story"><ArrowLeft size={18} /></button>
            <button type="button" className="round-btn" onClick={() => setI((i + 1) % n)} aria-label="Next story"><ArrowRight size={18} /></button>
            <div className="voices-dots">
              {TESTIMONIALS.map((t, k) => (
                <button key={t.author} type="button" className={k === i ? 'is-active' : ''} onClick={() => setI(k)} aria-label={`Story ${k + 1}`} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

/* ───────────────────────── 09 · Visa stamps ───────────────────────── */

const INKS = ['#1E3A5F', '#8B2635', '#2F5D50', '#8A6420', '#4B3F72', '#1F5673'];
const TILTS = ['-4deg', '3deg', '-2deg', '5deg', '-6deg', '2deg', '-3deg', '4deg'];

export const VisaStampsSection: React.FC = () => (
  <section className="lux-section">
    <div className="container">
      <div className="lux-head reveal">
        <div>
          <span className="lux-eyebrow"><b>09</b> The visa desk</span>
          <h2 className="lux-title">Your passport, <em>sorted</em></h2>
        </div>
        <div className="lux-head-side">
          <p className="lux-lead">Checklists, forms and appointments for {VISA_GUIDES.length} countries — handled by our visa team while you plan the fun part.</p>
          <Link to="/visa" className="lux-link">Open the visa desk <ArrowRight size={15} /></Link>
        </div>
      </div>
      <div className="stamps-paper reveal reveal-d1">
        <div className="stamps">
          {VISA_GUIDES.slice(0, 12).map((v, k) => (
            <Link
              key={v.id}
              to={`/visa/${v.slug}`}
              className={`stamp ${k % 3 === 1 ? 'is-round' : ''}`}
              style={{ ['--c' as string]: INKS[k % INKS.length], ['--r' as string]: TILTS[k % TILTS.length] } as React.CSSProperties}
            >
              <span className="stamp-flag" aria-hidden>{v.flag}</span>
              <strong>{v.country.replace(/\s*\(.*\)/, '')}</strong>
              <span>{v.entryType}</span>
              <small>{v.feeStarting > 0 ? `from ${formatPrice(v.feeStarting)}` : 'No visa fee'}</small>
            </Link>
          ))}
        </div>
      </div>
    </div>
  </section>
);

/* ───────────────────────── 10 · MICE band ───────────────────────── */

export const MiceBandSection: React.FC = () => {
  const ref = useRef<HTMLElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const el = ref.current;
        if (!el || !imgRef.current) return;
        const r = el.getBoundingClientRect();
        const p = Math.max(-1, Math.min(1, (r.top + r.height / 2 - window.innerHeight / 2) / window.innerHeight));
        imgRef.current.style.transform = `translateY(${p * -60}px)`;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <section className="mice-band" ref={ref}>
      <img ref={imgRef} src={img('conference', 2000)} alt="" loading="lazy" />
      <div className="container reveal">
        <span className="lux-eyebrow" style={{ color: 'var(--gold-2)' }}><b>10</b> Corporate &amp; MICE</span>
        <h2 className="lux-title">Offsites and incentives, <em>flawlessly</em> hosted</h2>
        <p className="lux-lead">Conferences, team retreats and reward trips — venues, flights, hotels and the on-ground team, all handled as one.</p>
        <div className="mice-facts">
          <div><strong>20–500</strong><span>Delegates</span></div>
          <div><strong>48h</strong><span>To your proposal</span></div>
          <div><strong>1</strong><span>Point of contact</span></div>
        </div>
        <Link to="/corporate-mice" className="lux-btn lux-btn-gold">Plan a corporate journey <ArrowRight size={16} /></Link>
      </div>
    </section>
  );
};

/* ───────────────────────── 11 · FAQ ───────────────────────── */

export const FaqSection: React.FC = () => {
  const { tenant } = useSite();
  const [open, setOpen] = useState(0);
  return (
    <section className="lux-section lux-ivory">
      <div className="container faq-split">
        <div className="faq-aside reveal">
          <span className="lux-eyebrow"><b>11</b> Good to know</span>
          <h2 className="lux-title">Questions, <em>answered</em></h2>
          <p className="lux-lead">How booking, payments and on-trip support work with us.</p>
          <div className="faq-help">
            <strong>Still curious?</strong>
            <p>Talk to a travel specialist — usually within minutes.</p>
            <div className="btn-row">
              <a className="lux-btn lux-btn-ink" style={{ padding: '12px 20px' }} href={generateWhatsAppLink(tenant.whatsappNumber, `Hi ${tenant.agencyName}! I have a question.`)} target="_blank" rel="noopener noreferrer">
                <MessageCircle size={16} /> WhatsApp
              </a>
              <a className="lux-btn lux-btn-line" style={{ padding: '12px 20px' }} href={`tel:${tenant.contactPhone.replace(/\s/g, '')}`}>
                <PhoneCall size={16} /> Call
              </a>
            </div>
          </div>
        </div>
        <ul className="faq-list reveal reveal-d1">
          {FAQS.map((f, k) => (
            <li key={f.q} className={`faq-item ${open === k ? 'is-open' : ''}`}>
              <button type="button" className="faq-q" aria-expanded={open === k} onClick={() => setOpen(open === k ? -1 : k)}>
                {f.q}
                <span className="faq-sign" aria-hidden />
              </button>
              <div className="faq-a"><div><p>{f.a}</p></div></div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

/* ───────────────────────── 12 · Journal ───────────────────────── */

export const JournalSection: React.FC = () => {
  const { posts } = useBlogs();
  if (!posts.length) return null;
  const [feature, ...rest] = posts;
  return (
    <section className="lux-section">
      <div className="container">
        <div className="lux-head reveal">
          <div>
            <span className="lux-eyebrow"><b>12</b> The journal</span>
            <h2 className="lux-title">Stories &amp; <em>field notes</em></h2>
          </div>
          <div className="lux-head-side">
            <p className="lux-lead">Seasons, visas and insider planning advice from our destination specialists.</p>
            <Link to="/blog" className="lux-link">Read the journal <ArrowRight size={15} /></Link>
          </div>
        </div>
        <div className="journal reveal reveal-d1">
          <Link to={`/blog/${feature.slug}`} className="journal-feature">
            <img src={feature.imageUrl} alt="" loading="lazy" />
            <div className="journal-feature-body">
              <span className="journal-cat">{feature.category} · {feature.readMinutes} min read</span>
              <strong>{feature.title}</strong>
              {feature.excerpt && feature.excerpt !== feature.title && <p>{feature.excerpt}</p>}
            </div>
          </Link>
          <div className="journal-side">
            {rest.slice(0, 3).map((p) => (
              <Link key={p.slug} to={`/blog/${p.slug}`} className="journal-item">
                <img src={p.imageUrl} alt="" loading="lazy" />
                <div>
                  <span className="journal-cat">{p.category}</span>
                  <strong>{p.title}</strong>
                  <p>{p.readMinutes} min read</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

/* ───────────────────────── 13 · Final CTA ───────────────────────── */

export const FinalCtaSection: React.FC = () => {
  const { tenant, openLead } = useSite();
  return (
    <section className="final-cta">
      <img src={img('maldives2', 2000)} alt="" loading="lazy" />
      <div className="container reveal">
        <span className="lux-eyebrow" style={{ color: 'var(--gold-2)' }}>Your journey starts here</span>
        <h2>Let's write your <em>next story</em></h2>
        <p>Share your dates and dreams. We'll return with two or three beautifully planned options — usually within two hours.</p>
        <div className="btn-row">
          <button type="button" className="lux-btn lux-btn-gold" onClick={() => openLead()}>Plan my journey <ArrowRight size={16} /></button>
          <a className="lux-btn lux-btn-glass" href={generateWhatsAppLink(tenant.whatsappNumber, `Hi ${tenant.agencyName}! I'd like help planning a trip.`)} target="_blank" rel="noopener noreferrer">
            <MessageCircle size={16} /> Chat on WhatsApp
          </a>
        </div>
      </div>
    </section>
  );
};
