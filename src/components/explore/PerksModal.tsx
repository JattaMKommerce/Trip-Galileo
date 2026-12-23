/**
 * TripGalileo perks: a full-screen view opened from the "Misplaced your luggage?" card on the home page.
 * Four sections (owner's brief, 2026-12-23): Smart Luggage Tag, Exclusive Vouchers, Rewards, Membership.
 * Honest status everywhere: only HELLO500 can be used today. The tag, rewards and tiers are launching soon,
 * and the four themed vouchers are samples with no value, no code and no expiry until the owner sets them.
 */
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Check, Compass, Copy, Crown, Gift, Lock, Plane, QrCode, ScanLine, ShieldCheck, Sparkles, X } from 'lucide-react';
import { navigate } from '../../router';
import { PROMO } from '../../data/promo';
import '../../styles/perks.css';

type Sec = 'tag' | 'vouchers' | 'rewards' | 'tiers' | 'terms';
const TABS: Array<[Sec, string]> = [['tag', 'Luggage tag'], ['vouchers', 'Vouchers'], ['rewards', 'Rewards'], ['tiers', 'Membership']];

const VOUCHERS = [
  { k: 'honeymoon', kicker: 'Honeymoon', title: 'Honeymoon Escape', cat: 'Holiday packages', photo: '/images/perks/honeymoon.webp' },
  { k: 'friends', kicker: 'Friends', title: 'Friends Getaway', cat: 'Group holidays', photo: '/images/perks/friends.webp' },
  { k: 'stay', kicker: 'Hotels', title: 'Staycation Special', cat: 'Hotels & stays', photo: '/images/perks/staycation.webp' },
  { k: 'fly', kicker: 'Flights', title: 'Fly More', cat: 'Flights', photo: '/images/perks/flymore.webp' }
];

const TIERS = [
  { k: 'explorer', name: 'Explorer', Icon: Compass, step: 'Step 1 · Entry level', line: 'Where every member starts: join free and see member-only offers.' },
  { k: 'voyager', name: 'Voyager', Icon: Plane, step: 'Step 2 · Regular travellers', line: 'For people who travel often: more perks with every trip.' },
  { k: 'elite', name: 'Elite', Icon: Crown, step: 'Step 3 · Premium privileges', line: 'Our top tier: premium privileges for frequent travellers.' }
];

const Soon: React.FC = () => <span className="pk-soon"><Sparkles size={13} /> Launching soon</span>;

