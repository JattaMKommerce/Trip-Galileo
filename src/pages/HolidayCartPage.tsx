import React, { useCallback, useEffect, useState } from 'react';
import { BedDouble, Car, CheckCircle2, Download, Luggage, Map as MapIcon, Send, Trash2, XCircle } from 'lucide-react';
import { PageHero } from '../components/site/PageHero';
import { navigate, usePageTitle } from '../router';
import { useSite } from '../context/SiteContext';
import { cabApi, CabApiError as ApiError, type Fields } from '../services/cabApi';
import { holidayCart, useHolidayCart, type CartKind, type Checked } from '../services/holidayCart';
import { marketplaceUrl } from '../services/marketplace';

/**
 * The holiday cart (/trip) and the customer's private trip page (/trip/<link>).
 *
 * The cart: the stay, cabs and tour packages added from the Hotels and Cabs pages. Each part is checked
 * again with the marketplace server (price, rooms left, pickup time) and booked with "Book all": one
 * order, each part confirmed by its own partner. A part that cannot be booked is shown with the reason
 * and stays in the cart; the rest are booked. Pay later, as for single bookings.
 */

interface Result { kind: CartKind; status: 'booked' | 'request' | 'failed'; ref: string | null; title: string; summary: string; error: string | null }
interface Booked { ref: string | null; token: string | null; items: Result[]; total: string }
interface OrderView {
  ref: string;
  name: string;
  items: { kind: CartKind; title: string; summary: string | null; ref: string | null; booked: boolean; request: boolean; error: string | null; total: string | null; now: string; cancelled?: boolean; manage?: string | null }[];
  total: string;
}

const ICON: Record<CartKind, React.ReactNode> = { stay: <BedDouble size={20} />, cab: <Car size={20} />, tour: <MapIcon size={20} /> };
const FieldError: React.FC<{ f: Fields; k: string }> = ({ f, k }) => (f[k] ? <div className="cab-field-error">{f[k]}</div> : null);

const AddMore: React.FC = () => (
  <div className="cart-more">
    <span>Add to your trip:</span>
    <button type="button" className="btn btn-outline btn-sm" onClick={() => navigate('/hotels')}><BedDouble size={15} /> A hotel or homestay</button>
    <button type="button" className="btn btn-outline btn-sm" onClick={() => navigate('/cabs')}><Car size={15} /> A cab</button>
    <button type="button" className="btn btn-outline btn-sm" onClick={() => navigate('/cabs')}><MapIcon size={15} /> A tour package</button>
  </div>
);

