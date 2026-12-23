/**
 * Home, under the search:
 *  - Your recent activity: what this visitor opened or searched (this browser only), to carry on.
 *    Shown to everyone, signed in or not, and only when there is something real to show.
 *  - Two "Good to know" cards: questions people often ask about TripGalileo, each with its own
 *    illustration (drawn for TripGalileo) and a button to the answer.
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

/* ---------- illustrations (TripGalileo's own) ---------- */

const Spark: React.FC<{ x: number; y: number; s?: number; c?: string }> = ({ x, y, s = 7, c = '#F2C46B' }) => (
  <path d={`M${x} ${y - s} Q${x} ${y} ${x + s} ${y} Q${x} ${y} ${x} ${y + s} Q${x} ${y} ${x - s} ${y} Q${x} ${y} ${x} ${y - s}Z`} fill={c} />
);

/** a plane, a hotel and a car strapped together: one holiday, everything inside */
export const BundleArt: React.FC = () => (
  <svg viewBox="0 0 220 160" aria-hidden="true" className="hmx-art">
    <defs>
      <linearGradient id="hxb-hotel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F9BFB2" /><stop offset="1" stopColor="#EE9585" /></linearGradient>
      <linearGradient id="hxb-car" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#A3D0C8" /><stop offset="1" stopColor="#74AFA6" /></linearGradient>
      <linearGradient id="hxb-plane" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFFFFF" /><stop offset="1" stopColor="#D9E7F6" /></linearGradient>
    </defs>
    <ellipse cx="114" cy="148" rx="86" ry="7" fill="#3B2A4A" opacity="0.08" />
    {/* hotel */}
    <rect x="58" y="44" width="76" height="102" rx="6" fill="url(#hxb-hotel)" />
    <rect x="53" y="38" width="86" height="11" rx="4" fill="#DE7C6C" />
    {[0, 1, 2].map((c) => [0, 1, 2, 3].map((r) => (
      <rect key={`${c}${r}`} x={68 + c * 21} y={58 + r * 15} width="13" height="9" rx="2" fill="#FFF4EE" opacity={r === 1 && c === 2 ? 0.55 : 1} />
    )))}
    <rect x="86" y="120" width="20" height="26" rx="3" fill="#3B2A4A" />
    <circle cx="101" cy="134" r="1.4" fill="#F2C46B" />
    {/* plane resting on the roof */}
    <path d="M44 26 L36 8 H47 L62 24 Z" fill="#9CC3EA" />
    <ellipse cx="98" cy="29" rx="52" ry="9" fill="url(#hxb-plane)" stroke="#BFD6EE" />
    <path d="M150 29 Q150 22 140 21 L132 21 Q138 27 150 29 Z" fill="#3B2A4A" opacity="0.85" />
    {[70, 80, 90, 100, 110, 120].map((x) => <circle key={x} cx={x} cy="27" r="2" fill="#7DA9D8" />)}
    <path d="M90 31 L68 47 H82 L110 31 Z" fill="#9CC3EA" />
    {/* car in front */}
    <path d="M128 116 L137 99 Q139 96 143 96 H167 Q171 96 173 99 L183 116 Z" fill="#B9DDD7" />
    <path d="M140 114 L146 101 H154 V114 Z M158 114 V101 H166 L172 114 Z" fill="#EEF8F6" />
    <rect x="118" y="114" width="78" height="24" rx="9" fill="url(#hxb-car)" />
    <rect x="186" y="120" width="8" height="5" rx="2" fill="#FFF2C7" />
    <circle cx="137" cy="139" r="9" fill="#3B2A4A" /><circle cx="137" cy="139" r="3.4" fill="#F4EFEA" />
    <circle cx="177" cy="139" r="9" fill="#3B2A4A" /><circle cx="177" cy="139" r="3.4" fill="#F4EFEA" />
    {/* the strap that holds it all together */}
    <path d="M50 102 Q122 94 202 104 L202 114 Q122 104 50 112 Z" fill="#6B4E7A" />
    <path d="M50 102 Q122 94 202 104" fill="none" stroke="#8A6C99" strokeWidth="1.2" />
    <rect x="113" y="93" width="18" height="20" rx="4" fill="#6B4E7A" stroke="#F2C46B" strokeWidth="3" />
    <rect x="120" y="99" width="4" height="8" rx="1" fill="#F2C46B" />
    <Spark x={28} y={52} />
    <Spark x={196} y={64} s={5} c="#F7AE9F" />
    <Spark x={176} y={22} s={4} />
  </svg>
);

