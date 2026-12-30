import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Download, FileText, HelpCircle, Upload, X } from 'lucide-react';
import type { Fields } from '../../services/cabApi';
import { Doc, FILES, Field, Home, Options, PHOTOS, Pet, Req, cancelRequest, fieldsOf, getRequest, petFile, removeDoc, said, savePet, sendDoc, showDate, today } from '../../services/pets';

/** The parts the pet travel form and "My Pets" in the account share: boxes, a pet's profile, its papers, and one request. */
type Val = string | number | boolean | null | undefined;
export const Box: React.FC<{ f: Field; id: string; value: Val; bad?: string; onChange: (v: string) => void; list?: string[]; min?: string; max?: string }> = ({ f, id, value, bad, onChange, list, min, max }) => {
  const p = { id, className: 'form-control', value: String(value ?? ''), 'aria-invalid': !!bad, onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => onChange(e.target.value) };
  return (
    <div className={`form-group${bad ? ' is-bad' : ''}${f.type === 'long' ? ' is-wide' : ''}`}>
      <label className="form-label" htmlFor={id}>{f.label}{f.must && ' *'}</label>
      {f.type === 'select' ? <select {...p}><option value="">Choose</option>{f.options!.map((o) => <option key={o}>{o}</option>)}</select>
        : f.type === 'long' ? <textarea {...p} rows={2} maxLength={400} />
          : <input {...p} type={f.type} list={list ? `${id}-list` : undefined} min={f.type === 'number' ? 0 : min} max={max} step={f.type === 'number' ? 0.1 : undefined} inputMode={f.type === 'number' ? 'decimal' : undefined} maxLength={f.type === 'text' ? 500 : undefined} />}
      {list && <datalist id={`${id}-list`}>{list.map((x) => <option key={x} value={x} />)}</datalist>}
      {bad ? <small className="pw-bad">{bad}</small> : f.hint && <small className="pw-tip">{f.hint}</small>}
    </div>
  );
};
export const Say: React.FC<{ text: string }> = ({ text }) => (text ? <div className="form-error" role="alert">{text}</div> : null);
/** puts the cursor in the first marked box, each time the server marks some */
export function useFirstBad(bad: Fields, box: React.RefObject<HTMLElement | null>) {
  const n = useRef(0);
  useEffect(() => {
    const now = Object.keys(bad).length;
    if (now > n.current) (box.current?.querySelector<HTMLElement>('.is-bad input, .is-bad select, .is-bad textarea, .is-bad canvas') || box.current?.querySelector<HTMLElement>('.is-bad'))?.scrollIntoView({ block: 'center' });
    if (now > n.current) box.current?.querySelector<HTMLElement>('.is-bad input, .is-bad select, .is-bad textarea')?.focus({ preventScroll: true });
    n.current = now;
  }, [bad, box]);
}
export const without = (b: Fields, k: string): Fields => (b[k] ? Object.fromEntries(Object.entries(b).filter(([x]) => x !== k)) : b);