const Cart: React.FC = () => {
  const { client } = useSite();
  const items = useHolidayCart();
  const [checked, setChecked] = useState<Record<string, Checked>>({});
  const [total, setTotal] = useState('');
  const [who, setWho] = useState({ customer_name: client ? String(client.display_name || client.name || '') : '', customer_mobile: String(client?.mobile || ''), customer_email: String(client?.email || '') });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fields, setFields] = useState<Fields>({});

  // every part checked again with the server whenever the cart changes
  const key = items.map((i) => i.id).join(',');
  useEffect(() => {
    if (!items.length) return;
    let live = true;
    cabApi<{ items: Checked[]; total: string }>('/cart/check', { items: items.map((i) => i.ask) })
      .then((r) => {
        if (!live) return;
        setChecked(Object.fromEntries(items.map((i, n) => [i.id, r.items[n]!])));
        setTotal(r.total);
      })
      .catch((err) => live && setError((err as Error).message));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const setW = (k: keyof typeof who) => (e: React.ChangeEvent<HTMLInputElement>) => setWho({ ...who, [k]: e.target.value });
  const bad = items.filter((i) => checked[i.id] && !checked[i.id]!.ok);
  const ready = items.length > 0 && items.every((i) => checked[i.id]);

  const bookAll = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setFields({});
    try {
      const r = await cabApi<Booked>('/cart/book', { ...who, items: items.map((i) => i.ask) });
      // booked parts leave the cart; parts that failed stay, with the reason
      holidayCart.removeMany(items.filter((_, n) => r.items[n]?.status !== 'failed').map((i) => i.id));
      if (r.token) return navigate(`/trip/${r.token}?new=1`);
      setChecked(Object.fromEntries(items.map((i, n) => [i.id, { ok: false, kind: i.ask.kind, error: r.items[n]?.error || 'Not booked.' }])));
      setError('None of these could be booked. See the reason under each part.');
    } catch (err) {
      setError((err as Error).message);
      setFields(err instanceof ApiError ? err.fields : {});
    } finally {
      setBusy(false);
    }
  };

  if (!items.length) {
    return (
      <div className="enquiry-card cart-empty" data-testid="cart-empty">
        <Luggage size={40} className="enquiry-success-icon" />
        <h2 className="enquiry-title">Your holiday cart is empty</h2>
        <p className="enquiry-subtitle">Put your stay, cabs and tours together here, then book them all at once. Pay later.</p>
        <AddMore />
      </div>
    );
  }

  return (
    <form className="enquiry-card" onSubmit={bookAll} noValidate data-testid="cart">
      <h2 className="enquiry-title">Your holiday cart</h2>
      <p className="enquiry-subtitle">Each part is confirmed by its own verified partner. Prices are checked again now, with GST included.</p>
      {items.map((i) => {
        const c = checked[i.id];
        return (
          <div key={i.id} className={`rfq-quote cart-item${c && !c.ok ? ' is-bad' : ''}`} data-testid="cart-item">
            <div className="cart-item-main">
              <span className="cart-icon">{ICON[i.ask.kind]}</span>
              <div>
                <h3>{c?.title || i.title}</h3>
                <div className="rfq-quote-meta">{c?.summary || i.summary}</div>
                {c?.ok && c.cancel && <div className="cart-cancel">{c.cancel}</div>}
              </div>
            </div>
            <div className="rfq-quote-price">
              {!c ? <small>Checking…</small> : c.ok ? (c.total ? <>{c.total}<small>incl. GST</small></> : <small>Price by phone</small>) : <small className="cart-bad">Not available</small>}
            </div>
            {c && !c.ok && <p className="cart-why" role="alert"><XCircle size={14} /> {c.error}</p>}
            {c?.ok && c.request && <p>No partner lists this cab yet: our team will call you with the price.</p>}
            <div className="rfq-quote-act">
              <button type="button" className="btn btn-link btn-sm cart-remove" onClick={() => holidayCart.remove(i.id)}><Trash2 size={14} /> Remove</button>
            </div>
          </div>
        );
      })}
      <AddMore />
      <div className="cart-total"><span>Total, GST included</span><b data-testid="cart-total">{ready ? total : '…'}</b></div>
      {bad.length > 0 && bad.length < items.length && <div className="form-error">{bad.length === 1 ? 'One part' : `${bad.length} parts`} cannot be booked now (see above). Remove {bad.length === 1 ? 'it' : 'them'}, or book the rest: only what can be booked is booked.</div>}
      {bad.length > 0 && bad.length === items.length && <div className="form-error">{bad.length === 1 ? 'This part' : 'These parts'} cannot be booked now (see above). Remove {bad.length === 1 ? 'it' : 'them'} and choose other dates, rooms or times.</div>}

      <div className="cab-step">
        <h3 className="cab-step-title">Your details</h3>
        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label" htmlFor="cart-name">Full name *</label>
            <input id="cart-name" className="form-control" value={who.customer_name} onChange={setW('customer_name')} autoComplete="name" />
            <FieldError f={fields} k="customer_name" />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="cart-mobile">Mobile / WhatsApp *</label>
            <input id="cart-mobile" type="tel" inputMode="tel" className="form-control" value={who.customer_mobile} onChange={setW('customer_mobile')} placeholder="98765 43210" autoComplete="tel" />
            <FieldError f={fields} k="customer_mobile" />
          </div>
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="cart-email">Email (optional)</label>
          <input id="cart-email" type="email" className="form-control" value={who.customer_email} onChange={setW('customer_email')} autoComplete="email" />
          <FieldError f={fields} k="customer_email" />
        </div>
        {error && <div className="form-error" role="alert">{error}</div>}
        <button type="submit" className="btn btn-primary cab-wide" disabled={busy || !ready || bad.length === items.length}>
          <Send size={16} /> {busy ? 'Booking…' : `Book all${ready && bad.length < items.length ? ` · ${total}` : ''}, pay later`}
        </button>
        <p className="cab-note">No payment now. You get one WhatsApp with every booking and a link to your trip.</p>
      </div>
    </form>
  );
};

