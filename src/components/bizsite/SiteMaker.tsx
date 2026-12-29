import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Check, Copy, ExternalLink, ImagePlus, Monitor, Plus, Smartphone, Trash2 } from 'lucide-react';
import { Link, navigate } from '../../router';
import { BizSite as Site, CrmPackage, MySite, SiteItem, getMySite, photoUrl, saveMySite, showPhone, uploadPhoto, waLink, wordsFor } from '../../services/bizsite';
import { CabApiError } from '../../services/cabApi';
import { OpenCrm } from '../b2b/Crm';
import { Bar, Err, Text } from '../b2b/parts';
import { AskAi } from './AskAi';
import { BizSite } from './BizSite';
import { ThemePicker } from './ThemePicker';
import { colorName } from './themes';

/**
 * "My website" in the business's portal (/b2b?tab=website&step=…): one topic per page, like the sign-up, with the
 * real website beside it. Continue saves. The last page puts it online.
 */
const STEPS = ['theme', 'business', 'contact', 'items', 'online'] as const;
type Step = typeof STEPS[number];
const COVER: Record<string, string> = { beach: 'Beach', mountains: 'Mountains', stay: 'Pool', road: 'Road', boats: 'Boats', city: 'City' };
const url = (s: Step | '') => `/b2b?tab=website${s && s !== 'theme' ? `&step=${s}` : ''}`;
const digits = (v: string) => { const d = v.replace(/\D/g, ''); return d.length === 10 ? `91${d}` : d; };
const EMPTY: SiteItem = { title: '', place: '', days: 0, price: 0, photo: '', text: '' };

/** choose a photo from the phone or computer */
const Photo: React.FC<{ label: string; hint?: string; value: string; on: (key: string) => void; logo?: boolean; id: string }> = ({ label, hint, value, on, logo, id }) => {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    setBusy(true); setErr('');
    try { on(await uploadPhoto(f, logo ? 600 : 1600)); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  return (
    <div className="b2b-f sm-photo"><span className="sm-label">{label}{hint && <small>{hint}</small>}</span>
      <div>{value && <img src={photoUrl(value)} alt="" className={logo ? 'is-logo' : ''} />}
        <label className="b2b-btn is-line is-sm"><ImagePlus size={17} /> {busy ? 'Adding…' : value ? 'Change' : 'Add photo'}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => void pick(e)} disabled={busy} data-testid={`sm-file-${id}`} /></label>
        {value && <button type="button" className="b2b-link" onClick={() => on('')}>Remove</button>}</div><Err text={err} /></div>
  );
};

/** the real website, made small enough to sit beside the form */
const Preview: React.FC<{ site: Site; slug: string; type: string; packages?: CrmPackage[] }> = ({ site, slug, type, packages }) => {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  const [phone, setPhone] = useState(() => window.innerWidth < 700);
  useLayoutEffect(() => {
    const el = box.current!;
    const o = new ResizeObserver(() => setW(el.clientWidth));
    o.observe(el); setW(el.clientWidth);
    return () => o.disconnect();
  }, []);
  const real = phone ? 390 : 1180, k = w ? Math.min(1, w / real) : 0;
  return (
    <section className="sm-preview" aria-label="Preview of your website">
      <div className="sm-bar"><b>Preview</b><span role="group" aria-label="Screen">{([[false, 'Computer', Monitor], [true, 'Phone', Smartphone]] as const).map(([v, l, I]) => <button key={l} type="button" aria-pressed={phone === v} onClick={() => setPhone(v)}><I size={16} /> {l}</button>)}</span></div>
      <div className="sm-screen" ref={box} data-testid="sm-preview">{k > 0 && <div style={{ width: real, zoom: k, margin: '0 auto' }}><BizSite site={site} slug={slug} type={type} packages={packages} preview /></div>}</div>
    </section>
  );
};

