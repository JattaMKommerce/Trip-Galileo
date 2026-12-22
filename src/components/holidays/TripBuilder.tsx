import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BedDouble, Camera, Car, Check, Coffee, MapPin, Plane, Plus, RotateCcw, Trash2, Utensils, X } from 'lucide-react';
import type { HolidayPackage } from '../../types/travel';
import { SIGHTSEEING, type Activity } from '../../data/sightseeing';
import { img } from '../../data/images';
import { formatPrice } from '../../utils/currency';

/**
 * Make the holiday yours, day by day (the way the big holiday sites do it): each day's transfers, hotel night,
 * meals and activities, read from the package in the CRM (its days, hotel categories and inclusions). The
 * traveller removes a transfer, adds a meal or an activity, changes the hotel category, and tells us their food
 * preference, allergies and flight times. Hotel categories carry the CRM's real prices; activities carry our
 * sample prices (labelled); everything else our team prices when they confirm. All of it goes with the request.
 */

export interface TripChanges { lines: string[]; addOns: number; count: number }

interface Props {
  pkg: HolidayPackage;
  inclusions: string[];
  hotelCats: Array<{ name: string; price: number }>;
  category: string;
  onCategory: (name: string) => void;
  travelDate: string;
  travellers: number;
  onChange: (c: TripChanges) => void;
}

type Kind = 'transfer' | 'hotel' | 'meal' | 'activity' | 'car';
interface Item { id: string; kind: Kind; title: string; sub?: string; included: boolean; removable: boolean; price?: number; photo?: string }

const NOT = /\b(not included|excluded|excluding|exclude|extra|own cost|on request)\b/i;
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86400_000).toISOString().slice(0, 10);
const dayLabel = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const FOODS = ['No preference', 'Vegetarian', 'Non-vegetarian', 'Jain', 'Vegan', 'Eggetarian'];
const ICON: Record<Kind, React.ReactNode> = { transfer: <Plane size={16} />, car: <Car size={16} />, hotel: <BedDouble size={16} />, meal: <Utensils size={16} />, activity: <Camera size={16} /> };
const LABEL: Record<Kind, string> = { transfer: 'Transfer', car: 'Cab', hotel: 'Hotel', meal: 'Meal', activity: 'Activity' };

