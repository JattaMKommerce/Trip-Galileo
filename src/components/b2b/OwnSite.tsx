import React, { useEffect, useState } from 'react';
import { BadgeCheck, Check, Copy, ExternalLink, Globe2, MessageCircle } from 'lucide-react';
import { b2bSend, OwnSite, stayGet } from '../../services/b2b';
import { CabApiError } from '../../services/cabApi';
import { Text } from './parts';

/**
 * "My website" for a business that already has one. It keeps it: one button on it brings every enquiry to the portal and
 * the CRM. What is written on that website is changed where it was made; here it can change the address, or have a new one.
 */
const buttonCode = (link: string) => `<a href="${link}" target="_blank" rel="noopener" style="position:fixed;right:20px;bottom:20px;z-index:9999;padding:14px 24px;border-radius:99px;background:#191E3B;color:#fff;font:700 16px Arial,sans-serif;text-decoration:none;box-shadow:0 4px 16px rgba(0,0,0,.25)">Enquire now</a>`;

/** where the button goes, for what the website is made with. Read from the website itself (server b2b/site.ts) */
const WHERE: Record<string, [name: string, how: string]> = {
  wordpress: ['WordPress', 'Sign in to WordPress. Open Appearance, then Widgets (or Editor), then the footer. Add a “Custom HTML” block, paste, and save.'],
  wix: ['Wix', 'Open your Wix dashboard, then Settings, then Custom code. Add the code to all pages, at the end of the body, and apply.'],
  shopify: ['Shopify', 'Open Online Store, then Themes, then Edit code. In theme.liquid paste it just before </body>, and save.'],
  squarespace: ['Squarespace', 'Open Settings, then Advanced, then Code injection. Paste it in the Footer box, and save.'],
  blogger: ['Blogger', 'Open Layout, press Add a gadget, choose HTML/JavaScript, paste, and save.']
};
const Copyable: React.FC<{ text: string; label: string; id: string }> = ({ text, label, id }) => {
  const [done, setDone] = useState(false);
  const [open, setOpen] = useState(false);
  const copy = () => void navigator.clipboard.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 2500); }).catch(() => setOpen(true));
  return <span className="b2b-copyable"><button type="button" className="b2b-btn is-sm" onClick={copy} data-testid={`b2b-copy-${id}`}>{done ? <Check size={16} /> : <Copy size={16} />} {done ? 'Copied' : label}</button>{open && <textarea readOnly rows={3} value={text} onFocus={(e) => e.target.select()} aria-label="Select and copy this" />}</span>;
};

