/**
 * /account/rewards: TripGalileo Rewards for the signed-in customer — the tier, TripGalileo Cash (available
 * and pending), the way to the next tier, how cash and trip elements are earned, and every earning.
 * Everything comes from TripGalileo_Platform (src/account/rewards.ts); while Rewards is for testers only,
 * everyone else gets the ordinary "page not found".
 */
import React from 'react';
import { BedDouble, Car, Clock, Hotel, Palmtree, Plane, Sparkles } from 'lucide-react';
import { useSite } from '../context/SiteContext';
import { navigate, usePageTitle } from '../router';
import { clientDisplayName } from '../services/clientAuth';
import { cash, progressLine, useRewards } from '../services/rewards';
import { PageLoader } from '../components/common/PageLoader';
import { TierRing } from '../components/layout/AccountMenu';
import { NotFoundPage } from './NotFoundPage';
import '../styles/rewards.css';

const KIND: Record<string, { label: string; Icon: typeof Hotel }> = {
  hotel: { label: 'Hotels worldwide', Icon: Hotel },
  stay: { label: 'Partner stays', Icon: BedDouble },
  holiday: { label: 'Holiday packages', Icon: Palmtree },
  cab: { label: 'Cabs', Icon: Car },
  flight: { label: 'Flights', Icon: Plane },
};
const STATUS: Record<string, string> = { available: 'Yours to use', pending: 'Pending until the trip is over', void: 'Not earned (cancelled)' };
const pct = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)}%`;
const niceDay = (d: string) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

export const RewardsPage: React.FC = () => {
  const { tenant, client, clientReady, openSignIn } = useSite();
  usePageTitle(`TripGalileo Rewards | ${tenant.agencyName}`);
  const key = client ? String(client.id || client.email || client.mobile || '') : '';
  const { data, loading } = useRewards(key);

  if (!clientReady || (client && (loading || !data))) return <PageLoader text="Loading your rewards…" />;
  if (!client) {
    return (
      <div className="site-content-white rw">
        <div className="container rw-signin">
          <Sparkles size={28} />
          <h1>TripGalileo Rewards</h1>
          <p>Sign in to see your tier and your TripGalileo Cash.</p>
          <button type="button" className="rw-btn" onClick={() => openSignIn()}>Sign in</button>
        </div>
      </div>
    );
  }
  if (!data || !data.enabled) return <NotFoundPage />;
  const first = clientDisplayName(client).split(' ')[0];
  const t = data.tier;
  const tiers = data.tiers || [];
  const top = tiers[tiers.length - 1]?.at || 1;
  const rates = data.rates;
  const history = data.history || [];

  return (
    <div className="site-content-white rw" data-testid="rewards-page">
      <div className="container rw-wrap">
        <section className="rw-top">
          <div className={`rw-card is-${(t?.name || 'blue').toLowerCase()}`} data-testid="rewards-tier-card">
            <span className="rw-card-brand">TripGalileo Rewards</span>
            <b className="rw-card-tier">{t?.name || 'Blue'}</b>
            <span className="rw-card-name">{first}</span>
            {t?.keptFrom && <small>Kept from your {t.keptFrom} trips</small>}
          </div>
          <div className="rw-cash">
            <span className="rw-cash-l">TripGalileo Cash</span>
            <b data-testid="rewards-cash">{cash(data.cash?.available || 0)}</b>
            <p>{(data.cash?.pending || 0) > 0 ? `${cash(data.cash!.pending)} more is pending until your trip is over.` : 'Cash you earn shows here once your trip is over.'}</p>
            <p className="rw-soon">Using your cash at checkout comes with online payment.</p>
          </div>
        </section>

        {t && (
          <section className="rw-box" aria-labelledby="rw-prog">
            <div className="rw-prog-head">
              <TierRing r={data} size={44} />
              <div>
                <h2 id="rw-prog">{t.next ? `Your way to ${t.next.name}` : `You are ${t.name}`}</h2>
                <p data-testid="rewards-progress">{progressLine(data)} in {t.year}.</p>
              </div>
            </div>
            <div className="rw-bar" role="img" aria-label={`${t.elements} trip elements this year`}>
              <i style={{ width: `${Math.min(100, (t.elements / top) * 100)}%` }} />
              {tiers.map((x) => (
                <span key={x.name} className={`rw-mark${t.elements >= x.at ? ' is-done' : ''}`} style={{ left: `${(x.at / top) * 100}%` }}>
                  <em />{x.name}<small>{x.at}</small>
                </span>
              ))}
            </div>
          </section>
        )}

        <section className="rw-grid">
          <div className="rw-box">
            <h2>How you earn cash</h2>
            <p className="rw-sub">On what you pay for bookings made while signed in. It becomes yours once the trip is over.</p>
            <ul className="rw-rates">
              {rates && (Object.keys(KIND) as Array<keyof typeof rates>).filter((k) => rates[k] > 0).map((k) => {
                const { label, Icon } = KIND[k];
                return <li key={k}><Icon size={18} /><span>{label}</span><b>{pct(rates[k])}</b></li>;
              })}
            </ul>
          </div>
          <div className="rw-box">
            <h2>How tiers work</h2>
            <p className="rw-sub">Trip elements in a calendar year move you up: each hotel night, each flight, each cab trip and each holiday night, once the trip is over. A tier you reach is kept for the next year too.</p>
            <ul className="rw-tiers">
              {tiers.map((x) => <li key={x.name} className={t?.name === x.name ? 'is-me' : ''}><b>{x.name}</b><span>{x.at === 0 ? 'When you join' : `${x.at} trip elements`}</span></li>)}
            </ul>
          </div>
        </section>

        <section className="rw-box" aria-labelledby="rw-act">
          <h2 id="rw-act">Your activity</h2>
          {history.length === 0 ? (
            <div className="rw-empty" data-testid="rewards-empty">
              <p>No rewards yet. Book a hotel, holiday, flight or cab while signed in: your cash and trip elements show here.</p>
              <button type="button" className="rw-btn is-ghost" onClick={() => navigate('/hotels')}>Find a stay</button>
            </div>
          ) : (
            <ul className="rw-act" data-testid="rewards-history">
              {history.map((h) => {
                const k = KIND[h.kind] || KIND.hotel;
                return (
                  <li key={h.ref + h.at} className={`is-${h.status}`}>
                    <span className="rw-act-ic"><k.Icon size={18} /></span>
                    <span className="rw-act-t"><b>{h.title}</b><small>{h.ref}{h.tripEnd ? ` · trip ends ${niceDay(h.tripEnd)}` : ''}</small></span>
                    <span className="rw-act-s"><Clock size={12} /> {STATUS[h.status] || h.status}</span>
                    <b className="rw-act-a">{h.status === 'void' ? '—' : `+${cash(h.amount)}`}</b>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <p className="rw-terms">Test and demo bookings, requests and price locks do not earn. Cash is earned on bookings paid in Indian rupees. If a booking is cancelled before the trip, its pending cash is removed.</p>
      </div>
    </div>
  );
};