export const TripBuilder: React.FC<Props> = ({ pkg, inclusions, hotelCats, category, onCategory, travelDate, travellers, onChange }) => {
  const days = pkg.dayItinerary;
  const has = (re: RegExp) => inclusions.some((l) => re.test(l) && !NOT.test(l));
  const breakfast = has(/breakfast|\bcp\b|\bmap\b|half board|full board|all meals|all inclusive/i);
  const dinner = has(/dinner|\bmap\b|half board|full board|all meals|all inclusive/i);
  const lunch = has(/lunch|full board|all meals|all inclusive/i);
  const transfers = has(/transfer|pick ?-?up|drop|private (car|cab|vehicle)|\bcab\b|\bvehicle\b/i) || /pick ?-?up|transfer/i.test(days[0]?.description || '');
  const sightCar = has(/(car|cab|vehicle|coach).*(sightseeing)|(sightseeing).*(car|cab|vehicle|coach)/i);
  const catName = category || hotelCats[0]?.name || '';

  // the package's own plan, day by day
  const base = useMemo(() => days.map((d, i) => {
    const last = i === days.length - 1;
    const prev = i > 0 ? days[i - 1]!.location : '';
    const moved = i > 0 && prev && d.location && prev.toLowerCase() !== d.location.toLowerCase();
    const items: Item[] = [];
    if (i === 0 && transfers) items.push({ id: `d${i}-pickup`, kind: 'transfer', title: `Arrival pick-up to your hotel in ${d.location}`, sub: 'Private car from the airport or station', included: true, removable: true });
    if (moved && transfers && !last) items.push({ id: `d${i}-move`, kind: 'transfer', title: `Transfer ${prev} → ${d.location}`, sub: 'Private car, with your luggage', included: true, removable: true });
    if (i > 0 && breakfast) items.push({ id: `d${i}-bf`, kind: 'meal', title: 'Breakfast at the hotel', sub: 'Included', included: true, removable: false });
    if (i > 0 && !last && sightCar) items.push({ id: `d${i}-car`, kind: 'car', title: `Car for the day's sightseeing in ${d.location}`, sub: 'Private car with driver, as per the plan', included: true, removable: true });
    (d.activities || []).forEach((a, k) => items.push({ id: `d${i}-a${k}`, kind: 'activity', title: a, included: true, removable: true }));
    if (!last && dinner) items.push({ id: `d${i}-dn`, kind: 'meal', title: 'Dinner at the hotel', sub: 'Included', included: true, removable: false });
    if (!last) items.push({ id: `d${i}-stay`, kind: 'hotel', title: d.hotelRecommendation || `${catName ? `${catName} hotel` : 'Hotel'} in ${d.location}`, sub: `Night ${i + 1}${breakfast ? ' · breakfast next morning' : ''}`, included: true, removable: false });
    if (last && transfers) items.push({ id: `d${i}-drop`, kind: 'transfer', title: `Drop to the airport or station from ${d.location}`, sub: 'Private car, after check-out', included: true, removable: true });
    return items;
  }), [days, transfers, breakfast, dinner, sightCar, catName]);

  const [removed, setRemoved] = useState<string[]>([]);
  const [added, setAdded] = useState<Record<number, Item[]>>({});
  const [picker, setPicker] = useState<number | null>(null);
  const [food, setFood] = useState('No preference');
  const [allergy, setAllergy] = useState('');
  const [arrive, setArrive] = useState('');
  const [leave, setLeave] = useState('');
  const [occasion, setOccasion] = useState('');
  useEffect(() => { setRemoved([]); setAdded({}); }, [pkg.slug]);

  const addItem = (day: number, it: Item) => setAdded((a) => ({ ...a, [day]: [...(a[day] || []).filter((x) => x.id !== it.id), it] }));
  const dropAdded = (day: number, id: string) => setAdded((a) => ({ ...a, [day]: (a[day] || []).filter((x) => x.id !== id) }));
  const toggleRemoved = (id: string) => setRemoved((r) => (r.includes(id) ? r.filter((x) => x !== id) : [...r, id]));

  // what goes with the request, and the add-ons we can price (activities at our sample prices)
  useEffect(() => {
    const lines: string[] = [];
    base.forEach((items, i) => items.filter((it) => removed.includes(it.id)).forEach((it) => lines.push(`Day ${i + 1}: remove ${it.title}`)));
    Object.entries(added).forEach(([d, items]) => items.forEach((it) => lines.push(`Day ${Number(d) + 1}: add ${it.title}${it.price ? ` (sample ${formatPrice(it.price)} pp)` : ''}`)));
    if (food !== 'No preference') lines.push(`Food: ${food}`);
    if (allergy.trim()) lines.push(`Food allergies: ${allergy.trim()}`);
    if (arrive.trim()) lines.push(`Arrival (for pick-up): ${arrive.trim()}`);
    if (leave.trim()) lines.push(`Departure (for drop): ${leave.trim()}`);
    if (occasion) lines.push(`Occasion: ${occasion}`);
    const addOns = Object.values(added).flat().reduce((s, it) => s + (it.price || 0) * Math.max(1, travellers), 0);
    const count = removed.length + Object.values(added).flat().length;
    onChange({ lines, addOns, count });
  }, [base, removed, added, food, allergy, arrive, leave, occasion, travellers]); // eslint-disable-line react-hooks/exhaustive-deps

  // day tabs: tap to scroll; the day in view is marked
  const refs = useRef<Array<HTMLElement | null>>([]);
  const [active, setActive] = useState(0);
  useEffect(() => {
    // the day whose card has reached a line a third of the way down the screen (below the sticky tabs)
    let raf = 0;
    const spy = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        if (Date.now() < pinned.current) return;
        const line = Math.max((document.querySelector('.ib-days')?.getBoundingClientRect().bottom || 180) + 24, window.innerHeight * 0.35);
        let at = 0;
        refs.current.forEach((el, n) => { if (el && el.getBoundingClientRect().top <= line) at = n; });
        setActive(at);
      });
    };
    spy();
    window.addEventListener('scroll', spy, { passive: true });
    window.addEventListener('resize', spy);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('scroll', spy); window.removeEventListener('resize', spy); };
  }, [days.length]);
  // a tap on a day: scroll so that day starts just under the tabs, where they stick (not where they are now)
  const pinned = useRef(0);
  const stuckBottom = () => {
    const bar = document.querySelector<HTMLElement>('.ib-days');
    return bar ? (parseFloat(getComputedStyle(bar).top) || 0) + bar.offsetHeight + 10 : 190;
  };
  const go = (i: number) => {
    setActive(i);
    pinned.current = Date.now() + 1400;
    const el = refs.current[i];
    if (el) window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top - stuckBottom(), behavior: 'smooth' });
  };

  // activities to add on a day: ours in that place, else in the holiday's destination
  const choices = (i: number): Activity[] => {
    const loc = `${days[i]?.location || ''} ${pkg.destinationName}`.toLowerCase();
    const here = SIGHTSEEING.filter((a) => loc.includes(a.city.toLowerCase()) || a.city.toLowerCase().split(' ').some((w) => w.length > 3 && loc.includes(w)));
    return here.length ? here : SIGHTSEEING.filter((a) => a.country.toLowerCase() === (pkg.region === 'domestic' ? 'india' : '')).slice(0, 6);
  };

  if (!days.length) return null;
  return (
    <div className="ib" data-testid="trip-builder">
      <nav className="ib-days" aria-label="Days">
        {days.map((d, i) => (
          <button key={d.dayNumber} type="button" className={active === i ? 'on' : ''} onClick={() => go(i)} data-testid="ib-day-tab">
            <b>Day {d.dayNumber}</b>
            <small>{travelDate ? dayLabel(addDays(travelDate, i)) : d.location}</small>
          </button>
        ))}
      </nav>

      <ol className="ib-list">
        {days.map((d, i) => {
          const items = [...base[i]!, ...(added[i] || [])];
          const extraMeals = [!lunch && 'Lunch', !dinner && i < days.length - 1 && 'Dinner'].filter(Boolean) as string[];
          return (
            <li key={d.dayNumber} className="ib-day" data-day={i} ref={(el) => { refs.current[i] = el; }} data-testid="ib-day">
              <div className="ib-dayhead">
                <span className="ib-badge">Day {d.dayNumber}</span>
                <div>
                  <h3>{d.title}</h3>
                  <p><MapPin size={13} /> {d.location}{travelDate ? ` · ${dayLabel(addDays(travelDate, i))}` : ''}</p>
                </div>
              </div>
              {d.description && <p className="ib-desc">{d.description}</p>}
              <ul className="ib-items">
                {items.map((it) => {
                  const gone = removed.includes(it.id);
                  const mine = !it.included;
                  return (
                    <li key={it.id} className={`ib-item is-${it.kind}${gone ? ' is-gone' : ''}${mine ? ' is-added' : ''}`} data-testid="ib-item">
                      <span className="ib-ico">{ICON[it.kind]}</span>
                      {it.photo && <img src={it.photo} alt="" loading="lazy" />}
                      <div className="ib-what">
                        <small>{LABEL[it.kind]}{mine ? ' · added by you' : gone ? ' · removed' : ''}</small>
                        <b>{it.title}</b>
                        {it.sub && <span>{it.sub}</span>}
                        {it.price ? <span className="ib-price">from {formatPrice(it.price)} per person · sample price</span> : null}
                      </div>
                      <div className="ib-act">
                        {it.kind === 'hotel' && hotelCats.length > 1 && (
                          <select value={catName} onChange={(e) => onCategory(e.target.value)} aria-label="Hotel category" data-testid="ib-cat">
                            {hotelCats.map((h) => <option key={h.name} value={h.name}>{h.name} · {formatPrice(h.price)}</option>)}
                          </select>
                        )}
                        {mine
                          ? <button type="button" className="ib-btn" onClick={() => dropAdded(i, it.id)}><X size={14} /> Remove</button>
                          : it.removable
                            ? <button type="button" className="ib-btn" onClick={() => toggleRemoved(it.id)} data-testid="ib-remove">{gone ? <><RotateCcw size={14} /> Add back</> : <><Trash2 size={14} /> Remove</>}</button>
                            : <span className="ib-inc"><Check size={14} /> Included</span>}
                      </div>
                    </li>
                  );
                })}
              </ul>
              <div className="ib-adds">
                <button type="button" onClick={() => setPicker(picker === i ? null : i)} data-testid="ib-add-activity"><Plus size={14} /> Add activity</button>
                {extraMeals.map((m) => {
                  const id = `d${i}-add-${m.toLowerCase()}`;
                  const on = (added[i] || []).some((x) => x.id === id);
                  return <button key={m} type="button" className={on ? 'on' : ''} onClick={() => (on ? dropAdded(i, id) : addItem(i, { id, kind: 'meal', title: `${m}${food !== 'No preference' ? ` (${food.toLowerCase()})` : ''}`, sub: 'Price confirmed by our team', included: false, removable: true }))} data-testid="ib-add-meal"><Utensils size={14} /> {on ? `${m} added` : `Add ${m.toLowerCase()}`}</button>;
                })}
                {!transfers && i === 0 && <button type="button" className={(added[i] || []).some((x) => x.id === 'add-pickup') ? 'on' : ''} onClick={() => ((added[i] || []).some((x) => x.id === 'add-pickup') ? dropAdded(i, 'add-pickup') : addItem(i, { id: 'add-pickup', kind: 'transfer', title: 'Arrival pick-up to the hotel', sub: 'Price confirmed by our team', included: false, removable: true }))}><Car size={14} /> Add pick-up</button>}
                {!transfers && i === days.length - 1 && <button type="button" className={(added[i] || []).some((x) => x.id === 'add-drop') ? 'on' : ''} onClick={() => ((added[i] || []).some((x) => x.id === 'add-drop') ? dropAdded(i, 'add-drop') : addItem(i, { id: 'add-drop', kind: 'transfer', title: 'Drop to the airport or station', sub: 'Price confirmed by our team', included: false, removable: true }))}><Car size={14} /> Add drop</button>}
                {i > 0 && i < days.length - 1 && !sightCar && <button type="button" className={(added[i] || []).some((x) => x.id === `d${i}-addcar`) ? 'on' : ''} onClick={() => ((added[i] || []).some((x) => x.id === `d${i}-addcar`) ? dropAdded(i, `d${i}-addcar`) : addItem(i, { id: `d${i}-addcar`, kind: 'car', title: `Cab for the day in ${d.location}`, sub: '8 hours with a driver · price confirmed by our team', included: false, removable: true }))}><Car size={14} /> Add cab for the day</button>}
              </div>
              {picker === i && (
                <div className="ib-picker" data-testid="ib-picker">
                  {choices(i).length === 0 && <p className="ib-muted">Tell us what you would like to do this day in the notes; our team will find it.</p>}
                  {choices(i).map((a) => {
                    const id = `d${i}-act-${a.id}`;
                    const on = (added[i] || []).some((x) => x.id === id);
                    return (
                      <button key={a.id} type="button" className={`ib-pick${on ? ' on' : ''}`} onClick={() => { if (on) dropAdded(i, id); else { addItem(i, { id, kind: 'activity', title: `${a.title} (${a.city})`, sub: a.duration, included: false, removable: true, price: a.from, photo: img(a.image, 200) }); setPicker(null); } }}>
                        <img src={img(a.image, 240)} alt="" loading="lazy" />
                        <span><b>{a.title}</b><small>{a.city} · {a.duration} · from {formatPrice(a.from)} pp</small></span>
                        <em>{on ? <><Check size={13} /> Added</> : <><Plus size={13} /> Add</>}</em>
                      </button>
                    );
                  })}
                </div>
              )}
            </li>
          );
        })}
      </ol>

      <section className="ib-prefs" data-testid="ib-prefs">
        <h3><Coffee size={17} /> Your preferences</h3>
        <div className="ib-pref-row">
          <span>Food</span>
          <div className="ib-seg">{FOODS.map((x) => <button key={x} type="button" className={food === x ? 'on' : ''} onClick={() => setFood(x)} data-testid="ib-food">{x}</button>)}</div>
        </div>
        <div className="ib-pref-grid">
          <label><span>Food allergies</span><input className="form-control" value={allergy} onChange={(e) => setAllergy(e.target.value)} placeholder="e.g. peanuts, gluten" maxLength={120} /></label>
          <label><span>Occasion</span>
            <select className="form-control" value={occasion} onChange={(e) => setOccasion(e.target.value)}>
              <option value="">None</option>{['Honeymoon', 'Anniversary', 'Birthday', 'Family reunion', 'Babymoon'].map((o) => <option key={o}>{o}</option>)}
            </select>
          </label>
          <label><span>Arrival, for your pick-up</span><input className="form-control" value={arrive} onChange={(e) => setArrive(e.target.value)} placeholder="Flight or train number and time" maxLength={100} /></label>
          <label><span>Departure, for your drop</span><input className="form-control" value={leave} onChange={(e) => setLeave(e.target.value)} placeholder="Flight or train number and time" maxLength={100} /></label>
        </div>
        <p className="ib-muted">Your changes go to our team with your request: they confirm the hotels, cabs, meals and activities and the final price before you pay.</p>
      </section>
    </div>
  );
};

export default TripBuilder;
