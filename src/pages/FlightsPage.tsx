import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PageLoader } from '../components/common/PageLoader';
import { MapPin, Users, ArrowLeftRight, Briefcase, CalendarPlus, CheckCircle2, ChevronDown, Clock, Dog, Lock, Luggage, Plane, Printer, Search, Share2, SlidersHorizontal, Sparkles, XCircle } from 'lucide-react';
import { submitLead, validateLead } from '../services/leads';
import { PageHero } from '../components/site/PageHero';
import { navigate, usePageTitle } from '../router';
import { BookingProgress, IndicativeNote, PayLaterNote, StatusChips } from '../components/booking/PayPending';
import { stayApi, CabApiError as ApiError, type Fields } from '../services/cabApi';
import { loadPayScript, money } from './WorldHotels';
import { PageAssistant } from '../components/common/PageAssistant';
import { flightPage } from '../services/flightTalk';
import { flightOptions, type FlightOptions } from '../services/flights';
import '../styles/flights.css';
import { recordRecent, shortDay } from '../services/recent';
import { usePets } from '../services/tester';
import { PROMO } from '../data/promo';
import { InnerSearch, InnerAddon } from '../components/explore/InnerSearch';
import { SPECIAL, SpecialFareCheck, SpecialFareRow, specialFrom, type SpecialKind } from '../components/flights/SpecialFare';
import { Counter, Field, PlaceField, RangeField, airportOptions, type DayPrices } from '../components/explore/SuperSearch';

/**
 * Flights (Nuitee, through TripGalileo_Platform /stay-api/flights): search any route in the world, pick a
 * flight and a fare, fill in the travellers, pay in Nuitee's secure payment box, and the ticket is booked.
 * Fares, the hold and the booking are all decided on the server; this page only shows them.
 * While the key is a sandbox key, testers (Developer Portal access) get test bookings; when the owner opens
 * the sandbox to everyone (server NUITEE_SANDBOX_PUBLIC), visitors see the fares as a guide (`indicative`)
 * and submit requests whose price our team confirms before any payment.
 */

interface Airport { code: string; name: string; city: string; country: string }
interface Segment { dir: string; airline: string; code: string; logo: string; number: string; from: string; fromName: string; to: string; toName: string; dep: string; arr: string; minutes: number }
interface Leg { dir: 'OUTBOUND' | 'INBOUND'; from: string; to: string; dep: string; arr: string; minutes: number; stops: number; via: string[]; dayChange: number; segments: Segment[] }
interface Fare { offerId: string; total: number; currency: string; family: string; refundable: boolean; changeable: boolean; checkedBag: string; cabinBag: string; seatsLeft: number; terms: string[] }
interface Flight { key: string; legs: Leg[]; minutes: number; airlines: string[]; fares: Fare[] }
interface Trip { from: string; to: string; date: string; ret: string; adults: number; children: number; infants: number; cabin: string }
interface Checked { fare: Fare; legs: Leg[]; passengers: { adults: number; children: number; infants: number }; needs: { document: string; nationality: boolean }; priceChanged: boolean }
interface Booking {
  ref: string; status: string; statusText: string; sandbox: boolean; indicative?: boolean; from: string; to: string; roundTrip: boolean; departAt: string; returnAt: string | null; airline: string; cabin: string;
  legs: Leg[]; family: string; checkedBag: string; cabinBag: string; terms: string[]; adults: number; children: number; infants: number; travellers: string; total: number; currency: string;
  refundable: boolean; changeable: boolean; contact: string; requests?: string | null; pnr: string; refund: { amount: number; fee: number } | null; canCancel: boolean;
  /** a submitted request (no ticket, not paid) the traveller can still withdraw */
  canWithdraw?: boolean; payment?: { state: string; text: string; paid: number }; submittedAt?: string;
}
interface Started { token: string; booking: Booking; priceChanged: boolean; payment: { secretKey: string; publicKey: string; returnUrl: string } | null }

const CABINS: [string, string][] = [['ECONOMY', 'Economy'], ['PREMIUM_ECONOMY', 'Premium economy'], ['BUSINESS', 'Business'], ['FIRST', 'First']];
const PHONE_CODES = ['91', '971', '966', '974', '968', '965', '973', '1', '44', '61', '64', '65', '60', '66', '62', '63', '81', '82', '86', '852', '49', '33', '39', '34', '31', '41', '27', '254', '977', '880', '94', '960', '92'];
// countries, for nationality and passport: names in English from the browser
const COUNTRY_CODES = 'IN AE SA QA OM KW BH US GB CA AU NZ SG MY TH ID PH JP KR CN HK TW VN LK NP BD BT MV PK AF IR IQ JO LB IL TR EG MA TN KE TZ UG ZA NG GH ET MU SC DE FR IT ES PT NL BE CH AT IE DK SE NO FI PL CZ HU GR RO BG HR RS RU UA KZ UZ AZ GE AM MX BR AR CL CO PE'.split(' ');
const countryName = (() => {
  let dn: Intl.DisplayNames | null = null;
  try { dn = new Intl.DisplayNames(['en'], { type: 'region' }); } catch { /* old browser */ }
  return (c: string) => (dn ? dn.of(c) || c : c);
})();
const COUNTRIES = COUNTRY_CODES.map((c) => [c, countryName(c)] as const).sort((a, b) => (a[0] === 'IN' ? -1 : b[0] === 'IN' ? 1 : a[1].localeCompare(b[1])));

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const inDays = (n: number) => ymd(new Date(Date.now() + n * 86400_000));
const hm = (iso: string) => iso.slice(11, 16);
const dayOf = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
const dur = (m: number) => (m > 0 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : '');
const stopsText = (l: Leg) => (l.stops === 0 ? 'Non-stop' : `${l.stops} stop${l.stops > 1 ? 's' : ''}${l.via.length ? ` via ${l.via.join(', ')}` : ''}`);
const cabinName = (c: string) => CABINS.find(([k]) => k === c)?.[1] || 'Economy';
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const paxText = (p: { adults: number; children: number; infants: number }) =>
  [plural(p.adults, 'adult'), p.children ? plural(p.children, 'child', 'children') : '', p.infants ? plural(p.infants, 'infant') : ''].filter(Boolean).join(', ');
const FieldError: React.FC<{ f: Fields; k: string }> = ({ f, k }) => (f[k] ? <div className="cab-field-error">{f[k]}</div> : null);


/** an airport for the search bar: the city, then its code and name */
const apVal = (a: Airport | null) => (a ? { name: a.city || a.name || a.code, sub: a.code ? `${a.code}${a.name ? `, ${a.name}` : ''}` : a.name } : { name: '', sub: '' });

/** "From" / "To": type a city or airport, pick from Nuitee's airport list */
/** one direction of a flight, as a line: 06:00 BLR ——— 2h 50m, non-stop ——— 08:50 DEL */
const LegLine: React.FC<{ l: Leg }> = ({ l }) => (
  <div className="fl-leg">
    <div className="fl-time"><b>{hm(l.dep)}</b><span>{l.from}</span></div>
    <div className="fl-mid"><small>{dur(l.minutes)}</small><i /><small className={l.stops ? 'is-stop' : ''}>{stopsText(l)}</small></div>
    <div className="fl-time"><b>{hm(l.arr)}{l.dayChange > 0 && <sup>+{l.dayChange}</sup>}</b><span>{l.to}</span></div>
  </div>
);

const Carrier: React.FC<{ f: { legs: Leg[]; airlines: string[] } }> = ({ f }) => {
  const s = f.legs[0]?.segments[0];
  return (
    <div className="fl-carrier">
      {s?.logo ? <img src={s.logo} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <Plane size={22} />}
      <div><b>{f.airlines.join(' + ')}</b><small>{[...new Set(f.legs.flatMap((l) => l.segments.map((x) => x.number)))].join(', ')}</small></div>
    </div>
  );
};

const FareFacts: React.FC<{ f: Fare }> = ({ f }) => (
  <ul className="fl-facts">
    <li><Briefcase size={14} /> Cabin bag {f.cabinBag || 'not stated'}</li>
    <li className={f.checkedBag ? '' : 'is-no'}><Luggage size={14} /> {f.checkedBag ? `Check-in bag ${f.checkedBag}` : 'No check-in bag'}</li>
    <li className={f.refundable ? 'is-ok' : 'is-no'}>{f.refundable ? <CheckCircle2 size={14} /> : <XCircle size={14} />} {f.refundable ? 'Refundable (fee may apply)' : 'Non-refundable'}</li>
    {f.changeable && <li><ArrowLeftRight size={14} /> Changes allowed</li>}
  </ul>
);

