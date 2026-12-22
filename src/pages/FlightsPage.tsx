import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, Briefcase, CheckCircle2, Clock, Lock, Luggage, Plane, Printer, Search, XCircle } from 'lucide-react';
import { PageHero } from '../components/site/PageHero';
import { navigate, usePageTitle } from '../router';
import { stayApi, CabApiError as ApiError, type Fields } from '../services/cabApi';
import { loadPayScript, money } from './WorldHotels';
import { flightOptions, type FlightOptions } from '../services/flights';
import '../styles/flights.css';

/**
 * Flights (Nuitee, through TripGalileo_Platform /stay-api/flights): search any route in the world, pick a
 * flight and a fare, fill in the travellers, pay in Nuitee's secure payment box, and the ticket is booked.
 * Fares, the hold and the booking are all decided on the server; this page only shows them.
 * While the key is a sandbox key, only testers (Developer Portal access) get this page; others are asked
 * to send a flight request instead.
 */

interface Airport { code: string; name: string; city: string; country: string }
interface Segment { dir: string; airline: string; code: string; logo: string; number: string; from: string; fromName: string; to: string; toName: string; dep: string; arr: string; minutes: number }
interface Leg { dir: 'OUTBOUND' | 'INBOUND'; from: string; to: string; dep: string; arr: string; minutes: number; stops: number; via: string[]; dayChange: number; segments: Segment[] }
interface Fare { offerId: string; total: number; currency: string; family: string; refundable: boolean; changeable: boolean; checkedBag: string; cabinBag: string; seatsLeft: number; terms: string[] }
interface Flight { key: string; legs: Leg[]; minutes: number; airlines: string[]; fares: Fare[] }
interface Trip { from: string; to: string; date: string; ret: string; adults: number; children: number; infants: number; cabin: string }
interface Checked { fare: Fare; legs: Leg[]; passengers: { adults: number; children: number; infants: number }; needs: { document: string; nationality: boolean }; priceChanged: boolean }
interface Booking {
  ref: string; status: string; statusText: string; sandbox: boolean; from: string; to: string; roundTrip: boolean; departAt: string; returnAt: string | null; airline: string; cabin: string;
  legs: Leg[]; family: string; checkedBag: string; cabinBag: string; terms: string[]; adults: number; children: number; infants: number; travellers: string; total: number; currency: string;
  refundable: boolean; changeable: boolean; contact: string; pnr: string; refund: { amount: number; fee: number } | null; canCancel: boolean;
}
interface Started { token: string; booking: Booking; priceChanged: boolean; payment: { secretKey: string; publicKey: string; returnUrl: string } }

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


const apLabel = (a: Airport) => (a.city || a.name ? `${a.city || a.name} (${a.code})` : a.code);