/** a travel basket: suitcase, passport and ticket, with a TripGalileo tag */
export const BasketArt: React.FC = () => (
  <svg viewBox="0 0 220 160" aria-hidden="true" className="hmx-art">
    <defs>
      <linearGradient id="hxk-basket" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F0C795" /><stop offset="1" stopColor="#DDA56C" /></linearGradient>
      <linearGradient id="hxk-case" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#A3D0C8" /><stop offset="1" stopColor="#74AFA6" /></linearGradient>
    </defs>
    <ellipse cx="110" cy="150" rx="80" ry="6" fill="#3B2A4A" opacity="0.08" />
    {/* handle */}
    <path d="M62 92 C62 18 158 18 158 92" fill="none" stroke="#C98C52" strokeWidth="7" strokeLinecap="round" />
    {/* suitcase */}
    <path d="M82 40 V32 Q82 28 86 28 H100 Q104 28 104 32 V40" fill="none" stroke="#3B2A4A" strokeWidth="4" />
    <rect x="70" y="38" width="46" height="62" rx="7" fill="url(#hxk-case)" />
    <rect x="80" y="38" width="5" height="62" fill="#5F9990" opacity="0.6" /><rect x="101" y="38" width="5" height="62" fill="#5F9990" opacity="0.6" />
    {/* passport */}
    <g transform="rotate(12 132 70)">
      <rect x="118" y="48" width="30" height="42" rx="3" fill="#3B2A4A" />
      <circle cx="133" cy="66" r="7" fill="none" stroke="#F2C46B" strokeWidth="1.6" />
      <path d="M126 66 H140 M133 59 Q129 66 133 73 Q137 66 133 59" fill="none" stroke="#F2C46B" strokeWidth="1.2" />
      <rect x="125" y="79" width="16" height="2" rx="1" fill="#F2C46B" />
    </g>
    {/* ticket */}
    <g transform="rotate(-18 64 70)">
      <rect x="42" y="60" width="44" height="22" rx="3" fill="#FFFFFF" stroke="#E6D9CF" />
      <path d="M72 60 V82" stroke="#E6D9CF" strokeDasharray="3 2" />
      <path d="M50 72 L62 68 M54 75 L58 66" stroke="#7DA9D8" strokeWidth="2" strokeLinecap="round" />
    </g>
    {/* basket */}
    <rect x="38" y="88" width="144" height="11" rx="5.5" fill="#C98C52" />
    <path d="M44 99 H176 L164 146 Q163 148 160 148 H60 Q57 148 56 146 Z" fill="url(#hxk-basket)" />
    {[110, 122, 134].map((y) => <path key={y} d={`M${44 + (y - 99) / 4} ${y} H${176 - (y - 99) / 4}`} stroke="#C98C52" strokeWidth="2" opacity="0.55" />)}
    {[70, 92, 114, 136, 158].map((x) => <path key={x} d={`M${x} 101 L${x + (110 - x) * 0.08} 146`} stroke="#C98C52" strokeWidth="2" opacity="0.4" />)}
    {/* TripGalileo tag */}
    <path d="M170 96 Q176 102 178 110" fill="none" stroke="#3B2A4A" strokeWidth="1.4" />
    <g transform="rotate(14 190 122)">
      <path d="M168 110 H206 Q210 110 210 114 V130 Q210 134 206 134 H168 L160 122 Z" fill="#F7AE9F" />
      <circle cx="168" cy="122" r="2.4" fill="#FFF4EE" />
      <text x="188" y="125.5" textAnchor="middle" fontSize="8.2" fontWeight="700" fill="#3B2A4A" fontFamily="inherit">TripGalileo</text>
    </g>
    <Spark x={30} y={40} />
    <Spark x={190} y={44} s={5} c="#F7AE9F" />
    <Spark x={150} y={14} s={4} />
  </svg>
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
      <BundleArt />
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
      <BasketArt />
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