// ---------------------------------------------------------------- a pet
const BREEDS: Record<string, string[]> = { Dog: ['Beagle', 'Labrador Retriever', 'Golden Retriever', 'German Shepherd', 'Indie', 'Pug', 'Shih Tzu', 'Pomeranian', 'Husky', 'Rottweiler', 'French Bulldog', 'Cocker Spaniel', 'Dachshund', 'Lhasa Apso', 'Mixed'], Cat: ['Persian', 'Siamese', 'Maine Coon', 'Bengal', 'British Shorthair', 'Ragdoll', 'Himalayan', 'Indian cat', 'Mixed'], Bird: ['Budgerigar', 'Cockatiel', 'Lovebird', 'African grey parrot', 'Macaw'] };
/** a cat breed with "Dog" chosen, or the other way round: said, not stopped */
const mixedUp = (kind: string, breed: string) => { const b = breed.trim().toLowerCase(), of = Object.keys(BREEDS).find((k) => b !== 'mixed' && BREEDS[k].some((x) => x.toLowerCase() === b)); return of && kind && of !== kind ? `${breed.trim()} is a ${of.toLowerCase()} breed. Is the pet type right?` : ''; };
const sel = (key: string, label: string, options: string[], must = false): Field => ({ key, label, type: 'select', options, must });
const txt = (key: string, label: string, must = false, hint = ''): Field => ({ key, label, type: 'text', must, hint });
const PET: Field[] = [
  txt('name', 'Pet name', true), sel('kind', 'Pet type', ['Dog', 'Cat', 'Bird', 'Other'], true), txt('breed', 'Breed', true), sel('sex', 'Gender', ['Male', 'Female'], true),
  { key: 'dob', label: 'Date of birth', type: 'date', must: true }, { key: 'weight', label: 'Weight (kg)', type: 'number', must: true }, txt('colour', 'Colour', true), txt('microchip', 'Microchip number', false, '15 digits, if your pet has one'),
  { key: 'rabies_date', label: 'Rabies vaccination date', type: 'date' }, txt('vaccines', 'Other vaccinations', false, 'For example: DHPPi, Lepto'), txt('allergies', 'Allergies', false, 'Food, medicine, or "None"'), txt('conditions', 'Health conditions', false, 'Leave empty if healthy'),
  txt('medication', 'Medicines', false, 'Leave empty if none'), sel('temperament', 'Temperament', ['Calm', 'Friendly', 'Shy', 'Anxious', 'Protective']), txt('languages', 'Languages your pet understands', false, 'For example: Hindi, English'), sel('crate_trained', 'Used to a crate?', ['Yes', 'Learning', 'No']), txt('special', 'Special needs')
];
/** "2 years 3 months", like the server */
const age = (dob: string) => {
  const a = dob.split('-').map(Number), b = today().split('-').map(Number), m = (b[0] - a[0]) * 12 + b[1] - a[1] - (b[2] < a[2] ? 1 : 0);
  if (!dob || dob > today() || a[0] < 1980 || Number.isNaN(m)) return '';
  const w = (n: number, s: string) => (n ? `${n} ${s}${n === 1 ? '' : 's'}` : '');
  return m < 1 ? 'less than a month' : [w(Math.floor(m / 12), 'year'), w(m % 12, 'month')].filter(Boolean).join(' ');
};
export const PetForm: React.FC<{ pet?: Pet; onSaved: (h: Home & { pet: number }) => void; onClose?: () => void }> = ({ pet, onSaved, onClose }) => {
  const [v, setV] = useState<Record<string, Val>>(() => ({ ...(pet || { kind: 'Dog' }) }));
  const [bad, setBad] = useState<Fields>({}), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const box = useRef<HTMLFormElement>(null);
  useFirstBad(bad, box);
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); e.stopPropagation();
    setBusy(true); setError(''); setBad({});
    try { onSaved(await savePet({ ...v, id: pet?.id })); } catch (x) { setError(said(x)); setBad(fieldsOf(x)); } finally { setBusy(false); }
  };
  return (
    <form className="pw-petform" ref={box} onSubmit={save} noValidate data-testid="pet-form">
      <div className="pw-grid">{PET.map((f) => <Box key={f.key} f={f.key === 'breed' && mixedUp(String(v.kind || ''), String(v.breed || '')) ? { ...f, hint: mixedUp(String(v.kind || ''), String(v.breed || '')) } : f.key === 'dob' ? { ...f, hint: age(String(v.dob || '')) ? `Age: ${age(String(v.dob))}` : 'About right is fine' } : f} id={`pet-${f.key}`} value={v[f.key]} bad={bad[f.key]} max={f.type === 'date' ? today() : undefined} list={f.key === 'breed' ? BREEDS[String(v.kind)] : undefined} onChange={(x) => { setError(''); setBad(without(bad, f.key)); setV({ ...v, [f.key]: x }); }} />)}</div>
      <Say text={error} />
      <div className="pw-row"><button type="submit" className="btn btn-primary" disabled={busy} data-testid="pet-save">{busy ? 'Saving…' : pet ? 'Save changes' : 'Save this pet'}</button>{onClose && <button type="button" className="pw-link" onClick={onClose}>Cancel</button>}</div>
    </form>
  );
};

