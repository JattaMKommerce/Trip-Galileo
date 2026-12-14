import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, MapPin, MessageCircle, RefreshCw, Send, ShieldCheck } from 'lucide-react';
import { PageHero } from '../components/site/PageHero';
import { navigate, usePageTitle } from '../router';
import { useSite } from '../context/SiteContext';
import { cabApi, CabApiError, type Fields } from '../services/cabApi';

/**
 * Quotes for a custom trip (TripGalileo_Platform "RFQ"):
 *  /quotes/new     the customer says what they need; up to 5 verified cab partners in that city are asked
 *  /quotes/:token  the private link (also sent on WhatsApp): compare the prices as they come in, pick one
 * Pay later for now, as on the Cabs page.
 */

interface Options { cities: string[]; vehicles: Record<string, string>; rfqKinds: Record<string, string> }
interface QuoteCard { id: number; invite_id: number; partner: string; completed_trips: number; version: number; vehicle: string; includes: string; total: string; total_paise: number; valid_until: string; expired: boolean; accepted: boolean }
interface View {
  ref: string; status: string; city: string; kind: string; details: string; start_date: string; days: number; passengers: number; vehicle: string | null; budget: string | null;
  customer_name: string; invited: number; declined: number; open: boolean; booking_ref: string | null; booking_manage?: string | null; quotes: QuoteCard[]; threads: Thread[];
}
interface Thread { invite_id: number; partner: string; quoted: boolean; messages: number; unread: number }
interface Msg { id: number; from: 'you' | 'partner' | 'tripgalileo'; body: string; at: string }