export const OwnSiteTab: React.FC<{ /** its free trial has started */ on: boolean; /** ours is not in its package: what it adds, like "₹999 a month" */ price: string; changed: () => void; build: () => void; /** the last step of the sign-up: only connecting */ start?: boolean }> = ({ on, price, changed, build, start }) => {
  const [o, setO] = useState<OwnSite | null>(null);
  const [noPic, setNoPic] = useState<string[]>([]);
  const [edit, setEdit] = useState(false);
  const [url, setUrl] = useState('');
  const [err, setErr] = useState('');
  const [no, setNo] = useState(false);
  /** it adds the button itself: the steps for that */
  const [self, setSelf] = useState(false);
  const [busy, setBusy] = useState('');
  const run = async (what: string, fn: () => Promise<void>) => { setBusy(what); setErr(''); try { await fn(); } catch (x) { setErr(x instanceof CabApiError || x instanceof Error ? x.message : 'Something went wrong.'); } finally { setBusy(''); } };
  const load = () => run('load', async () => { const r = await stayGet<OwnSite>('/own'); setO(r); setEdit(!r.url);
    // somebody may have added the button since: it notices by itself
    if (r.connect && !r.okAt && !r.social) void b2bSend<OwnSite & { checked: boolean }>('/own/check', { seen: false }).then((x) => { if (x.checked) { setO(x); changed(); } }).catch(() => undefined); });
  useEffect(() => { void load(); }, []);
  const keep = (to: string) => run('save', async () => { setO(await b2bSend<OwnSite>('/own', { keep: true, url: to })); setEdit(false); setNo(false); setNoPic([]); changed(); });
  const save = (e: React.FormEvent) => { e.preventDefault(); void keep(url); };
  const check = (seen = false) => run('check', async () => { const r = await b2bSend<OwnSite & { checked: boolean }>('/own/check', { seen }); setO(r); setNo(!r.checked); changed(); });
  const help = () => run('help', async () => { setO(await b2bSend<OwnSite>('/own/help')); });
  const fresh = () => run('build', async () => { await b2bSend('/own', { keep: false }); build(); });
  const bad = err && <p className="b2b-alert" role="alert">{err}</p>;
  if (!o) return <><h1>Your website</h1>{bad ? <>{bad}<button type="button" className="b2b-btn is-sm" onClick={() => void load()}>Try again</button></> : <p className="b2b-sub">Loading…</p>}</>;
  const where = WHERE[o.preview?.made || ''];
  const p = o.preview, pic = [p?.image, p?.icon].find((x) => x && !noPic.includes(x));
  const tell = `Hello, please add this "Enquire now" button to ${o.host}. Paste this code on every page, just before </body>:\n\n${buttonCode(o.link)}\n\nOr put this link on a button: ${o.link}`;
  return <div data-testid="b2b-own">
    <h1>{start ? 'Connect your website to your CRM' : o.url ? 'Your website' : 'Use the website you have'}</h1>
    <p className="b2b-sub">{start ? (o.okAt ? `Done. Enquiries from ${o.host} now come to your CRM.` : `${o.host} stays as it is. Your customers send you an enquiry, and it comes to your CRM.`) : o.okAt ? 'You keep it as it is. Enquiries from it come to your portal and your CRM.' : 'You keep it as it is. Add one button, and every enquiry comes to your portal and your CRM.'}</p>
    {edit ? <form className="b2b-card b2b-ask" onSubmit={save} noValidate><Text name="site" label="Your website" mode="url" auto="url" hint="Your Instagram page also works" place="yourbusiness.com" value={url} on={(v) => { setUrl(v.slice(0, 190)); setErr(''); }} />
      <div className="b2b-links"><button className="b2b-btn" disabled={!!busy || !url.trim()} data-testid="b2b-own-save">{busy === 'save' ? 'Please wait…' : 'Save'}</button>{o.url && <button type="button" className="b2b-link" onClick={() => setEdit(false)}>Cancel</button>}</div></form>
    : <>
      <section className={`b2b-own ${o.okAt ? 'is-ok' : ''}`} data-testid="b2b-own-card">
        <span className="b2b-own-pic">{pic ? <img src={pic} alt="" referrerPolicy="no-referrer" className={pic === p?.image ? 'is-photo' : ''} onError={() => setNoPic((x) => [...x, pic])} /> : <Globe2 size={34} strokeWidth={1.4} />}</span>
        <span className="b2b-own-text"><small>{o.host}</small><b>{(!o.social && p?.title) || o.host}</b>{!o.connect ? null : o.okAt ? <em className="b2b-tag is-on"><BadgeCheck size={15} /> Connected</em> : <em className="b2b-tag is-setup">Button not added yet</em>}</span>
        <span className="b2b-links"><a className="b2b-btn is-line is-sm" href={o.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} /> Open</a><button type="button" className="b2b-link" onClick={() => { setUrl(o.url); setEdit(true); }} data-testid="b2b-own-edit">Change address</button></span>
      </section>
      {/* it had chosen a new website with us: this one counts again only when it says so */}
      {!o.connect ? <div className="b2b-links"><button type="button" className="b2b-btn" disabled={!!busy} onClick={() => void keep(o.url)} data-testid="b2b-own-keep">{busy === 'save' ? 'Please wait…' : 'Keep this website'}</button></div> : !o.social && !o.okAt && !self ? <section className="b2b-card b2b-easy" data-testid="b2b-own-easy"><h2>Choose the easiest way for you</h2>
        <div><section><b>Somebody made my website</b><span>Send them this message on WhatsApp. It has everything they need, and it takes them 2 minutes.</span><a className="b2b-btn" href={`https://wa.me/?text=${encodeURIComponent(tell)}`} target="_blank" rel="noopener noreferrer" data-testid="b2b-own-send"><MessageCircle size={17} /> Send on WhatsApp</a></section>
          <section><b>I do not want to change my website</b><span>Use only your enquiry link. Share it on WhatsApp, Instagram or Google. Enquiries still come to your CRM.</span><Copyable text={o.link} label="Copy my link" id="easy" /></section>
          <section><b>I do not know how</b>{o.helpAt ? <span role="status" data-testid="b2b-own-helped"><Check size={16} aria-hidden="true" /> We have your request. Our team will message you on WhatsApp and add the button for you.</span> : <><span>Our team adds the button for you. We message you on your WhatsApp number.</span><button type="button" className="b2b-btn" disabled={!!busy} onClick={() => void help()} data-testid="b2b-own-help">{busy === 'help' ? 'Please wait…' : 'Do it for me'}</button></>}</section></div>
        {!on && <p>Your enquiry link opens when your free trial starts.</p>}
        <div className="b2b-links">{on && <a className="b2b-link" href={o.link} target="_blank" rel="noopener noreferrer" data-testid="b2b-own-try">See what your customers will see</a>}<button type="button" className="b2b-link" onClick={() => setSelf(true)} data-testid="b2b-own-self">I know how to add it myself</button></div></section> : <section className="b2b-card b2b-dom"><h2>{o.okAt ? 'Your enquiry button' : o.social ? 'Put your enquiry link in your profile' : 'Add the button to your website'}</h2><ol>
        {o.social ? <li><b>Copy your link</b><span className="b2b-copy"><code>{o.link}</code></span><Copyable text={o.link} label="Copy the link" id="link" /></li>
          : <li><b>Copy the button</b><span>It shows “Enquire now” in the corner of every page.</span><Copyable text={buttonCode(o.link)} label="Copy the button" id="code" /></li>}
        {o.social ? <li><b>Paste it in your profile</b><span>On Instagram: Edit profile, Links, Add external link.</span></li>
          : <li><b>Paste it on your website</b><span data-testid="b2b-own-where">{where ? <>Your website is made with {where[0]}. {where[1]}</> : 'Paste it before the end of the page. In WordPress: Appearance, Widgets, Footer, “Custom HTML”.'}</span><span>Do you have an enquiry button already? Give it this link: <code>{o.link}</code></span></li>}
        <li><b>Try it</b><span>{on ? 'Open the page your customers will see and send yourself a test enquiry.' : 'The enquiry page opens when your free trial starts.'}</span>{on && <a className="b2b-btn is-line is-sm" href={o.link} target="_blank" rel="noopener noreferrer" data-testid="b2b-own-try"><ExternalLink size={16} /> See the enquiry page</a>}</li></ol>
        {no && !o.okAt && <p className="b2b-wait" role="status" data-testid="b2b-own-no">We cannot find the button on {o.host} yet. A new change can take a few minutes. If you can see it there yourself, everything works.</p>}
        {!o.okAt && <div className="b2b-links"><button type="button" className="b2b-btn is-sm" disabled={!!busy} onClick={() => void check(o.social)} data-testid="b2b-own-check">{busy === 'check' ? 'Checking…' : o.social ? 'I have added it' : 'I have added it, check it'}</button>{no && <button type="button" className="b2b-link" disabled={!!busy} onClick={() => void check(true)} data-testid="b2b-own-seen">I can see the button</button>}{self && <button type="button" className="b2b-link" onClick={() => { setSelf(false); setNo(false); }}>Show the easier ways</button>}</div>}</section>}
      {!start && <p className="b2b-sub">To change the text or photos on {o.host}, use the place where it was made.</p>}</>}
    {!start && (o.connect || !o.url) && <section className="b2b-card b2b-do"><h2>Want a new website instead?</h2><p>Pick a theme and make one with TripGalileo{price ? `. It adds ${price} after the free trial.` : ', included in your account.'} {o.url && `${o.host} stays online until you decide.`}</p><button type="button" className="b2b-btn is-line is-sm" disabled={!!busy} onClick={() => void fresh()} data-testid="b2b-own-new">{busy === 'build' ? 'Please wait…' : 'Make a new website'}</button></section>}
    {bad}
  </div>;
};
