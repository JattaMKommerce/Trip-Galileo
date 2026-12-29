import { cardPhoto } from '../../utils/hotelPhoto';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { PriceDates } from './PriceDates';
import { HotelMap } from './HotelMap';
import { ThingsToDo } from './ThingsToDo';
import { BedDouble, Camera, CheckCircle2, ChevronLeft, ChevronRight, Coffee, Eye, MapPin, Maximize2, Navigation, Plane, Send, Sparkles, Star, ThumbsDown, ThumbsUp, Users, X, XCircle } from 'lucide-react';
import type { WorldHotelCard } from './WorldResults';
import '../../styles/hotel-detail.css';

/**
 * One worldwide hotel (Nuitee, through /stay-api/world/hotel), laid out like the big hotel sites: a photo
 * mosaic with a gallery by category, the cheapest room on the side, tabs for rooms, amenities, reviews,
 * house rules, location and similar hotels. Everything shown is what Nuitee sent for this hotel and these
 * dates: rooms are the hotel's own room types (photos, size, beds, view) with every priced plan under
 * them; a section with nothing behind it is not shown.
 */

export interface DetailRoom { id: number; name: string; size: string; beds: string; views: string[]; amenities: string[]; photos: string[]; sleeps: number }
export interface DetailHotel {
  id: string; name: string; address: string; city: string; country: string; stars: number; rating: number; reviewCount: number;
  description: string; important: string; images: string[]; facilities: string[]; checkIn: string; checkOut: string;
  lat?: number | null; lng?: number | null; type?: string; chain?: string; airport?: string;
  rooms?: DetailRoom[]; policies?: { label: string; text: string }[]; liked?: string[]; disliked?: string[];
}
export interface DetailOffer {
  offerId: string; name: string; board: string; sleeps: number; rooms: number; roomId?: number;
  total: number; currency: string; payAtHotel: number; refundable: boolean; freeCancelUntil: string | null;
}
export interface DetailReviews { total: number; topics: { name: string; rating: number; text: string }[]; reviews: { name: string; country: string; type: string; date: string; score: number; headline: string; pros: string; cons: string }[] }
export interface DetailStay { checkIn: string; checkOut: string; nights: number; rooms: number; adults: number; children: number }
export interface DetailView { hotel: DetailHotel; offers: DetailOffer[]; reviews?: DetailReviews | null; stay: DetailStay }

interface Props {
  view: DetailView;
  canBook: boolean;
  busy: boolean;
  /** other hotels from the same search, to suggest similar ones */
  similar: WorldHotelCard[];
  onChoose: (o: DetailOffer) => void;
  onAsk: () => void;
  onOpenHotel: (id: string) => void;
  onBack: () => void;
  /** a day picked on the price-by-date strip: the stay moves to it */
  onDay?: (day: string) => void;
  childrenAges?: string;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const money = (n: number, currency: string) => {
  try { return new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: currency === 'INR' ? 0 : 2 }).format(n); } catch { return `${currency} ${n.toFixed(2)}`; }
};
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const scoreWord = (n: number) => (n >= 9 ? 'Exceptional' : n >= 8.5 ? 'Excellent' : n >= 8 ? 'Very good' : n >= 7 ? 'Good' : n >= 6 ? 'Pleasant' : 'Fair');
const reviewDay = (d: string) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(`${d}T12:00:00Z`).toLocaleDateString('en-IN', { month: 'short', year: 'numeric', timeZone: 'UTC' }) : '');
const place = (address: string, city: string) => (address && city && address.toLowerCase().includes(city.toLowerCase()) ? address : [address, city].filter(Boolean).join(', '));
const guests = (s: { adults: number; children: number }) => `${plural(s.adults, 'adult')}${s.children ? `, ${plural(s.children, 'child', 'children')}` : ''}`;
const MEALS = /breakfast|half board|full board|all inclusive|bed and breakfast/i;

const Stars: React.FC<{ n: number }> = ({ n }) => (n > 0 ? <span className="whd-stars" aria-label={`${n} stars`}>{Array.from({ length: Math.min(5, Math.round(n)) }, (_, i) => <Star key={i} size={13} fill="currentColor" />)}</span> : null);
const CancelLine: React.FC<{ o: DetailOffer }> = ({ o }) =>
  o.refundable
    ? <span className="whd-cancel ok"><CheckCircle2 size={14} /> Free cancellation{o.freeCancelUntil ? ` until ${when(o.freeCancelUntil)}` : ''}</span>
    : <span className="whd-cancel no"><XCircle size={14} /> Non-refundable</span>;