// ---------------------------------------------------------------- papers
const DATED = ['health', 'rabies', 'titre', 'permit', 'export', 'aqcs', 'microchip'];
const Chip: React.FC<{ opt: Options; s: string }> = ({ opt, s }) => <span className={`pw-chip is-${s}`}>{opt.docStatus[s] || s}</span>;
/** one kind of paper: what is there with its status, and adding one */
export const Paper: React.FC<{ opt: Options; kind: string; must?: boolean; pet?: Pet | null; request?: number | null; docs: Doc[]; closed?: boolean; onHome: (h: Home) => void }> = ({ opt, kind, must, pet, request, docs, closed, onHome }) => {
  const k = opt.papers.find((p) => p.key === kind) || { key: kind, label: 'Booking confirmation', whose: 'trip' as const, why: '' };
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [d, setD] = useState({ issue_date: '', expiry_date: '' });
  const act = async (fn: () => Promise<unknown>) => { setBusy(true); setError(''); try { await fn(); } catch (e) { setError(said(e)); } finally { setBusy(false); } };
  const photo = kind === 'photo', id = `paper-${kind}-${pet?.id || 0}`, fine = docs.filter((x) => ['uploaded', 'review', 'verified'].includes(x.status)), open = !fine.length, refused = docs.filter((x) => photo && ['rejected', 'replace'].includes(x.status));
  const add = (files: File[]) => act(async () => { for (const file of files) onHome(await sendDoc({ kind, pet: pet?.id, request: k.whose === 'trip' ? request : null, ...(DATED.includes(kind) ? d : {}) }, file)); setD({ issue_date: '', expiry_date: '' }); });
  return (
    <li className={photo ? 'is-photos' : ''} data-testid={id}>
      <div className="pw-paper-main">
        <b>{k.label}{must === false && <small> if you have it</small>}</b>{!docs.length && must && !photo && <Chip opt={opt} s="missing" />}
        <p>{photo ? `At least ${opt.minPhotos}: front, both sides and the face. ${fine.length} added.` : k.why}</p>
        {photo ? <div className="pw-photos">{docs.map((x) => <span key={x.id} className={refused.includes(x) ? 'is-refused' : ''}><img src={petFile(`/docs/${x.id}`)} alt={`${pet?.name}, photo`} loading="lazy" />{x.status !== 'verified' && !closed && <button type="button" disabled={busy} onClick={() => act(async () => onHome(await removeDoc(x.id)))} aria-label="Remove this photo"><X size={13} /></button>}</span>)}</div>
          : docs.map((x) => <div key={x.id} className="pw-doc"><a href={petFile(`/docs/${x.id}`)} target="_blank" rel="noopener noreferrer"><FileText size={13} /> <i>{x.name}</i></a><Chip opt={opt} s={x.status} />
            {x.status !== 'verified' && kind !== 'confirmation' && !closed && <button type="button" disabled={busy} onClick={() => act(async () => onHome(await removeDoc(x.id)))} aria-label={`Remove ${x.name}`}><X size={13} /></button>}
            {x.remarks && <small>{x.remarks}</small>}{x.expiry && <small>Valid until {showDate(x.expiry)}</small>}</div>)}
        {refused.length > 0 && <small className="pw-bad">{refused.length === 1 ? 'One photo was not accepted' : `${refused.length} photos were not accepted`}: {[...new Set(refused.map((x) => x.remarks))].join(' ')} Please add new ones.</small>}
        {kind === 'health' && !closed && <a className="pw-link" href={petFile(`/certificate.pdf${pet ? `?pet=${pet.id}` : ''}`)}><Download size={13} /> Empty certificate for your vet</a>}
        {DATED.includes(kind) && open && !closed && <div className="pw-dates"><label>Issued on<input type="date" className="form-control" max={today()} value={d.issue_date} onChange={(e) => setD({ ...d, issue_date: e.target.value })} /></label><label>Valid until<input type="date" className="form-control" min={d.issue_date || undefined} value={d.expiry_date} onChange={(e) => setD({ ...d, expiry_date: e.target.value })} /></label></div>}
        {error && <small className="pw-bad" role="alert">{error}</small>}
      </div>
      {!closed && kind !== 'confirmation' && <label className="pw-add"><Upload size={14} /> {busy ? 'Please wait…' : photo ? 'Add photos' : docs.length ? 'Add another' : 'Add file'}<input type="file" accept={photo ? PHOTOS : FILES} multiple disabled={busy} aria-label={`Add file: ${k.label}${pet ? `, ${pet.name}` : ''}`} onChange={(e) => { const f = [...(e.target.files || [])]; e.target.value = ''; if (f.length) void add(f); }} /></label>}
    </li>
  );
};
/** all papers of one request, pet by pet */
export const Papers: React.FC<{ opt: Options; home: Home; req: Req; photos?: boolean; closed?: boolean; onHome: (h: Home) => void }> = ({ opt, home, req, photos, closed, onHome }) => {
  const docs = (kind: string, pet: number | null) => (req.docs.length || !home ? req.docs : home.docs).filter((d) => d.kind === kind && (pet ? d.pet === pet : !d.pet) && (!d.request || d.request === req.id));
  const list = (pet: Pet | null) => req.needs.filter((n) => (pet ? n.pet === pet.id : !n.pet) && (photos || n.kind !== 'photo')).sort((a, b) => Number(b.must) - Number(a.must));
  const row = (pet: Pet | null) => list(pet).filter((n) => !closed || docs(n.kind, n.pet).length).map((n) => <Paper key={n.kind} opt={opt} kind={n.kind} must={n.must} pet={pet} request={req.id} docs={docs(n.kind, n.pet)} closed={closed} onHome={onHome} />);
  return (
    <>
      {home.pets.filter((p) => req.petIds.includes(p.id)).map((p) => <div key={p.id}><h3 className="pw-sub">{p.name}</h3><ul className="pw-papers">{row(p)}</ul></div>)}
      {(docs('confirmation', null).length > 0 || row(null).length > 0) && <h3 className="pw-sub">You and this trip</h3>}<ul className="pw-papers">{docs('confirmation', null).length > 0 && <Paper opt={opt} kind="confirmation" docs={docs('confirmation', null)} request={req.id} onHome={onHome} />}{row(null)}</ul>
    </>
  );
};

