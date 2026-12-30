import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Pencil, PawPrint, Plus, Send } from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { DOMESTIC_DESTINATIONS } from '../../data/navDestinations';
import type { Fields } from '../../services/cabApi';
import { Field, Home, Journey, Options, Req, fieldsOf, getRequest, petHome, petOptions, said, saveOwner, saveRequest, showDate, submitRequest, today } from '../../services/pets';
import { Box, Checks, Paper, Papers, PetForm, RequestView, Say, useFirstBad, without } from './parts';

/**
 * A new pet travel request, in five steps: the trip, the pets, the owner, the papers, and check and sign. Which boxes
 * show depends on how they travel (the server's list). It is kept as a draft from step 1 on (?request=…), so nobody
 * starts again after a reload. Signing in is asked at the end of step 1, because pets and papers belong to an account.
 */
const STEPS = ['Trip', 'Pets', 'You', 'Papers', 'Check and sign'];
const KEEP = 'tg-pet-trip';
const START: Journey = { from_country: 'India', from_state: '', from_city: '', to_country: 'India', to_state: '', to_city: '', depart_date: '', round: false, return_date: '', passengers: '1', purpose: '', provider: '', service_no: '', pnr: '', transit: '' };
type Trip = { method: string; sub: string; journey: Journey; details: Record<string, string | number> };
/** what was typed before signing in survives the sign-in and the profile page after it */
const kept = (): Trip | null => { try { const t = JSON.parse(sessionStorage.getItem(KEEP) || '') as Trip; return t.journey && t.details ? t : null; } catch { return null; } };
const keep = (t: Trip | null) => { try { if (t) sessionStorage.setItem(KEEP, JSON.stringify(t)); else sessionStorage.removeItem(KEEP); } catch { /* private mode */ } };
/** every country by its English name, India first */
function countries(): string[] {
  const n = new Intl.DisplayNames(['en'], { type: 'region', fallback: 'none' }), out = new Set<string>(), no = ['EU', 'EZ', 'UN', 'ZZ', 'QO', 'XA', 'XB', 'AN', 'SU', 'YU', 'CS', 'DD', 'FX', 'TP', 'ZR', 'BU', 'CP', 'DG', 'EA', 'IC', 'TA', 'AC', 'YD', 'VD', 'HV', 'DY', 'RH', 'NH', 'CQ', 'CT', 'FQ', 'JT', 'MI', 'NQ', 'NT', 'PC', 'PU', 'PZ', 'VD', 'WK', 'UK', 'AQ', 'BV', 'HM', 'TF', 'UM'];
  for (let a = 65; a < 91; a++) for (let b = 65; b < 91; b++) { const c = String.fromCharCode(a, b); if (!no.includes(c)) { const x = n.of(c); if (x && !/unknown/i.test(x)) out.add(x); } }
  out.delete('India');
  return ['India', ...[...out].sort((x, y) => x.localeCompare(y))];
}
/** nothing to weigh or measure yet */
const noCarrier = (d: Trip['details']) => String(d.carrier || '').startsWith('I do not');
const STATES = [...new Set(DOMESTIC_DESTINATIONS.map((d) => d.state))];

/** the owner signs with a finger or the mouse */
const Sign: React.FC<{ onChange: (png: string) => void; bad?: string }> = ({ onChange, bad }) => {
  const c = useRef<HTMLCanvasElement>(null), last = useRef<[number, number] | null>(null), [some, setSome] = useState(false);
  const at = (e: React.PointerEvent): [number, number] => { const r = c.current!.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 600, ((e.clientY - r.top) / r.height) * 180]; };
  const draw = (e: React.PointerEvent) => { if (!last.current) return; const x = c.current!.getContext('2d')!, p = at(e); x.lineWidth = 3; x.lineCap = 'round'; x.strokeStyle = '#191E3B'; x.beginPath(); x.moveTo(...last.current); x.lineTo(...p); x.stroke(); last.current = p; };
  const up = () => { if (!last.current) return; last.current = null; setSome(true); onChange(c.current!.toDataURL('image/png')); };
  return (
    <div className={`pw-sign${bad ? ' is-bad' : ''}`}>
      <span className="form-label">Your signature *</span>
      <canvas ref={c} width={600} height={180} aria-label="Sign here with your finger or mouse" data-testid="pet-sign" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); last.current = at(e); draw(e); }} onPointerMove={draw} onPointerUp={up} onPointerCancel={up} />
      <div className="pw-row">{bad ? <small className="pw-bad">{bad}</small> : <small className="pw-tip">Sign in the box with your finger or mouse.</small>}{some && <button type="button" className="pw-link" onClick={() => { c.current!.getContext('2d')!.clearRect(0, 0, 600, 180); setSome(false); onChange(''); }}>Clear</button>}</div>
    </div>
  );
};