const Order: React.FC<{ token: string }> = ({ token }) => {
  const [v, setV] = useState<OrderView | null>(null);
  const [missing, setMissing] = useState(false);
  const justBooked = new URLSearchParams(window.location.search).get('new') === '1';
  const load = useCallback(() => cabApi<OrderView>(`/cart/order/${encodeURIComponent(token)}`).then(setV).catch(() => setMissing(true)), [token]);
  useEffect(() => {
    void load();
  }, [load]);
  if (missing) return <div className="enquiry-card"><h2 className="enquiry-title">Link not found</h2><p>This trip link is not valid. Check the link in your WhatsApp message.</p></div>;
  if (!v) return <div className="enquiry-card rfq-wait">Loading your trip…</div>;
  const failed = v.items.filter((i) => !i.booked);
  return (
    <div className="enquiry-card" data-testid="trip-order">
      {justBooked && (
        <div className="enquiry-success cart-booked">
          <CheckCircle2 size={44} className="enquiry-success-icon" />
          <h3>{failed.length ? `Booked ${v.items.length - failed.length} of ${v.items.length} parts` : 'Your holiday is booked!'}</h3>
          <p>We have sent the details to your WhatsApp. Keep this page: it shows where each part stands.</p>
        </div>
      )}
      <h2 className="enquiry-title">Your holiday · {v.ref}</h2>
      {v.items.map((i, n) => (
        <div key={n} className={`rfq-quote cart-item${i.booked ? '' : ' is-bad'}${i.cancelled ? ' is-off' : ''}`} data-testid="trip-part">
          <div className="cart-item-main">
            <span className="cart-icon">{ICON[i.kind]}</span>
            <div>
              <h3>{i.title}</h3>
              {i.summary && <div className="rfq-quote-meta">{i.summary}</div>}
            </div>
          </div>
          <div className="rfq-quote-price">{i.total || ''}{i.total && <small>incl. GST</small>}</div>
          <p className={i.booked ? 'cart-now' : 'cart-why'}>
            {i.booked ? <>{i.cancelled ? <XCircle size={14} /> : <CheckCircle2 size={14} />} {i.ref} · {i.now}</> : <><XCircle size={14} /> Not booked: {i.error}</>}
            {i.manage && (
              <a className="cart-manage" href={`/booking/${i.manage}`} onClick={(e) => { e.preventDefault(); navigate(`/booking/${i.manage}`); }} data-testid="trip-manage">
                {i.cancelled ? 'Details' : 'See or cancel'}
              </a>
            )}
          </p>
        </div>
      ))}
      {failed.length > 0 && <p className="cab-note">The parts that were not booked are still in your <a href="/trip" onClick={(e) => { e.preventDefault(); navigate('/trip'); }}>holiday cart</a>: change them or choose another.</p>}
      <div className="cart-total"><span>Total booked, GST included</span><b>{v.total}</b></div>
      <a className="btn btn-outline btn-sm manage-voucher" href={marketplaceUrl(`/cab-api/cart/order/${encodeURIComponent(token)}/voucher.pdf`)} download data-testid="trip-voucher">
        <Download size={15} /> Download holiday voucher (PDF)
      </a>
      <p className="cab-note">Pay later: we will send a payment link. The driver's name, car number and trip OTP come to your WhatsApp before each cab. Each part can be cancelled on its own, free of charge until the time its page shows.</p>
    </div>
  );
};

export const HolidayCartPage: React.FC<{ token?: string }> = ({ token }) => {
  const { tenant } = useSite();
  usePageTitle(`${token ? 'Your holiday' : 'Holiday cart'} | ${tenant.agencyName}`, 'Your stay, cabs and tours together in one booking. Pay later.');
  return (
    <>
      <PageHero
        title={token ? 'Your holiday' : 'Holiday cart'}
        subtitle="Your stay, cabs and tours together, each with a verified local partner. See every price first, pay later."
        crumbs={[{ label: 'Home', to: '/' }, { label: token ? 'Your holiday' : 'Holiday cart' }]}
      />
      <div className="site-content-white">
        <section className="section-wrapper">
          <div className="container cab-wrap">{token ? <Order token={token} /> : <Cart />}</div>
        </section>
      </div>
    </>
  );
};
