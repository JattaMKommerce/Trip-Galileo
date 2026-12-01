import React, { useEffect, useMemo, useState } from 'react';
import { Heart, X, Trash2, MessageCircle, ArrowUpRight, Columns3, List, Sun } from 'lucide-react';
import { ALL_PACKAGES } from '../../data/catalog';
import { useSite } from '../../context/SiteContext';
import { navigate } from '../../router';
import { generateWhatsAppLink } from '../../utils/whatsapp';
import { formatPrice } from '../../utils/currency';
import { priceLabel, routeOf } from '../lux/util';
import { useTripBoard } from './tripBoard';
import { bestMonthsLabel, isBestIn, nextDeparture, themeWords } from './travelMeta';

/** Floating "Trip board" pill + drawer: saved trips, side-by-side compare, send the shortlist on WhatsApp. */
export const TripBoardDock: React.FC = () => {
  const { tenant, openLead } = useSite();
  const board = useTripBoard();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<'list' | 'compare'>('list');
  const [bump, setBump] = useState(false);

  const trips = useMemo(() => board.ids.map((s) => ALL_PACKAGES.find((p) => p.slug === s)).filter(Boolean) as typeof ALL_PACKAGES, [board.ids]);

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener('tg:tripboard', onOpen);
    return () => window.removeEventListener('tg:tripboard', onOpen);
  }, []);

  // little bounce on the pill whenever the count changes
  useEffect(() => {
    if (!trips.length) return;
    setBump(true);
    const t = setTimeout(() => setBump(false), 500);
    return () => clearTimeout(t);
  }, [trips.length]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  useEffect(() => {
    if (trips.length < 2 && view === 'compare') setView('list');
  }, [trips.length, view]);

  const shareMsg =
    `Hi ${tenant.agencyName}! 👋\n\nHere is my trip shortlist:\n` +
    trips.map((p, i) => `${i + 1}. *${p.title}* (${p.durationNights}N/${p.durationDays}D)${p.startingPrice > 0 ? ` from ${priceLabel(p)}` : ''}`).join('\n') +
    `\n\nCan you help me choose and share the best quotes?`;

  const go = (slug: string) => {
    setOpen(false);
    navigate(`/package/${slug}`);
  };

  return (
    <>
      {false && trips.length > 0 && !open && (
        <button type="button" className={`tb-pill ${bump ? 'is-bump' : ''}`} onClick={() => setOpen(true)} aria-label={`Open trip board, ${trips.length} saved`}>
          <span className="tb-pill-stack" aria-hidden>
            {trips.slice(-3).map((p) => <img key={p.id} src={p.imageUrl} alt="" />)}
          </span>
          <span><b>{trips.length}</b> saved</span>
          <Heart size={15} fill="currentColor" />
        </button>
      )}

      {open && (
        <>
          <div className="tb-backdrop" onClick={() => setOpen(false)} />
          <aside className={`tb ${view === 'compare' ? 'is-wide' : ''}`} role="dialog" aria-modal="true" aria-label="Your wishlist">
            <header className="tb-head">
              <div>
                <span className="vy-kicker">Your wishlist</span>
                <h3>{trips.length ? `${trips.length} saved ${trips.length === 1 ? 'trip' : 'trips'}` : 'Nothing saved yet'}</h3>
              </div>
              {trips.length > 1 && (
                <div className="vy-seg is-small">
                  <button type="button" className={view === 'list' ? 'is-on' : ''} onClick={() => setView('list')}><List size={14} /> List</button>
                  <button type="button" className={view === 'compare' ? 'is-on' : ''} onClick={() => setView('compare')}><Columns3 size={14} /> Compare</button>
                </div>
              )}
              <button type="button" className="tb-x" onClick={() => setOpen(false)} aria-label="Close"><X size={20} /></button>
            </header>

            {!trips.length ? (
              <div className="tb-empty">
                <Heart size={34} />
                <p>Tap the heart on any trip to save it here. Then compare them side by side and send your shortlist to a travel expert.</p>
              </div>
            ) : view === 'list' ? (
              <ul className="tb-list">
                {trips.map((p) => (
                  <li key={p.id}>
                    <button type="button" className="tb-item" onClick={() => go(p.slug)}>
                      <img src={p.imageUrl} alt="" />
                      <span>
                        <small>{p.destinationName} · {p.durationNights}N/{p.durationDays}D</small>
                        <strong>{p.title.split(':')[0]}</strong>
                        <em>{priceLabel(p)}{p.startingPrice > 0 && <i> / person</i>}</em>
                      </span>
                    </button>
                    <button type="button" className="tb-del" onClick={() => board.remove(p.slug)} aria-label={`Remove ${p.title}`}><Trash2 size={16} /></button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="tb-compare">
                <table>
                  <thead>
                    <tr>
                      <th />
                      {trips.map((p) => (
                        <th key={p.id}>
                          <button type="button" onClick={() => go(p.slug)} className="tb-cmp-head">
                            <img src={p.imageUrl} alt="" />
                            <strong>{p.title.split(':')[0]}</strong>
                          </button>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <Row label="Price from" cells={trips.map((p) => <b key={p.id} className={p.startingPrice > 0 && p.startingPrice === Math.min(...trips.filter((x) => x.startingPrice > 0).map((x) => x.startingPrice)) ? 'tb-best' : ''}>{priceLabel(p)}</b>)} />
                    <Row label="Duration" cells={trips.map((p) => `${p.durationNights} nights / ${p.durationDays} days`)} />
                    <Row label="Per night" cells={trips.map((p) => (p.startingPrice > 0 && p.durationNights ? formatPrice(p.startingPrice / p.durationNights) : '—'))} />
                    <Row label="Route" cells={trips.map((p) => routeOf(p, 4))} />
                    <Row label="Best time" cells={trips.map((p) => (isBestIn(p) ? <span key={p.id} className="tb-sun"><Sun size={13} /> In season now</span> : bestMonthsLabel(p) || 'Year-round'))} />
                    <Row label="Style" cells={trips.map((p) => themeWords(p).join(', ') || '—')} />
                    <Row label="Group departure" cells={trips.map((p) => { const d = nextDeparture(p); return d ? `${d.startLabel} · ${d.remainingSeats} seats` : 'Private, any date'; })} />
                    <Row label="Highlights" cells={trips.map((p) => (p.highlights?.length ? p.highlights.slice(0, 3).join(' · ') : '—'))} />
                  </tbody>
                </table>
              </div>
            )}

            {trips.length > 0 && (
              <footer className="tb-foot">
                <a className="vy-btn is-wa" href={generateWhatsAppLink(tenant.whatsappNumber, shareMsg)} target="_blank" rel="noopener noreferrer">
                  <MessageCircle size={17} /> Send shortlist on WhatsApp
                </a>
                <button
                  type="button"
                  className="vy-btn is-ink"
                  onClick={() => {
                    setOpen(false);
                    openLead({ destination: trips.map((p) => p.destinationName).filter((v, i, a) => a.indexOf(v) === i).join(', '), notes: `Shortlist: ${trips.map((p) => p.title).join(' | ')}` });
                  }}
                >
                  Get quotes for all <ArrowUpRight size={16} />
                </button>
                <button type="button" className="tb-clear" onClick={board.clear}>Clear board</button>
              </footer>
            )}
          </aside>
        </>
      )}
    </>
  );
};

const Row: React.FC<{ label: string; cells: React.ReactNode[] }> = ({ label, cells }) => (
  <tr>
    <th scope="row">{label}</th>
    {cells.map((c, i) => <td key={i}>{c}</td>)}
  </tr>
);