/** what the rule book says: fine, not allowed, or our team confirms */
export const Checks: React.FC<{ list: Req['checks'] }> = ({ list }) => (list.length ? (
  <ul className="pw-checks" data-testid="pet-checks">{list.map((c, i) => <li key={i} className={`is-${c.level}`}>{c.level === 'ok' ? <CheckCircle2 size={16} /> : c.level === 'stop' ? <AlertCircle size={16} /> : <HelpCircle size={16} />}<span>{c.pet && <b>{c.pet}: </b>}{c.text}{c.source && <> <a href={c.source} target="_blank" rel="noopener noreferrer">Source</a></>}</span></li>)}</ul>
) : null);

// ---------------------------------------------------------------- one request, after it is sent
const STEPS = ['submitted', 'docs_pending', 'verifying', 'docs_verified', 'awaiting', 'approved', 'confirmed', 'completed'];
export const RequestView: React.FC<{ opt: Options; home: Home; req: Req; sent?: boolean; onReq: (r: Req) => void; onHome: (h: Home) => void }> = ({ opt, home, req, sent, onReq, onHome }) => {
  const [error, setError] = useState(''), [sure, setSure] = useState(false), over = ['completed', 'rejected', 'cancelled'].includes(req.status), at = STEPS.indexOf(req.status);
  const again = async (h: Home) => { onHome(h); try { onReq(await getRequest(req.id)); } catch (e) { setError(said(e)); } };
  const cancel = async () => { setError(''); try { await again(await cancelRequest(req.id)); setSure(false); } catch (e) { setError(said(e)); } };
  return (
    <div data-testid="pet-request">
      {sent && <div className="pw-done"><CheckCircle2 size={34} /><div><h2>Thank you, {home.owner.name.split(' ')[0]}!</h2><p>We have your request. Our team checks it and messages you on WhatsApp. It is not a confirmed booking yet.</p></div></div>}
      <div className="pw-reqhead"><div><b>{req.ref}</b><p>{req.from} to {req.to}, {showDate(req.depart)}{req.back ? ` – ${showDate(req.back)}` : ''} · {req.pets.join(', ')}</p></div><span className={`pw-chip is-${req.status}`} data-testid="pet-status">{req.statusLabel}</span></div>
      {at >= 0 && <ol className="pw-track" aria-label="Where your request is">{STEPS.map((s, i) => <li key={s} className={i < at ? 'is-past' : i === at ? 'is-now' : ''} aria-current={i === at ? 'step' : undefined}>{opt.status[s]}</li>)}</ol>}
      {req.booking && <p className="pw-hint is-good">Booked with {req.booking.provider}. Booking number: <b>{req.booking.reference}</b></p>}
      {req.reason && <p className="pw-hint is-red"><b>Why:</b> {req.reason}</p>}
      {!over && req.missing.length > 0 && <p className="pw-hint"><b>Still needed:</b> {req.missing.map((m) => (m.petName ? `${m.label} (${m.petName})` : m.label)).join(', ')}. Add them below whenever you have them.</p>}
      <div className="pw-row"><a className="pw-link" href={petFile(`/requests/${req.id}/summary.pdf`)}><Download size={14} /> Request summary</a><a className="pw-link" href={petFile(`/requests/${req.id}/declaration.pdf`)}><Download size={14} /> Signed declaration</a></div>
      <Say text={error} />
      <Papers opt={opt} home={home} req={req} photos closed={over} onHome={(h) => void again(h)} />
      {!over && req.checks.length > 0 && <><h3 className="pw-sub">Travel rules</h3><Checks list={req.checks} /></>}
      {req.canCancel && (sure ? <div className="pw-row"><span>Cancel this request?</span><button type="button" className="pw-link is-red" onClick={cancel}>Yes, cancel it</button><button type="button" className="pw-link" onClick={() => setSure(false)}>Keep it</button></div> : <button type="button" className="pw-link is-red is-last" onClick={() => setSure(true)}>Cancel this request</button>)}
    </div>
  );
};