/** amenity groups, matched on the hotel's own facility names */
const GROUPS: Array<[string, RegExp]> = [
  ['Internet', /wi-?fi|internet/i],
  ['Pool & wellness', /pool|spa|sauna|steam|massage|fitness|gym|hot tub|jacuzzi|wellness|yoga/i],
  ['Food & drink', /restaurant|bar\b|breakfast|coffee|tea|kitchen|snack|room service|minibar|dining|buffet|bbq|barbecue|vending|wine|lounge/i],
  ['Family & kids', /child|kid|family|baby|playground|cot\b|crib/i],
  ['Transport & parking', /parking|airport|shuttle|car hire|bike|bicycle|taxi|transfer|valet|electric vehicle|ev charg/i],
  ['Business', /business|meeting|conference|banquet|fax|photocopy|printer/i],
  ['Accessibility', /wheelchair|disabled|accessible|lift|elevator|braille/i],
  ['Services', /24-hour|front desk|concierge|laundry|dry clean|ironing|luggage|currency|tour desk|housekeeping|wake|express check|daily housekeeping|security|safe/i],
  ['Outdoors & views', /garden|terrace|beach|sun deck|balcony|view|patio|picnic|outdoor/i]
];
const TOP = /^(free wi-?fi|swimming pool|outdoor pool|indoor pool|free parking|parking|restaurant|fitness (center|centre)|spa|airport shuttle|bar|room service|air conditioning|24-hour front desk|beachfront|family rooms)$/i;

// ---------------------------------------------------------------- photos

interface PhotoGroup { name: string; photos: string[] }