/** every flight of a booking, segment by segment */
const Itinerary: React.FC<{ legs: Leg[] }> = ({ legs }) => (
  <div className="fl-itin">
    {legs.map((l) => (
      <div key={l.dir} className="fl-itin-leg">
        <h4>{l.dir === 'INBOUND' ? 'Return' : 'Departure'} · {dayOf(l.dep)} · {dur(l.minutes)}</h4>
        {l.segments.map((s, i) => (
          <React.Fragment key={`${s.number}-${i}`}>
            {i > 0 && <div className="fl-layover"><Clock size={13} /> Change planes in {s.from} · {dur(Math.round((Date.parse(s.dep) - Date.parse(l.segments[i - 1]!.arr)) / 60000))} layover</div>}
            <div className="fl-seg">
              {s.logo ? <img src={s.logo} alt="" referrerPolicy="no-referrer" /> : <Plane size={18} />}
              <div>
                <b>{hm(s.dep)} {s.from} → {hm(s.arr)} {s.to}</b>
                <small>{s.airline} · {s.number} · {dur(s.minutes)}</small>
                {(s.fromName || s.toName) && <small>{s.fromName}{s.fromName && s.toName ? ' → ' : ''}{s.toName}</small>}
              </div>
            </div>
          </React.Fragment>
        ))}
      </div>
    ))}
  </div>
);

/* ---- results: filters and sorting, all on the fares the search returned (nothing invented) ---- */
type Slot = 'early' | 'morning' | 'afternoon' | 'evening';
const SLOTS: Array<[Slot, string, string]> = [['early', 'Early', 'before 6am'], ['morning', 'Morning', '6am–12pm'], ['afternoon', 'Afternoon', '12–6pm'], ['evening', 'Evening', 'after 6pm']];
const slotOf = (iso: string): Slot => { const h = Number(iso.slice(11, 13)); return h < 6 ? 'early' : h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening'; };
interface Filt { stops: 'any' | '0' | '1'; dep: Slot[]; arr: Slot[]; airlines: string[]; maxPrice: number; maxDur: number; refundable: boolean; bag: boolean }
const NO_FILT: Filt = { stops: 'any', dep: [], arr: [], airlines: [], maxPrice: 0, maxDur: 0, refundable: false, bag: false };
type SortBy = 'best' | 'price' | 'duration' | 'depart';

/**
 * "Smart filter": a preference typed in plain words ("non stop morning flight with bag under 6000 on IndiGo")
 * turned into the filters below. Only what is understood is applied, and it is shown back as chips.
 */
function smartFilter(text: string, airlines: string[], base: Filt): { filt: Filt; understood: string[] } {
  const t = text.toLowerCase();
  const f: Filt = { ...base, dep: [...base.dep], airlines: [...base.airlines] };
  const got: string[] = [];
  if (/non.?stop|direct|no stops?/.test(t)) { f.stops = '0'; got.push('Non-stop'); }
  else if (/(1|one|single) stop|max(imum)? (1|one) stop/.test(t)) { f.stops = '1'; got.push('Up to 1 stop'); }
  if (/refund/.test(t)) { f.refundable = true; got.push('Refundable'); }
  if (/bag|baggage|luggage|check.?in/.test(t)) { f.bag = true; got.push('Check-in bag'); }
  const slots: Array<[RegExp, Slot, string]> = [[/early|before 6|red.?eye/, 'early', 'Early departure'], [/morning/, 'morning', 'Morning departure'], [/afternoon|noon/, 'afternoon', 'Afternoon departure'], [/evening|night|late/, 'evening', 'Evening departure']];
  slots.forEach(([re, k, l]) => { if (re.test(t) && !f.dep.includes(k)) { f.dep.push(k); got.push(l); } });
  const m = t.match(/(?:under|below|less than|cheaper than|max(?:imum)?|up ?to|within|budget|<)\s*(?:rs\.?|inr|₹)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k)?/);
  if (m) { const v = Math.round(Number(m[1]!.replace(/,/g, '')) * (m[2] ? 1000 : 1)); if (v > 0) { f.maxPrice = v; got.push(`Up to ${v.toLocaleString('en-IN')}`); } }
  airlines.forEach((a) => { const name = a.toLowerCase(); const short = name.split(/\s+/)[0]!; if ((t.includes(name) || (short.length > 3 && new RegExp(`\\b${short.replace(/[^a-z0-9]/g, '')}\\b`).test(t))) && !f.airlines.includes(a)) { f.airlines.push(a); got.push(a); } });
  return { filt: f, understood: got };
}
const totalMin = (f: Flight) => f.minutes || f.legs.reduce((n, l) => n + l.minutes, 0);
const fareList = (f: Flight, q: Filt) => [...f.fares].sort((a, b) => a.total - b.total).filter((x) => (!q.refundable || x.refundable) && (!q.bag || !!x.checkedBag));
/** does a flight pass every filter (except `skip`, used to count what each choice would show) */
function passes(f: Flight, q: Filt, skip?: keyof Filt): boolean {
  const fares = fareList(f, q);
  if (!fares.length) return false;
  const out = f.legs[0]!;
  if (skip !== 'stops' && q.stops !== 'any' && !f.legs.every((l) => l.stops <= Number(q.stops))) return false;
  if (skip !== 'dep' && q.dep.length && !q.dep.includes(slotOf(out.dep))) return false;
  if (skip !== 'arr' && q.arr.length && !q.arr.includes(slotOf(out.arr))) return false;
  if (skip !== 'airlines' && q.airlines.length && !f.airlines.some((a) => q.airlines.includes(a))) return false;
  if (skip !== 'maxPrice' && q.maxPrice && fares[0]!.total > q.maxPrice) return false;
  if (skip !== 'maxDur' && q.maxDur && totalMin(f) > q.maxDur * 60) return false;
  return true;
}
const filterCount = (q: Filt) => (q.stops !== 'any' ? 1 : 0) + q.dep.length + q.arr.length + q.airlines.length + (q.maxPrice ? 1 : 0) + (q.maxDur ? 1 : 0) + (q.refundable ? 1 : 0) + (q.bag ? 1 : 0);
const shiftDay = (d: string, n: number) => ymd(new Date(Date.parse(`${d}T12:00:00`) + n * 86400_000));

interface Pax { first_name: string; last_name: string; gender: string; birthday: string; nationality: string; doc_number: string; doc_expiry: string; doc_country: string }
const emptyPax = (): Pax => ({ first_name: '', last_name: '', gender: '', birthday: '', nationality: 'IN', doc_number: '', doc_expiry: '', doc_country: 'IN' });

