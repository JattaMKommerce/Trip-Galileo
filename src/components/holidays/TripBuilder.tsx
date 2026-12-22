import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight, BedDouble, Camera, Car, Check, ChevronRight, Coffee, Dog, Landmark, Leaf, MapPin, Moon, Plane, Plus,
  RotateCcw, Route, Sun, Sunrise, Sunset, Trash2, Utensils, X
} from 'lucide-react';
import type { HolidayPackage } from '../../types/travel';
import { SIGHTSEEING, type Activity } from '../../data/sightseeing';
import { img } from '../../data/images';
import { formatPrice } from '../../utils/currency';
import { TRANSFER_KINDS, TransferPick, defaultTransfer, transferName } from '../ride/TransferPick';
import { usePets, useTester } from '../../services/tester';

/**
 * The holiday, day by day: each day's transfers, cab, sightseeing stops, activities, meals and hotel night, read
 * from the package in the CRM (its days, photos, services, hotel categories and inclusions), laid out on a
 * morning-to-night timeline. The places a day visits get their photo from Wikipedia, and lunch and dinner get real
 * restaurants near them from OpenStreetMap (both through /api/places.php, cached on our server); those are
 * suggestions, which our team confirms. The traveller skips a stop, removes a transfer, picks a restaurant, adds a
 * cab or an activity, changes the hotel category, and tells us food, allergies and flight times. Hotel categories
 * carry the CRM's prices; activities our sample prices (labelled); the rest our team prices. All of it goes with
 * the request (onChange).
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

type Kind = 'transfer' | 'hotel' | 'meal' | 'activity' | 'car' | 'sight';
type Slot = 'morning' | 'day' | 'evening' | 'night';
interface Item { id: string; kind: Kind; slot: Slot; title: string; sub?: string; included: boolean; removable: boolean; price?: number; photo?: string }
interface Photo { name: string; title: string; image: string; desc?: string; url?: string; credit?: string }
interface Eat { name: string; cuisine?: string; veg?: boolean; vegOnly?: boolean; pets?: boolean; km?: number; url?: string }
interface Food { place: string; restaurants: Eat[] }

const NOT = /\b(not included|excluded|excluding|exclude|extra|own cost|on request)\b/i;
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86400_000).toISOString().slice(0, 10);
const dayLabel = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const FOODS = ['No preference', 'Vegetarian', 'Non-vegetarian', 'Jain', 'Vegan', 'Eggetarian'];
const VEG_DIETS = ['Vegetarian', 'Jain', 'Vegan'];
const ICON: Record<Kind, React.ReactNode> = { transfer: <Plane size={15} />, car: <Car size={15} />, hotel: <BedDouble size={15} />, meal: <Utensils size={15} />, activity: <Camera size={15} />, sight: <Landmark size={15} /> };
const LABEL: Record<Kind, string> = { transfer: 'Transfer', car: 'Cab', hotel: 'Hotel', meal: 'Meal', activity: 'Activity', sight: 'Sightseeing' };
const SLOTS: Array<{ key: Slot; name: string; icon: React.ReactNode }> = [
  { key: 'morning', name: 'Morning', icon: <Sunrise size={15} /> },
  { key: 'day', name: 'Through the day', icon: <Sun size={15} /> },
  { key: 'evening', name: 'Evening', icon: <Sunset size={15} /> },
  { key: 'night', name: 'Night', icon: <Moon size={15} /> }
];
const CAR_PHOTO = img('car', 320);
const HOTEL_PHOTO = img('hotel', 320);

/* ---------- the places a day visits, read from its text ---------- */
// words that start a sentence or name a part of the day, never a place
const SKIP = new Set(('pickup pick arrive arrival arriving check evening morning afternoon night noon breakfast lunch dinner transfer transfers '
  + 'drive visit visiting enjoy spend travel discover embark explore depart departure day road the a an food welcome get relax full free '
  + 'return then hotel ferry later after before start head board take overnight optional also stay see walk leisure at in on from to and '
  + 'with via your our today tonight you we it this kids parents boat stroll sightseeing tour local cruise half drop flight train check-in '
  + 'check-out ride shopping dawn dusk sunset sunrise water heritage guided private fly sail trek hike cycle swim snorkel dive watch try meet learn '
  + 'shop dine savour taste continue proceed leave reach catch go come join choose pick capture admire experience marvel wander soak unwind rest '
  + 'or both all some most many every each famous popular beautiful stunning scenic later evening\'s').split(' '));
const NOT_A_SIGHT = /\b(airport|station|railway|terminal|hotel|resort|jetty|bus stand|airways|airlines)\b/i;
const JOIN = new Set(['of', 'ki', 'ka', 'ke', 'de', 'la', 'le', 'du', 'del', 'di', 'da', 'des', 'van', 'von', 'al', 'el']);