/** "From" / "To": type a city or airport, pick from Nuitee's airport list */
const AirportBox: React.FC<{ id: string; label: string; value: Airport | null; onPick: (a: Airport) => void; error?: string }> = ({ id, label, value, onPick, error }) => {
  const [text, setText] = useState(value ? apLabel(value) : '');
  const [list, setList] = useState<Airport[]>([]);
  const [open, setOpen] = useState(false);
  const last = useRef('');
  useEffect(() => { if (value) setText(apLabel(value)); }, [value?.code]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const q = text.trim();
    if (!open || q.length < 2 || (value && q === apLabel(value))) { setList([]); return; }
    const t = setTimeout(() => {
      last.current = q;
      stayApi<{ airports: Airport[] }>(`/flights/airports?q=${encodeURIComponent(q)}`)
        .then((r) => { if (last.current === q) setList(r.airports); })
        .catch(() => setList([]));
    }, 220);
    return () => clearTimeout(t);
  }, [text, open]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="form-group fl-ap">
      <label className="form-label" htmlFor={id}>{label}</label>
      <input id={id} className="form-control" value={text} autoComplete="off" placeholder="City or airport" onFocus={(e) => { setOpen(true); e.target.select(); }}
        onBlur={() => setTimeout(() => setOpen(false), 180)} onChange={(e) => setText(e.target.value)} />
      {open && list.length > 0 && (
        <ul className="fl-ap-list" role="listbox">
          {list.map((a) => (
            <li key={a.code}>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { onPick(a); setText(apLabel(a)); setOpen(false); }}>
                <b>{a.city || a.name} <span>{a.code}</span></b><small>{a.name}{a.country ? ` · ${countryName(a.country)}` : ''}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && <div className="cab-field-error">{error}</div>}
    </div>
  );
};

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

interface Pax { first_name: string; last_name: string; gender: string; birthday: string; nationality: string; doc_number: string; doc_expiry: string; doc_country: string }
const emptyPax = (): Pax => ({ first_name: '', last_name: '', gender: '', birthday: '', nationality: 'IN', doc_number: '', doc_expiry: '', doc_country: 'IN' });

const FlightBooker: React.FC<{ opts: FlightOptions }> = ({ opts }) => {
  const q0 = new URLSearchParams(window.location.search);
  const code = (k: string, d: string) => (/^[A-Za-z]{3}$/.test(q0.get(k) || '') ? (q0.get(k) as string).toUpperCase() : d);
  const [from, setFrom] = useState<Airport | null>({ code: code('from', 'BLR'), name: '', city: q0.get('fromName') || '', country: '' });
  const [to, setTo] = useState<Airport | null>({ code: code('to', 'DEL'), name: '', city: q0.get('toName') || '', country: '' });
  const [date, setDate] = useState(/^\d{4}-\d{2}-\d{2}$/.test(q0.get('date') || '') ? (q0.get('date') as string) : inDays(14));
  const [ret, setRet] = useState(/^\d{4}-\d{2}-\d{2}$/.test(q0.get('ret') || '') ? (q0.get('ret') as string) : '');
  const [round, setRound] = useState(!!ret);
  const [pax, setPax] = useState({ adults: Math.max(1, Number(q0.get('a')) || 1), children: Number(q0.get('c')) || 0, infants: Number(q0.get('i')) || 0 });
  const [cabin, setCabin] = useState(CABINS.some(([k]) => k === q0.get('cabin')) ? (q0.get('cabin') as string) : 'ECONOMY');

  const [results, setResults] = useState<{ flights: Flight[]; trip: Trip } | null>(null);
  const [sort, setSort] = useState<'price' | 'duration' | 'depart'>('price');
  const [stops, setStops] = useState<'any' | '0' | '1'>('any');
  const [airline, setAirline] = useState('');
  const [openKey, setOpenKey] = useState('');
  const [checked, setChecked] = useState<Checked | null>(null);
  const [people, setPeople] = useState<Pax[]>([]);
  const [contact, setContact] = useState({ first_name: '', last_name: '', email: '', phone_code: '91', mobile: '' });
  const [agree, setAgree] = useState(false);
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

  const find = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setBusy('search');
    setError('');
    setFields({});
    setChecked(null);
    setOpenKey('');
    try {
      const r = await stayApi<{ flights: Flight[]; trip: Trip }>('/flights/search', { from: from?.code || '', to: to?.code || '', date, return_date: round ? ret : '', ...pax, cabin });
      setResults(r);
      setAirline('');
      const u = new URLSearchParams({ from: r.trip.from, to: r.trip.to, date: r.trip.date, ...(r.trip.ret ? { ret: r.trip.ret } : {}), a: String(pax.adults), c: String(pax.children), i: String(pax.infants), cabin });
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
        offer_id: checked.fare.offerId, cabin, agree,
        passengers: people.map((p) => (passport ? p : { ...p, doc_number: '', doc_expiry: '', doc_country: '' })),
        contact: c
      });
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
    if (!started) return;
    let gone = false;
    loadPayScript()
      .then(() => {
        if (gone || !window.LiteAPIPayment) return;
        const box = document.getElementById('fl-pay');
        if (box) box.innerHTML = '';
        new window.LiteAPIPayment({
          publicKey: started.payment.publicKey,
          secretKey: started.payment.secretKey,
          returnUrl: started.payment.returnUrl,
          targetElement: '#fl-pay',
          appearance: { theme: 'flat' },
          options: { business: { name: 'TripGalileo' } }
        }).handlePayment();
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'The payment box could not load.'));
    return () => { gone = true; };
  }, [started]);

  const shown = useMemo(() => {
    if (!results) return [];
    const list = results.flights.filter((f) => (stops === 'any' || f.legs.every((l) => l.stops <= Number(stops))) && (!airline || f.airlines.includes(airline)));
    const by = { price: (f: Flight) => f.fares[0]!.total, duration: (f: Flight) => f.minutes || f.legs.reduce((s, l) => s + l.minutes, 0), depart: (f: Flight) => Date.parse(f.legs[0]!.dep) };
    return [...list].sort((a, b) => by[sort](a) - by[sort](b));
  }, [results, sort, stops, airline]);
  const airlines = useMemo(() => [...new Set((results?.flights || []).flatMap((f) => f.airlines))].sort(), [results]);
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
              <span>The names match the passports or IDs, and I accept the fare rules above{f.refundable ? '' : ' (this fare is non-refundable)'}.</span>
            </label>
            <FieldError f={fields} k="agree" />
            {error && <div className="form-error" role="alert">{error}</div>}
            <button type="submit" className="btn btn-primary cab-wide" disabled={!!busy}><Lock size={16} /> {busy === 'hold' ? 'Holding your seats…' : `Continue to payment · ${money(f.total, f.currency)}`}</button>
          </div>
        </form>
      </div>
    );
  }

  // ---- 1. search and 2. results
  return (
    <div ref={top}>
      <form className="enquiry-card fl-search" onSubmit={find} noValidate data-testid="fl-search">
        <div className="fl-trip" role="radiogroup" aria-label="Trip type">
          <button type="button" role="radio" aria-checked={!round} className={!round ? 'is-on' : ''} onClick={() => setRound(false)}>One way</button>
          <button type="button" role="radio" aria-checked={round} className={round ? 'is-on' : ''} onClick={() => { setRound(true); if (!ret) setRet(new Date(Date.parse(`${date}T12:00:00`) + 4 * 86400_000).toISOString().slice(0, 10)); }}>Round trip</button>
        </div>
        {opts.sandbox && <div className="world-test-note">Test mode, shown only to testers: tickets booked here are tests and no real money is taken.</div>}
        <div className="fl-row">
          <AirportBox id="fl-from" label="From *" value={from} onPick={setFrom} error={fields.from} />
          <button type="button" className="fl-swap" aria-label="Swap From and To" onClick={() => { setFrom(to); setTo(from); }}><ArrowLeftRight size={16} /></button>
          <AirportBox id="fl-to" label="To *" value={to} onPick={setTo} error={fields.to} />
          <div className="form-group">
            <label className="form-label" htmlFor="fl-date">Depart *</label>
            <input id="fl-date" type="date" min={inDays(0)} className="form-control" value={date} onChange={(e) => setDate(e.target.value)} />
            <FieldError f={fields} k="date" />
          </div>
          {round && (
            <div className="form-group">
              <label className="form-label" htmlFor="fl-ret">Return *</label>
              <input id="fl-ret" type="date" min={date || inDays(0)} className="form-control" value={ret} onChange={(e) => setRet(e.target.value)} />
              <FieldError f={fields} k="return_date" />
            </div>
          )}
        </div>
        <div className="fl-row fl-row-2">
          {(['adults', 'children', 'infants'] as const).map((k) => (
            <div className="form-group" key={k}>
              <label className="form-label" htmlFor={`fl-${k}`}>{k === 'adults' ? 'Adults (12+)' : k === 'children' ? 'Children (2–11)' : 'Infants (under 2)'}</label>
              <select id={`fl-${k}`} className="form-control" value={pax[k]} onChange={(e) => setPax((p) => ({ ...p, [k]: Number(e.target.value) }))}>
                {Array.from({ length: k === 'adults' ? 9 : k === 'children' ? 9 : 5 }, (_, n) => (k === 'adults' ? n + 1 : n)).map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
              <FieldError f={fields} k={k} />
            </div>
          ))}
          <div className="form-group">
            <label className="form-label" htmlFor="fl-cabin">Class</label>
            <select id="fl-cabin" className="form-control" value={cabin} onChange={(e) => setCabin(e.target.value)}>
              {CABINS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
            </select>
          </div>
          <button type="submit" className="btn btn-primary fl-go" disabled={!!busy}><Search size={16} /> {busy === 'search' ? 'Searching…' : 'Search flights'}</button>
        </div>
        {error && !results && <div className="form-error" role="alert">{error}</div>}
      </form>

      {busy === 'search' && <div className="fl-loading"><Plane size={20} /> Finding the best fares across airlines…</div>}
      {results && busy !== 'search' && (
        <div className="fl-results" data-testid="fl-results">
          {results.flights.length === 0 ? (
            <div className="cab-none"><p>No flights found for this route and date. Try another date or a nearby airport.</p></div>
          ) : (
            <>
              <div className="fl-bar">
                <b>{shown.length} of {plural(results.flights.length, 'flight')} · {results.trip.from} → {results.trip.to}{results.trip.ret ? ' and back' : ''} · {dayOf(results.trip.date)}{results.trip.ret ? ` – ${dayOf(results.trip.ret)}` : ''}</b>
                <div className="fl-tools">
                  <select aria-label="Sort" className="form-control" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
                    <option value="price">Cheapest first</option><option value="duration">Fastest first</option><option value="depart">Earliest departure</option>
                  </select>
                  <select aria-label="Stops" className="form-control" value={stops} onChange={(e) => setStops(e.target.value as typeof stops)}>
                    <option value="any">Any stops</option><option value="0">Non-stop only</option><option value="1">Up to 1 stop</option>
                  </select>
                  <select aria-label="Airline" className="form-control" value={airline} onChange={(e) => setAirline(e.target.value)}>
                    <option value="">All airlines</option>{airlines.map((a) => <option key={a} value={a}>{a}</option>)}
                  </select>
                </div>
              </div>
              {error && <div className="form-error" role="alert">{error}</div>}
              <div className="fl-list">
                {shown.map((f) => {
                  const open = openKey === f.key;
                  return (
                    <article key={f.key} className={`fl-card${open ? ' is-open' : ''}`}>
                      <div className="fl-card-main">
                        <Carrier f={f} />
                        <div className="fl-legs">{f.legs.map((l) => <LegLine key={l.dir} l={l} />)}</div>
                        <div className="fl-buy">
                          <small>from</small>
                          <b>{money(f.fares[0]!.total, f.fares[0]!.currency)}</b>
                          <small>{paxText(results.trip)}</small>
                          <button type="button" className="btn btn-primary btn-sm" onClick={() => setOpenKey(open ? '' : f.key)} aria-expanded={open}>{open ? 'Hide fares' : f.fares.length > 1 ? `${f.fares.length} fares` : 'Select'}</button>
                        </div>
                      </div>
                      {open && (
                        <div className="fl-fares">
                          {f.fares.map((x) => (
                            <div className="fl-fare" key={x.offerId}>
                              <div>
                                <b>{x.family || cabinName(results.trip.cabin)}</b>
                                <FareFacts f={x} />
                                {x.seatsLeft > 0 && x.seatsLeft < 6 && <small className="fl-left">Only {plural(x.seatsLeft, 'seat')} left at this fare</small>}
                              </div>
                              <div className="fl-fare-buy">
                                <b>{money(x.total, x.currency)}</b>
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
            </>
          )}
        </div>
      )}
    </div>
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
            {opts && !opts.on && (
              <div className="enquiry-card">
                <h2 className="enquiry-title">Online flight booking opens soon</h2>
                <p>Tell us where and when you want to fly, and our team sends you the best fares on WhatsApp.</p>
                <button type="button" className="btn btn-primary" onClick={() => navigate('/enquiry?notes=Flight%20request')}>Send a flight request</button>
              </div>
            )}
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
  return (
    <>
      <PageHero title="Your flight booking" subtitle="Keep this page: it shows your ticket and lets you cancel it." crumbs={[{ label: 'Home', to: '/' }, { label: 'Flights', to: '/flights' }, { label: 'Your booking' }]} />
      <div className="site-content-white">
        <section className="section-wrapper">
          <div className="container stay-wrap">
            {busy && !b && <div className="enquiry-card"><p>Booking your ticket with the airline… please keep this page open.</p></div>}
            {error && !b && <div className="enquiry-card"><div className="form-error" role="alert">{error}</div></div>}
            {b && (
              <div className={`enquiry-card${ok ? ' enquiry-success' : ''}`} data-testid="fl-booking">
                {ok ? <CheckCircle2 size={44} className="enquiry-success-icon" /> : null}
                <h3>{ok ? `Booked! Your reference is ${b.ref}` : `${b.statusText} · ${b.ref}`}</h3>
                {b.sandbox && <div className="world-test-note">Test booking: no real ticket, no real money.</div>}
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
                    {(b.cabinBag || b.checkedBag) && <tr><td>Baggage per person</td><td>{[b.cabinBag && `cabin ${b.cabinBag}`, b.checkedBag ? `check-in ${b.checkedBag}` : 'no check-in bag'].filter(Boolean).join(', ')}</td></tr>}
                    <tr className="stay-price-total"><td>Total paid</td><td>{money(b.total, b.currency)}</td></tr>
                    {b.refund && <tr><td>Refund</td><td>{money(b.refund.amount, b.currency)}{b.refund.fee ? ` (cancellation charge ${money(b.refund.fee, b.currency)})` : ''}</td></tr>}
                  </tbody>
                </table>
                {ok && <p className="cab-note">Carry a photo ID (a passport for international flights) for every traveller, and reach the airport at least 2 hours before departure (3 hours for international).</p>}
                {error && <div className="form-error" role="alert">{error}</div>}
                <div className="world-actions">
                  <button type="button" className="btn btn-outline" onClick={() => window.print()}><Printer size={15} /> Print</button>
                  {b.canCancel && !quote && <button type="button" className="btn btn-outline" disabled={busy} onClick={() => void askCancel()}>{busy ? 'Checking…' : 'Cancel booking'}</button>}
                </div>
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