/** the gallery by category: the hotel's photos, then each room type's own photos */
const PhotoViewer: React.FC<{ hotel: string; groups: PhotoGroup[]; start: { group: number; photo: number | null }; onClose: () => void }> = ({ hotel, groups, start, onClose }) => {
  const [g, setG] = useState(start.group);
  const [zoom, setZoom] = useState<number | null>(start.photo);
  const photos = groups[g]?.photos || [];
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') (zoom !== null ? setZoom(null) : onClose());
      if (zoom === null) return;
      if (e.key === 'ArrowRight') setZoom((z) => ((z ?? 0) + 1) % photos.length);
      if (e.key === 'ArrowLeft') setZoom((z) => ((z ?? 0) - 1 + photos.length) % photos.length);
    };
    window.addEventListener('keydown', key);
    document.documentElement.classList.add('whd-locked');
    return () => {
      window.removeEventListener('keydown', key);
      document.documentElement.classList.remove('whd-locked');
    };
  }, [zoom, photos.length, onClose]);
  return (
    <div className="whd-viewer" role="dialog" aria-modal="true" aria-label={`${hotel} photos`} data-testid="whd-viewer">
      <div className="whd-viewer-box">
        <header className="whd-viewer-head">
          {zoom !== null
            ? <button type="button" className="whd-viewer-back" onClick={() => setZoom(null)}><ChevronLeft size={18} /> {groups[g]?.name} ({photos.length})</button>
            : <b>{hotel}</b>}
          <button type="button" className="whd-viewer-close" onClick={onClose} aria-label="Close photos"><X size={22} /></button>
        </header>
        <div className="whd-viewer-body">
          <nav className="whd-viewer-cats" aria-label="Photo categories">
            {groups.map((x, i) => (
              <button type="button" key={x.name} className={i === g ? 'is-on' : ''} onClick={() => { setG(i); setZoom(null); }}>
                <img src={x.photos[0]} alt="" loading="lazy" referrerPolicy="no-referrer" />
                <span><b>{x.name}</b><small>{plural(x.photos.length, 'photo')}</small></span>
              </button>
            ))}
          </nav>
          {zoom === null ? (
            <div className="whd-viewer-grid">
              <h4>{groups[g]?.name} <small>({photos.length})</small></h4>
              <div>
                {photos.map((src, i) => (
                  <button type="button" key={src + i} onClick={() => setZoom(i)} aria-label={`Open photo ${i + 1}`}>
                    <img src={src} alt={`${hotel} · ${groups[g]?.name}`} loading="lazy" referrerPolicy="no-referrer" />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <figure className="whd-viewer-one">
              <img src={photos[zoom]} alt={`${hotel} · ${groups[g]?.name}`} referrerPolicy="no-referrer" />
              <button type="button" className="whd-viewer-prev" onClick={() => setZoom((z) => ((z ?? 0) - 1 + photos.length) % photos.length)} aria-label="Previous photo"><ChevronLeft size={26} /></button>
              <button type="button" className="whd-viewer-next" onClick={() => setZoom((z) => ((z ?? 0) + 1) % photos.length)} aria-label="Next photo"><ChevronRight size={26} /></button>
              <figcaption>{groups[g]?.name} · {zoom + 1} of {photos.length}</figcaption>
            </figure>
          )}
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------- reviews

const Reviews: React.FC<{ r: DetailReviews | null | undefined; rating: number; count: number; liked: string[]; disliked: string[] }> = ({ r, rating, count, liked, disliked }) => {
  const [sort, setSort] = useState<'latest' | 'high' | 'low'>('latest');
  const [all, setAll] = useState(false);
  const reviews = useMemo(() => {
    const list = [...(r?.reviews || [])];
    if (sort === 'high') list.sort((a, b) => b.score - a.score);
    if (sort === 'low') list.sort((a, b) => a.score - b.score);
    return list;
  }, [r, sort]);
  const bands: Array<[string, (s: number) => boolean]> = [['Exceptional 9+', (s) => s >= 9], ['Very good 8+', (s) => s >= 8 && s < 9], ['Good 7+', (s) => s >= 7 && s < 8], ['Below 7', (s) => s < 7]];
  const n = reviews.length;
  if (!rating && !n && !liked.length && !(r?.topics.length)) return null;
  return (
    <div className="whd-reviews" data-testid="whd-reviews">
      <div className="whd-review-top">
        {rating > 0 && (
          <div className="whd-score">
            <b>{rating.toFixed(1)}</b>
            <div><strong>{scoreWord(rating)}</strong><small>{(count || r?.total || 0).toLocaleString('en-IN')} verified reviews</small></div>
          </div>
        )}
        {n > 0 && (
          <div className="whd-dist" aria-label={`Scores of the latest ${n} reviews`}>
            <small>Latest {n} reviews</small>
            {bands.map(([label, test]) => {
              const k = reviews.filter((v) => test(v.score)).length;
              return (
                <div key={label}><span>{label}</span><span className="whd-bar" aria-hidden="true"><i style={{ width: `${(k / n) * 100}%` }} /></span><b>{k}</b></div>
              );
            })}
          </div>
        )}
        {r && r.topics.length > 0 && (
          <ul className="whd-topics">
            {r.topics.map((t) => (
              <li key={t.name} title={t.text}><span>{t.name}</span><span className="whd-bar" aria-hidden="true"><i style={{ width: `${t.rating * 10}%` }} /></span><b>{t.rating.toFixed(1)}</b></li>
            ))}
          </ul>
        )}
      </div>
      {(liked.length > 0 || disliked.length > 0) && (
        <div className="whd-sentiment">
          {liked.length > 0 && <div><h4><ThumbsUp size={15} /> Guests liked</h4><ul>{liked.map((x) => <li key={x}>{x}</li>)}</ul></div>}
          {disliked.length > 0 && <div className="is-con"><h4><ThumbsDown size={15} /> Guests mentioned</h4><ul>{disliked.map((x) => <li key={x}>{x}</li>)}</ul></div>}
          <small className="whd-muted">Summarised from all guest reviews by our hotel partner.</small>
        </div>
      )}
      {n > 0 && (
        <>
          <div className="whd-review-bar">
            <h4>Guest reviews</h4>
            <label>Sort by <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}><option value="latest">Latest first</option><option value="high">Highest score</option><option value="low">Lowest score</option></select></label>
          </div>
          <div className="whd-review-list">
            {(all ? reviews : reviews.slice(0, 4)).map((v, i) => (
              <article className="whd-review" key={`${v.name}-${v.date}-${i}`}>
                <header>
                  <span className="whd-avatar" aria-hidden="true">{(v.name || 'G').slice(0, 1).toUpperCase()}</span>
                  <div><b>{v.name || 'Guest'}</b><small>{[v.type, v.country, reviewDay(v.date) && `stayed ${reviewDay(v.date)}`].filter(Boolean).join(' · ')}</small></div>
                  <span className={`whd-mark ${v.score >= 8 ? 'is-good' : v.score >= 6 ? '' : 'is-low'}`}>{v.score.toFixed(0)}/10</span>
                </header>
                {v.headline && <p className="whd-review-head">“{v.headline}”</p>}
                {v.pros && <p className="whd-pro"><ThumbsUp size={13} /> {v.pros}</p>}
                {v.cons && <p className="whd-con"><ThumbsDown size={13} /> {v.cons}</p>}
              </article>
            ))}
          </div>
          {n > 4 && <button type="button" className="whd-link-btn" onClick={() => setAll((x) => !x)}>{all ? 'Show fewer reviews' : `Show all ${n} reviews`}</button>}
        </>
      )}
    </div>
  );
};

// ---------------------------------------------------------------- the page

type Tab = 'rooms' | 'amenities' | 'reviews' | 'rules' | 'location' | 'similar' | 'todo';

/** "Questions? Just ask": opens Lexi, the site's AI assistant, already asking about this hotel */
const ASK_STARTERS = ['Is breakfast included?', 'How far is the airport?', 'Is there parking?', 'Is it good for families?'];
const AskLexi: React.FC<{ hotel: string; city: string }> = ({ hotel, city }) => {
  const [q, setQ] = useState('');
  const ask = (text: string) => {
    const t = text.trim();
    if (!t) return;
    window.dispatchEvent(new CustomEvent('tg:open-chat', { detail: { question: `About ${hotel}${city ? `, ${city}` : ''}: ${t}` } }));
    setQ('');
  };
  return (
    <section className="whd-ask" aria-label="Ask about this hotel" data-testid="whd-ask">
      <h3><Sparkles size={16} /> Questions? Just ask</h3>
      <p>Lexi, our AI assistant, answers about this hotel, the area and your stay.</p>
      <form onSubmit={(e) => { e.preventDefault(); ask(q); }}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask about this hotel" maxLength={200} aria-label="Your question about this hotel" data-testid="whd-ask-input" />
        <button type="submit" aria-label="Ask Lexi" disabled={!q.trim()}><Send size={15} /></button>
      </form>
      <div className="whd-ask-chips">{ASK_STARTERS.map((x) => <button type="button" key={x} onClick={() => ask(x)}>{x}</button>)}</div>
    </section>
  );
};

export const WorldHotelDetail: React.FC<Props> = ({ view, canBook, busy, similar, onChoose, onAsk, onOpenHotel, onBack, onDay, childrenAges = '' }) => {
  const h = view.hotel;
  const stay = view.stay;
  const nights = Math.max(1, stay.nights);
  const rooms = h.rooms || [];
  const roomById = useMemo(() => new Map(rooms.map((r) => [r.id, r])), [rooms]);

  // photos: the hotel's own first, then each room type that has photos
  const groups: PhotoGroup[] = useMemo(() => {
    const out: PhotoGroup[] = [];
    const roomPhotos = rooms.filter((r) => r.photos.length);
    const all = [...new Set([...h.images, ...roomPhotos.flatMap((r) => r.photos)])];
    if (all.length) out.push({ name: 'All photos', photos: all });
    if (h.images.length) out.push({ name: 'Property', photos: h.images });
    const seen = new Set<string>();
    roomPhotos.forEach((r) => {
      const key = r.photos.join('|');
      if (seen.has(key)) return;
      seen.add(key);
      out.push({ name: r.name.replace(/\s+with\s+.{40,}$/i, ''), photos: r.photos });
    });
    return out;
  }, [h.images, rooms]);
  const [viewer, setViewer] = useState<{ group: number; photo: number | null } | null>(null);
  const openGroup = (name: string, photo: number | null = null) => setViewer({ group: Math.max(0, groups.findIndex((g) => g.name === name)), photo });

  // rooms: each of the hotel's room types with every plan priced for it
  const [freeCancel, setFreeCancel] = useState(false);
  const [meal, setMeal] = useState('');
  const boards = useMemo(() => [...new Set(view.offers.map((o) => o.board || 'Room only'))], [view.offers]);
  const offers = view.offers.filter((o) => (!freeCancel || o.refundable) && (!meal || (o.board || 'Room only') === meal));
  const grouped = useMemo(() => {
    const m = new Map<string, { room: DetailRoom | null; title: string; offers: DetailOffer[] }>();
    offers.forEach((o) => {
      const room = (o.roomId && roomById.get(o.roomId)) || null;
      const key = room ? `r${room.id}` : `n${o.name.toLowerCase()}`;
      const g = m.get(key) || { room, title: o.name, offers: [] };
      g.offers.push(o);
      m.set(key, g);
    });
    return [...m.values()].map((g) => ({ ...g, offers: g.offers.sort((a, b) => a.total - b.total) })).sort((a, b) => a.offers[0]!.total - b.offers[0]!.total);
  }, [offers, roomById]);
  const [openRoom, setOpenRoom] = useState<string | null>(null);
  const cheapest = [...view.offers].sort((a, b) => a.total - b.total)[0];

  // amenities by group
  const [allAmen, setAllAmen] = useState(false);
  const amenGroups = useMemo(() => {
    const left = new Set(h.facilities);
    const out: Array<[string, string[]]> = [];
    GROUPS.forEach(([name, re]) => {
      const hit = [...left].filter((f) => re.test(f));
      hit.forEach((f) => left.delete(f));
      if (hit.length) out.push([name, hit]);
    });
    if (left.size) out.push(['More', [...left]]);
    return out;
  }, [h.facilities]);
  const popular = h.facilities.filter((f) => TOP.test(f.trim())).slice(0, 8);

  // similar hotels: same search, close in stars and price
  const like = useMemo(() => {
    // a hotel with no room for the dates: the closest in stars that do have one
    const per = cheapest ? cheapest.total / nights : 0;
    return similar
      .filter((x) => x.id !== h.id && x.from)
      .map((x) => ({ x, d: Math.abs((x.stars || 0) - (h.stars || 0)) * 2 + (per ? Math.abs(x.from!.total / nights - per) / Math.max(1, per) : -(x.rating || 0) / 10) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 10)
      .map((v) => v.x);
  }, [similar, h.id, h.stars, cheapest, nights]);

  // tabs: scroll to a section; the one in view is marked
  const refs = { rooms: useRef<HTMLElement>(null), amenities: useRef<HTMLElement>(null), reviews: useRef<HTMLElement>(null), rules: useRef<HTMLElement>(null), location: useRef<HTMLElement>(null), todo: useRef<HTMLElement>(null), similar: useRef<HTMLElement>(null) };
  const tabs: Array<[Tab, string, boolean]> = [
    ['rooms', 'Rooms', true],
    ['amenities', 'Amenities', h.facilities.length > 0],
    ['reviews', 'Reviews', h.rating > 0 || !!view.reviews?.reviews.length || !!h.liked?.length],
    ['rules', 'House rules', !!(h.policies?.length || h.important || h.checkIn || h.checkOut)],
    ['location', 'Location', !!(h.lat && h.lng) || !!h.address],
    ['similar', 'Similar hotels', like.length > 0],
    ['todo', 'Things to do', !!h.city || !!(h.lat && h.lng)]
  ];
  const [active, setActive] = useState<Tab>('rooms');
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((es) => {
      const seen = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (seen) setActive((seen.target as HTMLElement).dataset.tab as Tab);
    }, { rootMargin: '-140px 0px -60% 0px' });
    Object.values(refs).forEach((r) => r.current && io.observe(r.current));
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, like.length]);
  const go = (t: Tab) => {
    setActive(t);
    refs[t].current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const tiles = groups[0]?.photos || [];
  const roomTile = groups.find((g) => g.name !== 'All photos' && g.name !== 'Property');
  const lat = Number(h.lat), lng = Number(h.lng);
  const hasMap = Number.isFinite(lat) && Number.isFinite(lng) && !!h.lat && !!h.lng;
  // directions from where the traveller is now (Google Maps works out the start); no key needed
  const dirTo = hasMap ? `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}` : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${h.name}, ${place(h.address, h.city)}`)}`;
  const gmaps = hasMap ? `https://www.google.com/maps/search/?api=1&query=${lat},${lng}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${h.name}, ${place(h.address, h.city)}`)}`;

  return (
    <div className="whd" data-testid="world-hotel">
      <button type="button" className="btn btn-link cab-back" onClick={onBack}>&larr; Back to hotels</button>

      {tiles.length > 0 && (
        <div className={`whd-mosaic ${tiles.length < 3 ? 'is-small' : tiles.length < 5 ? 'is-three' : ''}`} data-testid="whd-gallery">
          <button type="button" className="whd-tile whd-tile-main" onClick={() => openGroup('All photos')} aria-label="Open the photos">
            <img src={tiles[0]} alt={h.name} referrerPolicy="no-referrer" />
          </button>
          {tiles.length > 2 && (
            <>
              <button type="button" className="whd-tile" onClick={() => (roomTile ? openGroup(roomTile.name) : openGroup('All photos', 1))}>
                <img src={roomTile?.photos[0] || tiles[1]} alt="" loading="lazy" referrerPolicy="no-referrer" />
                <span className="whd-tile-label">{roomTile ? `Rooms (${groups.filter((g) => g.name !== 'All photos' && g.name !== 'Property').reduce((s, g) => s + g.photos.length, 0)})` : 'Photos'}</span>
              </button>
              <button type="button" className="whd-tile" onClick={() => openGroup(h.images.length ? 'Property' : 'All photos')}>
                <img src={h.images[1] || tiles[2]} alt="" loading="lazy" referrerPolicy="no-referrer" />
                <span className="whd-tile-label">{h.images.length ? `Property (${h.images.length})` : 'More photos'}</span>
              </button>
            </>
          )}
          {tiles.length >= 5 && (
            <>
              <button type="button" className="whd-tile" onClick={() => openGroup('All photos', 3)}>
                <img src={tiles[3]} alt="" loading="lazy" referrerPolicy="no-referrer" />
              </button>
              <button type="button" className="whd-tile" onClick={() => openGroup('All photos')}>
                <img src={tiles[4]} alt="" loading="lazy" referrerPolicy="no-referrer" />
                <span className="whd-tile-all"><Camera size={15} /> {plural(tiles.length, 'photo')} · View all</span>
              </button>
            </>
          )}
          {tiles.length < 5 && <span className="whd-tile-label whd-tile-count"><Camera size={14} /> {plural(tiles.length, 'photo')} · View all</span>}
        </div>
      )}

      <div className="whd-top">
        <div className="whd-overview">
        <header className="whd-head">
          <div>
            <p className="whd-kicker">{[h.type && h.type.replace(/s$/, ''), h.chain].filter(Boolean).join(' · ')} <Stars n={h.stars} /></p>
            <h2>{h.name}</h2>
            <p className="whd-addr"><MapPin size={14} /> {place(h.address, h.city)} {tabs[4]![2] && <button type="button" className="whd-link-btn" onClick={() => go('location')}>View map</button>} <a className="whd-link-btn" href={dirTo} target="_blank" rel="noopener noreferrer">Directions</a></p>
          </div>
          {h.rating > 0 && (
            <button type="button" className="whd-rate" onClick={() => go('reviews')}>
              <b>{h.rating.toFixed(1)}</b><span><strong>{scoreWord(h.rating)}</strong><small>{h.reviewCount > 0 ? `${h.reviewCount.toLocaleString('en-IN')} reviews` : 'Guest rating'}</small></span>
            </button>
          )}
        </header>

          {popular.length > 0 && (
            <div className="whd-pop" data-testid="whd-pop">
              <h3>Popular amenities</h3>
              <ul className="whd-popular">{popular.slice(0, 8).map((a) => <li key={a}><CheckCircle2 size={14} /> {a}</li>)}</ul>
              {tabs[1]![2] && <button type="button" className="whd-link-btn" onClick={() => go('amenities')}>See all amenities</button>}
            </div>
          )}

          {(h.liked?.length || h.description) && (
            <section className="whd-about">
              {!!h.liked?.length && (
                <>
                  <h3>Why guests choose this hotel</h3>
                  <ul className="whd-why">{h.liked.slice(0, 3).map((x) => <li key={x}><ThumbsUp size={14} /> {x}</li>)}</ul>
                </>
              )}
              {h.description && <details className="whd-desc"><summary>About the hotel</summary><p>{h.description}</p></details>}
            </section>
          )}
        </div>

        <div className="whd-rail">
          <aside className="whd-buy" data-testid="whd-buy">
            {cheapest ? (
              <>
                <small className="whd-muted">Cheapest room for your dates</small>
                <b className="whd-buy-room">{cheapest.name}</b>
                <span className="whd-buy-line"><Users size={13} /> {guests(stay)} · {plural(stay.rooms, 'room')}</span>
                <span className="whd-buy-line">{MEALS.test(cheapest.board) ? <><Coffee size={13} /> {cheapest.board}</> : cheapest.board || 'Room only'}</span>
                <CancelLine o={cheapest} />
                <div className="whd-buy-price">
                  <strong>{money(cheapest.total / nights, cheapest.currency)}</strong><span>per night</span>
                  <small>{money(cheapest.total, cheapest.currency)} for {plural(nights, 'night')}{cheapest.payAtHotel > 0 ? ` + ${money(cheapest.payAtHotel, cheapest.currency)} taxes at the hotel` : ', taxes included'}</small>
                </div>
                <button type="button" className="whd-cta" onClick={() => go('rooms')}>See {plural(view.offers.length, 'room option')}</button>
              </>
            ) : (
              <p>No room is free at this hotel for these dates. Try other dates or another hotel.</p>
            )}
          </aside>

          {hasMap && (
            <div className="whd-mini-map" data-testid="whd-mini-map">
              <HotelMap height={150} pins={[{ id: h.id, lat, lng, label: h.name.slice(0, 22), title: h.name, sub: place(h.address, h.city) }]} onOpen={() => go('location')} openText="View map" />
              <div className="whd-mini-map-foot">
                <span><MapPin size={14} /> {place(h.address, h.city)}</span>
                <button type="button" className="whd-link-btn" onClick={() => go('location')}>View in a map</button>
              </div>
            </div>
          )}

          <AskLexi hotel={h.name} city={h.city} />
        </div>
      </div>

      {onDay && (
        <PriceDates mode="hotel" hotelIds={[h.id]} checkIn={stay.checkIn} nights={nights} rooms={String(stay.rooms)} adults={String(stay.adults)} childrenAges={childrenAges} onPick={onDay} />
      )}


      <nav className="whd-tabs" aria-label="Hotel sections">
        {tabs.filter((t) => t[2]).map(([k, label]) => <button type="button" key={k} className={active === k ? 'is-on' : ''} onClick={() => go(k)}>{label}</button>)}
      </nav>

      <section ref={refs.rooms} data-tab="rooms" className="whd-card" aria-label="Rooms" data-testid="whd-rooms">
        <h3>Rooms for {plural(stay.nights, 'night')}, {guests(stay)}{stay.rooms > 1 ? ` in ${plural(stay.rooms, 'room')}` : ''}</h3>
        {view.offers.length > 0 && (
          <div className="whd-filters" role="group" aria-label="Filter rooms">
            <label className={`whd-chip ${freeCancel ? 'is-on' : ''}`}><input type="checkbox" checked={freeCancel} onChange={(e) => setFreeCancel(e.target.checked)} /> Free cancellation ({view.offers.filter((o) => o.refundable).length})</label>
            {boards.length > 1 && (
              <select className="whd-chip-select" value={meal} onChange={(e) => setMeal(e.target.value)} aria-label="Meal plan">
                <option value="">All meal plans</option>
                {boards.map((b) => <option key={b} value={b}>{b} ({view.offers.filter((o) => (o.board || 'Room only') === b).length})</option>)}
              </select>
            )}
            <span className="whd-muted">{plural(grouped.length, 'room type')} · {plural(offers.length, 'option')}</span>
          </div>
        )}
        {view.offers.length === 0 ? (
          <div className="cab-none"><p>No room is free at this hotel for these dates. Try other dates or another hotel.</p></div>
        ) : grouped.length === 0 ? (
          <div className="cab-none"><p>No room matches these filters. <button type="button" className="whd-link-btn" onClick={() => { setFreeCancel(false); setMeal(''); }}>Clear filters</button></p></div>
        ) : (
          <div className="whd-rooms">
            {grouped.map((g) => {
              const key = g.room ? `r${g.room.id}` : g.title;
              const r = g.room;
              const more = openRoom === key;
              return (
                <article className="whd-room" key={key} data-testid="whd-room">
                  <div className="whd-room-info">
                    {r?.photos.length ? (
                      <button type="button" className="whd-room-photo" onClick={() => openGroup(r.name.replace(/\s+with\s+.{40,}$/i, ''))}>
                        <img src={r.photos[0]} alt={g.title} loading="lazy" referrerPolicy="no-referrer" />
                        {r.photos.length > 1 && <span>+{r.photos.length - 1} photos</span>}
                      </button>
                    ) : <div className="whd-room-photo is-empty"><BedDouble size={30} /></div>}
                    <h4>{g.title}</h4>
                    <ul className="whd-room-facts">
                      {r?.size && <li><Maximize2 size={13} /> {r.size}</li>}
                      {r?.beds && <li><BedDouble size={13} /> {r.beds}</li>}
                      {!!r?.views.length && <li><Eye size={13} /> {r.views.join(', ')}</li>}
                      {(r?.sleeps || g.offers[0]!.sleeps) > 0 && <li><Users size={13} /> Sleeps {r?.sleeps || g.offers[0]!.sleeps}</li>}
                    </ul>
                    {!!r?.amenities.length && (
                      <>
                        <ul className="whd-room-amen">{(more ? r.amenities : r.amenities.slice(0, 5)).map((a) => <li key={a}>{a}</li>)}</ul>
                        {r.amenities.length > 5 && <button type="button" className="whd-link-btn" onClick={() => setOpenRoom(more ? null : key)}>{more ? 'Show less' : `+ ${r.amenities.length - 5} more room amenities`}</button>}
                      </>
                    )}
                  </div>
                  <div className="whd-plans">
                    {g.offers.map((o, i) => (
                      <div className="whd-plan" key={o.offerId} data-testid="whd-plan">
                        <div className="whd-plan-what">
                          <b>{i + 1}. {o.board || 'Room only'}</b>
                          {o.name !== g.title && <small>{o.name}</small>}
                          <CancelLine o={o} />
                          {o.payAtHotel > 0 && <small className="whd-muted">+ {money(o.payAtHotel, o.currency)} local taxes paid at the hotel</small>}
                        </div>
                        <div className="whd-plan-price">
                          <strong>{money(o.total / nights, o.currency)}</strong>
                          <small>per night · {money(o.total, o.currency)} total</small>
                          {canBook
                            ? <button type="button" className="whd-select" disabled={busy} onClick={() => onChoose(o)}>Select room</button>
                            : <button type="button" className="whd-select" onClick={onAsk}>Ask us to book</button>}
                        </div>
                      </div>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {tabs[1]![2] && (
        <section ref={refs.amenities} data-tab="amenities" className="whd-card" aria-label="Amenities" data-testid="whd-amenities">
          <h3>Amenities at {h.name}</h3>
          {popular.length > 0 && <ul className="whd-popular">{popular.map((a) => <li key={a}><CheckCircle2 size={14} /> {a}</li>)}</ul>}
          <div className="whd-amen-groups">
            {(allAmen ? amenGroups : amenGroups.slice(0, 4)).map(([name, items]) => (
              <div key={name}><h4>{name}</h4><ul>{items.map((a) => <li key={a}>{a}</li>)}</ul></div>
            ))}
          </div>
          {amenGroups.length > 4 && <button type="button" className="whd-link-btn" onClick={() => setAllAmen((x) => !x)}>{allAmen ? 'Show fewer' : `Show all ${h.facilities.length} amenities`}</button>}
        </section>
      )}

      {tabs[2]![2] && (
        <section ref={refs.reviews} data-tab="reviews" className="whd-card" aria-label="Guest reviews">
          <h3>Guest reviews & rating</h3>
          <Reviews r={view.reviews} rating={h.rating} count={h.reviewCount} liked={h.liked || []} disliked={h.disliked || []} />
        </section>
      )}

      {tabs[3]![2] && (
        <section ref={refs.rules} data-tab="rules" className="whd-card" aria-label="House rules" data-testid="whd-rules">
          <h3>House rules</h3>
          <dl className="whd-rules">
            {(h.policies?.length ? h.policies : [
              ...(h.checkIn ? [{ label: 'Check-in', text: `From ${h.checkIn}` }] : []),
              ...(h.checkOut ? [{ label: 'Check-out', text: `By ${h.checkOut}` }] : [])
            ]).map((p, i) => <div key={`${p.label}-${i}`}><dt>{p.label}</dt><dd>{p.text}</dd></div>)}
          </dl>
          {h.important && <details className="whd-desc" open><summary>Important information from the hotel</summary><p>{h.important}</p></details>}
        </section>
      )}

      {tabs[4]![2] && (
        <section ref={refs.location} data-tab="location" className="whd-card" aria-label="Location" data-testid="whd-location">
          <h3>Location</h3>
          <p className="whd-addr"><MapPin size={14} /> {place(h.address, h.city)}{h.country ? `, ${h.country}` : ''}</p>
          <div className="whd-loc">
            {hasMap && <div className="whd-map is-live"><HotelMap height={300} pins={[{ id: h.id, lat, lng, label: h.name.slice(0, 22), title: h.name, sub: place(h.address, h.city) }]} onOpen={() => window.open(dirTo, '_blank', 'noopener')} openText="Get directions" /></div>}
            <div className="whd-loc-side">
            <ul className="whd-loc-facts">
              {h.airport && <li><Plane size={15} /> Nearest airport: <b>{h.airport}</b></li>}
            </ul>
            <div className="whd-dir" data-testid="whd-directions">
              <a className="whd-dir-btn is-main" href={dirTo} target="_blank" rel="noopener noreferrer"><Navigation size={15} /> Get directions</a>
              {h.airport && <a className="whd-dir-btn" href={`${dirTo}&origin=${encodeURIComponent(h.airport)}`} target="_blank" rel="noopener noreferrer"><Plane size={15} /> From the airport</a>}
              <a className="whd-dir-btn" href={gmaps} target="_blank" rel="noopener noreferrer"><MapPin size={15} /> Open in Google Maps</a>
            </div>
            </div>
          </div>
        </section>
      )}

      {tabs[5]![2] && (
        <section ref={refs.similar} data-tab="similar" className="whd-card" aria-label="Similar hotels" data-testid="whd-similar">
          <h3>Similar hotels{h.city ? ` in ${h.city}` : ''}</h3>
          <div className="whd-similar">
            {like.map((x) => (
              <button type="button" key={x.id} className="whd-sim" onClick={() => onOpenHotel(x.id)} disabled={busy}>
                {x.photo ? <img {...cardPhoto(x.photo)} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span className="whd-sim-empty"><BedDouble size={28} /></span>}
                <b>{x.name}</b>
                <span className="whd-sim-meta"><Stars n={x.stars} />{x.rating > 0 && <em>{x.rating.toFixed(1)}</em>}</span>
                <span className="whd-sim-price">{x.from ? <>{money(x.from.total / nights, x.from.currency)} <small>per night</small></> : null}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {tabs[6]![2] && (
        <section ref={refs.todo} data-tab="todo" className="whd-card" aria-label="Things to do">
          <ThingsToDo city={h.city} country={h.country} lat={h.lat} lng={h.lng} title={`Things to do near ${h.name}`} />
        </section>
      )}

      {viewer && groups.length > 0 && createPortal(<PhotoViewer hotel={h.name} groups={groups} start={viewer} onClose={() => setViewer(null)} />, document.body)}
    </div>
  );
};