function stopsOf(text: string, skipPlaces: string[]): string[] {
  const clean = text.replace(/\b(Morning|Afternoon|Evening|Night)\s*:/g, '. ').replace(/[()]/g, ', ');
  const words = clean.split(/(\s+|[,.;:!?/]|—|–)/);
  const out: string[] = [];
  let cur: string[] = [];
  const flush = () => {
    while (cur.length && (SKIP.has(cur[0]!.toLowerCase()) || JOIN.has(cur[0]!.toLowerCase()))) cur.shift();
    while (cur.length && JOIN.has(cur[cur.length - 1]!.toLowerCase())) cur.pop();
    const p = cur.join(' ').trim();
    cur = [];
    if (p.length < 3 || /\d/.test(p) || NOT_A_SIGHT.test(p)) return;
    const low = p.toLowerCase();
    if (skipPlaces.some((s) => s && (s === low || s.split(/\s+/).includes(low)))) return;
    if (!out.some((o) => o.toLowerCase() === low)) out.push(p);
  };
  for (const w of words) {
    if (!w || /^\s+$/.test(w)) continue;
    if (/^[A-ZÀ-Ý][\p{L}'’-]*$/u.test(w)) cur.push(w);
    else if (cur.length && JOIN.has(w.toLowerCase())) cur.push(w);
    else flush();
  }
  flush();
  return out;
}

/** "Arrive… Morning: X Afternoon: Y" → the story and the notes for each part of the day */
function splitStory(text: string): { story: string; notes: Partial<Record<Slot, string>> } {
  const at = text.search(/\b(Morning|Afternoon|Evening|Night)\s*:/);
  if (at < 0) return { story: text, notes: {} };
  const notes: Partial<Record<Slot, string>> = {};
  const re = /\b(Morning|Afternoon|Evening|Night)\s*:\s*([\s\S]*?)(?=\b(?:Morning|Afternoon|Evening|Night)\s*:|$)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const k: Slot = m[1] === 'Morning' ? 'morning' : m[1] === 'Afternoon' ? 'day' : m[1] === 'Evening' ? 'evening' : 'night';
    const v = m[2]!.trim().replace(/[.\s]+$/, '');
    if (v) notes[k] = notes[k] ? `${notes[k]}; ${v}` : v;
  }
  return { story: text.slice(0, at).trim(), notes };
}

/* ---------- photos and restaurants, from our server (cached there); one restaurant look-up at a time ---------- */
const memo = new Map<string, Promise<unknown>>();
let queue: Promise<unknown> = Promise.resolve();
function getJSON<T>(url: string, queued = false): Promise<T | null> {
  if (!memo.has(url)) {
    const run = () => fetch(url, { headers: { Accept: 'application/json' } }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const p = queued ? (queue = queue.then(run, run)) : run();
    memo.set(url, p);
    p.then((v) => { if (v === null) memo.delete(url); });
  }
  return memo.get(url) as Promise<T | null>;
}
const isVeg = (r: Eat) => !!(r.veg || r.vegOnly) || /\b(pure veg|veg|vegetarian|udupi|bhavan|jain|saravana)\b/i.test(r.name);
const dist = (km?: number) => (km == null ? '' : km < 1 ? `${Math.max(50, Math.round(km * 20) * 50)} m` : `${km.toFixed(1)} km`);

export const TripBuilder: React.FC<Props> = ({ pkg, inclusions, hotelCats, category, onCategory, travelDate, travellers, onChange }) => {
  const days = pkg.dayItinerary;
  const has = (re: RegExp) => inclusions.some((l) => re.test(l) && !NOT.test(l));
  const breakfast = has(/breakfast|\bcp\b|\bmap\b|half board|full board|all meals|all inclusive/i);
  const dinner = has(/dinner|\bmap\b|half board|full board|all meals|all inclusive/i);
  const lunch = has(/lunch|full board|all meals|all inclusive/i);
  const transfers = has(/transfer|pick ?-?up|drop|private (car|cab|vehicle)|\bcab\b|\bvehicle\b/i) || /pick ?-?up|transfer/i.test(days[0]?.description || '');
  const sightCar = has(/(car|cab|vehicle|coach).*(sightseeing)|(sightseeing).*(car|cab|vehicle|coach)/i);
  const catName = category || hotelCats[0]?.name || '';
  const pax = Math.max(1, travellers);
  // the vehicle for transfers and drives: the traveller can choose another (TransferPick); our team confirms it
  const [car, setCar] = useState(() => defaultTransfer(pax));
  const [pet, setPet] = useState(false);
  const pets = usePets();
  const tester = useTester();
  useEffect(() => { setCar((c) => ((TRANSFER_KINDS.find((x) => x.k === c)?.seats ?? 0) >= pax ? c : defaultTransfer(pax))); }, [pax]);
  // customers keep the original wording until the vehicle choice is ready for everyone
  const vehicle = !tester ? (pax <= 3 ? 'Private sedan, seats up to 3' : pax <= 6 ? 'Private SUV, seats up to 6' : 'Tempo Traveller, seats up to 12') : `Private ${transferName(car).toLowerCase().replace('innova / muv', 'Innova')}, seats up to ${TRANSFER_KINDS.find((x) => x.k === car)?.seats ?? 4}${pet ? ', pet-friendly' : ''}`;
  const country = pkg.region === 'domestic' ? 'India' : pkg.destinationName;

  // the places every day visits, from its text (the cities themselves are the route, not stops)
  const cities = useMemo(() => [...new Set([pkg.destinationName, ...days.map((d) => d.location)].filter(Boolean).flatMap((c) => [c.toLowerCase(), ...c.toLowerCase().split(/[\s,]+/).filter((w) => w.length > 3)]))], [days, pkg.destinationName]);
  const plan = useMemo(() => days.map((d, i) => {
    const { story, notes } = splitStory(d.description || '');
    const own = stopsOf(d.description || '', cities);
    const fromTitle = /^(arrive|arrival|depart|departure|day \d)/i.test(d.title) ? [] : stopsOf(d.title, cities);
    const stops = [...own, ...fromTitle.filter((t) => !own.some((o) => o.toLowerCase().includes(t.toLowerCase()) || t.toLowerCase().includes(o.toLowerCase())))].slice(0, 5);
    return { story, notes, stops, last: i === days.length - 1 };
  }), [days, cities]);

  // the package's own plan, day by day
  const base = useMemo(() => days.map((d, i) => {
    const last = i === days.length - 1;
    const prev = i > 0 ? days[i - 1]!.location : '';
    const moved = i > 0 && prev && d.location && prev.toLowerCase() !== d.location.toLowerCase();
    const items: Item[] = [];
    if (i === 0 && transfers) items.push({ id: `d${i}-pickup`, kind: 'transfer', slot: 'morning', title: `Arrival pick-up to your hotel in ${d.location}`, sub: `${vehicle} · from the airport or station`, included: true, removable: true, photo: CAR_PHOTO });
    if (i > 0 && breakfast) items.push({ id: `d${i}-bf`, kind: 'meal', slot: 'morning', title: 'Breakfast at your hotel', sub: 'Included in the package', included: true, removable: false });
    if (moved && transfers && !last) items.push({ id: `d${i}-move`, kind: 'transfer', slot: 'morning', title: `Drive ${prev} → ${d.location}`, sub: `${vehicle} · with your luggage`, included: true, removable: true, photo: CAR_PHOTO });
    if (i > 0 && !last && sightCar) items.push({ id: `d${i}-car`, kind: 'car', slot: 'morning', title: `Car with driver for sightseeing in ${d.location}`, sub: `${vehicle} · as per the plan`, included: true, removable: true, photo: CAR_PHOTO });
    plan[i]!.stops.forEach((s, k) => items.push({ id: `d${i}-s${k}`, kind: 'sight', slot: 'day', title: s, included: true, removable: true }));
    (d.activities || []).forEach((a, k) => items.push({ id: `d${i}-a${k}`, kind: 'activity', slot: 'day', title: a, sub: 'Part of the package', included: true, removable: true }));
    if (lunch && !(last && i > 0)) items.push({ id: `d${i}-ln`, kind: 'meal', slot: 'day', title: 'Lunch', sub: 'Included in the package', included: true, removable: false });
    if (!last && dinner) items.push({ id: `d${i}-dn`, kind: 'meal', slot: 'evening', title: 'Dinner at your hotel', sub: 'Included in the package', included: true, removable: false });
    if (!last) items.push({ id: `d${i}-stay`, kind: 'hotel', slot: 'night', title: d.hotelRecommendation || `${catName ? `${catName} hotel` : 'Hotel'} in ${d.location}`, sub: `Night ${i + 1}${breakfast ? ' · breakfast next morning' : ''}`, included: true, removable: false, photo: HOTEL_PHOTO });
    if (last && transfers) items.push({ id: `d${i}-drop`, kind: 'transfer', slot: 'night', title: `Drop to the airport or station from ${d.location}`, sub: `${vehicle} · after check-out`, included: true, removable: true, photo: CAR_PHOTO });
    if (last && days.length > 1 && !transfers) items.push({ id: `d${i}-out`, kind: 'hotel', slot: 'morning', title: 'Check-out', sub: breakfast ? 'After breakfast' : 'Trip ends', included: true, removable: false });
    return items;
  }), [days, plan, transfers, breakfast, dinner, lunch, sightCar, catName, vehicle]);

  const [removed, setRemoved] = useState<string[]>([]);
  const [added, setAdded] = useState<Record<number, Item[]>>({});
  const [picker, setPicker] = useState<number | null>(null);
  const [food, setFood] = useState('No preference');
  const [allergy, setAllergy] = useState('');
  const [arrive, setArrive] = useState('');
  const [leave, setLeave] = useState('');
  const [occasion, setOccasion] = useState('');
  useEffect(() => { setRemoved([]); setAdded({}); setPicker(null); }, [pkg.slug]);

  const addItem = (day: number, it: Item) => setAdded((a) => ({ ...a, [day]: [...(a[day] || []).filter((x) => x.id !== it.id), it] }));
  const dropAdded = (day: number, id: string) => setAdded((a) => ({ ...a, [day]: (a[day] || []).filter((x) => x.id !== id) }));
  const isAdded = (day: number, id: string) => (added[day] || []).some((x) => x.id === id);
  const toggleRemoved = (id: string) => setRemoved((r) => (r.includes(id) ? r.filter((x) => x !== id) : [...r, id]));

  // what goes with the request, and the add-ons we can price (activities at our sample prices)
  useEffect(() => {
    const lines: string[] = [];
    base.forEach((items, i) => items.filter((it) => removed.includes(it.id)).forEach((it) => lines.push(`Day ${i + 1}: ${it.kind === 'sight' ? 'skip' : 'remove'} ${it.title}`)));
    Object.entries(added).forEach(([d, items]) => items.forEach((it) => lines.push(`Day ${Number(d) + 1}: add ${it.title}${it.price ? ` (sample ${formatPrice(it.price)} pp)` : ''}`)));
    if (food !== 'No preference') lines.push(`Food: ${food}`);
    if (allergy.trim()) lines.push(`Food allergies: ${allergy.trim()}`);
    if (arrive.trim()) lines.push(`Arrival (for pick-up): ${arrive.trim()}`);
    if (leave.trim()) lines.push(`Departure (for drop): ${leave.trim()}`);
    if (occasion) lines.push(`Occasion: ${occasion}`);
    if (tester && car !== defaultTransfer(pax)) lines.push(`Vehicle for transfers and drives: ${transferName(car)}`);
    if (pet) lines.push('Travelling with a pet: pet-friendly hotels, cars and restaurants please');
    const addOns = Object.values(added).flat().reduce((s, it) => s + (it.price || 0) * pax, 0);
    const count = removed.length + Object.values(added).flat().length;
    onChange({ lines, addOns, count });
  }, [base, removed, added, food, allergy, arrive, leave, occasion, pax, car, pet]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- photos and restaurants for the days coming into view ---------- */
  const [near, setNear] = useState<number[]>([]);
  const [photos, setPhotos] = useState<Record<number, Photo[] | null>>({});
  const [foods, setFoods] = useState<Record<string, Food | null>>({});
  const foodKey = (i: number, meal: 'lunch' | 'dinner') => {
    const d = days[i]!;
    const stops = plan[i]!.stops;
    // lunch near the day's first stop, dinner near its last one (where the day ends), else in the day's place
    const at = meal === 'lunch' ? stops[0] : stops.length > 1 ? stops[stops.length - 1] : undefined;
    return [...new Set([at ? `${at}, ${d.location}` : '', d.location, pkg.destinationName.split(',')[0]!.trim()].filter(Boolean))].slice(0, 3).join('|');
  };
  useEffect(() => {
    near.forEach((i) => {
      const d = days[i];
      if (!d) return;
      const stops = plan[i]!.stops;
      if (stops.length && !(i in photos)) {
        setPhotos((p) => ({ ...p, [i]: null }));
        getJSON<{ photos: Photo[] }>(`/api/places.php?kind=photos&near=${encodeURIComponent(d.location)}&names=${encodeURIComponent(stops.join('|'))}`)
          .then((r) => setPhotos((p) => ({ ...p, [i]: r?.photos || [] })));
      }
      const keys = [...new Set([foodKey(i, 'lunch'), ...(plan[i]!.last && days.length > 1 ? [] : [foodKey(i, 'dinner')])])];
      keys.forEach((k) => {
        if (k in foods) return;
        setFoods((f) => ({ ...f, [k]: null }));
        getJSON<Food>(`/api/places.php?kind=food&places=${encodeURIComponent(k)}&country=${encodeURIComponent(country)}`, true)
          .then((r) => setFoods((f) => ({ ...f, [k]: r && Array.isArray(r.restaurants) ? r : { place: k.split('|')[0]!, restaurants: [] } })));
      });
    });
  }, [near]); // eslint-disable-line react-hooks/exhaustive-deps

  // restaurant suggestions for every meal, matched to the food choice, none twice in the trip
  const meals = useMemo(() => {
    const used = new Set<string>();
    const veg = VEG_DIETS.includes(food);
    return days.map((_, i) => {
      const pickFor = (meal: 'lunch' | 'dinner') => {
        const f = foods[foodKey(i, meal)];
        if (!f) return { loading: f === null, place: '', list: [] as Eat[] };
        let list = f.restaurants.filter((r) => !used.has(r.name.toLowerCase()));
        if (veg) {
          const v = list.filter(isVeg);
          list = v.length >= 2 ? v : [...v, ...list.filter((r) => !isVeg(r))];
        }
        list = list.slice(0, 3);
        list.forEach((r) => used.add(r.name.toLowerCase()));
        return { loading: false, place: f.place, list };
      };
      return { lunch: pickFor('lunch'), dinner: plan[i]!.last && days.length > 1 ? null : pickFor('dinner') };
    });
  }, [days, foods, food, plan]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- day rail: tap to scroll; the day in view is marked; the bar shows how far through the trip ---------- */
  const refs = useRef<Array<HTMLElement | null>>([]);
  const listRef = useRef<HTMLOListElement | null>(null);
  const railRef = useRef<HTMLDivElement | null>(null);
  const [active, setActive] = useState(0);
  const [progress, setProgress] = useState(0);
  const [shown, setShown] = useState<number[]>([]);
  const pinned = useRef(0);
  useEffect(() => {
    let raf = 0;
    const spy = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const line = Math.max((railRef.current?.getBoundingClientRect().bottom || 180) + 24, window.innerHeight * 0.35);
        const list = listRef.current?.getBoundingClientRect();
        if (list) setProgress(Math.min(1, Math.max(0, (line - list.top) / Math.max(1, list.height))));
        if (Date.now() < pinned.current) return;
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
  // the active tab stays in sight in the rail
  useEffect(() => {
    const rail = railRef.current?.querySelector<HTMLElement>('.ib-tabs');
    const tab = rail?.children[active] as HTMLElement | undefined;
    if (rail && tab) rail.scrollTo({ left: tab.offsetLeft - rail.clientWidth / 2 + tab.offsetWidth / 2, behavior: 'smooth' });
  }, [active]);
  // days near the screen: load their photos and restaurants, and let them rise in
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') { setNear(days.map((_, i) => i)); setShown(days.map((_, i) => i)); return; }
    const load = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      const n = Number((e.target as HTMLElement).dataset.day);
      setNear((a) => (a.includes(n) ? a : [...a, n]));
    }), { rootMargin: '700px 0px' });
    const rise = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      const n = Number((e.target as HTMLElement).dataset.day);
      setShown((a) => (a.includes(n) ? a : [...a, n]));
    }), { rootMargin: '0px 0px -8% 0px' });
    refs.current.forEach((el) => { if (el) { load.observe(el); rise.observe(el); } });
    return () => { load.disconnect(); rise.disconnect(); };
  }, [days.length]);
  const stuckBottom = () => {
    const bar = railRef.current;
    return bar ? (parseFloat(getComputedStyle(bar).top) || 0) + bar.offsetHeight + 12 : 190;
  };
  const go = (i: number) => {
    setActive(i);
    setNear((a) => (a.includes(i) ? a : [...a, i]));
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

  // the route: the nights in each place, in order
  const route = useMemo(() => {
    const r: Array<{ city: string; nights: number; from: number }> = [];
    days.forEach((d, i) => {
      const last = i === days.length - 1;
      const c = (d.location || '').trim();
      if (!c) return;
      const prev = r[r.length - 1];
      if (prev && prev.city.toLowerCase() === c.toLowerCase()) { if (!last) prev.nights++; }
      else if (!last || !r.length) r.push({ city: c, nights: last ? 0 : 1, from: i });
    });
    return r;
  }, [days]);
  const sightCount = plan.reduce((s, p) => s + p.stops.length, 0);
  const actCount = days.reduce((s, d) => s + (d.activities?.length || 0), 0);
  const mealText = [breakfast && 'Breakfast', lunch && 'lunch', dinner && 'dinner'].filter(Boolean).join(', ').replace(/^./, (c) => c.toUpperCase());

  if (!days.length) return null;
  const dayPhoto = (i: number) => days[i]!.image || photos[i]?.[0]?.image || '';

  const renderItem = (i: number, it: Item) => {
    const gone = removed.includes(it.id);
    const mine = !it.included;
    const pickup = it.id === `d${i}-pickup` || it.id === 'add-pickup';
    const drop = it.id === `d${i}-drop` || it.id === 'add-drop';
    return (
      <li key={it.id} className={`ib-item is-${it.kind}${gone ? ' is-gone' : ''}${mine ? ' is-added' : ''}${it.photo ? ' has-photo' : ''}`} data-testid="ib-item">
        {it.photo
          ? <span className="ib-thumb"><img src={it.photo} alt="" loading="lazy" />{(it.kind === 'car' || it.kind === 'transfer' || it.kind === 'hotel') && <em>Sample photo</em>}</span>
          : <span className="ib-ico">{ICON[it.kind]}</span>}
        <div className="ib-what">
          <small>{LABEL[it.kind]}{mine ? ' · added by you' : gone ? ' · removed' : ''}</small>
          <b>{it.title}</b>
          {it.sub && <span>{it.sub}</span>}
          {it.price ? <span className="ib-price">from {formatPrice(it.price)} per person · sample price</span> : null}
          {(pickup || drop) && !gone && (
            <input className="ib-inline" value={pickup ? arrive : leave} onChange={(e) => (pickup ? setArrive : setLeave)(e.target.value)} maxLength={100}
              placeholder={pickup ? 'Your arrival flight or train, and time' : 'Your departure flight or train, and time'} aria-label={pickup ? 'Arrival details' : 'Departure details'} data-testid={pickup ? 'ib-arrive' : 'ib-leave'} />
          )}
        </div>
        <div className="ib-act">
          {it.kind === 'hotel' && it.id.endsWith('-stay') && hotelCats.length > 1 && (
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
  };

  const renderSights = (i: number, items: Item[]) => {
    if (!items.length) return null;
    const ph = photos[i];
    return (
      <div className="ib-sights" data-testid="ib-sights">
        {items.map((it) => {
          const p = ph?.find((x) => x.name.toLowerCase() === it.title.toLowerCase());
          const gone = removed.includes(it.id);
          return (
            <figure key={it.id} className={`ib-sight${gone ? ' is-gone' : ''}${!ph ? ' is-loading' : ''}`} data-testid="ib-sight">
              <div className="ib-sight-img">
                {p ? <img src={p.image} alt={it.title} loading="lazy" /> : <span><Landmark size={22} /></span>}
                <button type="button" onClick={() => toggleRemoved(it.id)} aria-label={gone ? `Add ${it.title} back` : `Skip ${it.title}`} data-testid="ib-sight-skip">
                  {gone ? <RotateCcw size={13} /> : <X size={13} />}
                </button>
                {p?.url && <a className="ib-credit" href={p.url} target="_blank" rel="noopener noreferrer" title={`Photo: ${p.credit || 'Wikipedia'}`}>{(p.credit || 'Wikipedia').replace('Wikimedia Commons', 'Commons')}</a>}
              </div>
              <figcaption>
                <b>{it.title}</b>
                <small>{gone ? 'Skipped · tap ↺ to add back' : p?.desc ? p.desc : 'On today’s plan'}</small>
              </figcaption>
            </figure>
          );
        })}
      </div>
    );
  };

  const renderMeal = (i: number, meal: 'lunch' | 'dinner') => {
    const m = meals[i]?.[meal];
    if (!m) return null;
    const includedAtHotel = meal === 'dinner' ? dinner : lunch;
    const id = `d${i}-${meal}`;
    const chosen = (added[i] || []).find((x) => x.id === id);
    const Meal = meal === 'lunch' ? 'Lunch' : 'Dinner';
    const pickR = (r: Eat | null) => {
      if (!r) { if (chosen) dropAdded(i, id); return; }
      if (chosen?.title.includes(r.name)) { dropAdded(i, id); return; }
      addItem(i, { id, kind: 'meal', slot: meal === 'lunch' ? 'day' : 'evening', title: `${Meal} at ${r.name}${includedAtHotel ? ' (instead of the hotel)' : ''}${food !== 'No preference' ? `, ${food.toLowerCase()}` : ''}`, sub: 'Suggested restaurant · our team confirms the table and the price', included: false, removable: true });
    };
    return (
      <div className={`ib-eat${chosen ? ' has-pick' : ''}`} data-testid="ib-eat">
        <div className="ib-eat-head">
          <span className="ib-ico is-meal"><Utensils size={15} /></span>
          <div>
            <small>{Meal}{includedAtHotel ? ' · included at the hotel' : ' · not in the package'}</small>
            <b>{includedAtHotel ? `Prefer eating out? Places near ${(m.place || days[i]!.location).split(',')[0]}` : `Where to eat near ${(m.place || days[i]!.location).split(',')[0]}`}</b>
          </div>
        </div>
        {m.loading && <div className="ib-eat-list"><span className="ib-skel" /><span className="ib-skel" /><span className="ib-skel" /></div>}
        {!m.loading && m.list.length > 0 && (
          <div className="ib-eat-list">
            {(pet ? [...m.list].sort((a, b) => Number(!!b.pets) - Number(!!a.pets)) : m.list).map((r) => {
              const on = !!chosen?.title.includes(`at ${r.name}`);
              return (
                <button key={r.name} type="button" className={`ib-rest${on ? ' on' : ''}`} onClick={() => pickR(r)} data-testid="ib-eat-add" aria-pressed={on}>
                  <span className="ib-rest-name">{isVeg(r) && <Leaf size={12} className="ib-veg" aria-label="Vegetarian options" />}{r.name}{r.pets && <Dog size={12} className="ib-pet" aria-label="Pets welcome" />}</span>
                  <small>{[r.vegOnly ? 'Pure veg' : '', r.cuisine ? r.cuisine.replace(/[_;]/g, ' ').replace(/\s+/g, ' ') : 'Restaurant', dist(r.km) ? `${dist(r.km)} away` : ''].filter(Boolean).join(' · ')}</small>
                  <em>{on ? <><Check size={12} /> Chosen</> : <><Plus size={12} /> {includedAtHotel ? 'Eat here' : `Add ${meal}`}</>}</em>
                </button>
              );
            })}
          </div>
        )}
        {!m.loading && m.list.length === 0 && !includedAtHotel && (
          <button type="button" className={`ib-rest is-any${chosen ? ' on' : ''}`} onClick={() => (chosen ? dropAdded(i, id) : addItem(i, { id, kind: 'meal', slot: meal === 'lunch' ? 'day' : 'evening', title: `${Meal}${food !== 'No preference' ? ` (${food.toLowerCase()})` : ''}`, sub: 'Our team picks a good place and confirms the price', included: false, removable: true }))} data-testid="ib-add-meal">
            <span className="ib-rest-name">{chosen ? `${Meal} added` : `Add ${meal}: our team picks the place`}</span>
            <em>{chosen ? <><Check size={12} /> Added</> : <><Plus size={12} /> Add</>}</em>
          </button>
        )}
        {!m.loading && m.list.length > 0 && <p className="ib-src">Nearby suggestions from OpenStreetMap{VEG_DIETS.includes(food) ? `, vegetarian first for your ${food.toLowerCase()} choice` : ''}. Our team confirms the table.</p>}
      </div>
    );
  };

  return (
    <div className="ib" data-testid="trip-builder">
      {/* the trip at a glance */}
      <section className="ib-glance" data-testid="ib-glance">
        <div className="ib-route" aria-label="Route">
          <span className="ib-route-ico"><Route size={16} /></span>
          {route.map((r, k) => (
            <React.Fragment key={`${r.city}-${k}`}>
              {k > 0 && <span className="ib-route-line" aria-hidden />}
              <button type="button" className="ib-route-stop" onClick={() => go(r.from)}>
                <b>{r.city}</b><small>{r.nights ? `${r.nights} night${r.nights > 1 ? 's' : ''}` : 'Last day'}</small>
              </button>
            </React.Fragment>
          ))}
        </div>
        <ul className="ib-stats">
          <li><b>{days.length}</b><span>days</span></li>
          {sightCount > 0 && <li><b>{sightCount}</b><span>places to see</span></li>}
          {actCount > 0 && <li><b>{actCount}</b><span>activities</span></li>}
          <li><b>{transfers ? <Check size={18} /> : '—'}</b><span>{transfers ? 'private transfers' : 'cabs on request'}</span></li>
          <li><b>{mealText ? <Utensils size={17} /> : '—'}</b><span>{mealText ? `${mealText} included` : 'meals on request'}</span></li>
        </ul>
        <div className="ib-foodpick">
          <span><Utensils size={14} /> Your food</span>
          <div className="ib-seg">{FOODS.map((x) => <button key={x} type="button" className={food === x ? 'on' : ''} onClick={() => setFood(x)} data-testid="ib-food">{x}</button>)}</div>
        </div>
      </section>

      {/* the day rail */}
      <div className="ib-days" ref={railRef}>
        <nav className="ib-tabs" aria-label="Days">
          {days.map((d, i) => {
            const ph = dayPhoto(i);
            return (
              <button key={d.dayNumber} type="button" className={`${active === i ? 'on' : ''}${i < active ? ' done' : ''}`} onClick={() => go(i)} data-testid="ib-day-tab" aria-current={active === i ? 'step' : undefined}>
                <span className="ib-tab-img" style={ph ? { backgroundImage: `url("${ph}")` } : undefined}>{!ph && <MapPin size={14} />}</span>
                <span className="ib-tab-txt"><b>Day {d.dayNumber}</b><small>{travelDate ? dayLabel(addDays(travelDate, i)) : d.location}</small></span>
              </button>
            );
          })}
        </nav>
        <span className="ib-bar" aria-hidden><i style={{ transform: `scaleX(${progress})` }} /></span>
      </div>

      <ol className="ib-list" ref={listRef} style={{ ['--ib-fill' as string]: progress } as React.CSSProperties}>
        {days.map((d, i) => {
          const items = [...base[i]!, ...(added[i] || [])];
          const p = plan[i]!;
          const ph = dayPhoto(i);
          const bySlot = (s: Slot) => items.filter((it) => it.slot === s && it.kind !== 'sight');
          const sights = items.filter((it) => it.kind === 'sight');
          const showLunch = !(p.last && days.length > 1) || !lunch;
          const chips = [
            sights.length ? `${sights.length} place${sights.length > 1 ? 's' : ''}` : '',
            items.some((it) => it.kind === 'activity') ? `${items.filter((it) => it.kind === 'activity').length} activit${items.filter((it) => it.kind === 'activity').length > 1 ? 'ies' : 'y'}` : '',
            items.some((it) => it.kind === 'car' || it.kind === 'transfer') ? 'Cab' : '',
            [i > 0 && breakfast ? 'B' : '', lunch ? 'L' : '', !p.last && dinner ? 'D' : ''].filter(Boolean).join(' · ')
          ].filter(Boolean);
          return (
            <li key={d.dayNumber} className={`ib-day${shown.includes(i) ? ' in' : ''}${active === i ? ' is-on' : ''}${i < active ? ' is-done' : ''}`} data-day={i} ref={(el) => { refs.current[i] = el; }} data-testid="ib-day">
              <span className="ib-node" aria-hidden>{d.dayNumber}</span>
              <article className="ib-card">
                <header className="ib-head">
                  <div className="ib-head-img">
                    {ph ? <img src={ph} alt={d.location} loading="lazy" /> : <span><MapPin size={22} /></span>}
                  </div>
                  <div className="ib-head-txt">
                    <small className="ib-kicker">Day {d.dayNumber}{travelDate ? ` · ${dayLabel(addDays(travelDate, i))}` : ''}</small>
                    <h3>{d.title}</h3>
                    <p className="ib-loc"><MapPin size={13} /> {d.location}</p>
                    {chips.length > 0 && <div className="ib-chips">{chips.map((c) => <span key={c}>{c}</span>)}</div>}
                  </div>
                </header>
                {p.story && <p className="ib-desc">{p.story}</p>}

                <div className="ib-slots">
                  {SLOTS.map((s) => {
                    const list = bySlot(s.key);
                    const note = p.notes[s.key];
                    const lunchHere = s.key === 'day' && showLunch;
                    const dinnerHere = s.key === 'evening' && !!meals[i]?.dinner;
                    const sightHere = s.key === 'day' && sights.length > 0;
                    if (!list.length && !note && !lunchHere && !dinnerHere && !sightHere) return null;
                    return (
                      <section key={s.key} className={`ib-slot is-${s.key}`}>
                        <h4>{s.icon} {s.name}</h4>
                        {note && <p className="ib-note">{note}</p>}
                        {sightHere && renderSights(i, sights)}
                        {list.length > 0 && <ul className="ib-items">{list.map((it) => renderItem(i, it))}</ul>}
                        {lunchHere && renderMeal(i, 'lunch')}
                        {dinnerHere && renderMeal(i, 'dinner')}
                      </section>
                    );
                  })}
                </div>

                <div className="ib-adds">
                  <button type="button" className={picker === i ? 'on' : ''} onClick={() => setPicker(picker === i ? null : i)} data-testid="ib-add-activity" aria-expanded={picker === i}><Camera size={14} /> Add an activity</button>
                  {!transfers && i === 0 && <button type="button" className={isAdded(i, 'add-pickup') ? 'on' : ''} onClick={() => (isAdded(i, 'add-pickup') ? dropAdded(i, 'add-pickup') : addItem(i, { id: 'add-pickup', kind: 'transfer', slot: 'morning', title: 'Arrival pick-up to the hotel', sub: `${vehicle} · price confirmed by our team`, included: false, removable: true, photo: CAR_PHOTO }))}><Car size={14} /> {isAdded(i, 'add-pickup') ? 'Pick-up added' : 'Add airport pick-up'}</button>}
                  {!transfers && p.last && days.length > 1 && <button type="button" className={isAdded(i, 'add-drop') ? 'on' : ''} onClick={() => (isAdded(i, 'add-drop') ? dropAdded(i, 'add-drop') : addItem(i, { id: 'add-drop', kind: 'transfer', slot: 'night', title: 'Drop to the airport or station', sub: `${vehicle} · price confirmed by our team`, included: false, removable: true, photo: CAR_PHOTO }))}><Car size={14} /> {isAdded(i, 'add-drop') ? 'Drop added' : 'Add airport drop'}</button>}
                  {i > 0 && !p.last && !sightCar && <button type="button" className={isAdded(i, `d${i}-addcar`) ? 'on' : ''} onClick={() => (isAdded(i, `d${i}-addcar`) ? dropAdded(i, `d${i}-addcar`) : addItem(i, { id: `d${i}-addcar`, kind: 'car', slot: 'morning', title: `Cab for the day in ${d.location}`, sub: `${vehicle} · 8 hours with a driver · price confirmed by our team`, included: false, removable: true, photo: CAR_PHOTO }))} data-testid="ib-add-cab"><Car size={14} /> {isAdded(i, `d${i}-addcar`) ? 'Cab added' : 'Add a cab for the day'}</button>}
                </div>
                {picker === i && (
                  <div className="ib-picker" data-testid="ib-picker">
                    {choices(i).length === 0 && <p className="ib-muted">Tell us what you would like to do this day in the notes; our team will find it.</p>}
                    {choices(i).map((a) => {
                      const id = `d${i}-act-${a.id}`;
                      const on = isAdded(i, id);
                      return (
                        <button key={a.id} type="button" className={`ib-pick${on ? ' on' : ''}`} onClick={() => { if (on) dropAdded(i, id); else { addItem(i, { id, kind: 'activity', slot: 'day', title: `${a.title} (${a.city})`, sub: a.duration, included: false, removable: true, price: a.from, photo: img(a.image, 320) }); setPicker(null); } }}>
                          <img src={img(a.image, 240)} alt="" loading="lazy" />
                          <span><b>{a.title}</b><small>{a.city} · {a.duration} · from {formatPrice(a.from)} pp</small></span>
                          <em>{on ? <><Check size={13} /> Added</> : <><Plus size={13} /> Add</>}</em>
                        </button>
                      );
                    })}
                  </div>
                )}
                {!p.last && (
                  <button type="button" className="ib-next" onClick={() => go(i + 1)} data-testid="ib-next">
                    <span>Next · Day {days[i + 1]!.dayNumber}</span><b>{days[i + 1]!.title}</b><ArrowRight size={16} />
                  </button>
                )}
              </article>
            </li>
          );
        })}
      </ol>

      <section className="ib-prefs" data-testid="ib-prefs">
        <h3><Coffee size={17} /> A few more details</h3>
        <div className="ib-pref-grid">
          <label><span>Food allergies</span><input className="form-control" value={allergy} onChange={(e) => setAllergy(e.target.value)} placeholder="e.g. peanuts, gluten" maxLength={120} /></label>
          <label><span>Occasion</span>
            <select className="form-control" value={occasion} onChange={(e) => setOccasion(e.target.value)}>
              <option value="">None</option>{['Honeymoon', 'Anniversary', 'Birthday', 'Family reunion', 'Babymoon'].map((o) => <option key={o}>{o}</option>)}
            </select>
          </label>
          {!(transfers || isAdded(0, 'add-pickup')) && <label><span>Arrival</span><input className="form-control" value={arrive} onChange={(e) => setArrive(e.target.value)} placeholder="Flight or train number and time" maxLength={100} /></label>}
          {!(transfers || isAdded(days.length - 1, 'add-drop')) && <label><span>Departure</span><input className="form-control" value={leave} onChange={(e) => setLeave(e.target.value)} placeholder="Flight or train number and time" maxLength={100} /></label>}
        </div>
        {tester && <div className="ib-car-pick">
          <span className="ib-pref-label">Your vehicle for transfers and drives</span>
          <TransferPick value={car} onChange={setCar} pax={pax} city={days[0]?.location || pkg.destinationName} date={travelDate} pet={pet} testid="ib-car" />
        </div>}
        {pets && <label className={`pet-toggle${pet ? ' on' : ''}`}>
          <input type="checkbox" checked={pet} onChange={(e) => setPet(e.target.checked)} data-testid="ib-pet" />
          <span><b>Travelling with a pet</b><small>We choose pet-friendly hotels and cars, and mark restaurants where pets are welcome (<Dog size={11} />, from OpenStreetMap). Our team confirms each one.</small></span>
        </label>}
        <p className="ib-muted"><ChevronRight size={13} /> Your changes go to our team with your request: they confirm the hotels, cabs, restaurants and activities and the final price before you pay.</p>
      </section>
    </div>
  );
};

export default TripBuilder;