const FieldError: React.FC<{ f: Fields; k: string }> = ({ f, k }) => (f[k] ? <div className="cab-field-error">{f[k]}</div> : null);
const ymd = (days: number) => {
  const d = new Date(Date.now() + days * 86400_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const niceDate = (d: string) => new Date(`${d.slice(0, 10)}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const niceTime = (dt: string) => new Date(dt.replace(' ', 'T')).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

// ------------------------------------------------------------------ ask for quotes

const AskForm: React.FC = () => {
  const { client } = useSite();
  const q = new URLSearchParams(window.location.search);
  const forPackage = (q.get('pkg') || '').slice(0, 150);
  const [opts, setOpts] = useState<Options | null>(null);
  const [f, setF] = useState({
    city: (q.get('city') || '').slice(0, 80),
    kind: 'tour',
    start_date: ymd(3),
    days: '3',
    passengers: '2',
    vehicle_category: '',
    budget: '',
    details: forPackage ? `For my holiday "${forPackage}": ` : '',
    customer_name: client ? String(client.display_name || client.name || '') : '',
    customer_mobile: String(client?.mobile || '')
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fields, setFields] = useState<Fields>({});

  useEffect(() => {
    cabApi<Options>('/options').then(setOpts).catch(() => setOpts({ cities: [], vehicles: {}, rfqKinds: { tour: 'Sightseeing or a tour with a driver', other: 'Something else' } }));
  }, []);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setFields({});
    try {
      const r = await cabApi<{ ref: string; token: string; invited: number }>('/rfq', f);
      navigate(`/quotes/${r.token}?new=${r.invited}`);
    } catch (err) {
      setError((err as Error).message);
      setFields(err instanceof CabApiError ? err.fields : {});
      setBusy(false);
    }
  };

  return (
    <form className="enquiry-card" onSubmit={submit} noValidate>
      <h2 className="enquiry-title">Get quotes for a custom trip</h2>
      <p className="enquiry-subtitle">Tell us once. Up to 5 verified cab partners in that city send their price, usually within a few hours. Compare and pick — nothing to pay now.</p>
      <div className="form-grid-2">
        <div className="form-group">
          <label className="form-label" htmlFor="rfq-city">City *</label>
          <input id="rfq-city" className="form-control" list="rfq-city-list" value={f.city} onChange={set('city')} placeholder="e.g. Goa" maxLength={80} autoComplete="off" />
          <datalist id="rfq-city-list">{opts?.cities.map((c) => <option key={c} value={c} />)}</datalist>
          <FieldError f={fields} k="city" />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="rfq-kind">What do you need? *</label>
          <select id="rfq-kind" className="form-control" value={f.kind} onChange={set('kind')}>
            {Object.entries(opts?.rfqKinds || {}).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
      </div>
      <div className="form-grid-2">
        <div className="form-group">
          <label className="form-label" htmlFor="rfq-start">Start date *</label>
          <input id="rfq-start" type="date" min={ymd(0)} className="form-control" value={f.start_date} onChange={set('start_date')} />
          <FieldError f={fields} k="start_date" />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="rfq-days">Days</label>
          <select id="rfq-days" className="form-control" value={f.days} onChange={set('days')}>
            {[1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 14].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
      </div>
      <div className="form-grid-2">
        <div className="form-group">
          <label className="form-label" htmlFor="rfq-pax">People</label>
          <select id="rfq-pax" className="form-control" value={f.passengers} onChange={set('passengers')}>
            {[1, 2, 3, 4, 5, 6, 7, 9, 12, 17, 26, 40, 60].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="rfq-veh">Vehicle</label>
          <select id="rfq-veh" className="form-control" value={f.vehicle_category} onChange={set('vehicle_category')}>
            <option value="">Any suitable</option>
            {Object.entries(opts?.vehicles || {}).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
      </div>
      <div className="form-group">
        <label className="form-label" htmlFor="rfq-details">Your plan *</label>
        <textarea id="rfq-details" className="form-control" rows={4} value={f.details} onChange={set('details')} maxLength={1000} placeholder="Places you want to see each day, pickup and drop, timings, luggage…" />
        <FieldError f={fields} k="details" />
      </div>
      <div className="form-group">
        <label className="form-label" htmlFor="rfq-budget">Budget for the whole trip (₹, optional)</label>
        <input id="rfq-budget" type="number" min={0} inputMode="numeric" className="form-control" value={f.budget} onChange={set('budget')} placeholder="e.g. 15000" />
        <FieldError f={fields} k="budget" />
      </div>
      <div className="form-grid-2">
        <div className="form-group">
          <label className="form-label" htmlFor="rfq-name">Full name *</label>
          <input id="rfq-name" className="form-control" value={f.customer_name} onChange={set('customer_name')} autoComplete="name" />
          <FieldError f={fields} k="customer_name" />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="rfq-mobile">Mobile / WhatsApp *</label>
          <input id="rfq-mobile" type="tel" inputMode="tel" className="form-control" value={f.customer_mobile} onChange={set('customer_mobile')} placeholder="98765 43210" autoComplete="tel" />
          <FieldError f={fields} k="customer_mobile" />
        </div>
      </div>
      {error && <div className="form-error" role="alert">{error}</div>}
      <button type="submit" className="btn btn-primary cab-wide" disabled={busy}><Send size={16} /> {busy ? 'Sending…' : 'Get quotes'}</button>
      <p className="cab-note">Your phone number is shared only with the partner you choose. Partners see your first name.</p>
    </form>
  );
};

// ------------------------------------------------------------------ TripGalileo Connect: chat with one cab partner

const ChatPanel: React.FC<{ token: string; inviteId: number; partner: string; onRead: () => void }> = ({ token, inviteId, partner, onRead }) => {
  const [msgs, setMsgs] = useState<Msg[] | null>(null);
  const [canSend, setCanSend] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const path = `/rfq/${encodeURIComponent(token)}/chat/${inviteId}`;
  const box = React.useRef<HTMLDivElement>(null);
  const take = (r: { messages: Msg[]; can_send: boolean }) => {
    setMsgs(r.messages);
    setCanSend(r.can_send);
  };
  useEffect(() => {
    const load = () => cabApi<{ messages: Msg[]; can_send: boolean }>(path).then(take).then(onRead).catch(() => setMsgs([]));
    load();
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);
  useEffect(() => {
    box.current?.scrollTo({ top: box.current.scrollHeight });
  }, [msgs?.length]);
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    setNote('');
    try {
      const r = await cabApi<{ messages: Msg[]; can_send: boolean; hidden: boolean }>(path, { body: text });
      take(r);
      setText('');
      if (r.hidden) setNote('Contact details were hidden. You and the partner talk through TripGalileo until the trip.');
    } catch (err) {
      setNote((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const who = (m: Msg) => (m.from === 'you' ? 'You' : m.from === 'partner' ? partner : 'TripGalileo');
  return (
    <div className="rfq-chat" data-testid={`chat-${inviteId}`}>
      <div className="rfq-chat-list" ref={box}>
        {msgs === null && <div className="cab-note">Loading…</div>}
        {msgs?.length === 0 && <div className="cab-note">Ask {partner} anything: car, driver, timings, what is included.</div>}
        {msgs?.map((m) => (
          <div key={m.id} className={`rfq-msg rfq-msg-${m.from}`}>
            <div className="rfq-msg-head">{who(m)} · {niceTime(m.at)}</div>
            {m.body}
          </div>
        ))}
      </div>
      {canSend ? (
        <form className="rfq-chat-form" onSubmit={send}>
          <input className="form-control" value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder="Write a message…" aria-label={`Message to ${partner}`} />
          <button type="submit" className="btn btn-primary btn-sm" disabled={busy || !text.trim()} aria-label="Send"><Send size={15} /></button>
        </form>
      ) : msgs && <div className="cab-note">This conversation is closed.</div>}
      {note && <div className="cab-note rfq-chat-note">{note}</div>}
      <div className="cab-note"><ShieldCheck size={12} /> Phone numbers and payment details are hidden. Pay only through TripGalileo.</div>
    </div>
  );
};

// ------------------------------------------------------------------ compare and pick

const Compare: React.FC<{ token: string }> = ({ token }) => {
  const justAsked = new URLSearchParams(window.location.search).get('new');
  const [v, setV] = useState<View | null>(null);
  const [missing, setMissing] = useState(false);
  const [pick, setPick] = useState<QuoteCard | null>(null);
  const [when, setWhen] = useState('');
  const [where, setWhere] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fields, setFields] = useState<Fields>({});
  const [booked, setBooked] = useState<{ ref: string; total: string; manage?: string } | null>(null);
  const [talk, setTalk] = useState(0);

  const load = useCallback(() => cabApi<View>(`/rfq/${encodeURIComponent(token)}`).then(setV).catch(() => setMissing(true)), [token]);
  useEffect(() => {
    load();
    // new quotes come in over time
    const t = setInterval(load, 30_000);
    return () => clearInterval(t);
  }, [load]);
  useEffect(() => {
    if (v && !when) setWhen(`${v.start_date}T09:00`);
  }, [v, when]);

  const accept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pick) return;
    setBusy(true);
    setError('');
    setFields({});
    try {
      setBooked(await cabApi<{ ref: string; total: string; manage?: string }>(`/rfq/${encodeURIComponent(token)}/accept`, { quote_id: pick.id, pickup_at: when, pickup_address: where }));
      window.scrollTo({ top: 0, behavior: 'smooth' });
      load();
    } catch (err) {
      setError((err as Error).message);
      setFields(err instanceof CabApiError ? err.fields : {});
      load();
    } finally {
      setBusy(false);
    }
  };
  const cancel = async () => {
    if (!window.confirm('Cancel this request? Partners will stop quoting.')) return;
    await cabApi(`/rfq/${encodeURIComponent(token)}/cancel`, {}).catch((err) => setError((err as Error).message));
    load();
  };

  if (missing) return <div className="enquiry-card"><h2 className="enquiry-title">Link not found</h2><p>This quote link is not valid. Check the link in your WhatsApp message.</p></div>;
  if (!v) return <div className="enquiry-card rfq-wait">Loading your quotes…</div>;
  const live = v.quotes.filter((q) => !q.expired);
  const threadOf = (inviteId: number) => v.threads.find((t) => t.invite_id === inviteId);
  const asking = v.threads.filter((t) => !t.quoted);
  const chatButton = (inviteId: number) => {
    const t = threadOf(inviteId);
    return (
      <button type="button" className="btn btn-outline btn-sm" onClick={() => setTalk(talk === inviteId ? 0 : inviteId)}>
        <MessageCircle size={14} /> {talk === inviteId ? 'Hide messages' : t?.messages ? `Messages (${t.messages})` : 'Ask a question'}
        {t?.unread ? <span className="rfq-badge">{t.unread} new</span> : null}
      </button>
    );
  };
  const best = live.length ? live[0].id : 0;

  return (
    <div className="enquiry-card" data-testid="rfq-compare">
      {booked || v.booking_ref ? (
        <div className="enquiry-success" data-testid="rfq-booked">
          <CheckCircle2 size={44} className="enquiry-success-icon" />
          <h3>Booked! Your trip is {booked?.ref || v.booking_ref}</h3>
          <p>{booked ? <>You pay <strong>{booked.total}</strong> including GST, later. </> : null}Your cab partner has your trip. The driver's name, car number and your trip OTP come to your WhatsApp before the trip.</p>
          {(booked?.manage || v.booking_manage) && (
            <p>
              <span className="cart-cancel">Free cancellation until 24 hours before the start. </span>
              <a href={`/booking/${booked?.manage || v.booking_manage}`} onClick={(e) => { e.preventDefault(); navigate(`/booking/${booked?.manage || v.booking_manage}`); }} data-testid="rfq-manage">See or cancel your booking</a>
            </p>
          )}
        </div>
      ) : (
        <>
          <h2 className="enquiry-title">Your quotes · {v.ref}</h2>
          {justAsked !== null && <p className="enquiry-subtitle">Request sent{Number(justAsked) ? ` to ${justAsked} verified cab partner(s)` : ''}. This page is also on your WhatsApp — come back any time.</p>}
        </>
      )}
      <div className="rfq-summary">
        <MapPin size={14} /> <strong>{v.kind}</strong> in {v.city} · from {niceDate(v.start_date)} · {v.days} day(s) · {v.passengers} people{v.vehicle ? ` · ${v.vehicle}` : ''}{v.budget ? ` · budget ${v.budget}` : ''}
        <div style={{ marginTop: 6 }}>{v.details}</div>
      </div>

      {asking.map((t) => (
        <div key={t.invite_id} className="rfq-quote rfq-asking">
          <div><h3>{t.partner} has a question{t.unread ? <span className="rfq-badge">{t.unread} new</span> : null}</h3><div className="rfq-quote-meta">They will send a price after you reply</div></div>
          <div className="rfq-quote-act">{chatButton(t.invite_id)}</div>
          {talk === t.invite_id && <ChatPanel token={token} inviteId={t.invite_id} partner={t.partner} onRead={load} />}
        </div>
      ))}

      {v.quotes.length === 0 && v.open && (
        <div className="rfq-wait">
          <RefreshCw size={20} /> <div>{v.invited ? `Waiting for prices from ${v.invited - v.declined} cab partner(s)…` : 'Our team is finding cab partners in this city…'}</div>
          <div className="cab-note">We send you a WhatsApp as each price comes in.</div>
        </div>
      )}

      {v.quotes.map((q) => (
        <div key={q.id} className={`rfq-quote${q.id === best && !v.booking_ref ? ' is-best' : ''}${q.expired ? ' is-off' : ''}`}>
          <div>
            <h3>{q.partner}{q.id === best && !v.booking_ref && live.length > 1 && <span className="rfq-badge">Lowest price</span>}{q.accepted && <span className="rfq-badge">Chosen</span>}</h3>
            <div className="rfq-quote-meta">{q.vehicle}{q.completed_trips ? ` · ${q.completed_trips} ${q.completed_trips === 1 ? 'trip' : 'trips'} done with TripGalileo` : ' · new on TripGalileo'}{q.version > 1 ? ' · price updated' : ''}</div>
          </div>
          <div className="rfq-quote-price">{q.total}<small>incl. GST, whole trip</small></div>
          <p>{q.includes}</p>
          {(v.open || q.accepted) && <div className="rfq-quote-act">{chatButton(q.invite_id)}</div>}
          {talk === q.invite_id && <ChatPanel token={token} inviteId={q.invite_id} partner={q.partner} onRead={load} />}
          {!v.booking_ref && v.open && (
            <div className="rfq-quote-act">
              {q.expired ? <span className="cab-note">This price expired on {niceTime(q.valid_until)}.</span> : (
                <>
                  <button type="button" className={`btn ${pick?.id === q.id ? 'btn-primary' : 'btn-outline'} btn-sm`} onClick={() => { setPick(q); setError(''); }}>
                    {pick?.id === q.id ? 'Selected' : 'Choose this'}
                  </button>
                  <span className="cab-note">Valid till {niceTime(q.valid_until)}</span>
                </>
              )}
            </div>
          )}
        </div>
      ))}

      {pick && !v.booking_ref && !booked && (
        <form onSubmit={accept} noValidate className="cab-step">
          <h3 className="cab-step-title">Book with {pick.partner} — {pick.total}</h3>
          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="rfq-at">Pickup date and time *</label>
              <input id="rfq-at" type="datetime-local" className="form-control" value={when} onChange={(e) => setWhen(e.target.value)} />
              <FieldError f={fields} k="pickup_at" />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="rfq-from">Pickup from *</label>
              <input id="rfq-from" className="form-control" value={where} onChange={(e) => setWhere(e.target.value)} placeholder="Hotel, airport or address" />
              <FieldError f={fields} k="pickup_address" />
            </div>
          </div>
          {error && <div className="form-error" role="alert">{error}</div>}
          <button type="submit" className="btn btn-primary cab-wide" disabled={busy}><Send size={16} /> {busy ? 'Booking…' : 'Book now, pay later'}</button>
        </form>
      )}
      {!pick && error && <div className="form-error" role="alert">{error}</div>}
      {v.open && !v.booking_ref && <button type="button" className="btn btn-link cab-back" onClick={cancel}>Cancel this request</button>}
      {!v.open && !v.booking_ref && <p className="cab-note">This request is closed.</p>}
    </div>
  );
};

export const QuotesPage: React.FC<{ token?: string }> = ({ token }) => {
  const { tenant } = useSite();
  usePageTitle(`Custom trip quotes | ${tenant.agencyName}`, 'Tell us your plan and get prices from verified local cab partners. Compare and pick, pay later.');
  return (
    <>
      <PageHero
        title={token ? 'Your quotes' : 'Get quotes'}
        subtitle="Custom tours, groups and multi-day trips, priced by verified local cab partners."
        crumbs={[{ label: 'Home', to: '/' }, { label: 'Cabs', to: '/cabs' }, { label: 'Quotes' }]}
      />
      <div className="site-content-white">
        <section className="section-wrapper">
          <div className="container cab-wrap">{token ? <Compare token={token} /> : <AskForm />}</div>
        </section>
      </div>
    </>
  );
};