export const PerksModal: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const [copied, setCopied] = useState(false);
  const [note, setNote] = useState<Sec | ''>('');
  const [allV, setAllV] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', esc);
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    box.current?.focus();
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = prev; };
  }, [open, onClose]);
  if (!open) return null;
  const go = (k: Sec) => box.current?.querySelector(`#pk-${k}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const copy = () => { void navigator.clipboard?.writeText(PROMO.code).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1800); }); };
  const soonNote = (k: Sec) => (note === k ? <p className="pk-note" role="status">This is launching soon and is not available yet. We will announce it on the site first.</p> : null);

  return createPortal(
    <div className="pk-scrim">
      <div className="pk" role="dialog" aria-modal="true" aria-labelledby="pk-title" ref={box} tabIndex={-1} data-testid="perks-modal">
        <button type="button" className="pk-x" onClick={onClose} aria-label="Close"><X size={20} /></button>
        <header className="pk-head">
          <h2 id="pk-title">TripGalileo perks</h2>
          <nav className="pk-tabs" aria-label="Perks">
            {TABS.map(([k, l]) => <button key={k} type="button" onClick={() => go(k)}>{l}</button>)}
          </nav>
        </header>

        {/* 1. Smart luggage tag */}
        <section className="pk-tag" id="pk-tag" aria-labelledby="pk-tag-h">
          <div className="pk-tag-copy">
            <Soon />
            <span className="pk-kicker">Smart luggage tag</span>
            <h3 id="pk-tag-h">Misplaced your luggage? It can find its way back.</h3>
            <ol className="pk-steps">
              <li><i><ScanLine size={18} /></i><span><b>Secure QR scan</b>Whoever finds your bag scans the QR code on the tag with their phone camera.</span></li>
              <li><i><Lock size={18} /></i><span><b>Private owner contact</b>They reach you through TripGalileo. Your phone number and address stay hidden.</span></li>
              <li><i><ShieldCheck size={18} /></i><span><b>Simple recovery</b>You agree how to get the bag back. No app to install, no GPS tracking.</span></li>
            </ol>
            <button type="button" className="pk-cta" onClick={() => setNote('tag')} data-testid="pk-tag-cta">Get Your Smart Tag <ArrowRight size={17} /></button>
            {soonNote('tag')}
          </div>
          <div className="pk-tag-art">
            <img src="/images/perks/luggage.webp" alt="A large and a small patterned suitcase, each with a yellow TripGalileo QR tag" loading="lazy" />
            <div className="pk-phone" aria-hidden="true">
              <div className="pk-phone-scr">
                <span className="pk-phone-frame"><QrCode size={34} /></span>
                <b>TripGalileo tag found</b>
                <small>Contact the owner privately</small>
                <span className="pk-phone-btn">Contact owner</span>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Exclusive vouchers: boarding-pass tickets; two show, "View all vouchers" opens the rest */}
        <section className="pk-sec" id="pk-vouchers" aria-labelledby="pk-v-h">
          <div className="pk-sec-head">
            <div><span className="pk-kicker">Exclusive vouchers</span><h3 id="pk-v-h">More travel. Better deals.</h3></div>
          </div>
          <div className="pk-bp-list">
            <article className="pk-bp is-live" data-testid="voucher-live">
              <div className="pk-bp-main">
                <span className="pk-bp-badge is-live">Use it now</span>
                <span className="pk-bp-route"><b>TripGalileo</b><Plane size={16} /><b>Your first trip</b></span>
                <b className="pk-bp-title">₹{PROMO.amount} off</b>
                <dl className="pk-bp-fields">
                  <div><dt>For</dt><dd>Holiday, hotel or cab</dd></div>
                  <div><dt>Who</dt><dd>New customers, once</dd></div>
                  <div><dt>Prices</dt><dd>In rupees</dd></div>
                </dl>
              </div>
              <div className="pk-bp-stub">
                <span className="pk-bp-stub-l">Code</span>
                <code>{PROMO.code}</code>
                <button type="button" onClick={copy}>{copied ? <><Check size={14} /> Copied</> : <><Copy size={14} /> Copy</>}</button>
                <span className="pk-bp-bars" aria-hidden="true" />
              </div>
            </article>
            {(allV ? VOUCHERS : VOUCHERS.slice(0, 1)).map((v) => (
              <article key={v.k} className={`pk-bp is-${v.k}`} aria-label={`${v.title}: coming soon, not valid yet`}>
                <div className="pk-bp-photo"><img src={v.photo} alt="" loading="lazy" /></div>
                <div className="pk-bp-main">
                  <span className="pk-bp-badge">Coming soon</span>
                  <span className="pk-bp-route"><b>TripGalileo</b><Plane size={16} /><b>{v.kicker}</b></span>
                  <b className="pk-bp-title">{v.title}</b>
                  <dl className="pk-bp-fields">
                    <div><dt>Benefit</dt><dd>To be announced</dd></div>
                    <div><dt>For</dt><dd>{v.cat}</dd></div>
                    <div><dt>Valid till</dt><dd>To be announced</dd></div>
                  </dl>
                </div>
                <div className="pk-bp-stub">
                  <span className="pk-bp-stub-l">Soon</span>
                  <span className="pk-bp-redeem" aria-disabled="true">Redeem · soon</span>
                  <span className="pk-bp-bars" aria-hidden="true" />
                </div>
              </article>
            ))}
          </div>
          <div className="pk-bp-more">
            <button type="button" className="pk-more" onClick={() => setAllV((x) => !x)} aria-expanded={allV} data-testid="pk-all-vouchers">
              {allV ? 'Show fewer vouchers' : `View all vouchers (${VOUCHERS.length + 1})`} <ArrowRight size={16} className={allV ? 'is-up' : ''} />
            </button>
          </div>
        </section>

        {/* 3. Rewards */}
        <section className="pk-rw" id="pk-rewards" aria-labelledby="pk-rw-h" style={{ backgroundImage: 'url(/images/perks/sunset.webp)' }}>
          <div className="pk-rw-copy">
            <Soon />
            <span className="pk-kicker">TripGalileo Rewards</span>
            <h3 id="pk-rw-h">Every trip brings rewards.</h3>
            <ul>
              <li><Check size={16} /> Earn points on eligible bookings</li>
              <li><Check size={16} /> Redeem points on future trips</li>
              <li><Check size={16} /> Member-exclusive offers</li>
            </ul>
            <button type="button" className="pk-cta" onClick={() => setNote('rewards')}>Explore Rewards <ArrowRight size={17} /></button>
            {soonNote('rewards')}
          </div>
          <div className="pk-rw-card" aria-hidden="true">
            <span className="pk-rw-brand"><Gift size={18} /> TripGalileo Rewards</span>
            <span className="pk-rw-chip" />
            <span className="pk-rw-pts"><small>Points</small><b>—</b></span>
            <span className="pk-rw-foot">Member card · launching soon</span>
          </div>
        </section>

        {/* 4. Membership tiers */}
        <section className="pk-sec" id="pk-tiers" aria-labelledby="pk-t-h">
          <div className="pk-sec-head">
            <div><Soon /><span className="pk-kicker">Membership tiers</span><h3 id="pk-t-h">Your journeys unlock more.</h3></div>
            <button type="button" className="pk-link" onClick={() => setNote('tiers')}>Discover Membership <ArrowRight size={16} /></button>
          </div>
          {soonNote('tiers')}
          <div className="pk-tier-row">
            {TIERS.map(({ k, name, Icon, step, line }) => (
              <article key={k} className={`pk-mc is-${k}`}>
                <span className="pk-mc-top"><span className="pk-mc-brand">TripGalileo</span><Icon size={26} /></span>
                <b className="pk-mc-name">{name}</b>
                <span className="pk-mc-step">{step}</span>
                <p>{line}</p>
                <small>Benefits to be announced</small>
              </article>
            ))}
          </div>
        </section>

        <section className="pk-sec pk-terms" id="pk-terms" aria-labelledby="pk-tc">
          <h3 id="pk-tc">Terms and conditions</h3>
          <ul>
            <li><b>{PROMO.code}:</b> ₹{PROMO.amount} off the first holiday, hotel or cab booking. New customers only, once per customer, on prices in rupees. Our team takes it off the final price.</li>
            <li><b>Coming-soon vouchers</b> (Honeymoon Escape, Friends Getaway, Staycation Special, Fly More) are on their way. They have no value, no code and no expiry yet, and cannot be redeemed.</li>
            <li><b>TripGalileo Rewards and membership tiers</b> are not live. No points are earned today. Earn rates, redemption, tiers and benefits will be published with full terms before launch.</li>
            <li><b>Smart luggage tag</b> is not on sale yet. It works by QR code and private contact only, with no GPS tracking. Price, how contact works and privacy terms will be shown before you order.</li>
            <li>Offers may change or end. Our full <a href="/terms" onClick={(e) => { e.preventDefault(); onClose(); navigate('/terms'); }}>Terms &amp; conditions</a> apply.</li>
          </ul>
        </section>
      </div>
    </div>,
    document.body
  );
};
