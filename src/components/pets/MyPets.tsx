import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, PawPrint, Pencil, Plus, Trash2 } from 'lucide-react';
import { navigate, useRoute } from '../../router';
import { Brief, Home, Options, Req, getRequest, petFile, petHome, petOptions, removePet, said, showDate } from '../../services/pets';
import { Paper, PetForm, RequestView, Say } from './parts';
import '../../styles/pets.css';

/** My Account → My Pets: requests (open and past), pets, and their saved papers. ?request=… opens one request. */
export const MyPets: React.FC = () => {
  const { query } = useRoute(), want = query.get('request');
  const [opt, setOpt] = useState<Options | null>(null), [home, setHome] = useState<Home | null>(null), [req, setReq] = useState<Req | null>(null), [error, setError] = useState(''), [edit, setEdit] = useState<number | null>(null), [sure, setSure] = useState(0);
  useEffect(() => { Promise.all([petOptions(), petHome()]).then(([o, h]) => { setOpt(o); setHome(h); }).catch((e) => setError(said(e))); }, []);
  useEffect(() => { setReq(null); setError(''); if (want) getRequest(want).then((r) => { if (r.status === 'draft') navigate(`/pet-friendly?request=${r.id}`); else setReq(r); }, (e) => setError(said(e))); }, [want]);
  if (!opt || !home) return error ? <Say text={error} /> : <p>Opening…</p>;
  const back = () => { petHome().then(setHome, () => undefined); navigate('/account/pets'); };
  if (want) return <div className="pw-mine"><button type="button" className="pw-link" onClick={back}><ArrowLeft size={15} /> My Pets</button><Say text={error} />{req && <RequestView opt={opt} home={home} req={req} onReq={setReq} onHome={setHome} />}</div>;

  const over = (r: Brief) => ['completed', 'rejected', 'cancelled'].includes(r.status), open = home.requests.filter((r) => !over(r)), past = home.requests.filter(over);
  const card = (r: Brief) => (
    <button key={r.id} type="button" className="pw-req" onClick={() => navigate(r.status === 'draft' ? `/pet-friendly?request=${r.id}` : `/account/pets?request=${r.id}`)} data-testid={`req-${r.id}`}>
      <span><b>{r.from} to {r.to}</b><small>{r.ref} · {showDate(r.depart)}{r.pets.length ? ` · ${r.pets.join(', ')}` : ''}</small>{r.missing.length > 0 && !over(r) && r.status !== 'draft' && <small className="pw-bad">{r.missing.length} {r.missing.length === 1 ? 'paper' : 'papers'} missing</small>}</span>
      <span className={`pw-chip is-${r.status}`}>{r.statusLabel}</span><ArrowRight size={16} />
    </button>
  );
  const drop = async (id: number) => { setError(''); try { setHome(await removePet(id)); } catch (e) { setError(said(e)); } setSure(0); };
  return (
    <div className="pw-mine" data-testid="my-pets">
      <div className="account-card-head"><div className="account-card-title-wrap"><div className="account-card-icon"><PawPrint size={20} /></div><div><h3 className="enquiry-title" style={{ margin: 0 }}>My Pets</h3><p className="enquiry-subtitle" style={{ margin: 0 }}>Your pets, their papers and your travel requests.</p></div></div>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('/pet-friendly')} data-testid="pet-new"><Plus size={15} /> New travel request</button></div>
      <Say text={error} />
      <h3 className="pw-sub">Open requests</h3>{open.length ? open.map(card) : <p className="pw-lead">No open requests.</p>}
      <h3 className="pw-sub">Pets</h3>
      {home.pets.map((p) => {
        const docs = home.docs.filter((d) => d.pet === p.id), photo = docs.find((d) => d.kind === 'photo'), kinds = [...new Set(docs.map((d) => d.kind))].filter((k) => k !== 'photo');
        return edit === p.id ? <PetForm key={p.id} pet={p} onSaved={(h) => { setHome(h); setEdit(null); }} onClose={() => setEdit(null)} /> : (
          <div key={p.id} className="pw-petcard">
            <div className="pw-petcard-head"><span className="pw-petname">{photo && <img src={petFile(`/docs/${photo.id}`)} alt="" />}<span><b>{p.name}</b><small>{p.breed}, {p.age}, {p.weight} kg</small></span></span>
              <span className="pw-row"><button type="button" className="pw-link" onClick={() => setEdit(p.id)}><Pencil size={13} /> Edit</button>{sure === p.id ? <><button type="button" className="pw-link is-red" onClick={() => void drop(p.id)}>Remove {p.name}</button><button type="button" className="pw-link" onClick={() => setSure(0)}>Keep</button></> : <button type="button" className="pw-link is-red" onClick={() => setSure(p.id)}><Trash2 size={13} /> Remove</button>}</span></div>
            <ul className="pw-papers"><Paper opt={opt} kind="photo" must pet={p} docs={docs.filter((d) => d.kind === 'photo')} onHome={setHome} />{kinds.map((k) => <Paper key={k} opt={opt} kind={k} pet={p} docs={docs.filter((d) => d.kind === k)} onHome={setHome} />)}</ul>
          </div>);
      })}
      {edit === 0 ? <PetForm onSaved={(h) => { setHome(h); setEdit(null); }} onClose={() => setEdit(null)} /> : <button type="button" className="pw-link" onClick={() => setEdit(0)}><Plus size={14} /> Add a pet</button>}
      {past.length > 0 && <><h3 className="pw-sub">Previous journeys</h3>{past.map(card)}</>}
    </div>
  );
};
