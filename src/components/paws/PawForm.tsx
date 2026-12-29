import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, FileText, MessageCircle, PawPrint, Plus, Send, Upload, X } from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { CabApiError, Fields } from '../../services/cabApi';
import { Paper, PawStatus, TYPES, Trip, papersFor, pawStatus, said, sendPaper, sendPaws } from '../../services/paws';
import { generateWhatsAppLink } from '../../utils/whatsapp';

/**
 * Travelling with a pet: the trip, the pet, its papers and how to reach the owner. It goes to the CRM's own page,
 * Paws. Papers can also come later, with the private link our team sends (/pet-friendly#papers=…).
 */
const TRIPS: { k: Trip; l: string }[] = [{ k: 'in', l: 'Within India' }, { k: 'out', l: 'From India to abroad' }, { k: 'to', l: 'From abroad to India' }];
const NEEDS = [{ k: 'flight', l: 'Flight' }, { k: 'cab', l: 'Cab' }, { k: 'stay', l: 'Pet-friendly stay' }, { k: 'papers', l: 'Help with papers' }];
const BREEDS = ['Beagle', 'Labrador Retriever', 'Golden Retriever', 'German Shepherd', 'Indie', 'Pug', 'Shih Tzu', 'Pomeranian', 'Husky', 'Rottweiler', 'French Bulldog', 'Cocker Spaniel', 'Dachshund', 'Lhasa Apso', 'Persian cat', 'Indian cat', 'Mixed'];
const SHORT_NOSE = /pug|bulldog|shih|boxer|persian|lhasa|boston|pekin|himalayan/i;
type Pet = { kind: string; name: string; breed: string; age: string; sex: string; weight: string };
const newPet = (): Pet => ({ kind: 'Dog', name: '', breed: '', age: '', sex: '', weight: '' });
/** today where the visitor is, as a date box wants it */
const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };

const PaperRow: React.FC<{ p: Paper; names: string[]; busy?: boolean; off?: boolean; onAdd: (f: File[]) => void; onDrop?: (i: number) => void }> = ({ p, names, busy, off, onAdd, onDrop }) => (
  <li className={names.length ? 'is-in' : ''} data-testid={`paw-paper-${p.kind}`}>
    <div>
      <b>{p.label}{!p.must && <small> if you have it</small>}</b>
      <p>{p.why}</p>
      {names.map((n, i) => <span key={`${n}${i}`} className="pw-file"><FileText size={13} /> <i>{n}</i>{onDrop && <button type="button" onClick={() => onDrop(i)} aria-label={`Remove ${n}`}><X size={13} /></button>}</span>)}
    </div>
    {!off && <label className="pw-add">
      <Upload size={14} /> {busy ? 'Sending…' : names.length ? 'Add more' : 'Add file'}
      <input type="file" accept={TYPES} multiple disabled={busy} aria-label={`Add file: ${p.label}`} onChange={(e) => { const f = [...(e.target.files || [])]; e.target.value = ''; if (f.length) onAdd(f); }} />
    </label>}
  </li>
);

