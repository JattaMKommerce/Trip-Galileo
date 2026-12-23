/**
 * Home, under the search:
 *  - Your recent activity: what this visitor opened or searched (this browser only), to carry on.
 *    Shown to everyone, signed in or not, and only when there is something real to show.
 *  - Two "Good to know" cards: questions people often ask about TripGalileo, each with TripGalileo's
 *    own square picture (public/images/home) and a button to the answer.
 */
import React, { useEffect, useState } from 'react';
import { ArrowRight, BedDouble, Clock, Hotel, Palmtree, Plane, X } from 'lucide-react';
import { navigate } from '../../router';
import { ago, clearRecent, removeRecent, useRecent, type RecentItem, type RecentKind } from '../../services/recent';
import '../../styles/home-extras.css';

const KIND: Record<RecentKind, { label: string; Icon: typeof Hotel }> = {
  hotel: { label: 'Hotel', Icon: Hotel },
  'stay-search': { label: 'Stays search', Icon: BedDouble },
  package: { label: 'Holiday', Icon: Palmtree },
  'flight-search': { label: 'Flights search', Icon: Plane },
};

const Thumb: React.FC<{ item: RecentItem }> = ({ item }) => {
  const [bad, setBad] = useState(false);
  const { Icon } = KIND[item.kind];
  return (
    <span className={`hmx-thumb is-${item.kind}`}>
      {item.image && !bad ? <img src={item.image} alt="" loading="lazy" onError={() => setBad(true)} /> : <Icon size={24} strokeWidth={1.8} />}
    </span>
  );
};

export const RecentActivity: React.FC = () => {
  const items = useRecent();
  // "5 min ago" stays right while the page is open
  const [, tick] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => tick((n) => n + 1), 60000);
    return () => window.clearInterval(t);
  }, []);
  if (!items.length) return null;
  return (
    <section className="hmx-recent" aria-labelledby="hmx-recent-title" data-testid="recent-activity">
      <header className="hmx-head">
        <h2 id="hmx-recent-title">Your recent activity</h2>
        <button type="button" className="hmx-clear" onClick={clearRecent} data-testid="recent-clear">Clear all</button>
      </header>
      <ul className="hmx-rail">
        {items.map((it) => (
          <li key={it.key} className="hmx-item" data-testid="recent-item">
            <button type="button" className="hmx-open" onClick={() => navigate(it.to)}>
              <Thumb item={it} />
              <span className="hmx-txt">
                <b>{it.title}</b>
                <small>{it.sub}</small>
                <em><Clock size={11} /> {KIND[it.kind].label} · {ago(it.at)}</em>
              </span>
            </button>
            <button type="button" className="hmx-x" onClick={() => removeRecent(it.key)} aria-label={`Remove ${it.title} from your recent activity`} data-testid="recent-remove"><X size={14} /></button>
          </li>
        ))}
      </ul>
      <p className="hmx-note">Only you see this. It is kept in this browser.</p>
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

const openShop = () => {
  const shop = document.querySelector<HTMLElement>('[data-testid="nav-shop"]');
  if (shop && shop.offsetParent) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    window.setTimeout(() => window.dispatchEvent(new CustomEvent('tg:guide-menu', { detail: 'book' })), 120);
  } else {
    // phones: the search card above has every service as a tab
    document.getElementById('live-transit-engine')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
};

export const AskCards: React.FC = () => (
  <section className="hmx-ask" aria-label="Good to know about TripGalileo" data-testid="ask-cards">
    <article className="hmx-card is-bundle">
      <div className="hmx-card-txt">
        <span className="hmx-eyebrow">Asked often</span>
        <h3>Can I book my stay, sightseeing and transfers together?</h3>
        <p>Yes. A TripGalileo holiday puts them in one booking. Each package lists what is included, and you can change parts of it before you book.</p>
        <button type="button" className="hmx-go" onClick={() => navigate('/packages')} data-testid="ask-holidays">
          <span>See holidays</span><i><ArrowRight size={18} /></i>
        </button>
      </div>
      <Pic name="bundle-trip-yellow" alt="A TripGalileo plane carrying a hotel and a van, strapped together" />
    </article>
    <article className="hmx-card is-shop">
      <div className="hmx-card-txt">
        <span className="hmx-eyebrow">Asked often</span>
        <h3>What can I book on TripGalileo?</h3>
        <p>Flights, hotels worldwide, holiday packages and things to do, plus help with your visa. All in one place, with prices in your currency.</p>
        <button type="button" className="hmx-go" onClick={openShop} data-testid="ask-shop">
          <span>Shop travel</span><i><ArrowRight size={18} /></i>
        </button>
      </div>
      <Pic name="travel-basket-yellow" alt="A basket with a TripGalileo tote, a suitcase and travel things" />
    </article>
  </section>
);

export const HomeExtras: React.FC = () => (
  <div className="hmx">
    <div className="container hmx-stack">
      <RecentActivity />
      <AskCards />
    </div>
  </div>
);