export const PetRequest: React.FC = () => {
  const { client, clientReady, openSignIn } = useSite();
  const [opt, setOpt] = useState<Options | null>(null), [home, setHome] = useState<Home | null>(null), [req, setReq] = useState<Req | null>(null);
  const [step, setStep] = useState(0), [sent, setSent] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState(''), [bad, setBad] = useState<Fields>({});
  const [trip, setTrip] = useState<Trip>(() => kept() || { method: '', sub: '', journey: START, details: {} });
  const [chosen, setChosen] = useState<number[]>([]), [edit, setEdit] = useState<number | null>(null), [owner, setOwner] = useState<Record<string, string>>({}), [sign, setSign] = useState({ name: '', accept: false, signature: '' });
  const top = useRef<HTMLDivElement>(null), box = useRef<HTMLDivElement>(null), lands = useMemo(countries, []);
  useFirstBad(bad, box);

  useEffect(() => { petOptions().then(setOpt, (e) => setError(said(e))); }, []);
  // signed in: their pets and details, and the draft in the address bar
  useEffect(() => {
    if (!client) return;
    const id = new URLSearchParams(window.location.search).get('request');
    petHome().then(async (h) => {
      setHome(h); setOwner({ ...h.owner });
      if (!id) return;
      const r = await getRequest(id);
      setReq(r); setTrip({ method: r.method, sub: r.sub, journey: { ...START, ...r.journey, round: !!Number(r.journey.round) }, details: r.details }); setChosen(r.petIds);
      if (r.status === 'draft') setStep(r.petIds.length ? (h.owner.id_number ? 3 : 2) : 1);
    }).catch((e) => setError(said(e)));
  }, [client?.id]);

  if (!opt) return <div className="enquiry-card pw-card">{error ? <Say text={error} /> : <p>Opening…</p>}</div>;
  if (req && home && req.status !== 'draft') return <div className="enquiry-card pw-card" ref={top}><RequestView opt={opt} home={home} req={req} sent={sent} onReq={setReq} onHome={setHome} /></div>;

  const m = opt.methods.find((x) => x.key === trip.method), J = trip.journey, abroad = J.from_country !== J.to_country;
  const go = (n: number) => { setStep(n); setError(''); setBad({}); window.setTimeout(() => top.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 30); };
  const change = (k: string, v: string | boolean) => { setError(''); setBad(without(bad, k)); setTrip({ ...trip, journey: { ...J, [k]: v } }); };
  const detail = (k: string, v: string) => { setError(''); setBad(without(bad, k)); setTrip({ ...trip, details: { ...trip.details, [k]: v } }); };
  const method = (k: string) => { const x = opt.methods.find((y) => y.key === k)!; setBad({}); setTrip({ ...trip, method: k, sub: x.subs[0].key, journey: { ...J, provider: '', service_no: '', pnr: '' }, details: {} }); };
  const run = async (fn: () => Promise<void>) => { setBusy(true); setError(''); setBad({}); try { await fn(); } catch (e) { setError(said(e)); setBad(fieldsOf(e)); } finally { setBusy(false); } };
  const store = async (pets?: number[]) => {
    const details = noCarrier(trip.details) ? Object.fromEntries(Object.entries(trip.details).filter(([k]) => !/^carrier_/.test(k))) : trip.details;
    const r = await saveRequest({ ...trip, details, id: req?.id, ...(pets ? { pets } : {}) });
    setReq(r); keep(null);
    window.history.replaceState(null, '', `${window.location.pathname}?request=${r.id}`);
    return r;
  };
  const next = () => {
    if (step === 0) {
      if (!m) { setBad({ method: 'Choose how you are travelling.' }); return; }
      const save = () => run(async () => { const h = home || (await petHome()); if (!home) { setHome(h); setOwner({ ...h.owner }); } await store(); if (!h.pets.length) setEdit(0); go(1); });
      if (client) { void save(); return; }
      keep(trip);
      openSignIn(() => { void save(); }, 'otp');
      return;
    }
    if (step === 1) void run(async () => { await store(chosen); const few = home!.pets.find((p) => chosen.includes(p.id) && home!.docs.filter((d) => d.kind === 'photo' && d.pet === p.id && ['uploaded', 'review', 'verified'].includes(d.status)).length < opt.minPhotos); if (few) { setError(`Please add at least ${opt.minPhotos} photos of ${few.name}.`); return; } go(2); });
    if (step === 2) void run(async () => { const h = await saveOwner(owner); setHome(h); setOwner({ ...h.owner }); setReq(await getRequest(req!.id)); go(3); });
    if (step === 3) void run(async () => { setReq(await getRequest(req!.id)); setSign({ ...sign, name: '' }); go(4); });
    if (step === 4) void run(async () => { const r = await submitRequest(req!.id, sign); setSent(true); setReq(r); window.setTimeout(() => top.current?.scrollIntoView({ block: 'start' }), 30); });
  };
  const jb = (key: string, label: string, type: Field['type'] = 'text', o: Partial<Field> & { list?: string[]; min?: string } = {}) => { const { list, min, ...f } = o; return <Box f={{ key, label, type, ...f }} id={`trip-${key}`} value={J[key] as string} bad={bad[key]} list={list} min={min} onChange={(v) => change(key, v)} />; };
  const ob = (key: string, label: string, o: Partial<Field> = {}) => <Box f={{ key, label, type: 'text', must: true, ...o }} id={`own-${key}`} value={owner[key]} bad={bad[key]} onChange={(v) => { setError(''); setBad(without(bad, key)); setOwner({ ...owner, [key]: v }); }} />;
  const both = Number(trip.details.carrier_kg) || 0;

  return (
    <div className="enquiry-card pw-card" ref={top} data-testid="pet-travel">
      <h2 className="enquiry-title"><PawPrint size={22} aria-hidden="true" /> Travel with your pet</h2>
      <ol className="pw-steps">{STEPS.map((s, i) => <li key={s} className={i === step ? 'is-now' : i < step ? 'is-past' : ''}>{i < step ? <button type="button" onClick={() => go(i)}>{i + 1}. {s}</button> : <span aria-current={i === step ? 'step' : undefined}>{i + 1}. {s}</span>}</li>)}</ol>
      <div ref={box}>
        {step === 0 && <section data-testid="step-trip">
          <h3 className="pw-sub">How are you travelling?</h3>
          <div className={`pw-pick${bad.method ? ' is-bad' : ''}`} role="radiogroup" aria-label="How are you travelling?">{opt.methods.map((x) => <label key={x.key} className={trip.method === x.key ? 'is-on' : ''}><input type="radio" name="pet-method" checked={trip.method === x.key} onChange={() => method(x.key)} />{x.label}</label>)}{bad.method && <small className="pw-bad">{bad.method}</small>}</div>
          {m && m.subs.length > 1 && <div className="pw-pick" role="radiogroup" aria-label={m.label}>{m.subs.map((x) => <label key={x.key} className={trip.sub === x.key ? 'is-on' : ''}><input type="radio" name="pet-sub" checked={trip.sub === x.key} onChange={() => { setBad({}); setTrip({ ...trip, sub: x.key }); }} />{x.label}</label>)}</div>}
          {m && <>
            <h3 className="pw-sub">Your journey</h3>
            <div className="pw-grid is-3 is-places">
              {jb('from_country', 'From country', 'select', { must: true, options: lands })}{jb('from_state', 'From state', 'text', { must: true, list: J.from_country === 'India' ? STATES : undefined })}{jb('from_city', 'From city', 'text', { must: true })}
              {jb('to_country', 'To country', 'select', { must: true, options: lands })}{jb('to_state', 'To state', 'text', { must: true, list: J.to_country === 'India' ? STATES : undefined })}{jb('to_city', 'To city', 'text', { must: true })}
            </div>
            <div className="pw-pick" role="radiogroup" aria-label="One way or round trip">{[[false, 'One way'], [true, 'Round trip']].map(([v, l]) => <label key={String(l)} className={!!J.round === v ? 'is-on' : ''}><input type="radio" name="pet-round" checked={!!J.round === v} onChange={() => setTrip({ ...trip, journey: { ...J, round: v as boolean, return_date: '' } })} />{l}</label>)}</div>
            <div className="pw-grid">
              {jb('depart_date', 'Travel date', 'date', { must: true, min: today() })}{J.round && jb('return_date', 'Return date', 'date', { must: true, min: String(J.depart_date || today()) })}
              {jb('passengers', 'People travelling', 'number', { must: true })}{jb('purpose', 'Reason for the trip', 'select', { options: opt.purposes })}
              {m.key !== 'train' && !(m.key === 'car' && trip.sub === 'personal') && jb('provider', m.provider, 'text', { hint: 'Leave empty if you have not decided', list: opt.operators.filter((o) => o.method === m.key).map((o) => o.name) })}
              {m.number && jb('service_no', m.number, 'text', { hint: 'If you have it' })}{m.number && jb('pnr', 'PNR', 'text', { hint: 'If you have booked' })}{abroad && jb('transit', 'Countries on the way', 'text', { hint: 'For example: Qatar' })}
            </div>
            <h3 className="pw-sub">{m.label} details</h3>
            <div className="pw-grid">{m.fields.filter((f) => !(noCarrier(trip.details) && /^carrier_/.test(f.key))).map((f) => <Box key={f.key} f={f} id={`det-${f.key}`} value={trip.details[f.key]} bad={bad[f.key]} min={f.type === 'date' ? today() : undefined} onChange={(v) => detail(f.key, v)} />)}</div>
            {trip.details.pet_booking === 'Booked' && <p className="pw-hint">Please add the railway receipt in the Papers step.</p>}
          </>}
        </section>}

        {step === 1 && home && <section data-testid="step-pets">
          <h3 className="pw-sub">Which pets are travelling?</h3>
          {home.pets.map((p) => edit === p.id ? <PetForm key={p.id} pet={p} onSaved={(h) => { setHome(h); setEdit(null); }} onClose={() => setEdit(null)} /> : (
            <div key={p.id} className={`pw-petcard${chosen.includes(p.id) ? ' is-on' : ''}`} data-testid={`pet-${p.name}`}>
              <div className="pw-petcard-head"><label><input type="checkbox" checked={chosen.includes(p.id)} onChange={() => { setBad({}); setChosen(chosen.includes(p.id) ? chosen.filter((x) => x !== p.id) : [...chosen, p.id]); }} /><span><b>{p.name}</b><small>{p.breed}, {p.age}, {p.weight} kg{m?.key === 'flight' && both ? ` (${Math.round((p.weight + both) * 10) / 10} kg with the carrier)` : ''}</small></span></label><button type="button" className="pw-link" onClick={() => setEdit(p.id)}><Pencil size={13} /> Edit</button></div>
              {chosen.includes(p.id) && <ul className="pw-papers is-one"><Paper opt={opt} kind="photo" must pet={p} docs={home.docs.filter((d) => d.kind === 'photo' && d.pet === p.id)} onHome={(h) => { setHome(h); setError(''); }} /></ul>}
            </div>))}
          {bad.pets && <small className="pw-bad">{bad.pets}</small>}
          {edit === 0 ? <><h3 className="pw-sub">Tell us about your pet</h3><PetForm onSaved={(h) => { setHome(h); setChosen([...chosen, h.pet]); setEdit(null); }} onClose={home.pets.length ? () => setEdit(null) : undefined} /></> : <button type="button" className="pw-link" onClick={() => setEdit(0)} data-testid="pet-add"><Plus size={14} /> Add {home.pets.length ? 'another' : 'a'} pet</button>}
        </section>}

        {step === 2 && <section data-testid="step-owner">
          <h3 className="pw-sub">About you</h3>
          <div className="pw-grid is-3">
            {ob('name', 'Full legal name', { hint: 'As on your ID' })}{ob('mobile', 'Mobile with country code', { hint: 'For example: +91 98765 43210' })}{ob('email', 'Email')}
            {ob('address', 'Home address', { type: 'long' })}
            {ob('id_type', 'Government ID', { type: 'select', options: opt.idTypes })}{ob('id_number', 'ID number', { hint: owner.id_type === 'Aadhaar' ? 'We keep only the last 4 digits' : '' })}<span className="pw-gap" />
            {ob('emergency_name', 'Emergency contact name')}{ob('emergency_phone', 'Emergency contact phone')}
          </div>
        </section>}

        {step === 3 && home && req && <section data-testid="step-papers">
          <p className="pw-lead">This is what your trip needs. Add what you have now (PDF, JPG or PNG, up to 5 MB each). You can add the rest later in your account, under My Pets.</p>
          <Papers opt={opt} home={home} req={req} onHome={(h) => { setHome(h); void getRequest(req.id).then(setReq, (e) => setError(said(e))); }} />
        </section>}

        {step === 4 && home && req && <section data-testid="step-sign">
          <h3 className="pw-sub">Your request {req.ref}</h3>
          <dl className="pw-facts"><dt>Trip</dt><dd>{req.from} to {req.to}, {m?.label}</dd><dt>Date</dt><dd>{showDate(req.depart)}{req.back ? `, back ${showDate(req.back)}` : ''}</dd><dt>Pets</dt><dd>{req.pets.join(', ')}</dd><dt>Papers to send later</dt><dd>{req.missing.map((x) => (x.petName ? `${x.label} (${x.petName})` : x.label)).join(', ') || 'None'}</dd></dl>
          {req.checks.length > 0 && <h3 className="pw-sub">Travel rules</h3>}<Checks list={req.checks} />
          <h3 className="pw-sub">Owner declaration</h3>
          <ol className="pw-declare">{opt.declaration.lines.map((l) => <li key={l}>{l}</li>)}</ol>
          <div className={`pw-agree${bad.accept ? ' is-bad' : ''}`}><label><input type="checkbox" checked={sign.accept} onChange={(e) => { setBad(without(bad, 'accept')); setSign({ ...sign, accept: e.target.checked }); }} data-testid="pet-accept" /> I declare that all of this is true, for {req.pets.join(', ')}.</label>{bad.accept && <small className="pw-bad">{bad.accept}</small>}</div>
          <Box f={{ key: 'sign_name', label: 'Type your full name', type: 'text', must: true, hint: owner.name }} id="sign-name" value={sign.name} bad={bad.sign_name} onChange={(v) => { setBad(without(bad, 'sign_name')); setSign({ ...sign, name: v }); }} />
          <Sign bad={bad.signature} onChange={(signature) => { setBad((b) => without(b, 'signature')); setSign((s) => ({ ...s, signature })); }} />
        </section>}
      </div>
      <Say text={error} />
      {clientReady && (step === 0 || home) && !(step === 1 && edit !== null) && <div className="pw-nav">
        {step > 0 ? <button type="button" className="pw-link" onClick={() => go(step - 1)}><ArrowLeft size={15} /> Back</button> : <span />}
        <button type="button" className="btn btn-primary" disabled={busy} onClick={next} data-testid="pet-next">{busy ? 'Please wait…' : step === 4 ? <><Send size={16} /> Sign and send my request</> : <>Next: {STEPS[step + 1]} <ArrowRight size={16} /></>}</button>
      </div>}
      {step === 0 && clientReady && !client && <p className="pw-small">Next we ask you to sign in, so your pet's papers stay private and you can follow your request.</p>}
    </div>
  );
};
