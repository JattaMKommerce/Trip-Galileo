/**
 * Home, under the search:
 *  - Your recent activity: what this visitor opened or searched (this browser only), to carry on.
 *    Shown to everyone, signed in or not, and only when there is something real to show.
 *  - Two "Good to know" cards: questions people often ask about TripGalileo, each with TripGalileo's
 *    own square picture (public/images/home) and a button to the answer.
 */
import React, { useEffect, useState } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { navigate } from '../../router';
import { PerksModal } from './PerksModal';
import { ago, clearRecent, removeRecent, useRecent, type RecentKind } from '../../services/recent';
import '../../styles/home-extras.css';

/** the owner's own yellow tab icons (public/images/icons), the same ones as the search tabs */
const KIND: Record<RecentKind, { label: string; pic: string }> = {
  hotel: { label: 'Hotel', pic: 'stays' },
  'stay-search': { label: 'Stays', pic: 'stays' },
  package: { label: 'Holiday', pic: 'packages' },
  'flight-search': { label: 'Flights', pic: 'flights' },
  checkout: { label: 'Booking', pic: 'stays' },
};

/** only the dates (or the first short part): the card stays a quick reminder, not the full details */
const brief = (sub: string) => {
  const parts = sub.split(' · ').map((x) => x.trim()).filter(Boolean);
  return parts.find((x) => /\d{1,2} [A-Z][a-z]{2}/.test(x)) || parts[0] || '';
};

export const RecentActivity: React.FC = () => {
  const all = useRecent();
  // "5 min ago" stays right while the page is open
  const [, tick] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => tick((n) => n + 1), 60000);
    return () => window.clearInterval(t);
  }, []);
  // a booking they left part-way comes first; the same hotel's plain "viewed" entry is not shown twice
  const open = new Set(all.filter((x) => x.kind === 'checkout').map((x) => x.key.slice('checkout:'.length)));
  const items = [...all.filter((x) => x.kind === 'checkout'), ...all.filter((x) => x.kind !== 'checkout' && !(x.kind === 'hotel' && open.has(x.key.slice('hotel:'.length))))];
  if (!items.length) return null;
  return (
    <section className="hmx-recent" aria-labelledby="hmx-recent-title" data-testid="recent-activity">
      <header className="hmx-head">
        <h2 id="hmx-recent-title">Your recent activity</h2>
        <button type="button" className="hmx-clear" onClick={clearRecent} data-testid="recent-clear">Clear all</button>
      </header>
      <ul className="hmx-rail">
        {items.map((it) => {
          const { pic, label } = KIND[it.kind] || KIND.hotel;
          const left = it.kind === 'checkout';
          return (
            <li key={it.key} className={`hmx-item${left ? ' is-left' : ''}`} data-testid="recent-item">
              <button type="button" className="hmx-open" onClick={() => navigate(it.to)} aria-label={left ? `Finish booking: ${it.title}` : `Open again: ${it.title}`}>
                <span className={`hmx-ico is-${it.kind}`} aria-hidden="true"><img src={`/images/icons/tab-${pic}.webp`} alt="" width={44} height={44} /></span>
                <span className="hmx-txt">
                  <b>{it.title}</b>
                  <small>{left ? 'You left before finishing' : `${label} · ${brief(it.sub) || ago(it.at)}`}</small>
                  {left && <em className="hmx-finish" data-testid="recent-finish">Finish booking <ArrowRight size={13} /></em>}
                </span>
              </button>
              <button type="button" className="hmx-x" onClick={() => removeRecent(it.key)} aria-label={`Remove ${it.title} from your recent activity`} data-testid="recent-remove"><X size={14} /></button>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

/* ---------- the two pictures (TripGalileo's own, 16:9, under the text) ---------- */

const Pic: React.FC<{ name: string; alt: string }> = ({ name, alt }) => (
  <picture className="hmx-pic">
    <source srcSet={`/images/home/${name}-wide.webp`} type="image/webp" />
    <img src={`/images/home/${name}-wide.jpg`} alt={alt} width={1200} height={675} loading="lazy" decoding="async" />
  </picture>
);

/* ---------- Good to know ---------- */


export const AskCards: React.FC = () => {
  const [perks, setPerks] = useState(false);
  return (
  <section className="hmx-ask is-three" aria-label="Good to know about TripGalileo" data-testid="ask-cards">
    <article className="hmx-card is-bundle" aria-label="Holiday packages">
      <button type="button" className="hmx-go" onClick={() => navigate('/packages')} data-testid="ask-holidays">
        <span>See holidays</span><i><ArrowRight size={18} /></i>
      </button>
      <Pic name="bundle-trip-yellow" alt="A TripGalileo plane carrying a hotel and a van, strapped together" />
    </article>
    <article className="hmx-card is-tag" aria-label="Smart luggage tag and vouchers">
      <button type="button" className="hmx-go" onClick={() => setPerks(true)} data-testid="ask-tag">
        <span>Get your tag</span><i><ArrowRight size={18} /></i>
      </button>
      <Pic name="luggage-tag-yellow" alt="Two TripGalileo suitcases with yellow QR luggage tags" />
    </article>
    <article className="hmx-card is-shop" aria-label="Explore our stays">
      <button type="button" className="hmx-go" onClick={() => navigate('/hotels')} data-testid="ask-shop">
        <span>Explore stays</span><i><ArrowRight size={18} /></i>
      </button>
      <Pic name="travel-basket-yellow" alt="A basket with a TripGalileo tote, a suitcase and travel things" />
    </article>
    <PerksModal open={perks} onClose={() => setPerks(false)} />
  </section>
  );
};

export const HomeExtras: React.FC = () => (
  <div className="hmx">
    <div className="container hmx-stack">
      <RecentActivity />
      <AskCards />
    </div>
  </div>
);
