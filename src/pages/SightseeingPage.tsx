import React, { useEffect, useMemo, useState } from 'react';
import { Clock, MapPin, Plus, Check, Search } from 'lucide-react';
import { PageHero } from '../components/site/PageHero';
import { EnquiryForm } from '../components/site/EnquiryForm';
import { usePageTitle } from '../router';
import { img } from '../data/images';
import { formatPrice, formatInr } from '../utils/currency';
import { SIGHTSEEING, ACTIVITY_KINDS, Activity } from '../data/sightseeing';
import '../styles/trip-planner.css';

/** Sightseeing & activities: pick what you like, send one request, our team books it with your trip or on its own. */
export const SightseeingPage: React.FC<{ query: URLSearchParams }> = ({ query }) => {
  usePageTitle('Sightseeing, tours & activities', 'Day tours, tickets, cruises and adventures in India and around the world. Pick what you like and our team books it.');
  const [city, setCity] = useState(query.get('city') || 'all');
  const [kind, setKind] = useState<Activity['kind'] | 'all'>('all');
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  useEffect(() => { setCity(query.get('city') || 'all'); }, [query]);

  const cities = useMemo(() => ['all', ...new Set(SIGHTSEEING.map((a) => a.city))], []);
  const list = useMemo(() => SIGHTSEEING.filter((a) =>
    (city === 'all' || a.city === city) && (kind === 'all' || a.kind === kind) &&
    (!q.trim() || `${a.title} ${a.city} ${a.country} ${a.blurb}`.toLowerCase().includes(q.trim().toLowerCase()))
  ), [city, kind, q]);
  const chosen = SIGHTSEEING.filter((a) => picked.includes(a.id));
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const notes = chosen.length ? `Sightseeing request:\n${chosen.map((a) => `• ${a.title}, ${a.city} (${a.duration}, from ${formatInr(a.from)} sample price)`).join('\n')}` : '';

  return (
    <>
      <PageHero eyebrow="Things to do" title="Sightseeing & activities" subtitle="Day tours, tickets, cruises and adventures in India and around the world. Add them to your holiday or book them on their own." image={img('balloons', 1600)} crumbs={[{ label: 'Home', to: '/' }, { label: 'Sightseeing' }]} />
      <div className="site-content-white">
        <section className="section-wrapper">
          <div className="container sg-page">
            <div className="sg-main">
              <div className="sg-tools">
                <label className="tp-field sg-search"><span><Search size={15} /> Search</span><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Safari, cruise, temple, Dubai…" /></label>
                <label className="tp-field"><span><MapPin size={15} /> City</span>
                  <select value={city} onChange={(e) => setCity(e.target.value)}>{cities.map((c) => <option key={c} value={c}>{c === 'all' ? 'All cities' : c}</option>)}</select>
                </label>
              </div>
              <div className="tp-chips" style={{ marginBottom: 20 }}>
                {ACTIVITY_KINDS.map(([k, l]) => <button key={k} type="button" className={kind === k ? 'is-on' : ''} onClick={() => setKind(k)}><b>{l}</b></button>)}
              </div>
              {list.length === 0 && <p className="tp-error">Nothing matches yet. Tell us what you want to do in the form and we will find it for you.</p>}
              <div className="sg-grid">
                {list.map((a) => {
                  const on = picked.includes(a.id);
                  return (
                    <article key={a.id} id={a.id} className={`sg-card ${on ? 'is-on' : ''}`}>
                      <div className="sg-img"><img src={img(a.image, 600)} alt="" loading="lazy" /><span><Clock size={12} /> {a.duration}</span></div>
                      <div className="sg-body">
                        <small><MapPin size={12} /> {a.city}, {a.country}</small>
                        <h3>{a.title}</h3>
                        <p>{a.blurb}</p>
                        <div className="sg-foot">
                          <span><em>from {formatPrice(a.from)}</em><i>per person · sample price</i></span>
                          <button type="button" onClick={() => toggle(a.id)} aria-pressed={on}>{on ? <><Check size={15} /> Added</> : <><Plus size={15} /> Add</>}</button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
            <aside className="sg-side">
              <div className="sg-picked">
                <b>{chosen.length ? `${chosen.length} selected` : 'Pick activities'}</b>
                {chosen.length ? <ul>{chosen.map((a) => <li key={a.id}>{a.title} <small>{a.city}</small></li>)}</ul> : <p>Tap “Add” on anything you like. Then send one request: we confirm times, tickets and the price.</p>}
              </div>
              <EnquiryForm source="general" idPrefix="ss" title="Book sightseeing" subtitle="We reply within 2 working hours." fields={['date', 'travellers', 'notes']} defaults={{ destination: city !== 'all' ? city : '' }} appendNotes={notes} notesPlaceholder="Preferred times, hotel area, anything else…" submitLabel="Send request" />
            </aside>
          </div>
        </section>
      </div>
    </>
  );
};

export default SightseeingPage;
