import React, { useEffect, useMemo, useState } from 'react';
import { Check, Clock, Compass, MapPin, Plus } from 'lucide-react';
import { SIGHTSEEING } from '../../data/sightseeing';
import { img } from '../../data/images';
import { formatPrice } from '../../utils/currency';

/**
 * Sightseeing and activities for a stay: our own tours in the city (bookable through our team, sample prices
 * labelled), and the sights near the hotel from Wikipedia's places (real places with their photos, no price).
 * With onToggle the visitor adds them to the booking request; otherwise a tap asks our team.
 */

interface Props {
  city: string;
  country?: string;
  lat?: number | null;
  lng?: number | null;
  picked?: string[];
  onToggle?: (title: string) => void;
  title?: string;
}
interface Sight { id: number; title: string; text: string; photo: string; km: number; url: string }

const SKIP = /\b(railway|metro|bus|police|fire) station\b|\bairport\b|\bstadium\b|\bschool\b|\bcollege\b|\buniversity\b|\bhospital\b|\bcompany\b|\bconstituency\b|\bward\b|\bvillage\b|\bdistrict\b|\bneighbou?rhood\b|\bsuburb\b|\broad\b|\bstreet\b|\bhighway\b|\bbank\b|\bairline\b|\bnewspaper\b|\bhotel\b|\bmunicipality\b|\btaluka\b|\bcensus\b|\bcountry\b|\bcapital\b|\b(city|town|state|province|region|county) (in|of)\b|\blist of\b|\batolls of\b|\bembassy\b|\bministry\b|\bheadquarters\b|\boffice\b|\bbuilding in\b|\bresidential\b|\belection\b/i;
/** what people go to see: these come first */
const SIGHT = /\b(temple|mosque|church|cathedral|basilica|shrine|monastery|gurdwara|museum|gallery|fort|palace|castle|beach|park|garden|lake|waterfall|falls|island|reef|monument|memorial|tomb|mausoleum|market|bazaar|zoo|aquarium|viewpoint|hill|peak|valley|cave|bridge|tower|square|ruins|heritage|national park|sanctuary|reserve|dam|lighthouse|harbour|harbor|promenade|ghat|ancient|historic)\b/i;

const dist = (a: number, b: number, c: number, d: number) => {
  const r = (x: number) => (x * Math.PI) / 180;
  const h = Math.sin(r(c - a) / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(r(d - b) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
};

export const ThingsToDo: React.FC<Props> = ({ city, country, lat, lng, picked = [], onToggle, title }) => {
  const ours = useMemo(() => {
    const c = city.toLowerCase();
    const inCity = SIGHTSEEING.filter((a) => c && (a.city.toLowerCase() === c || c.includes(a.city.toLowerCase()) || a.city.toLowerCase().includes(c)));
    if (inCity.length) return inCity;
    // nothing of ours in the town itself: what we run elsewhere in the same country
    let name = country || '';
    try { if (/^[A-Z]{2}$/.test(name)) name = new Intl.DisplayNames(['en'], { type: 'region' }).of(name) || name; } catch { /* keep the code */ }
    const n = name.toLowerCase().replace('united arab emirates', 'uae');
    return n ? SIGHTSEEING.filter((a) => a.country.toLowerCase() === n).slice(0, 6) : [];
  }, [city, country]);
  const [near, setNear] = useState<Sight[] | null>(null);
  useEffect(() => {
    if (!lat || !lng) { setNear([]); return; }
    let live = true;
    const u = `https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=geosearch&ggscoord=${lat}%7C${lng}&ggsradius=10000&ggslimit=40&prop=pageimages%7Cdescription%7Ccoordinates&piprop=thumbnail&pithumbsize=480`;
    fetch(u)
      .then((r) => r.json())
      .then((d: { query?: { pages?: Record<string, { pageid: number; title: string; description?: string; thumbnail?: { source: string }; coordinates?: { lat: number; lon: number }[] }> } }) => {
        if (!live) return;
        const pages = Object.values(d.query?.pages || {});
        const out = pages
          .filter((p) => p.thumbnail?.source && p.coordinates?.[0] && !SKIP.test(`${p.title} ${p.description || ''}`))
          .map((p) => ({ id: p.pageid, title: p.title, text: p.description || '', photo: p.thumbnail!.source, km: dist(lat, lng, p.coordinates![0]!.lat, p.coordinates![0]!.lon), url: `https://en.wikipedia.org/?curid=${p.pageid}` }))
          .sort((a, b) => Number(SIGHT.test(`${b.title} ${b.text}`)) - Number(SIGHT.test(`${a.title} ${a.text}`)) || a.km - b.km)
          .slice(0, 12);
        setNear(out);
      })
      .catch(() => live && setNear([]));
    return () => { live = false; };
  }, [lat, lng]);

  if (!ours.length && near && !near.length) return null;
  const ask = (what: string) => `/enquiry?${new URLSearchParams({ destination: city, notes: `Sightseeing: ${what}` })}`;
  const Btn: React.FC<{ t: string }> = ({ t }) => {
    if (!onToggle) return <a className="ttd-add" href={ask(t)}>Ask us to book</a>;
    const on = picked.includes(t);
    return <button type="button" className={`ttd-add${on ? ' is-on' : ''}`} onClick={() => onToggle(t)} aria-pressed={on} data-testid="ttd-add">{on ? <><Check size={14} /> Added</> : <><Plus size={14} /> Add to my trip</>}</button>;
  };

  return (
    <section className="ttd" data-testid="things-to-do">
      <h3><Compass size={18} /> {title || `Things to do in ${city}`}</h3>
      {onToggle && <p className="ttd-note">Add what you like: it goes with your booking request, and our team plans the times, tickets and transfers and confirms the price with you.</p>}
      {ours.length > 0 && (
        <div className="ttd-grid">
          {ours.map((a) => (
            <article key={a.id} className="ttd-card">
              <div className="ttd-img"><img src={img(a.image, 480)} alt="" loading="lazy" /><span><Clock size={12} /> {a.duration}</span></div>
              <div className="ttd-body">
                <b>{a.title}</b>
                <p>{a.blurb}</p>
                <div className="ttd-foot"><span>from {formatPrice(a.from)} <small>per person · sample price</small></span><Btn t={`${a.title} (${a.city})`} /></div>
              </div>
            </article>
          ))}
        </div>
      )}
      {near === null && <div className="ttd-wait">Finding sights near the hotel…</div>}
      {near && near.length > 0 && (
        <>
          <h4>Sights near the hotel</h4>
          <div className="ttd-grid is-near">
            {near.map((s) => (
              <article key={s.id} className="ttd-card">
                <div className="ttd-img"><img src={s.photo} alt="" loading="lazy" referrerPolicy="no-referrer" /><span><MapPin size={12} /> {s.km < 1 ? `${Math.round(s.km * 1000)} m` : `${s.km.toFixed(1)} km`}</span></div>
                <div className="ttd-body">
                  <b>{s.title}</b>
                  {s.text && <p>{s.text}</p>}
                  <div className="ttd-foot"><a href={s.url} target="_blank" rel="noopener noreferrer" className="ttd-more">About it</a><Btn t={`Visit ${s.title}`} /></div>
                </div>
              </article>
            ))}
          </div>
          <small className="ttd-src">Places near the hotel from Wikipedia{country ? `, ${country}` : ''}.</small>
        </>
      )}
    </section>
  );
};

export default ThingsToDo;