export const SiteMaker: React.FC<{ step: string; leave: () => void; /** the website it already has */ own?: string }> = ({ step, leave, own }) => {
  const at: Step = STEPS.find((s) => s === step) || 'theme';
  const [my, setMy] = useState<MySite | null>(null);
  const [site, setSite] = useState<Site | null>(null);
  const [slug, setSlug] = useState('');
  const [open, setOpen] = useState(-1);
  const [dirty, setDirty] = useState(false);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [fresh, setFresh] = useState(false);
  const h1 = useRef<HTMLHeadingElement>(null);
  const take = (m: MySite) => { setMy(m); setSite({ ...m.site, phone: showPhone(m.site.phone), whatsapp: showPhone(m.site.whatsapp) }); setSlug(m.slug); setDirty(false); };
  const load = () => { setErr(''); getMySite().then(take).catch((e) => setErr((e as Error).message)); };
  useEffect(load, []);
  useEffect(() => { setErr(''); setErrs({}); h1.current?.focus({ preventScroll: true }); }, [at]);
  useEffect(() => {
    if (!dirty) return;
    const stay = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', stay);
    return () => window.removeEventListener('beforeunload', stay);
  }, [dirty]);
  if (!my || !site) return <div className="b2b-wrap b2b-body">{err ? <><h1>Your website could not load</h1><p className="b2b-sub">{err} <button type="button" className="b2b-link" onClick={load}>Try again</button></p></> : <p className="b2b-sub">Loading…</p>}</div>;

  const w = wordsFor(my.type), n = STEPS.indexOf(at), packs = my.packages || [], count = site.items.length + (w.days ? packs.length : 0);
  const NAMES: Record<Step, string> = { theme: 'Theme', business: 'Your business', contact: 'Contact', items: w.menu, online: 'Go online' };
  const set = (p: Partial<Site>) => { setSite((s) => ({ ...s!, ...p })); setDirty(true); setErr(''); setErrs((e) => { const r = { ...e }; for (const k of Object.keys(p)) delete r[k]; return r; }); };
  const item = (i: number, p: Partial<SiteItem>) => set({ items: site.items.map((x, j) => (j === i ? { ...x, ...p } : x)) });
  // which page an error belongs to: a mistake is shown where it can be put right
  const pageOf: Record<string, Step> = { name: 'business', phone: 'contact', whatsapp: 'contact', email: 'contact', instagram: 'contact', items: 'items', slug: 'online' };
  const save = async (live: boolean, to?: Step): Promise<boolean> => {
    setBusy(true); setErr('');
    try {
      const m = await saveMySite({ site, slug, live }); take(m);
      if (to) navigate(url(to));
      return true;
    } catch (x) {
      const f = x instanceof CabApiError ? x.fields : {}, first = Object.keys(f)[0];
      if (first && pageOf[first] && pageOf[first] !== at) navigate(url(pageOf[first]));
      // after the page has changed, which clears the messages of the page before
      setTimeout(() => { setErrs(f); setErr(first ? 'Please check what is marked in red.' : (x as Error).message); }, 0);
      return false;
    } finally { setBusy(false); }
  };
  const next = (e: React.FormEvent) => {
    e.preventDefault();
    if (at === 'items' && site.items.some((x) => x.title.trim().length < 2)) { setErrs({ items: 'Give each one a name.' }); setOpen(site.items.findIndex((x) => x.title.trim().length < 2)); return; }
    if (at !== 'online') void save(my.live, STEPS[n + 1]);
    else if (my.live && !dirty) leave();
    else void save(true).then((ok) => { if (ok && !my.live) setFresh(true); });
  };
  const back = () => { if (dirty) void save(my.live).then((ok) => { if (ok) (n ? navigate(url(STEPS[n - 1])) : leave()); }); else if (n) navigate(url(STEPS[n - 1])); else leave(); };

  const address = `${window.location.host}/w/`, full = `${window.location.origin}/w/${my.slug}`;
  const better: [boolean, string, Step][] = [[!!site.logo, 'Add your logo', 'business'], [!!site.about, `Write about ${site.name}`, 'business'], [count >= 3, `Add at least 3 ${w.menu.toLowerCase()}`, 'items'], [count > 0 && site.items.every((x) => x.photo), `A photo for every ${w.one}`, 'items'], [!!site.policy, 'Your booking and cancellation policy', 'contact']];
  const left = better.filter(([ok]) => !ok);
  const HEAD: Record<Step, [string, string, string]> = {
    theme: ['Choose how your website looks', 'You can change it whenever you like.', 'Continue'],
    business: ['Tell visitors who you are', 'Visitors read this first.', 'Continue'],
    contact: ['How can customers reach you?', 'Your WhatsApp button and enquiry form use these.', 'Continue'],
    items: [`Add your ${w.menu.toLowerCase()}`, 'Websites with real photos and prices get more enquiries. You can also add these later.', count ? 'Continue' : 'Skip for now'],
    online: my.live ? ['Your website is online', my.open ? 'Share your link with customers.' : 'Visitors can open it as soon as your free trial starts.', dirty ? 'Save' : 'Done'] : ['Put your website online', 'Check the preview, choose your link, and you are ready.', 'Put my website online']
  };

  return (
    <form className="b2b-wrap b2b-body sm" onSubmit={next} noValidate data-testid="sm">
      <ol className="b2b-steps">{STEPS.map((s, i) => <li key={s} className={i < n ? 'is-done' : i === n ? 'is-now' : ''} aria-current={i === n ? 'step' : undefined}><span>{NAMES[s]}</span></li>)}</ol>
      <div className="sm-two">
        <div className="b2b-main">
          <h1 ref={h1} tabIndex={-1} data-testid="sm-title">{HEAD[at][0]}</h1><p className="b2b-sub">{HEAD[at][1]}</p>
          {fresh && at === 'online' && <p className="b2b-ok" role="status" data-testid="sm-done">{my.open ? 'Well done! Your website is online.' : 'Well done! Your website is ready. It opens to visitors as soon as your free trial starts.'}</p>}
          {err && <p className="b2b-alert" role="alert">{err}</p>}
          <div className="b2b-fields">
            {at === 'theme' && <><p className="b2b-sub">{own ? `You can also keep ${own}.` : 'Do you have a website already?'} <Link to="/b2b?tab=website&step=own" className="b2b-link" data-testid="sm-own">{own ? 'Keep my website' : 'Use the one I have'}</Link></p>
              <ThemePicker site={site} type={my.type} allowed={my.themes} covers={my.covers} example={w.example} on={set} />
              <fieldset className="b2b-f"><legend>Your colour</legend><div className="sm-colors">{my.colors.map((c) => <label key={c} title={colorName(c)} style={{ background: c }} className={site.color === c ? 'is-on' : ''}><input type="radio" name="color" aria-label={colorName(c)} checked={site.color === c} onChange={() => set({ color: c })} />{site.color === c && <Check size={19} />}</label>)}</div></fieldset>
              <fieldset className="b2b-f"><legend>Main photo<small>Pick one, or add your own</small></legend><div className="sm-covers">{my.covers.map((c) => <label key={c} className={site.cover === c ? 'is-on' : ''}><input type="radio" name="cover" aria-label={COVER[c] || c} checked={site.cover === c} onChange={() => set({ cover: c })} /><img src={photoUrl(c)} alt="" /></label>)}</div></fieldset>
              <Photo id="cover" label="Your own main photo" value={my.covers.includes(site.cover) ? '' : site.cover} on={(k) => set({ cover: k || my.covers[0]! })} />
            </>}
            {at === 'business' && <>
              <Text name="name" label="Business name" must value={site.name} on={(v) => set({ name: v.slice(0, 80) })} err={errs.name} />
              <Photo id="logo" label="Logo" hint="Without one, your name is shown" logo value={site.logo} on={(k) => set({ logo: k })} />
              <Text name="tagline" label="Headline" hint="The big line on your first page" value={site.tagline} on={(v) => set({ tagline: v.slice(0, 120) })} place="Holidays planned around you" />
              {my.ai && <AskAi what="tagline" site={site} on={(tagline) => set({ tagline })} />}
              <fieldset className="b2b-f"><legend>Why choose you?<small>Up to {my.maxPoints}. Choose only what is true for you.</small></legend><div className="b2b-chips">{my.points.map((p) => { const has = site.points.includes(p); return <label key={p} className={has ? 'is-on' : ''}><input type="checkbox" checked={has} disabled={!has && site.points.length >= my.maxPoints} onChange={() => set({ points: has ? site.points.filter((x) => x !== p) : [...site.points, p] })} />{p}</label>; })}</div></fieldset>
              <Text name="about" label="About you" hint="Your story, your team, how long you have been doing this" long max={1200} value={site.about} on={(v) => set({ about: v })} />
              {my.ai && <AskAi what="about" site={site} on={(about) => set({ about })} />}
            </>}
            {at === 'contact' && <>
              <div className="b2b-two"><Text name="phone" label="Phone" must type="tel" mode="tel" value={site.phone} on={(v) => set({ phone: v.slice(0, 20) })} err={errs.phone} /><Text name="whatsapp" label="WhatsApp" must type="tel" mode="tel" value={site.whatsapp} on={(v) => set({ whatsapp: v.slice(0, 20) })} err={errs.whatsapp} /></div>
              <Text name="email" label="Email" type="email" mode="email" value={site.email} on={(v) => set({ email: v.slice(0, 190) })} err={errs.email} />
              <Text name="address" label="Address or city" value={site.address} on={(v) => set({ address: v.slice(0, 200) })} />
              <Text name="instagram" label="Instagram" hint="Optional" place="@yourbusiness" value={site.instagram} on={(v) => set({ instagram: v.slice(0, 120) })} err={errs.instagram} />
              <Text name="policy" label="Booking and cancellation policy" hint="How customers pay, and what they get back if they cancel. Clear rules build trust." long max={2000} value={site.policy} on={(v) => set({ policy: v })} />
            </>}
            {at === 'items' && <>
              {my.crm && <section className="b2b-card sm-crm" data-testid="sm-crm"><div><h2>{packs.length ? `${packs.length} ${packs.length === 1 ? 'package' : 'packages'} from your CRM` : 'Add packages from your CRM'}</h2><p>{packs.length ? packs.slice(0, 4).map((p) => p.title).join(', ') + (packs.length > 4 ? ` and ${packs.length - 4} more` : '') + '. Change them in your CRM.' : 'Make an itinerary in your CRM and switch on “Show on Website”. It appears here by itself.'}</p></div><OpenCrm to="packages" line small id="sm-crm-open">{packs.length ? 'Open' : 'Add in my CRM'}</OpenCrm></section>}
              {site.items.map((x, i) => open === i ? (
                <section key={i} className="b2b-card sm-item" data-testid="sm-item">
                  <Photo id="item" label="Photo" value={x.photo} on={(k) => item(i, { photo: k })} />
                  <Text name="title" label={`Name of the ${w.one}`} must place={w.example} value={x.title} on={(v) => item(i, { title: v.slice(0, 90) })} err={x.title.trim().length < 2 ? errs.items : ''} />
                  <div className="b2b-two"><Text name="price" label="Price from (₹)" hint={w.unit} mode="numeric" value={x.price ? String(x.price) : ''} on={(v) => item(i, { price: Number(v.replace(/\D/g, '').slice(0, 7)) })} />
                    {w.days ? <Text name="days" label="Days" hint="How long it is" mode="numeric" value={x.days ? String(x.days) : ''} on={(v) => item(i, { days: Math.min(60, Number(v.replace(/\D/g, '').slice(0, 2))) })} /> : <Text name="place" label="Place" hint="Optional" value={x.place} on={(v) => item(i, { place: v.slice(0, 80) })} />}</div>
                  {w.days && <Text name="place" label="Places" hint="For example Munnar, Alleppey" value={x.place} on={(v) => item(i, { place: v.slice(0, 80) })} />}
                  <Text name="text" label="What is included" long value={x.text} on={(v) => item(i, { text: v })} />
                  <div className="b2b-links"><button type="button" className="b2b-btn is-line is-sm" onClick={() => setOpen(-1)}>Done</button><button type="button" className="b2b-link sm-del" onClick={() => { set({ items: site.items.filter((_, j) => j !== i) }); setOpen(-1); }}><Trash2 size={15} /> Remove</button></div>
                </section>
              ) : (
                <button key={i} type="button" className="sm-row" onClick={() => setOpen(i)}>{x.photo ? <img src={photoUrl(x.photo)} alt="" /> : <i><ImagePlus size={18} /></i>}<span><b>{x.title || 'No name yet'}</b><small>{[x.place, x.price ? `₹${x.price.toLocaleString('en-IN')}` : ''].filter(Boolean).join(' · ') || 'Add the details'}</small></span><em>Edit</em></button>
              ))}
              {site.items.length < my.maxItems && <button type="button" className="sm-add" data-testid="sm-add" onClick={() => { set({ items: [...site.items, { ...EMPTY }] }); setOpen(site.items.length); }}><Plus size={19} /> {site.items.length ? `Add another ${w.one}` : `Add your first ${w.one}`}</button>}
              {my.canHolidays && <label className="b2b-nosite"><input type="checkbox" checked={site.holidays} onChange={() => set({ holidays: !site.holidays })} /><span><b>Also show TripGalileo holidays</b><small>Part of your Holiday packages add-on. The enquiries come to you.</small></span></label>}
            </>}
            {at === 'online' && <>
              <div className="b2b-f"><label htmlFor="b2b-slug">Your website link</label><div className={`sm-link ${errs.slug ? 'is-bad' : ''}`}><span>{address}</span><input id="b2b-slug" name="slug" value={slug} aria-invalid={!!errs.slug} autoCapitalize="none" spellCheck={false} onChange={(e) => { setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 40)); setDirty(true); setErrs({}); }} /></div><Err text={errs.slug} />
                {my.live && slug !== my.slug && <p className="b2b-sub">The old link will stop working. Send the new one to your customers.</p>}
                <p className="b2b-sub">This address is yours and free. Want yourbusiness.com instead? <button type="button" className="b2b-link" onClick={() => { if (dirty) void save(my.live).then((ok) => { if (ok) navigate('/b2b?tab=domain'); }); else navigate('/b2b?tab=domain'); }}>See how</button></p></div>
              {my.live && !dirty && <div className="sm-share"><a className="b2b-btn is-line is-sm" href={full} target="_blank" rel="noopener noreferrer" data-testid="sm-open"><ExternalLink size={16} /> Open</a>
                <button type="button" className="b2b-btn is-line is-sm" onClick={() => void navigator.clipboard.writeText(full).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2500); }).catch(() => setErr('Please copy the link by hand.'))}>{copied ? <Check size={16} /> : <Copy size={16} />} {copied ? 'Copied' : 'Copy link'}</button>
                {my.open && <a className="b2b-btn is-line is-sm" href={waLink('', `Visit our website: ${full}`)} target="_blank" rel="noopener noreferrer">Share on WhatsApp</a>}
                <button type="button" className="b2b-link" disabled={busy} data-testid="sm-off" onClick={() => { setFresh(false); void save(false); }}>Take it offline</button></div>}
              {left.length > 0 && <section className="b2b-card sm-better"><h2>Get more enquiries</h2><p>Optional, and quick to do.</p><ul>{left.map(([, t, s]) => <li key={t}><span>{t}</span><button type="button" className="b2b-link" onClick={() => { if (dirty) void save(my.live, s); else navigate(url(s)); }}>Add</button></li>)}</ul></section>}
            </>}
          </div>
        </div>
        <Preview site={{ ...site, phone: digits(site.phone), whatsapp: digits(site.whatsapp), holidays: site.holidays && my.canHolidays }} slug={my.slug} type={my.type} packages={packs} />
      </div>
      <Bar back={back} note={my.live && dirty ? 'Online: changes show when you save' : undefined}><button className="b2b-btn" disabled={busy} data-testid="sm-next">{busy ? 'Saving…' : HEAD[at][2]}</button></Bar>
    </form>
  );
};