/** after sending, and behind the private link: which papers are in, and adding the rest */
export const PawPapers: React.FC<{ token: string; sent?: boolean; failed?: string }> = ({ token, sent, failed }) => {
  const { tenant } = useSite();
  const [s, setS] = useState<PawStatus | null>(null);
  const [error, setError] = useState(failed || '');
  const [busy, setBusy] = useState('');
  useEffect(() => { pawStatus(token).then(setS, (e) => setError(said(e))); }, [token]);
  if (!s) return <div className="enquiry-card pw-card">{error ? <div className="form-error" role="alert">{error}</div> : <p>Opening…</p>}</div>;
  const add = async (kind: string, files: File[]) => {
    setBusy(kind); setError('');
    try { for (const f of files) setS(await sendPaper(token, kind, f)); } catch (e) { setError(said(e)); } finally { setBusy(''); }
  };
  const list = papersFor(s.trip, s.flying), miss = list.filter((p) => p.must && !s.have.some((h) => h.kind === p.kind));
  return (
    <div className="enquiry-card pw-card" data-testid={sent ? 'paw-done' : 'paw-papers'}>
      <div className="pw-done">
        <CheckCircle2 size={36} />
        <div>
          <h2>{sent ? `Thank you, ${s.first}!` : `Papers for your trip to ${s.to}`}</h2>
          <p>{sent ? <>We have your request <b>{s.ref}</b>. Our team will message you on WhatsApp.</> : <>Request <b>{s.ref}</b>. Only our team can see your papers.</>}{' '}
            {miss.length ? 'You can add the missing papers here now, or send them to us later.' : 'We have all the papers we need for now.'}</p>
        </div>
      </div>
      {error && <div className="form-error" role="alert">{error}</div>}
      <ul className="pw-papers">
        {list.map((p) => <PaperRow key={p.kind} p={p} names={s.have.filter((h) => h.kind === p.kind).map((h) => h.name)} busy={busy === p.kind} off={s.closed} onAdd={(f) => void add(p.kind, f)} />)}
      </ul>
      <a className="enquiry-wa-link" href={generateWhatsAppLink(tenant.whatsappNumber, `Hi ${tenant.agencyName}, this is about my pet travel request ${s.ref}.`)} target="_blank" rel="noopener noreferrer"><MessageCircle size={14} /> Chat with us on WhatsApp</a>
    </div>
  );
};

