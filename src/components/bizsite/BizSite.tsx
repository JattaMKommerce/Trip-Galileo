import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, Check, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { BizSite as Site, CrmPackage, SiteItem, photoUrl, sendEnquiry, showPhone, waLink, wordsFor } from '../../services/bizsite';
import { CabApiError } from '../../services/cabApi';
import { fetchCrmPackages } from '../../services/crm';
import { lookOf, themeOf, useThemeFonts } from './themes';
import '../../styles/bizsite.css';

/**
 * A business's own website, drawn from what it saved in "My website". The same component is the live page
 * (/w/<name>) and the preview beside the editor (preview: nothing can be sent). It says only what the business
 * itself entered: no made-up reviews, numbers or offers. Sizes follow the box it is in, not the window.
 * In this order, because that is how a visitor decides: what is it, why them, what do they sell, how does it work, ask.
 */
const HOW: Record<string, [string, string][]> = {
  hotel: [['Send your dates', 'Tell us when and how many of you'], ['We confirm the room', 'With the full price, before you pay'], ['Come and stay', 'Call or message us when you need us']],
  cab: [['Tell us your trip', 'Where from, where to and when'], ['We confirm the fare', 'With the vehicle, before you pay'], ['Your ride is ready', 'Call or message us when you need us']],
  activity: [['Choose your date', 'And tell us how many of you'], ['We confirm your place', 'With the full price, before you pay'], ['Enjoy the day', 'Call or message us when you need us']],
  trip: [['Tell us your idea', 'Where, when and how many of you'], ['Get your plan and price', 'Change anything before you say yes'], ['Travel', 'Call or message us when you need us']]
};
const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`;
type Card = SiteItem & { image?: string };

const Form: React.FC<{ slug: string; site: Site; type: string; about: string; setAbout: (v: string) => void; preview?: boolean }> = ({ slug, site, type, about, setAbout, preview }) => {
  const w = wordsFor(type);
  const [f, setF] = useState({ name: '', mobile: '', date: '', message: '', website: '' });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const on = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => { setF((x) => ({ ...x, [k]: e.target.value })); setErrs((x) => ({ ...x, [k]: '' })); };
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (preview) return setErr('This is a preview. Visitors can send this form when your website is online.');
    setBusy(true); setErr(''); setErrs({});
    try { await sendEnquiry(slug, { ...f, about }); setSent(true); } catch (x) {
      const fields = x instanceof CabApiError ? x.fields : {};
      setErrs(fields); if (!Object.keys(fields).length) setErr((x as Error).message);
    } finally { setBusy(false); }
  };
  if (sent) return (
    <div className="bs-form bs-sent" role="status" data-testid="bs-sent"><Check size={30} /><h3>Thank you, {f.name.split(' ')[0]}</h3><p>{site.name} has your enquiry and will contact you.</p>
      <a className="bs-btn is-wa" target="_blank" rel="noopener noreferrer" href={waLink(site.whatsapp, `Hi ${site.name}, I sent an enquiry on your website${about ? ` about ${about}` : ''}. My name is ${f.name}.`)}><MessageCircle size={18} /> Continue on WhatsApp</a></div>
  );
  const field = (k: 'name' | 'mobile' | 'date', label: string, more: React.InputHTMLAttributes<HTMLInputElement>) => (
    <label>{label}<input value={f[k]} onChange={on(k)} aria-invalid={!!errs[k]} data-testid={`bs-${k}`} {...more} />{errs[k] && <small role="alert">{errs[k]}</small>}</label>
  );
  return (
    <form className="bs-form" onSubmit={send} noValidate>
      {field('name', 'Your name', { autoComplete: 'name', maxLength: 120 })}
      {field('mobile', 'Mobile number', { type: 'tel', autoComplete: 'tel', maxLength: 20 })}
      <label>{`Which ${w.one}?`}<input value={about} onChange={(e) => setAbout(e.target.value)} maxLength={190} placeholder={w.example} data-testid="bs-about" /></label>
      {field('date', 'Date, if you know it', { type: 'date', min: new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10) })}
      <label className="is-wide">Anything else?<textarea rows={3} value={f.message} onChange={on('message')} maxLength={1000} data-testid="bs-message" /></label>
      <input className="bs-trap" tabIndex={-1} autoComplete="off" aria-hidden="true" name="website" value={f.website} onChange={on('website')} />
      <div className="is-wide"><button className="bs-btn" disabled={busy} data-testid="bs-send">{busy ? 'Sending…' : 'Send enquiry'}</button>
        <small className="bs-note">Used only to answer your enquiry. <a href="/privacy" target="_blank" rel="noopener noreferrer">Privacy</a></small>
        {err && <p className="bs-err" role="alert">{err}</p>}</div>
    </form>
  );
};

export const BizSite: React.FC<{ site: Site; slug: string; type: string; preview?: boolean; packages?: CrmPackage[] }> = ({ site, slug, type, preview, packages = [] }) => {
  const w = wordsFor(type), trips = wordsFor('');
  // from its CRM; a business that sells trips has them in one list with the ones it typed in here
  const fromCrm: Card[] = packages.map((p) => ({ ...p, photo: '' }));
  const own: Card[] = w.days ? [...fromCrm, ...site.items] : site.items;
  const root = useRef<HTMLDivElement>(null);
  const [about, setAbout] = useState('');
  const [open, setOpen] = useState('');
  const [ours, setOurs] = useState<Card[]>([]);
  // the add-on "Holiday packages": TripGalileo's own holidays, asked for through this business
  useEffect(() => {
    if (!site.holidays) { setOurs([]); return; }
    let live = true;
    fetchCrmPackages().then((l) => { if (live) setOurs(l.filter((p) => !p.sample).slice(0, 6).map((p) => ({ title: p.title, place: p.destinationName, days: p.durationDays, price: p.startingPrice, photo: '', text: '', image: p.imageUrl }))); }).catch(() => undefined);
    return () => { live = false; };
  }, [site.holidays]);
  const go = (id: string) => {
    const el = root.current?.querySelector(`[data-part="${id}"]`);
    el?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  };
  const ask = (title: string) => { setAbout(title); go('ask'); };
  const wa = waLink(site.whatsapp, `Hi ${site.name}, I found you on your website.`);
  const steps = HOW[type] || HOW.trip;
  const look = useMemo(() => lookOf(themeOf(site.theme), site.color), [site.theme, site.color]);
  useThemeFonts([themeOf(site.theme).font]);
  const link = (text: React.ReactNode, cls: string, label?: string) => <a className={cls} href={wa} target="_blank" rel="noopener noreferrer" aria-label={label}>{text}</a>;

  const cards = (list: Card[], key: string, detail: boolean, words = w) => (
    <div className="bs-cards">{list.map((t, i) => {
      const pic = t.image || photoUrl(t.photo);
      const long = t.text.length > 110;
      return (
        <article key={`${key}${i}`} className={pic ? '' : 'no-pic'}>
          {pic && <img src={pic} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
          <div><h3>{t.title}</h3>
            {(t.place || t.days > 0) && <p className="bs-meta">{t.place && <span><MapPin size={15} /> {t.place}</span>}{t.days > 0 && words.days && <span><CalendarDays size={15} /> {t.days} {t.days === 1 ? 'day' : 'days'}</span>}</p>}
            {t.text && <p className={`bs-text${detail && open !== `${key}${i}` ? ' is-short' : ''}`}>{t.text}</p>}
            {detail && long && <button type="button" className="bs-more" onClick={() => setOpen(open === `${key}${i}` ? '' : `${key}${i}`)}>{open === `${key}${i}` ? 'Show less' : 'Read more'}</button>}
            <div className="bs-buy">{t.price > 0 ? <span><small>From</small> <b>{rupees(t.price)}</b> <small>{words.unit}</small></span> : <span><small>Ask for the price</small></span>}
              <button type="button" className="bs-btn is-sm" onClick={() => ask(t.title)} aria-label={`Ask about ${t.title}`}>Ask us</button></div></div>
        </article>
      );
    })}</div>
  );

  return (
    <div className="bs" ref={root}><div className={`bs-in ${look.cls}`} style={look.style}>
      <header className="bs-top">
        <button type="button" className="bs-brand" onClick={() => go('top')}>{site.logo ? <img src={photoUrl(site.logo)} alt={site.name} /> : <b>{site.name}</b>}</button>
        <nav aria-label="Sections">{own.length > 0 && <button type="button" onClick={() => go('items')}>{w.menu}</button>}{!w.days && fromCrm.length > 0 && <button type="button" onClick={() => go('packs')}>Packages</button>}{site.about && <button type="button" onClick={() => go('about')}>About us</button>}<button type="button" onClick={() => go('ask')}>Contact</button></nav>
        <a className="bs-call" href={`tel:+${site.phone}`}><Phone size={17} /> <span>{showPhone(site.phone)}</span></a>
      </header>

      <section className="bs-hero" data-part="top">
        <img src={photoUrl(site.cover)} alt="" />
        <div><h1>{site.tagline || site.name}</h1>
          <p>{site.name}{site.address && <> · {site.address}</>}</p>
          <div className="bs-act"><button type="button" className="bs-btn" onClick={() => go('ask')} data-testid="bs-cta">{w.button}</button>{link(<><MessageCircle size={18} /> WhatsApp us</>, 'bs-btn is-wa')}</div></div>
      </section>

      {site.points.length > 0 && <ul className="bs-points">{site.points.map((p) => <li key={p}><Check size={18} /> {p}</li>)}</ul>}

      {own.length > 0 && <section className="bs-sec" data-part="items"><h2>{w.many}</h2><p className="bs-lead">{w.lead}</p>{cards(own, 'i', true)}</section>}
      {!w.days && fromCrm.length > 0 && <section className="bs-sec" data-part="packs"><h2>Holiday packages</h2><p className="bs-lead">{trips.lead}</p>{cards(fromCrm, 'c', true, trips)}</section>}
      {ours.length > 0 && <section className="bs-sec"><h2>Ready holidays</h2><p className="bs-lead">Popular holidays we can arrange for you.</p>{cards(ours, 'o', false)}</section>}

      <section className="bs-sec bs-how"><h2>How it works</h2><ol>{steps.map(([t, s], i) => <li key={t}><i>{i + 1}</i><b>{t}</b><span>{s}</span></li>)}</ol></section>

      {site.about && <section className="bs-sec bs-about" data-part="about"><h2>About {site.name}</h2><p>{site.about}</p></section>}

      <section className="bs-ask" data-part="ask"><div>
        <div><h2>{w.button}</h2><p>Send your details and we will get back to you.</p>
          <ul><li><Phone size={18} /><a href={`tel:+${site.phone}`}>{showPhone(site.phone)}</a></li><li><MessageCircle size={18} />{link('Message us on WhatsApp', '')}</li>
            {site.email && <li><Mail size={18} /><a href={`mailto:${site.email}`}>{site.email}</a></li>}{site.address && <li><MapPin size={18} />{site.address}</li>}</ul></div>
        <Form slug={slug} site={site} type={type} about={about} setAbout={setAbout} preview={preview} /></div></section>

      {site.policy && <section className="bs-sec bs-policy"><details><summary>Booking and cancellation policy</summary><p>{site.policy}</p></details></section>}
      <footer className="bs-foot"><span>© {new Date().getFullYear()} {site.name}</span>{site.instagram && <a href={`https://www.instagram.com/${site.instagram}/`} target="_blank" rel="noopener noreferrer">Instagram</a>}<a href="/business" target="_blank" rel="noopener noreferrer">Website by TripGalileo</a></footer>
      {!preview && link(<MessageCircle size={27} />, 'bs-float', 'WhatsApp us')}
    </div></div>
  );
};