const FlightBooker: React.FC<{ opts: FlightOptions }> = ({ opts }) => {
  const q0 = new URLSearchParams(window.location.search);
  // "Add a stay" ticked on the home search: kept from the first address
  const [stayAdd] = useState(() => (q0.get('stay') === '1' ? (q0.get('stayCity') || q0.get('toName') || '').slice(0, 60) : ''));
  const code = (k: string, d: string) => (/^[A-Za-z]{3}$/.test(q0.get(k) || '') ? (q0.get(k) as string).toUpperCase() : d);
  const [from, setFrom] = useState<Airport | null>({ code: code('from', 'BLR'), name: '', city: q0.get('fromName') || '', country: '' });
  const [to, setTo] = useState<Airport | null>({ code: code('to', 'DEL'), name: '', city: q0.get('toName') || '', country: '' });
  const [date, setDate] = useState(/^\d{4}-\d{2}-\d{2}$/.test(q0.get('date') || '') ? (q0.get('date') as string) : inDays(14));
  const [ret, setRet] = useState(/^\d{4}-\d{2}-\d{2}$/.test(q0.get('ret') || '') ? (q0.get('ret') as string) : '');
  const [round, setRound] = useState(!!ret);
  const [pax, setPax] = useState({ adults: Math.max(1, Number(q0.get('a')) || 1), children: Number(q0.get('c')) || 0, infants: Number(q0.get('i')) || 0 });
  const [cabin, setCabin] = useState(CABINS.some(([k]) => k === q0.get('cabin')) ? (q0.get('cabin') as string) : 'ECONOMY');

  // student, armed forces... : our team checks these with the airline; never sent to the fare search or the booking
  const [special, setSpecial] = useState<SpecialKind | ''>(() => specialFrom(q0.get('sf')));
  const chooseSpecial = (v: SpecialKind | '') => {
    setSpecial(v);
    const u = new URLSearchParams(window.location.search);
    if (v) u.set('sf', v); else u.delete('sf');
    window.history.replaceState(null, '', `/flights${String(u) ? `?${u}` : ''}`);
  };

  const [results, setResults] = useState<{ flights: Flight[]; trip: Trip } | null>(null);
  const [sort, setSort] = useState<SortBy>('best');
  const [filt, setFilt] = useState<Filt>(NO_FILT);
  // the search bar (the home page's): the travellers box, and "Add a stay" under it
  const [paxOpen, setPaxOpen] = useState(false);
  const [stayOn, setStayOn] = useState(() => q0.get('stay') === '1');
  const [showFilters, setShowFilters] = useState(false);
  const [detailsKey, setDetailsKey] = useState('');
  // the lowest fare on the days around the search (real searches on the server; null = no flight that day)
  const [days, setDays] = useState<Record<string, number | null>>({});
  // the visitor went to another page while a search ran: its answer must not touch the address any more
  const left = useRef(false);
  useEffect(() => { left.current = false; return () => { left.current = true; }; }, []);
  const searchNo = useRef(0), daysWait = useRef(false);
  const [smart, setSmart] = useState('');
  const [smartGot, setSmartGot] = useState<string[] | null>(null);
  const [airQ, setAirQ] = useState('');
  const [allAir, setAllAir] = useState(false);
  // the phone's filter panel covers the screen: nothing floats over it meanwhile
  useEffect(() => { document.documentElement.classList.toggle('fl-filters-open', showFilters); return () => document.documentElement.classList.remove('fl-filters-open'); }, [showFilters]);
  const [openKey, setOpenKey] = useState('');
  const [checked, setChecked] = useState<Checked | null>(null);
  const [people, setPeople] = useState<Pax[]>([]);
  const [contact, setContact] = useState({ first_name: '', last_name: '', email: '', phone_code: '91', mobile: '' });
  const [agree, setAgree] = useState(false);
  // travelling with a pet: a request our team makes to the airline (approval and fee are the airline's)
  const [pet, setPet] = useState({ where: '', details: '' });
  const pets = usePets();
  useEffect(() => { if (new URLSearchParams(window.location.search).get('pet') === '1') setPet((p) => ({ ...p, where: p.where || 'cabin' })); }, []);
  const [passport, setPassport] = useState(false);
  const [started, setStarted] = useState<Started | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [fields, setFields] = useState<Fields>({});
  const top = useRef<HTMLDivElement>(null);
  const scrollUp = () => setTimeout(() => top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30);
  const fail = (err: unknown) => {
    setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    if (err instanceof ApiError) setFields(err.fields);
  };

  const find = async (e?: React.FormEvent, over?: { date: string; ret: string }) => {
    e?.preventDefault();
    const day = over?.date ?? date;
    const back = over ? over.ret : round ? ret : '';
    setBusy('search');
    setError('');
    setFields({});
    setChecked(null);
    setOpenKey('');
    try {
      const r = await stayApi<{ flights: Flight[]; trip: Trip }>('/flights/search', { from: from?.code || '', to: to?.code || '', date: day, return_date: back, ...pax, cabin });
      if (left.current) return;
      setResults(r);
      setFilt(NO_FILT);
      setSmart('');
      setSmartGot(null);
      setDays({});
      const no = ++searchNo.current;
      daysWait.current = r.flights.length > 0;
      if (r.flights.length) {
        stayApi<{ days: Array<{ date: string; price: number | null }> }>('/flights/days', { from: r.trip.from, to: r.trip.to, date: r.trip.date, return_date: r.trip.ret, ...pax, cabin })
          .then((x) => { if (no === searchNo.current) setDays(Object.fromEntries(x.days.map((d) => [d.date, d.price]))); })
          .catch(() => undefined)
          .finally(() => { if (no === searchNo.current) daysWait.current = false; });
      }
      const u = new URLSearchParams({ from: r.trip.from, to: r.trip.to, date: r.trip.date, ...(r.trip.ret ? { ret: r.trip.ret } : {}), a: String(pax.adults), c: String(pax.children), i: String(pax.infants), cabin });
      if (from?.city) u.set('fromName', from.city);
      if (to?.city) u.set('toName', to.city);
      const sf = specialFrom(new URLSearchParams(window.location.search).get('sf'));
      if (sf) u.set('sf', sf);
      const people = pax.adults + pax.children + pax.infants;
      recordRecent({ key: `flights:${r.trip.from}:${r.trip.to}:${r.trip.date}:${r.trip.ret || ''}`, kind: 'flight-search', title: `${from?.city || r.trip.from} → ${to?.city || r.trip.to}`, sub: `${shortDay(r.trip.date)}${r.trip.ret ? ` – ${shortDay(r.trip.ret)}` : ' · one way'} · ${people} traveller${people === 1 ? '' : 's'}`, to: `/flights?${u}` });
      window.history.replaceState(null, '', `/flights?${u}`);
    } catch (err) {
      fail(err);
    } finally {
      setBusy('');
    }
  };
  // a search sent from the home page runs at once
  useEffect(() => { if (q0.get('from') && q0.get('to')) void find(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = async (fare: Fare) => {
    setBusy(fare.offerId);
    setError('');
    setFields({});
    try {
      const c = await stayApi<Checked>('/flights/check', { offer_id: fare.offerId });
      setChecked(c);
      const n = c.passengers.adults + c.passengers.children + c.passengers.infants;
      setPeople((old) => Array.from({ length: n }, (_, i) => old[i] || emptyPax()));
      setPassport(c.needs.document === 'required');
      setAgree(false);
      scrollUp();
    } catch (err) {
      fail(err);
    } finally {
      setBusy('');
    }
  };

  const hold = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checked) return;
    setBusy('hold');
    setError('');
    setFields({});
    try {
      const c = { ...contact, first_name: contact.first_name || people[0]?.first_name || '', last_name: contact.last_name || people[0]?.last_name || '' };
      const r = await stayApi<Started>('/flights/book', {
        offer_id: checked.fare.offerId, cabin, agree, ...(pet.where ? { pet: pet.where, pet_details: pet.details } : {}),
        passengers: people.map((p) => (passport ? p : { ...p, doc_number: '', doc_expiry: '', doc_country: '' })),
        contact: c
      });
      // no payment gateway yet: the booking is submitted (payment pending); its own page shows where it stands
      if (!r.payment) return navigate(`/flights/booking?t=${encodeURIComponent(r.token)}`);
      setStarted(r);
      scrollUp();
    } catch (err) {
      fail(err);
    } finally {
      setBusy('');
    }
  };

  // Nuitee's payment box, shown once the fare is held
  useEffect(() => {
    if (!started?.payment) return;
    const pay = started.payment;
    let gone = false;
    loadPayScript()
      .then(() => {
        if (gone || !window.LiteAPIPayment) return;
        const box = document.getElementById('fl-pay');
        if (box) box.innerHTML = '';
        new window.LiteAPIPayment({
          publicKey: pay.publicKey,
          secretKey: pay.secretKey,
          returnUrl: pay.returnUrl,
          targetElement: '#fl-pay',
          appearance: { theme: 'flat' },
          options: { business: { name: 'TripGalileo' } }
        }).handlePayment();
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'The payment box could not load.'));
    return () => { gone = true; };
  }, [started]);

  const all = results?.flights || [];
  const priceOf = (f: Flight) => fareList(f, filt)[0]?.total ?? Infinity;
  const passing = useMemo(() => all.filter((f) => passes(f, filt)), [all, filt]);
  const ranked = useMemo(() => {
    // best: price and journey time, each scaled between the cheapest/fastest and the dearest/slowest shown, plus a little per stop
    const ps = passing.map(priceOf), ds = passing.map(totalMin);
    const minP = Math.min(...ps), spanP = Math.max(...ps) - minP || 1;
    const minD = Math.min(...ds), spanD = Math.max(...ds) - minD || 1;
    const by: Record<SortBy, (f: Flight) => number> = {
      best: (f) => (priceOf(f) - minP) / spanP + 0.7 * ((totalMin(f) - minD) / spanD) + 0.05 * f.legs.reduce((n, l) => n + l.stops, 0),
      price: priceOf, duration: totalMin, depart: (f) => Date.parse(f.legs[0]!.dep)
    };
    const sorted = (k: SortBy) => [...passing].sort((a, b) => by[k](a) - by[k](b));
    return { best: sorted('best'), price: sorted('price'), duration: sorted('duration'), depart: sorted('depart') };
  }, [passing]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = ranked[sort];
  // the choices in the filter panel, each with what it would show (count and lowest fare)
  const facets = useMemo(() => {
    const cheapest = (list: Flight[]) => (list.length ? Math.min(...list.map((f) => fareList(f, filt)[0]?.total ?? Infinity)) : 0);
    const by = <K extends keyof Filt>(k: K, test: (f: Flight) => boolean) => { const list = all.filter((f) => passes(f, filt, k) && test(f)); return { n: list.length, from: cheapest(list) }; };
    const prices = all.map((f) => fareList(f, { ...NO_FILT, refundable: filt.refundable, bag: filt.bag })[0]?.total).filter((x): x is number => !!x);
    const durs = all.map(totalMin);
    return {
      stops: { '0': by('stops', (f) => f.legs.every((l) => l.stops === 0)), '1': by('stops', (f) => f.legs.every((l) => l.stops <= 1)), any: by('stops', () => true) },
      dep: Object.fromEntries(SLOTS.map(([k]) => [k, by('dep', (f) => slotOf(f.legs[0]!.dep) === k)])) as Record<Slot, { n: number; from: number }>,
      arr: Object.fromEntries(SLOTS.map(([k]) => [k, by('arr', (f) => slotOf(f.legs[0]!.arr) === k)])) as Record<Slot, { n: number; from: number }>,
      airlines: [...new Set(all.flatMap((f) => f.airlines))].map((a) => ({ a, ...by('airlines', (f) => f.airlines.includes(a)) })).sort((x, y) => x.from - y.from),
      price: { lo: prices.length ? Math.floor(Math.min(...prices) / 100) * 100 : 0, hi: prices.length ? Math.ceil(Math.max(...prices) / 100) * 100 : 0 },
      dur: { lo: durs.length ? Math.floor(Math.min(...durs) / 60) : 0, hi: durs.length ? Math.ceil(Math.max(...durs) / 60) : 0 }
    };
  }, [all, filt]);
  const cur = all[0]?.fares[0]?.currency || 'INR';
  const lowDay = useMemo(() => {
    const xs = Object.entries(days).filter((x): x is [string, number] => x[1] != null);
    const today = all[0]?.fares[0]?.total ?? Infinity;
    const best = xs.sort((a, b) => a[1] - b[1])[0];
    return best && best[1] < today ? best[0] : '';
  }, [days, all]);
  // the lowest fare of the days around the search, inside the calendar (no strip of dates outside it)
  const dayPrices = useMemo<DayPrices | undefined>(() => {
    if (!results || !results.flights.length) return undefined;
    const m: DayPrices = {};
    for (let n = -3; n <= 3; n++) {
      const d = shiftDay(results.trip.date, n);
      if (d < inDays(0)) continue;
      if (n === 0 && all[0]?.fares[0]) m[d] = money(all[0].fares[0].total, cur);
      else if (n !== 0) m[d] = d in days ? (days[d] != null ? money(days[d]!, cur) : 'None') : '…';
    }
    return m;
  }, [results, days, all, cur]);
  // "Ask about these flights", and Hannah's call while the results are open
  const daysNow = useRef(days); daysNow.current = days;
  const talk = useMemo(() => (results?.flights.length ? flightPage({ flights: results.flights, trip: results.trip, days: () => daysNow.current, waiting: () => daysWait.current }, {
    open: (key) => { setFilt(NO_FILT); setSmartGot(null); setOpenKey(key); window.setTimeout(() => document.querySelector(`[data-flight="${key}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80); },
    filter: (w) => { setFilt({ ...NO_FILT, stops: w.stops, dep: w.dep as Slot[], airlines: w.airlines, maxPrice: w.maxPrice, refundable: w.refundable, bag: w.bag }); setSort('price'); window.setTimeout(() => document.querySelector('.fl-bar')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80); }
  }) : null), [results]);
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const nFilt = filterCount(filt);
  const setP = (i: number, k: keyof Pax) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setPeople((ps) => ps.map((p, n) => (n === i ? { ...p, [k]: k === 'doc_number' ? e.target.value.toUpperCase() : e.target.value } : p)));
  const setC = (k: keyof typeof contact) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setContact((c) => ({ ...c, [k]: e.target.value }));

  // ---- 4. pay
  if (started) {
    const b = started.booking;
    return (
      <div className="enquiry-card" ref={top} data-testid="fl-pay-step">
        <h2 className="enquiry-title">Pay securely</h2>
        <p className="enquiry-subtitle">{b.from} → {b.to}{b.roundTrip ? ' and back' : ''} · {b.airline}</p>
        <div className="stay-summary">
          <div><span>Departs</span><b>{dayOf(b.departAt)}, {hm(b.departAt)}</b><small>{b.returnAt ? `Return ${dayOf(b.returnAt)}, ${hm(b.returnAt)}` : 'One way'}</small></div>
          <div><span>Travellers</span><b>{paxText(b)}</b><small>{b.travellers}</small></div>
          <div><span>Total</span><b>{money(b.total, b.currency)}</b><small>Booking {b.ref}</small></div>
        </div>
        {started.priceChanged && <div className="form-error" role="status">The airline's price changed since your search. The total above is the final price.</div>}
        {b.sandbox && <div className="world-test-note">Test mode: no real ticket and no real money. Use card <b>4242 4242 4242 4242</b>, any future date and any 3-digit CVC.</div>}
        <div id="fl-pay" className="world-pay" />
        {error && <div className="form-error" role="alert">{error}</div>}
        <p className="cab-note"><Lock size={13} /> Payment is taken by our flight partner Nuitee on a secure page; TripGalileo never sees your card number. After paying you come back here and your ticket is booked.</p>
        <button type="button" className="btn btn-link" onClick={() => { setStarted(null); setError(''); }}>&larr; Change the traveller details</button>
      </div>
    );
  }

  // ---- 3. travellers for the chosen fare
  if (checked) {
    const f = checked.fare;
    const types = [...Array(checked.passengers.adults).fill('Adult'), ...Array(checked.passengers.children).fill('Child (2–11)'), ...Array(checked.passengers.infants).fill('Infant (under 2)')] as string[];
    return (
      <div ref={top}>
        <form className="enquiry-card" onSubmit={hold} noValidate data-testid="fl-travellers">
          <button type="button" className="btn btn-link cab-back" onClick={() => { setChecked(null); setError(''); setFields({}); }}>&larr; Back to flights</button>
          <h2 className="enquiry-title">{checked.legs[0]!.from} → {checked.legs[0]!.to}{checked.legs.length > 1 ? ' and back' : ''}</h2>
          <p className="enquiry-subtitle">{f.family ? `${f.family} fare · ` : ''}{cabinName(cabin)} · {paxText(checked.passengers)}</p>
          <Itinerary legs={checked.legs} />
          <FareFacts f={f} />
          {f.terms.length > 0 && <ul className="fl-terms">{f.terms.map((t) => <li key={t}>{t}</li>)}</ul>}
          <table className="stay-price">
            <tbody><tr className="stay-price-total"><td>Total for all travellers (taxes included)</td><td>{money(f.total, f.currency)}</td></tr></tbody>
          </table>
          {special && <div className="fl-sf-note" role="status" data-testid="fl-sf-regular">This books the regular fare, not the {SPECIAL[special].fare}. For the {SPECIAL[special].fare}, go back and tap “Check {SPECIAL[special].fare}”.</div>}
          {checked.priceChanged && <div className="form-error" role="status">The airline updated this fare since your search; the price above is the latest.</div>}

          {types.map((t, i) => (
            <div className="cab-step" key={i}>
              <h3 className="cab-step-title">Traveller {i + 1} · {t} <small className="fl-hint">names exactly as on the passport or ID, in English letters</small></h3>
              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label" htmlFor={`fp${i}-first`}>First and middle name *</label>
                  <input id={`fp${i}-first`} className="form-control" value={people[i]?.first_name || ''} onChange={setP(i, 'first_name')} autoComplete={i === 0 ? 'given-name' : 'off'} maxLength={60} />
                  <FieldError f={fields} k={`p${i}_first_name`} />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor={`fp${i}-last`}>Last name *</label>
                  <input id={`fp${i}-last`} className="form-control" value={people[i]?.last_name || ''} onChange={setP(i, 'last_name')} autoComplete={i === 0 ? 'family-name' : 'off'} maxLength={60} />
                  <FieldError f={fields} k={`p${i}_last_name`} />
                </div>
              </div>
              <div className="form-grid-3">
                <div className="form-group">
                  <label className="form-label" htmlFor={`fp${i}-gender`}>Gender *</label>
                  <select id={`fp${i}-gender`} className="form-control" value={people[i]?.gender || ''} onChange={setP(i, 'gender')}>
                    <option value="">Choose</option><option value="M">Male</option><option value="F">Female</option>
                  </select>
                  <FieldError f={fields} k={`p${i}_gender`} />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor={`fp${i}-dob`}>Date of birth *</label>
                  <input id={`fp${i}-dob`} type="date" max={inDays(0)} className="form-control" value={people[i]?.birthday || ''} onChange={setP(i, 'birthday')} />
                  <FieldError f={fields} k={`p${i}_birthday`} />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor={`fp${i}-nat`}>Nationality *</label>
                  <select id={`fp${i}-nat`} className="form-control" value={people[i]?.nationality || 'IN'} onChange={setP(i, 'nationality')}>
                    {COUNTRIES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
                  </select>
                  <FieldError f={fields} k={`p${i}_nationality`} />
                </div>
              </div>
              {passport && (
                <div className="form-grid-3">
                  <div className="form-group">
                    <label className="form-label" htmlFor={`fp${i}-doc`}>Passport number{checked.needs.document === 'required' ? ' *' : ''}</label>
                    <input id={`fp${i}-doc`} className="form-control" value={people[i]?.doc_number || ''} onChange={setP(i, 'doc_number')} maxLength={20} autoComplete="off" />
                    <FieldError f={fields} k={`p${i}_doc_number`} />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor={`fp${i}-exp`}>Passport valid until</label>
                    <input id={`fp${i}-exp`} type="date" min={inDays(1)} className="form-control" value={people[i]?.doc_expiry || ''} onChange={setP(i, 'doc_expiry')} />
                    <FieldError f={fields} k={`p${i}_doc_expiry`} />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor={`fp${i}-iss`}>Issued by</label>
                    <select id={`fp${i}-iss`} className="form-control" value={people[i]?.doc_country || 'IN'} onChange={setP(i, 'doc_country')}>
                      {COUNTRIES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
                    </select>
                    <FieldError f={fields} k={`p${i}_doc_country`} />
                  </div>
                </div>
              )}
            </div>
          ))}
          {checked.needs.document !== 'required' && (
            <label className="world-agree"><input type="checkbox" checked={passport} onChange={(e) => setPassport(e.target.checked)} /><span>Add passport details now (optional for this flight; needed later for most international trips)</span></label>
          )}
          <FieldError f={fields} k="passengers" />

          {pets && <div className="cab-step fl-pet" data-testid="fl-pet">
            <label className={`pet-toggle${pet.where ? ' on' : ''}`}>
              <input type="checkbox" checked={!!pet.where} onChange={(e) => setPet({ ...pet, where: e.target.checked ? 'cabin' : '' })} data-testid="fl-pet-on" />
              <span><b><Dog size={14} /> Travelling with a pet</b><small>Our team asks the airline for you after booking. Each airline decides and charges its own pet fee; nothing about the pet is promised until they confirm.</small></span>
            </label>
            {pet.where && (
              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="fl-pet-where">Where</label>
                  <select id="fl-pet-where" className="form-control" value={pet.where} onChange={(e) => setPet({ ...pet, where: e.target.value })}>
                    <option value="cabin">In the cabin (small pet in a carrier, usually up to 7–8 kg)</option>
                    <option value="hold">In the hold (larger pets, in an airline crate)</option>
                  </select>
                  <FieldError f={fields} k="pet" />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="fl-pet-what">Your pet</label>
                  <input id="fl-pet-what" className="form-control" value={pet.details} onChange={(e) => setPet({ ...pet, details: e.target.value })} placeholder="e.g. dog, beagle, 9 kg with crate" maxLength={160} data-testid="fl-pet-details" />
                  <FieldError f={fields} k="pet_details" />
                </div>
              </div>
            )}
            {pet.where && <p className="rb-muted">Usually needed: a vet health certificate (within 10 days), vaccination record, and for international trips the destination's import permit. Snub-nosed breeds are often refused in the hold.</p>}
          </div>}

          <div className="cab-step">
            <h3 className="cab-step-title">Contact for the e-ticket</h3>
            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label" htmlFor="fc-email">Email *</label>
                <input id="fc-email" type="email" className="form-control" value={contact.email} onChange={setC('email')} autoComplete="email" />
                <FieldError f={fields} k="contact_email" />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="fc-mobile">Mobile / WhatsApp *</label>
                <div className="fl-phone">
                  <select aria-label="Country code" className="form-control" value={contact.phone_code} onChange={setC('phone_code')}>
                    {PHONE_CODES.map((c) => <option key={c} value={c}>+{c}</option>)}
                  </select>
                  <input id="fc-mobile" type="tel" inputMode="tel" className="form-control" value={contact.mobile} onChange={setC('mobile')} placeholder="98765 43210" autoComplete="tel-national" />
                </div>
                <FieldError f={fields} k="contact_mobile" />
              </div>
            </div>
            <FieldError f={fields} k="contact_first_name" />
            <FieldError f={fields} k="contact_last_name" />
            <label className="world-agree">
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
              <span>The names match the passports or IDs, and I accept the fare rules above{f.refundable ? '' : ' (this fare is non-refundable)'} and the <a href="/terms" target="_blank" rel="noopener">Terms &amp; Conditions</a>.</span>
            </label>
            <FieldError f={fields} k="agree" />
            {error && <div className="form-error" role="alert">{error}</div>}
            {!opts.payNow && <PayLaterNote what="flight" />}
            {opts.indicative && !opts.sandbox && <IndicativeNote what="flight" />}
            <button type="submit" className="btn btn-primary cab-wide" disabled={!!busy} data-testid="fl-submit"><Lock size={16} /> {busy === 'hold' ? (opts.payNow ? 'Holding your seats…' : 'Checking the fare with the airline…') : opts.payNow ? `Continue to payment · ${money(f.total, f.currency)}` : `Submit booking · ${money(f.total, f.currency)}`}</button>
          </div>
        </form>
      </div>
    );
  }

  // ---- 1. search and 2. results
  return (
    <div ref={top}>
      <InnerSearch kind="flights" onSearch={() => void find()} busy={busy === 'search'} testId="fl-search"
        addon={<InnerAddon on={stayOn} onChange={setStayOn} text="Add a stay to Smart Bundle & Save*" note={`*₹${PROMO.amount} off your first stay with code ${PROMO.code}`} testId="fl-add-stay" />}>
        <PlaceField label="Leaving from" value={apVal(from)} options={airportOptions} onPick={(v) => setFrom({ code: v.code || '', name: v.code ? v.sub : '', city: v.name, country: '' })} placeholder="City or airport" icon={<MapPin size={20} />} testId="fl-from" />
        <button type="button" className="ss-swap" aria-label="Swap From and To" onClick={() => { setFrom(to); setTo(from); }}><ArrowLeftRight size={16} /></button>
        <PlaceField label="Going to" value={apVal(to)} options={airportOptions} onPick={(v) => setTo({ code: v.code || '', name: v.code ? v.sub : '', city: v.name, country: '' })} placeholder="City or airport" icon={<MapPin size={20} />} testId="fl-to" />
        <RangeField start={date} end={round ? ret : ''} min={inDays(0)} oneWayOk testId="fl-dates" onChange={(a, b) => { setDate(a); setRet(b); setRound(!!b); }}
          prices={dayPrices} low={lowDay ? [lowDay] : []} priceNote={dayPrices ? `Lowest fare for each day near ${shortDay(results!.trip.date)}${results!.trip.ret ? ', same trip length' : ''}.` : undefined} />
        <Field label="Travellers" main={`${pax.adults + pax.children + pax.infants} traveller${pax.adults + pax.children + pax.infants === 1 ? '' : 's'}, ${cabinName(cabin)}`} open={paxOpen} onClick={() => setPaxOpen(!paxOpen)} onClose={() => setPaxOpen(false)} className="is-right" icon={<Users size={20} />} testId="fl-pax">
          <Counter label="Adults" hint="12+ yrs" value={pax.adults} min={1} max={9} onChange={(n) => setPax((p) => ({ ...p, adults: n, infants: Math.min(p.infants, n) }))} />
          <Counter label="Children" hint="2–11 yrs" value={pax.children} min={0} max={8} onChange={(n) => setPax((p) => ({ ...p, children: n }))} />
          <Counter label="Infants" hint="Under 2" value={pax.infants} min={0} max={Math.min(4, pax.adults)} onChange={(n) => setPax((p) => ({ ...p, infants: n }))} />
          <div className="ss-chips">{CABINS.map(([k, n]) => <button key={k} type="button" className={cabin === k ? 'is-on' : ''} onClick={() => setCabin(k)}>{n}</button>)}</div>
          <button type="button" className="bz-btn is-primary ss-apply" onClick={() => setPaxOpen(false)}>Done</button>
        </Field>
      </InnerSearch>
      <SpecialFareRow value={special} onChange={chooseSpecial} />
      {opts.sandbox && <div className="world-test-note">Test mode, shown only to testers: tickets booked here are tests and no real money is taken.</div>}
      {opts.indicative && !opts.sandbox && <IndicativeNote what="flight" />}
      {(['from', 'to', 'date', 'return_date', 'adults', 'children', 'infants'] as const).some((k) => fields[k]) && (
        <div className="wh-bar-errs">{(['from', 'to', 'date', 'return_date', 'adults', 'children', 'infants'] as const).map((k) => <FieldError key={k} f={fields} k={k} />)}</div>
      )}
      {error && !results && busy !== 'search' && <div className="form-error" role="alert">{error}</div>}
      {results && stayOn && busy !== 'search' && (() => {
        const city = stayAdd || to?.city || results.trip.to;
        const out = results.trip.ret || shiftDay(results.trip.date, 2);
        const h = new URLSearchParams({ city, in: results.trip.date, out, rooms: '1', adults: String(Math.max(1, pax.adults)) });
        return (
          <div className="wh-bundle" data-testid="fl-bundle">
            <span className="wh-bundle-ico" aria-hidden="true"><img src="/images/icons/tab-stays.webp" alt="" width={40} height={40} /></span>
            <span className="wh-bundle-t"><b>Stay added to your trip <em className="wh-bundle-save">Save ₹{PROMO.amount} with {PROMO.code}</em></b><small>Hotels in {city} · {shortDay(results.trip.date)} – {shortDay(out)} · ₹{PROMO.amount} off your first stay booking</small></span>
            <button type="button" className="wh-bundle-go" onClick={() => navigate(`/hotels?${h}`)} data-testid="fl-bundle-stays">See stays</button>
          </div>
        );
      })()}

      {busy === 'search' && <PageLoader path="/flights" inline text="Finding the best fares across airlines" />}
      {results && busy !== 'search' && (
        <div className="fl-results" data-testid="fl-results">
          {results.flights.length === 0 ? (
            <div className="cab-none"><p>No flights found for this route and date. Try another date above or a nearby airport.</p></div>
          ) : (
            <div className="fl-layout">
              <aside className={`fl-filters${showFilters ? ' is-open' : ''}`} aria-label="Filters" data-testid="fl-filters">
                <div className="fl-f-head"><b>Filters</b>{nFilt > 0 && <button type="button" onClick={() => { setFilt(NO_FILT); setSmartGot(null); }}>Clear all</button>}</div>
                <form className="fl-smart" onSubmit={(e) => { e.preventDefault(); const r = smartFilter(smart, facets.airlines.map((x) => x.a), filt); setFilt(r.filt); setSmartGot(r.understood); }} data-testid="fl-smart">
                  <label htmlFor="fl-smart-in"><Sparkles size={14} /> Smart filter</label>
                  <div><input id="fl-smart-in" value={smart} onChange={(e) => setSmart(e.target.value)} placeholder="e.g. non-stop morning, with bag, under 6000" /><button type="submit" aria-label="Apply smart filter"><Search size={14} /></button></div>
                  {smartGot && <small>{smartGot.length ? `Applied: ${smartGot.join(' · ')}` : 'Nothing to filter in that. Try "non-stop", "morning", "with bag", "under 6000" or an airline.'}</small>}
                </form>
                <fieldset><legend>Stops</legend>
                  {([['any', 'Any number of stops'], ['0', 'Non-stop'], ['1', 'Up to 1 stop']] as const).map(([k, l]) => (
                    <label key={k} className={facets.stops[k].n ? '' : 'is-none'}><input type="radio" name="fl-stops" checked={filt.stops === k} disabled={!facets.stops[k].n} onChange={() => setFilt({ ...filt, stops: k })} /><span>{l}</span><small>{facets.stops[k].n ? money(facets.stops[k].from, cur) : '—'}</small></label>
                  ))}
                </fieldset>
                <fieldset><legend>Fare</legend>
                  <label><input type="checkbox" checked={filt.refundable} onChange={(e) => setFilt({ ...filt, refundable: e.target.checked })} /><span>Refundable fares only</span></label>
                  <label><input type="checkbox" checked={filt.bag} onChange={(e) => setFilt({ ...filt, bag: e.target.checked })} /><span>Check-in bag included</span></label>
                </fieldset>
                {(['dep', 'arr'] as const).map((k) => (
                  <fieldset key={k}><legend>{k === 'dep' ? `Departs ${results.trip.from}` : `Arrives ${results.trip.to}`}</legend>
                    <div className="fl-slots">
                      {SLOTS.map(([v, l, h]) => (
                        <button key={v} type="button" aria-pressed={filt[k].includes(v)} className={filt[k].includes(v) ? 'is-on' : ''} disabled={!facets[k][v].n} onClick={() => setFilt({ ...filt, [k]: toggle(filt[k], v) })}>
                          <b>{l}</b><small>{h}</small><small>{facets[k][v].n ? money(facets[k][v].from, cur) : '—'}</small>
                        </button>
                      ))}
                    </div>
                  </fieldset>
                ))}
                {facets.price.hi > facets.price.lo && (
                  <fieldset><legend>Price up to <b>{money(filt.maxPrice || facets.price.hi, cur)}</b></legend>
                    <input type="range" aria-label="Highest price" min={facets.price.lo} max={facets.price.hi} step={100} value={filt.maxPrice || facets.price.hi} onChange={(e) => { const v = Number(e.target.value); setFilt({ ...filt, maxPrice: v >= facets.price.hi ? 0 : v }); }} />
                  </fieldset>
                )}
                {facets.dur.hi > facets.dur.lo && (
                  <fieldset><legend>Journey up to <b>{filt.maxDur || facets.dur.hi} hours</b></legend>
                    <input type="range" aria-label="Longest journey in hours" min={facets.dur.lo} max={facets.dur.hi} step={1} value={filt.maxDur || facets.dur.hi} onChange={(e) => { const v = Number(e.target.value); setFilt({ ...filt, maxDur: v >= facets.dur.hi ? 0 : v }); }} />
                  </fieldset>
                )}
                <fieldset><legend>Airlines</legend>
                  {facets.airlines.length > 6 && <input className="fl-air-q" value={airQ} onChange={(e) => setAirQ(e.target.value)} placeholder="Search airlines" aria-label="Search airlines" />}
                  {facets.airlines.filter(({ a }) => !airQ || a.toLowerCase().includes(airQ.toLowerCase())).filter(({ a }, i) => allAir || airQ || i < 6 || filt.airlines.includes(a)).map(({ a, n, from: lo }) => (
                    <label key={a} className={n ? '' : 'is-none'}><input type="checkbox" checked={filt.airlines.includes(a)} disabled={!n && !filt.airlines.includes(a)} onChange={() => setFilt({ ...filt, airlines: toggle(filt.airlines, a) })} /><span>{a}</span><small>{n ? money(lo, cur) : '—'}</small></label>
                  ))}
                  {facets.airlines.length > 6 && !airQ && <button type="button" className="fl-more" onClick={() => setAllAir(!allAir)}>{allAir ? 'Show fewer' : `+ ${facets.airlines.length - 6} more`}</button>}
                </fieldset>
                <button type="button" className="btn btn-primary fl-f-done" onClick={() => setShowFilters(false)}>Show {plural(passing.length, 'flight')}</button>
              </aside>

              <div className="fl-main">
                {talk && <PageAssistant key={talk.key} page={talk} className="is-flights" onTeam={() => navigate('/enquiry')} />}
                <div className="fl-bar">
                  <b>{plural(passing.length, 'flight')}{passing.length !== all.length ? ` of ${all.length}` : ''}</b>
                  <button type="button" className="btn btn-outline btn-sm fl-f-open" onClick={() => setShowFilters(true)}><SlidersHorizontal size={14} /> Filters{nFilt ? ` · ${nFilt}` : ''}</button>
                </div>
                <div className="fl-quick" role="group" aria-label="Quick filters" data-testid="fl-quick">
                  {([
                    ['Non-stop', filt.stops === '0', () => setFilt({ ...filt, stops: filt.stops === '0' ? 'any' : '0' }), facets.stops['0'].n],
                    ['Check-in bag', filt.bag, () => setFilt({ ...filt, bag: !filt.bag }), 1],
                    ['Refundable', filt.refundable, () => setFilt({ ...filt, refundable: !filt.refundable }), 1],
                    ['Morning departure', filt.dep.includes('morning'), () => setFilt({ ...filt, dep: toggle(filt.dep, 'morning' as Slot) }), facets.dep.morning.n],
                    ['Evening departure', filt.dep.includes('evening'), () => setFilt({ ...filt, dep: toggle(filt.dep, 'evening' as Slot) }), facets.dep.evening.n]
                  ] as Array<[string, boolean, () => void, number]>).map(([l, on, fn, n]) => (
                    <button key={l} type="button" aria-pressed={on} className={on ? 'is-on' : ''} onClick={fn} disabled={!on && n === 0}>{l}</button>
                  ))}
                </div>
                {passing.length > 0 && (
                  <div className="fl-sorts" role="tablist" aria-label="Sort flights">
                    {([['best', 'Best'], ['price', 'Cheapest'], ['duration', 'Fastest'], ['depart', 'Earliest']] as const).map(([k, l]) => {
                      const top = ranked[k][0]!;
                      return (
                        <button key={k} type="button" role="tab" aria-selected={sort === k} className={sort === k ? 'is-on' : ''} onClick={() => setSort(k)}>
                          <b>{l}</b><small>{money(priceOf(top), cur)} · {k === 'depart' ? hm(top.legs[0]!.dep) : dur(totalMin(top))}</small>
                        </button>
                      );
                    })}
                  </div>
                )}
                {error && <div className="form-error" role="alert">{error}</div>}
                {passing.length === 0 && <div className="cab-none"><p>No flights match these filters.</p><button type="button" className="btn btn-outline btn-sm" onClick={() => setFilt(NO_FILT)}>Clear filters</button></div>}
                <div className="fl-list">
                  {shown.map((f) => {
                    const open = openKey === f.key;
                    const fares = fareList(f, filt);
                    const details = detailsKey === f.key;
                    return (
                      <article key={f.key} data-flight={f.key} className={`fl-card${open ? ' is-open' : ''}`}>
                        <div className="fl-card-main">
                          <Carrier f={f} />
                          <div className="fl-legs">{f.legs.map((l) => <LegLine key={l.dir} l={l} />)}</div>
                          <div className="fl-buy">
                            <small>from</small>
                            <b>{money(fares[0]!.total, fares[0]!.currency)}</b>
                            <small>{paxText(results.trip)}</small>
                            <button type="button" className="btn btn-primary btn-sm" onClick={() => setOpenKey(open ? '' : f.key)} aria-expanded={open}>{open ? 'Hide fares' : fares.length > 1 ? `${fares.length} fares` : 'Select'}</button>
                          </div>
                        </div>
                        <button type="button" className="fl-details-btn" aria-expanded={details} onClick={() => setDetailsKey(details ? '' : f.key)}>
                          Flight details{fares[0]!.checkedBag ? ` · check-in bag ${fares[0]!.checkedBag}` : ''}{fares.some((x) => x.refundable) ? ' · refundable fare available' : ''} <ChevronDown size={14} />
                        </button>
                        {details && <div className="fl-card-itin"><Itinerary legs={f.legs} /></div>}
                        {special && <SpecialFareCheck key={special} kind={special} trip={{
                          from: (from?.code === results.trip.from && from.city) || results.trip.from, to: (to?.code === results.trip.to && to.city) || results.trip.to, fromCode: results.trip.from, toCode: results.trip.to, date: results.trip.date, ret: results.trip.ret || '',
                          adults: results.trip.adults, children: results.trip.children, infants: results.trip.infants, cabin: cabinName(results.trip.cabin),
                          flight: f.legs.flatMap((l) => l.segments.map((g) => `${g.airline} ${g.number} ${g.from}-${g.to} ${g.dep.slice(0, 10)} ${hm(g.dep)}`)).join(', '), shown: money(fares[0]!.total, fares[0]!.currency)
                        }} />}
                        {open && (
                          <div className="fl-fares" data-testid="fl-fares">
                            {fares.map((x, n) => (
                              <div className={`fl-fare${n === 0 ? ' is-low' : ''}`} key={x.offerId}>
                                <div>
                                  <b>{x.family || cabinName(results.trip.cabin)}</b>
                                  <FareFacts f={x} />
                                  {x.seatsLeft > 0 && x.seatsLeft < 6 && <small className="fl-left">Only {plural(x.seatsLeft, 'seat')} left at this fare</small>}
                                </div>
                                <div className="fl-fare-buy">
                                  <b>{money(x.total, x.currency)}</b>
                                  {n > 0 && <small>+{money(x.total - fares[0]!.total, x.currency)}</small>}
                                  <button type="button" className="btn btn-primary btn-sm" disabled={!!busy} onClick={() => void pick(x)}>{busy === x.offerId ? 'Checking…' : 'Book'}</button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
                <p className="cab-note">Fares include taxes and are for all travellers. They are checked again with the airline when you choose one.</p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

/** the trip in the traveller's calendar: one event per flight, in the airports' local times */
function flightIcs(b: Booking) {
  const t = (iso: string) => iso.slice(0, 16).replace(/[-:]/g, '') + '00';
  const esc = (x: string) => x.replace(/[\\,;]/g, (m) => `\\${m}`);
  const ev = b.legs.flatMap((l) => l.segments.map((g, i) => [
    'BEGIN:VEVENT', `UID:${b.ref}-${l.dir}-${i}@tripgalileo.com`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    `DTSTART:${t(g.dep)}`, `DTEND:${t(g.arr)}`, `SUMMARY:${esc(`Flight ${g.number} ${g.from} → ${g.to}`)}`,
    `LOCATION:${esc(g.fromName || g.from)}`, `DESCRIPTION:${esc(`${g.airline} ${g.number}. TripGalileo booking ${b.ref}${b.pnr ? `, PNR ${b.pnr}` : ''}. Times are local to each airport.`)}`, 'END:VEVENT'
  ]));
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TripGalileo//Flights//EN', 'CALSCALE:GREGORIAN', ...ev, 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  a.download = `TripGalileo-${b.ref}.ics`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
async function shareBooking(b: Booking): Promise<string> {
  const text = `My flight ${b.from} → ${b.to}${b.roundTrip ? ' and back' : ''}, ${dayOf(b.departAt)} (TripGalileo ${b.ref})`;
  try {
    if (navigator.share) { await navigator.share({ title: 'My flight', text, url: window.location.href }); return ''; }
    await navigator.clipboard.writeText(`${text}: ${window.location.href}`);
    return 'Link copied';
  } catch { return ''; }
}

/** public visitors (online booking not open to them yet): the flight request goes to the CRM as an enquiry */
const FlightRequest: React.FC = () => {
  const q = new URLSearchParams(window.location.search);
  const [d, setD] = useState({ from: q.get('fromName') || q.get('from') || '', to: q.get('toName') || q.get('to') || '', date: /^\d{4}-\d{2}-\d{2}$/.test(q.get('date') || '') ? (q.get('date') as string) : inDays(14), ret: '', round: false, adults: Math.max(1, Number(q.get('a')) || 1), children: Number(q.get('c')) || 0, cabin: 'Economy', name: '', mobile: '', email: '' });
  const [err, setErr] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof d) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setD({ ...d, [k]: e.target.type === 'checkbox' ? (e.target as HTMLInputElement).checked : e.target.value });
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (d.from.trim().length < 2 || d.to.trim().length < 2) { setErr('Please enter where you fly from and to.'); return; }
    const bad = validateLead({ name: d.name, mobile: d.mobile, email: d.email });
    if (bad) { setErr(bad); return; }
    setBusy(true); setErr('');
    try {
      await submitLead({ source: 'transit', name: d.name.trim(), mobile: d.mobile.trim(), email: d.email.trim() || undefined, fromDestination: d.from.trim(), destination: d.to.trim(), travelDate: d.date, adults: Number(d.adults), children: Number(d.children),
        packageTitle: `Flight: ${d.from.trim()} → ${d.to.trim()}`, notes: `Flight request | ${d.round ? `Round trip, return ${d.ret || 'not set'}` : 'One way'} | Adults ${d.adults}, Children ${d.children} | Class: ${d.cabin}` });
      setSent(true);
    } catch (x) { setErr((x as Error).message || 'Could not send. Please try again.'); }
    setBusy(false);
  };
  if (sent) return <div className="enquiry-card" data-testid="fl-request-sent"><h2 className="enquiry-title">Request sent</h2><p>Thank you, {d.name.trim().split(/\s+/)[0]}. Our flight desk will send you the best fares for {d.from} → {d.to} on WhatsApp shortly.</p></div>;
  return (
    <form className="enquiry-card fl-search fl-request" onSubmit={send} noValidate data-testid="fl-request">
      <h2 className="enquiry-title">Tell us your flight</h2>
      <p className="fl-request-sub">Our flight desk compares the airlines for you and sends the best fares on WhatsApp. Online booking opens here soon.</p>
      <div className="fl-row">
        <div className="form-group"><label className="form-label" htmlFor="fr-from">From *</label><input id="fr-from" className="form-control" value={d.from} onChange={set('from')} placeholder="City or airport" autoComplete="off" /></div>
        <div className="form-group"><label className="form-label" htmlFor="fr-to">To *</label><input id="fr-to" className="form-control" value={d.to} onChange={set('to')} placeholder="City or airport" autoComplete="off" /></div>
        <div className="form-group"><label className="form-label" htmlFor="fr-date">Depart *</label><input id="fr-date" type="date" min={inDays(0)} className="form-control" value={d.date} onChange={set('date')} /></div>
        {d.round && <div className="form-group"><label className="form-label" htmlFor="fr-ret">Return</label><input id="fr-ret" type="date" min={d.date} className="form-control" value={d.ret} onChange={set('ret')} /></div>}
      </div>
      <div className="fl-row fl-row-2">
        <div className="form-group"><label className="form-label" htmlFor="fr-a">Adults</label><select id="fr-a" className="form-control" value={d.adults} onChange={set('adults')}>{[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <option key={n}>{n}</option>)}</select></div>
        <div className="form-group"><label className="form-label" htmlFor="fr-c">Children</label><select id="fr-c" className="form-control" value={d.children} onChange={set('children')}>{[0, 1, 2, 3, 4, 5, 6].map((n) => <option key={n}>{n}</option>)}</select></div>
        <div className="form-group"><label className="form-label" htmlFor="fr-cabin">Class</label><select id="fr-cabin" className="form-control" value={d.cabin} onChange={set('cabin')}>{CABINS.map(([, n]) => <option key={n}>{n}</option>)}</select></div>
        <label className="fl-round"><input type="checkbox" checked={d.round} onChange={set('round')} /> Return flight</label>
      </div>
      <div className="fl-row fl-row-2">
        <div className="form-group"><label className="form-label" htmlFor="fr-name">Your name *</label><input id="fr-name" className="form-control" value={d.name} onChange={set('name')} autoComplete="name" /></div>
        <div className="form-group"><label className="form-label" htmlFor="fr-mobile">Mobile (WhatsApp) *</label><input id="fr-mobile" type="tel" className="form-control" value={d.mobile} onChange={set('mobile')} autoComplete="tel" /></div>
        <div className="form-group"><label className="form-label" htmlFor="fr-email">Email</label><input id="fr-email" type="email" className="form-control" value={d.email} onChange={set('email')} autoComplete="email" /></div>
        <button type="submit" className="btn btn-primary fl-go" disabled={busy} data-guide="flight-request-send">{busy ? 'Sending…' : 'Get fares on WhatsApp'}</button>
      </div>
      {err && <div className="form-error" role="alert">{err}</div>}
    </form>
  );
};

/** /flights: book a flight (testers while flights are being tested; others send a request) */
export const FlightsPage: React.FC = () => {
  usePageTitle('Flights | TripGalileo');
  const [opts, setOpts] = useState<FlightOptions | null>(null);
  useEffect(() => { void flightOptions().then(setOpts); }, []);
  return (
    <>
      <PageHero title="Flights" subtitle="Every airline, every route: compare fares, choose your seat class and book in minutes." crumbs={[{ label: 'Home', to: '/' }, { label: 'Flights' }]} />
      <div className="site-content-white">
        <section className="section-wrapper">
          <div className="container stay-wrap fl-wrap">
            {!opts && <div className="enquiry-card"><p>Loading…</p></div>}
            {opts && !opts.on && <FlightRequest />}
            {opts?.on && <FlightBooker opts={opts} />}
          </div>
        </section>
      </div>
    </>
  );
};

/** /flights/booking?t=…: the traveller's booking. Coming back from the payment box books the ticket. */
export const FlightBookingPage: React.FC = () => {
  usePageTitle('Your flight booking | TripGalileo');
  const token = new URLSearchParams(window.location.search).get('t') || '';
  const [b, setB] = useState<Booking | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const [quote, setQuote] = useState<{ unknown?: boolean; refundable: boolean; refund: number; penalty: number; currency: string; estimate: boolean } | null>(null);

  useEffect(() => {
    if (!/^[A-Za-z0-9_-]{32}$/.test(token)) {
      setError('This booking link is not valid.');
      setBusy(false);
      return;
    }
    (async () => {
      try {
        let r = await stayApi<{ booking: Booking }>(`/flights/booking/${token}`);
        if (r.booking.status === 'started') r = await stayApi<{ booking: Booking }>(`/flights/booking/${token}/confirm`, {});
        setB(r.booking);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Something went wrong. Please refresh the page.');
      } finally {
        setBusy(false);
      }
    })();
  }, [token]);

  // while the airline is still confirming or issuing the ticket, look again by itself
  useEffect(() => {
    if (!b || !['booking', 'pending', 'check'].includes(b.status)) return;
    let tries = 0;
    const t = window.setInterval(async () => {
      tries += 1;
      try {
        const r = await stayApi<{ booking: Booking }>(`/flights/booking/${token}`);
        setB((old) => (old && old.status === r.booking.status && old.pnr === r.booking.pnr ? old : r.booking));
      } catch { /* try again next time */ }
      if (tries > 40) window.clearInterval(t);
    }, b.status === 'booking' ? 3000 : 20000);
    return () => window.clearInterval(t);
  }, [b?.status, token]); // eslint-disable-line react-hooks/exhaustive-deps

  const askCancel = async () => {
    setBusy(true);
    setError('');
    try {
      setQuote(await stayApi(`/flights/booking/${token}/cancel-quote`));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };
  const cancel = async () => {
    setBusy(true);
    setError('');
    try {
      setB((await stayApi<{ booking: Booking }>(`/flights/booking/${token}/cancel`, {})).booking);
      setQuote(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const ok = b?.status === 'confirmed' || b?.status === 'pending';
  /** submitted without online payment: requested → (CRM staff) confirmed_offline or request_cancelled */
  const submitted = !!b && ['requested', 'request_cancelled', 'confirmed_offline'].includes(b.status);
  const paid = !!b?.payment && ['paid', 'refunded', 'partially_refunded'].includes(b.payment.state);
  const [sure, setSure] = useState(false);
  const [shared, setShared] = useState('');
  return (
    <>
      <PageHero title="Your flight booking" subtitle="Keep this page: it shows your ticket and lets you cancel it." crumbs={[{ label: 'Home', to: '/' }, { label: 'Flights', to: '/flights' }, { label: 'Your booking' }]} />
      <div className="site-content-white">
        <section className="section-wrapper">
          <div className="container stay-wrap">
            {busy && !b && <div className="enquiry-card"><p>Loading your booking… please keep this page open.</p></div>}
            {error && !b && <div className="enquiry-card"><div className="form-error" role="alert">{error}</div></div>}
            {b && (
              <div className={`enquiry-card${ok ? ' enquiry-success' : ''}`} data-testid="fl-booking">
                {ok ? <CheckCircle2 size={44} className="enquiry-success-icon" /> : null}
                <h3>{ok ? `Booked! Your reference is ${b.ref}` : b.status === 'requested' ? `Booking submitted · ${b.ref}` : `${b.statusText} · ${b.ref}`}</h3>
                {submitted && <StatusChips status={b.status} paymentText={b.payment?.text || 'Payment pending'} sandbox={b.sandbox} />}
                {b.sandbox && <div className="world-test-note">Test booking: no real ticket, no real money.</div>}
                {b.indicative && b.status === 'requested' && <IndicativeNote what="flight" booked />}
                {submitted && <BookingProgress what="flight" status={b.status} paymentText={b.payment?.text || 'Payment pending'} submittedAt={b.submittedAt} confirmation={b.pnr} />}
                {b.status === 'requested' && <p>We have your booking request, the travellers and the fare we checked with the airline. <b>No ticket is issued yet</b> and nothing has been charged: our team will contact you on WhatsApp or by phone to complete payment, then book the ticket and send the PNR here. Fares can change until payment.</p>}
                {b.status === 'request_cancelled' && <p>This booking request is cancelled. No ticket was issued and nothing was charged.</p>}
                {b.status === 'confirmed_offline' && <p>Our team has booked this ticket{b.pnr ? '' : '; the airline PNR will appear here'}. Carry a photo ID (a passport for international flights) for every traveller.</p>}
                {b.status === 'pending' && <p>Your payment is received and the airline is issuing the ticket. You will get a WhatsApp message with the PNR shortly.</p>}
                {b.status === 'failed' && <p>The ticket could not be booked, so nothing was booked. If your card was charged, the amount is released back to it automatically within a few working days. Please search again or contact TripGalileo.</p>}
                {(b.status === 'check' || b.status === 'booking') && <p>We are confirming this booking with the airline. You will get a WhatsApp message as soon as it is confirmed. Please do not pay again.</p>}
                <div className="stay-summary">
                  <div><span>Route</span><b>{b.from} → {b.to}{b.roundTrip ? ' and back' : ''}</b><small>{b.airline}</small></div>
                  <div><span>Departs</span><b>{dayOf(b.departAt)}, {hm(b.departAt)}</b><small>{b.returnAt ? `Return ${dayOf(b.returnAt)}, ${hm(b.returnAt)}` : 'One way'}</small></div>
                  <div><span>{b.pnr ? 'Airline PNR' : 'Fare'}</span><b>{b.pnr || b.family || cabinName(b.cabin)}</b><small>{cabinName(b.cabin)}{b.family ? ` · ${b.family}` : ''}</small></div>
                </div>
                {b.legs.length > 0 && <Itinerary legs={b.legs} />}
                <table className="stay-price">
                  <tbody>
                    <tr><td>Travellers</td><td>{b.travellers}</td></tr>
                    {b.requests && <tr><td>Requests</td><td>{b.requests}</td></tr>}
                    {(b.cabinBag || b.checkedBag) && <tr><td>Baggage per person</td><td>{[b.cabinBag && `cabin ${b.cabinBag}`, b.checkedBag ? `check-in ${b.checkedBag}` : 'no check-in bag'].filter(Boolean).join(', ')}</td></tr>}
                    <tr className="stay-price-total"><td>{paid || !b.payment ? 'Total paid' : submitted ? 'Total (fare checked when you submitted)' : 'Total'}</td><td>{money(b.total, b.currency)}</td></tr>
                    {submitted && b.payment && <tr><td>Payment</td><td data-testid="payment-row">{b.payment.text}</td></tr>}
                    {b.refund && <tr><td>Refund</td><td>{money(b.refund.amount, b.currency)}{b.refund.fee ? ` (cancellation charge ${money(b.refund.fee, b.currency)})` : ''}</td></tr>}
                  </tbody>
                </table>
                {ok && <p className="cab-note">Carry a photo ID (a passport for international flights) for every traveller, and reach the airport at least 2 hours before departure (3 hours for international).</p>}
                {error && <div className="form-error" role="alert">{error}</div>}
                <div className="world-actions">
                  <button type="button" className="btn btn-outline" onClick={() => window.print()}><Printer size={15} /> Print</button>
                  {ok && <button type="button" className="btn btn-outline" onClick={() => flightIcs(b)}><CalendarPlus size={15} /> Add to calendar</button>}
                  <button type="button" className="btn btn-outline" onClick={() => void shareBooking(b).then((m) => m && setShared(m))}><Share2 size={15} /> {shared || 'Share'}</button>
                  {b.canCancel && !quote && <button type="button" className="btn btn-outline" disabled={busy} onClick={() => void askCancel()}>{busy ? 'Checking…' : 'Cancel booking'}</button>}
                  {b.canWithdraw && !sure && <button type="button" className="btn btn-outline" onClick={() => setSure(true)} data-testid="withdraw">Cancel request</button>}
                </div>
                {b.canWithdraw && sure && (
                  <div className="cab-none" role="alert">
                    <p>Cancel this booking request? No ticket was issued and nothing has been charged, so there is nothing to refund.</p>
                    <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void cancel().then(() => setSure(false))} data-testid="withdraw-yes">{busy ? 'Cancelling…' : 'Yes, cancel it'}</button>{' '}
                    <button type="button" className="btn btn-link" onClick={() => setSure(false)}>Keep it</button>
                  </div>
                )}
                {b.canCancel && quote && (
                  <div className="cab-none" role="alert">
                    <p>
                      {quote.unknown ? 'The airline has not issued the ticket yet, so it works out the refund when you cancel; you see it here right after.' : <>{quote.refund > 0 ? `You get back ${money(quote.refund, quote.currency)}` : 'This fare gives no money back'}
                      {quote.penalty > 0 ? `; the airline keeps ${money(quote.penalty, quote.currency)}` : ''}.{quote.estimate ? ' The airline confirms the exact amount.' : ''}</>} Cancel this booking?
                    </p>
                    <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void cancel()}>{busy ? 'Cancelling…' : 'Yes, cancel it'}</button>{' '}
                    <button type="button" className="btn btn-link" onClick={() => setQuote(null)}>Keep it</button>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </div>
    </>
  );
};