export const PawForm: React.FC = () => {
  const { client } = useSite();
  const [f, setF] = useState({
    name: String(client?.display_name || client?.name || ''), mobile: String(client?.mobile || ''), email: String(client?.email || ''),
    trip: 'in' as Trip, from: '', to: '', date: '', back: '', people: 1, seat: 'advise', carrier: '', notes: '', website: ''
  });
  const [needs, setNeeds] = useState<string[]>(['flight', 'papers']);
  const [pets, setPets] = useState<Pet[]>([newPet()]);
  const [files, setFiles] = useState<Record<string, File[]>>({});
  const [bad, setBad] = useState<Fields>({});
  const [error, setError] = useState('');
  const [doing, setDoing] = useState('');
  const [done, setDone] = useState<{ token: string; failed: string } | null>(null);
  const box = useRef<HTMLFormElement>(null), top = useRef<HTMLDivElement>(null);
  // signed in while the page was opening: fill what is still empty
  useEffect(() => { if (client) setF((o) => ({ ...o, name: o.name || String(client.display_name || client.name || ''), mobile: o.mobile || String(client.mobile || ''), email: o.email || String(client.email || '') })); }, [client]);
  useEffect(() => { if (error) box.current?.querySelector<HTMLElement>('.is-bad input, .is-bad select')?.focus(); }, [error]);
  useEffect(() => { if (done) top.current?.scrollIntoView({ block: 'center' }); }, [done]);

  const flying = needs.includes('flight'), papers = papersFor(f.trip, flying);
  // a box someone is filling in is no longer marked
  const clear = (id: string) => setBad((b) => (b[id] ? Object.fromEntries(Object.entries(b).filter(([k]) => k !== id)) : b));
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => { clear(k); setF({ ...f, [k]: k === 'people' ? Number(e.target.value) : e.target.value }); };
  const setPet = (i: number, k: keyof Pet) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { clear(`pet${i}.${k}`); setPets(pets.map((p, n) => (n === i ? { ...p, [k]: e.target.value } : p))); };
  const field = (id: string, label: string, input: React.ReactElement) => (
    <div className={`form-group${bad[id] ? ' is-bad' : ''}`}><label className="form-label" htmlFor={`paw-${id}`}>{label}</label>{React.cloneElement(input as React.ReactElement<Record<string, unknown>>, { id: `paw-${id}`, className: 'form-control', 'aria-invalid': !!bad[id] })}{bad[id] && <small className="pw-bad">{bad[id]}</small>}</div>
  );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (doing) return;
    setError(''); setBad({}); setDoing('Sending…');
    try {
      const { token } = await sendPaws({ ...f, seat: flying ? f.seat : '', needs, pets });
      const all = papers.flatMap((p) => (files[p.kind] || []).map((file) => ({ kind: p.kind, file }))), failed: string[] = [];
      for (const [i, x] of all.entries()) {
        setDoing(`Sending paper ${i + 1} of ${all.length}…`);
        await sendPaper(token, x.kind, x.file).catch((err) => failed.push(`${x.file.name}: ${said(err)}`));
      }
      setDone({ token, failed: failed.length ? `Your request is saved, but these files did not arrive. Please add them again below. ${failed.join(' ')}` : '' });
    } catch (err) {
      if (err instanceof CabApiError) setBad(err.fields);
      setError(said(err));
    } finally { setDoing(''); }
  };

  if (done) return <div ref={top}><PawPapers token={done.token} sent failed={done.failed} /></div>;
  return (
    <form ref={box} className="enquiry-card pw-card" onSubmit={submit} noValidate data-testid="paw-form">
      <h2 className="enquiry-title"><PawPrint size={22} aria-hidden="true" /> Travel with your pet</h2>
      <p className="pw-lead">Tell us about your trip and your pet. We arrange the rest and check the papers with you.</p>

      <fieldset><legend>1. Your trip</legend>
        <div className="pw-pick" role="radiogroup" aria-label="Where are you travelling?">
          {TRIPS.map((t) => <label key={t.k} className={f.trip === t.k ? 'is-on' : ''}><input type="radio" name="paw-trip" checked={f.trip === t.k} onChange={() => setF({ ...f, trip: t.k })} />{t.l}</label>)}
        </div>
        <div className="pw-grid">
          {field('from', 'From *', <input value={f.from} onChange={set('from')} placeholder={f.trip === 'to' ? 'City, country' : 'City'} maxLength={100} />)}
          {field('to', 'To *', <input value={f.to} onChange={set('to')} placeholder={f.trip === 'out' ? 'City, country' : 'City'} maxLength={100} />)}
          {field('date', 'Travel date *', <input type="date" min={today()} value={f.date} onChange={set('date')} />)}
          {field('back', 'Return date', <input type="date" min={f.date || today()} value={f.back} onChange={set('back')} />)}
        </div>
        <div className={`form-group${bad.needs ? ' is-bad' : ''}`}>
          <span className="form-label">What do you need? *</span>
          <div className="pw-pick">
            {NEEDS.map((n) => <label key={n.k} className={needs.includes(n.k) ? 'is-on' : ''}><input type="checkbox" checked={needs.includes(n.k)} onChange={() => { clear('needs'); setNeeds(needs.includes(n.k) ? needs.filter((x) => x !== n.k) : [...needs, n.k]); }} />{n.l}</label>)}
          </div>
          {bad.needs && <small className="pw-bad">{bad.needs}</small>}
        </div>
        <div className="pw-grid">
          {field('people', 'People travelling', <select value={f.people} onChange={set('people')}>{[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => <option key={n}>{n}</option>)}</select>)}
          {flying && field('seat', 'How should your pet fly?', <select value={f.seat} onChange={set('seat')}><option value="advise">Tell me what is possible</option><option value="cabin">With me in the cabin (small pets)</option><option value="hold">In the hold</option></select>)}
          {field('carrier', 'Do you have a carrier?', <select value={f.carrier} onChange={set('carrier')}><option value="">Choose</option><option value="yes">Yes</option><option value="no">No, help me choose</option></select>)}
        </div>
      </fieldset>

      <fieldset><legend>2. Your pet</legend>
        {pets.map((p, i) => (
          <div key={i} className="pw-pet">
            {pets.length > 1 && <div className="pw-pet-head"><b>Pet {i + 1}</b><button type="button" onClick={() => { setBad({}); setPets(pets.filter((_, n) => n !== i)); }}><X size={14} /> Remove</button></div>}
            <div className="pw-grid">
              {field(`pet${i}.kind`, 'Pet *', <select value={p.kind} onChange={setPet(i, 'kind')}><option>Dog</option><option>Cat</option><option>Bird</option><option>Other</option></select>)}
              {field(`pet${i}.name`, 'Name', <input value={p.name} onChange={setPet(i, 'name')} maxLength={60} placeholder="Bruno" />)}
              {field(`pet${i}.breed`, 'Breed *', <input value={p.breed} onChange={setPet(i, 'breed')} list="paw-breeds" maxLength={80} placeholder="Beagle" autoComplete="off" />)}
              {field(`pet${i}.age`, 'Age *', <input value={p.age} onChange={setPet(i, 'age')} maxLength={40} placeholder="2 years" />)}
              {field(`pet${i}.sex`, 'Sex', <select value={p.sex} onChange={setPet(i, 'sex')}><option value="">Choose</option><option>Male</option><option>Female</option></select>)}
              {field(`pet${i}.weight`, 'Weight in kg *', <input type="number" inputMode="decimal" min={0} max={150} step={0.1} value={p.weight} onChange={setPet(i, 'weight')} placeholder="9.5" />)}
            </div>
            {flying && SHORT_NOSE.test(p.breed) && <p className="pw-hint">Many airlines have extra rules for short-nosed breeds, or do not take them in the hold. We check this for you before you book.</p>}
          </div>
        ))}
        <datalist id="paw-breeds">{BREEDS.map((b) => <option key={b} value={b} />)}</datalist>
        {bad.pets && <small className="pw-bad">{bad.pets}</small>}
        {pets.length < 4 && <button type="button" className="pw-more" onClick={() => setPets([...pets, newPet()])}><Plus size={14} /> Add another pet</button>}
      </fieldset>

      <fieldset><legend>3. Papers</legend>
        <p className="pw-lead">This is what your trip needs. Add what you have now; you can send the rest later. PDF or photo, up to 5 MB each.</p>
        <ul className="pw-papers">
          {papers.map((p) => <PaperRow key={p.kind} p={p} names={(files[p.kind] || []).map((x) => x.name)} off={!!doing}
            onAdd={(l) => setFiles({ ...files, [p.kind]: [...(files[p.kind] || []), ...l].slice(0, 4) })} onDrop={(i) => setFiles({ ...files, [p.kind]: files[p.kind].filter((_, n) => n !== i) })} />)}
        </ul>
      </fieldset>

      <fieldset><legend>4. How we reach you</legend>
        <div className="pw-grid is-3">
          {field('name', 'Full name *', <input value={f.name} onChange={set('name')} autoComplete="name" maxLength={120} />)}
          {field('mobile', 'WhatsApp number *', <input type="tel" inputMode="tel" value={f.mobile} onChange={set('mobile')} placeholder="98765 43210" autoComplete="tel" maxLength={24} />)}
          {field('email', 'Email', <input type="email" value={f.email} onChange={set('email')} placeholder="name@example.com" autoComplete="email" maxLength={190} />)}
        </div>
        {field('notes', 'Anything we should know?', <textarea rows={2} value={f.notes} onChange={set('notes')} maxLength={1000} placeholder="Medicines, fears, first flight…" />)}
        <input className="pw-trap" name="website" value={f.website} onChange={set('website')} tabIndex={-1} autoComplete="off" aria-hidden="true" />
      </fieldset>

      {error && <div className="form-error" role="alert">{error}</div>}
      <button type="submit" className="btn btn-primary pw-go" disabled={!!doing} data-testid="paw-send"><Send size={16} /> {doing || 'Send my request'}</button>
      <p className="pw-small">Only our team sees your papers, and only to arrange this trip. The airline and the country you travel to have the last word on pets.</p>
    </form>
  );
};
