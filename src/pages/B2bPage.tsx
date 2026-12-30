import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BedDouble, Bot, CarFront, Check, ExternalLink, Globe, Inbox, Globe2, Handshake, Home as HomeIcon, Hotel, Layers, LayoutDashboard, Link2, Map as MapIcon, MessageCircle, Plane, Plus, Sailboat, Ship, ShoppingBag, Sparkles, Stamp, Ticket, Users, type LucideIcon } from 'lucide-react';
import { Bar, Err, Star, Text } from '../components/b2b/parts';
import { SetupAndActivity } from '../components/b2b/Activity';
import { CrmTab, OpenCrm } from '../components/b2b/Crm';
import { Trial, billAsked, billErrors, rupees, sums } from '../components/b2b/Checkout';
import { Approve } from '../components/b2b/Approve';
import { OwnSiteTab } from '../components/b2b/OwnSite';
import { DomainTab } from '../components/b2b/Domain';
import { Locked, OverNotice, SetupSteps } from '../components/b2b/Plan';
import { Enquiries } from '../components/b2b/Enquiries';
import { BusinessMenu } from '../components/b2b/Menu';
import { CodeBox, ConfirmEmail, VerifyCards } from '../components/b2b/Verify';
import { useSite } from '../context/SiteContext';
import { ShiningLogo } from '../components/layout/ShiningLogo';
import { Link, navigate, usePageTitle, useRoute } from '../router';
import { B2bAccount, B2bOptions, BusinessType, Question, SitePreview, Tool, b2bMe, b2bOptions, b2bPost, b2bNow, b2bSend, showMobile, CrmSummary, SiteSummary } from '../services/b2b';
import { CabApiError } from '../services/cabApi';
import '../styles/b2b.css';

const SiteMaker = lazy(() => import('../components/bizsite/SiteMaker').then((m) => ({ default: m.SiteMaker })));

/**
 * TripGalileo for Business: /b2b/join (one topic per page: kind of business → its details → its package →
 * sign up → 6-digit WhatsApp code → start the free trial), /b2b/confirm (the link in the email), /b2b/login and /b2b (the business's portal: home, add-ons, account).
 * The kinds of business, their tools and their questions all come from the server.
 */
type On = Extract<B2bOptions, { on: true }>;
type Answers = Record<string, string | string[]>;
/** a picture for the card (biz-*: made in the style of the search tabs' icons), and a photo for the details page */
const TYPE_ART: Record<string, [icon: string, photo: string]> = {
  agency: ['biz-agency', 'b2b/agency.webp'], agent: ['biz-agent', 'b2b/agent.webp'], dmc: ['biz-dmc', 'b2b/dmc.webp'],
  hotel: ['tab-stays', 'perks/staycation.webp'], cab: ['tab-cars', 'b2b/cab.webp'], activity: ['biz-activity', 'b2b/activity.webp'],
  company: ['biz-company', 'b2b/company.webp'], other: ['biz-other', 'b2b/other.webp']
};
const TOOL_ICON: Record<string, LucideIcon> = { crm: LayoutDashboard, website: Globe, whatsapp: MessageCircle, lexi: Bot, domain: Link2, sell_packages: MapIcon, sell_rooms: Hotel, sell_cabs: CarFront, sell_activities: Sailboat, book_clients: Handshake,
  full_suite: Layers, plan_ai: Sparkles, book_stays: BedDouble, book_flights: Plane, book_cars: CarFront, book_packages: MapIcon, book_things: Ticket, book_cruises: Ship, book_visa: Stamp, book_groups: Users };
const DRAFT = 'tg-b2b-join';

const Ask: React.FC<{ q: Question; value: string | string[] | undefined; on: (v: string | string[]) => void; err?: string }> = ({ q, value, on, err }) => {
  if (q.kind === 'site') {
    const none = q.options?.[0] || '', off = value === none;
    return <div className="b2b-site-q"><Text name={q.key} label={q.label} must={q.required} hint={q.hint} auto="url" mode="url" place="yourbusiness.com" value={off ? '' : String(value || '')} on={on} err={err} />
      <label className={`b2b-nosite ${off ? 'is-on' : ''}`}><input type="checkbox" checked={off} onChange={() => on(off ? '' : none)} data-testid="b2b-nosite" /><span><b>I do not have a website</b><small>Continue without one. We will help you build it.</small></span></label></div>;
  }
  if (q.kind === 'text' || q.kind === 'long' || q.kind === 'number') return <Text name={q.key} label={q.label} must={q.required} hint={q.hint} value={String(value || '')} on={(v) => on(q.kind === 'number' ? v.replace(/\D/g, '').slice(0, 6) : v)} err={err} long={q.kind === 'long'} mode={q.kind === 'number' ? 'numeric' : undefined} />;
  const many = q.kind === 'many';
  const has = (o: string) => (many ? ((value as string[]) || []).includes(o) : value === o);
  return (
    <fieldset className="b2b-f"><legend>{q.label}{q.required && <Star />}{many && <small>Choose all that fit</small>}</legend>
      <div className="b2b-chips">{(q.options || []).map((o) => (
        <label key={o} className={has(o) ? 'is-on' : ''}><input type={many ? 'checkbox' : 'radio'} name={`b2b-${q.key}`} checked={has(o)} onChange={() => on(many ? (has(o) ? (value as string[]).filter((x) => x !== o) : [...((value as string[]) || []), o]) : o)} />{o}</label>
      ))}</div><Err text={err} />
    </fieldset>
  );
};
/** one tool: `end` is its button or its state */
const ToolCard: React.FC<{ tool: Tool; end: React.ReactNode; id?: string; on?: boolean; best?: boolean }> = ({ tool, end, id, on, best }) => {
  const I = TOOL_ICON[tool.key] || Globe;
  return <div className={`b2b-tool ${on ? 'is-on' : ''} ${tool.parts ? 'is-wide' : ''}`} data-testid={id}><i className="b2b-ic"><I size={22} /></i><span><b>{tool.name}{best && <em className="is-best">Suggested</em>}</b>{tool.text && <small>{tool.text}</small>}{tool.text && !!tool.price && <span className="b2b-price">{money(tool)}</span>}{tool.parts && <span className="b2b-parts">{tool.parts.map((p) => <span key={p}><Check size={15} /> {p}</span>)}</span>}</span>{end}</div>;
};
const AddOns: React.FC<{ tools: Tool[]; groups?: Record<string, string>; cart: string[]; best: string[]; add?: string; toggle: (k: string) => void }> = ({ tools, groups = {}, cart, best, add = 'Add', toggle }) => <>{[...Object.keys(groups), ''].map((g) => { const list = tools.filter((t) => (groups[t.group || ''] ? t.group : '') === g); return list.length > 0 && (
  <section key={g}>{groups[g] && <h2>{groups[g]}</h2>}<div className="b2b-tools">{list.map((t) => { const on = cart.includes(t.key); return (
    <ToolCard key={t.key} tool={t} on={on} best={best.includes(t.key)} end={<button type="button" className={`b2b-btn is-sm ${on ? '' : 'is-line'}`} aria-pressed={on} aria-label={`${on ? 'Remove' : add} ${t.name}`} onClick={() => toggle(t.key)} data-testid={`b2b-add-${t.key}`}>{on ? <><Check size={15} /> Added</> : add === 'Add' ? <><Plus size={15} /> Add</> : add}</button>} />); })}</div></section>); })}</>;

/** the business's own website as one wide card to select: connect it, or have a new one built */
const SiteCard: React.FC<{ address: string; on: boolean; toggle: () => void }> = ({ address, on, toggle }) => {
  const [site, setSite] = useState<SitePreview | null>(null);
  const [wait, setWait] = useState(true);
  const [noPic, setNoPic] = useState<string[]>([]);
  useEffect(() => { let live = true; setWait(true); setNoPic([]); b2bSend<{ site: SitePreview | null }>('/site', { url: address }).then((r) => { if (live) setSite(r.site); }).catch(() => { if (live) setSite(null); }).finally(() => { if (live) setWait(false); }); return () => { live = false; }; }, [address]);
  const host = site?.host || address.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
  const pic = [site?.image, site?.icon].find((x) => x && !noPic.includes(x));
  return (
    <label className={`b2b-site ${on ? 'is-on' : ''}`} data-testid="b2b-site">
      <span className={`b2b-site-pic ${pic && pic === site?.image ? 'is-photo' : ''} ${wait ? 'is-wait' : ''}`}>{!wait && (pic ? <img src={pic} alt="" referrerPolicy="no-referrer" onError={() => setNoPic((x) => [...x, pic])} /> : <Globe2 size={44} strokeWidth={1.4} />)}</span>
      <span className="b2b-site-text"><small>{host}</small><b>{wait ? 'Getting your website…' : site?.title || host}</b>{!wait && <span>{site?.text || (site?.found ? '' : 'We could not open a preview. That is fine, you can continue.')}</span>}<em>{on ? 'You keep it, so choose anything else instead of our website' : 'You get a new website from us'}</em></span>
      <input type="checkbox" checked={on} onChange={toggle} aria-label={`Keep ${host}`} data-testid="b2b-site-use" />
    </label>
  );
};
const BUILD: [string, string][] = [['Pick a theme', 'Ready designs made for travel'], ['Make it yours', 'Your name, logo, colours and trips'], ['Go live', 'Enquiries reach your CRM and WhatsApp']];
/** no website yet: why and how to get one with us */
const BuildCard = () => (
  <section className="b2b-build" data-testid="b2b-build"><div><h2>Build your own website with TripGalileo</h2><p>Travellers look you up online before they book. Be there in 3 simple steps.</p>
    <ol>{BUILD.map(([t, s], i) => <li key={t}><i>{i + 1}</i><b>{t}</b><small>{s}</small></li>)}</ol></div><img src="/images/icons/biz-agent.webp" alt="" width={288} height={288} /></section>
);
const money = (t: Tool) => (t.price ? `${rupees(t.price)} a month` : 'Price to be confirmed');
const Rows: React.FC<{ list: [string, React.ReactNode][] }> = ({ list }) => <dl className="b2b-dl">{list.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;

// ------------------------------------------------------------------ join: one page after another, like a checkout
const PAGES = ['type', 'business', 'addons', 'signup', 'code', 'trial', 'connect'] as const;
type Page = typeof PAGES[number];
const STAGES: [string, Page[]][] = [['Your business', ['type', 'business']], ['Your package', ['addons']], ['Your account', ['signup', 'code']], ['Start free trial', ['trial']]];
/** a business that keeps its own website has one more: connecting it */
const Steps: React.FC<{ page: Page; keeps: boolean }> = ({ page, keeps }) => {
  const list: typeof STAGES = keeps ? [...STAGES, ['Connect your website', ['connect']]] : STAGES, now = list.findIndex(([, p]) => p.includes(page));
  return <ol className="b2b-steps b2b-wrap" aria-label="Steps">{list.map(([s], i) => <li key={s} className={i === now ? 'is-now' : i < now ? 'is-done' : ''} aria-current={i === now ? 'step' : undefined}><span>{s}</span></li>)}</ol>;
};
/** after the free trial has started: its website and its CRM together */
const Connect: React.FC<{ a: B2bAccount }> = ({ a }) => {
  const [ok, setOk] = useState(false);
  const look = () => void b2bNow().then((r) => setOk(!!r.website?.own?.okAt)).catch(() => undefined);
  useEffect(look, []);
  return <div className="b2b-join is-connect" data-testid="b2b-connect"><Steps page="connect" keeps />
    <div className="b2b-wrap b2b-body"><div className="b2b-main"><OwnSiteTab start on={a.status === 'active'} price="" changed={look} build={() => undefined} /></div></div>
    <Bar back={() => navigate('/b2b')}><button type="button" className={`b2b-btn ${ok ? '' : 'is-line'}`} onClick={() => navigate('/b2b')} data-testid="b2b-connect-next">{ok ? 'Open my portal' : 'Do this later'} <ArrowRight size={17} /></button></Bar></div>;
};
const F0 = { business_name: '', city: '', contact_name: '', mobile: '', email: '' };
const B0 = { name: '', address: '', city: '', state: '', pin: '', country: 'India', gst: '' };
/** noCode: the WhatsApp code could not be sent, so our team verifies the number */
interface Draft { type: string; tools: string[]; /** in place of our website, when it keeps its own */ instead?: string; answers: Answers; f: typeof F0; bill: typeof B0; noCode?: boolean }
const readDraft = (a: B2bAccount | null): Draft => {
  let d: Partial<Draft> = {};
  try { d = JSON.parse(sessionStorage.getItem(DRAFT) || '{}'); } catch { /* start fresh */ }
  // signed in on another computer: go on with what the account already has
  if (!d.type && a?.draft) d = { type: a.draft.type, tools: a.draft.tools, instead: a.draft.instead, answers: a.draft.answers, f: { ...F0, business_name: a.businessName, city: a.city } };
  return { type: d.type || '', tools: d.tools || [], instead: d.instead, answers: d.answers || {}, f: { ...F0, ...d.f }, bill: { ...B0, ...d.bill }, noCode: d.noCode };
};
const pageUrl = (p: Page) => `/b2b/join${p === 'type' ? '' : `?step=${p}`}`;
// the same rule as the server (b2b/site.ts): a name with a dot, or an @instagram handle
const SITE_OK = /^(?:https?:\/\/)?(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]*[\p{L}\p{N}])?\.)+\p{L}{2,}(?:[/?#]\S*)?$|^@[\w.]{2,30}$/iu;
/** the website it gave, or '' */
const siteOf = (d: Draft, type?: BusinessType) => { const q = type?.ask.find((x) => x.kind === 'site'); const v = String((q && d.answers[q.key]) || '').trim(); return v === q?.options?.[0] ? '' : v; };
const businessErrors = (d: Draft, type?: BusinessType) => {
  const bad: Record<string, string> = {};
  if (d.f.business_name.trim().length < 2) bad.business_name = 'Enter your business name.';
  if (d.f.city.trim().length < 2) bad.city = 'Enter your city.';
  const site = siteOf(d, type);
  for (const q of type?.ask || []) if (q.kind === 'site' && (site ? !SITE_OK.test(site) : !d.answers[q.key]?.length)) bad[q.key] = site ? 'Check the address, for example yourbusiness.com.' : 'Enter your website, or choose that you do not have one.';
    else if (q.required && !d.answers[q.key]?.length) bad[q.key] = q.options ? 'Please choose.' : 'Please fill this in.';
  return bad;
};

const Join: React.FC<{ o: On; a: B2bAccount | null; set: (a: B2bAccount) => void; done: (a: B2bAccount, fresh: boolean) => void; at: Page }> = ({ o, a, set, done, at }) => {
  const [d, setD] = useState<Draft>(() => { const x = readDraft(a); return { ...x, bill: { ...x.bill, name: x.bill.name || x.f.business_name, city: x.bill.city || x.f.city } }; });
  const [password, setPassword] = useState('');
  const [terms, setTerms] = useState(false);
  const [have, setHave] = useState(false);
  const [code, setCode] = useState('');
  const [sent, setSent] = useState<'wait' | 'yes' | 'no'>('wait');
  const [again, setAgain] = useState(0);
  // a typing mistake noticed on the code page
  const [edit, setEdit] = useState<{ what: 'mobile' | 'email'; value: string } | null>(null);
  const { client } = useSite();
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const head = useRef<HTMLHeadingElement>(null);
  const type = o.types.find((t) => t.key === d.type);
  // a page opens only when the ones before it are complete; the account pages are skipped once they are done
  const account: Page = !a ? 'signup' : a.mobileOk || d.noCode ? 'trial' : 'code';
  const ready = !Object.keys(businessErrors(d, type)).length;
  const page: Page = at === 'type' || !type ? 'type' : at === 'business' || !ready ? 'business' : at === 'addons' ? at : account;
  useEffect(() => { if (page !== at) navigate(pageUrl(page), { replace: true, keepScroll: true }); }, [page, at]);
  useEffect(() => { try { sessionStorage.setItem(DRAFT, JSON.stringify(d)); } catch { /* private mode */ } }, [d]);
  const first = useRef(true);
  useEffect(() => { setErr(''); setErrs({}); if (first.current) { first.current = false; return; } window.scrollTo(0, 0); head.current?.focus({ preventScroll: true }); }, [page]);

  // a signed-in TripGalileo customer does not type their name, number and email again
  useEffect(() => {
    if (!client || a) return;
    const cc = String(client.country_code || '').replace(/\D/g, '') || '91', m = String(client.mobile || '').replace(/\D/g, '');
    const have = { contact_name: String(client.name || [client.first_name, client.last_name].filter(Boolean).join(' ')), email: String(client.email || ''), mobile: !m ? '' : cc === '91' ? m.slice(-10) : `+${cc}${m}` };
    setD((x) => ({ ...x, f: { ...x.f, contact_name: x.f.contact_name || have.contact_name, email: x.f.email || have.email, mobile: x.f.mobile || have.mobile } }));
  }, [client, a]);

  // the code goes out on WhatsApp when its page opens; a reload within 30 seconds does not send a second one
  const mobile = a?.mobile, email = a?.email;
  const sendCode = () => { setSent('wait'); setErr(''); return b2bSend<{ sent: boolean }>('/mobile/code').then((r) => { setSent(r.sent ? 'yes' : 'no'); setAgain(r.sent ? 30 : 0); }).catch((x) => { setSent('no'); setErr((x as Error).message); }); };
  useEffect(() => { if (page === 'code' && mobile) { setCode(''); void sendCode(); } }, [page, mobile]);
  useEffect(() => { if (!again) return; const t = window.setTimeout(() => setAgain(again - 1), 1000); return () => window.clearTimeout(t); }, [again]);

  // the CRM says what it holds for this kind of business
  const tool = (k: string) => { const t = o.tools.find((x) => x.key === k)!; return k === 'crm' && type?.crm ? { ...t, text: type.crm } : t; };
  const site = siteOf(d, type), use = type?.ask.find((q) => q.key === 'site_use');
  const connect = !use || d.answers.site_use !== use.options?.[1];
  // what was answered; what to do with the website is only a question when there is one
  const answers: Answers = use && site ? { ...d.answers, site_use: use.options![connect ? 0 : 1] } : d.answers;
  // it keeps its own website: the first thing it takes goes in the place of ours
  const keeps = !!site && connect, instead = keeps && type?.extras.includes(d.instead || '') ? d.instead! : '';
  const offered = (type?.extras || []).filter((k) => !keeps || k !== 'domain');
  const extras = offered.filter((k) => d.tools.includes(k) && k !== instead).map(tool);
  const go = (p: Page, replace = false) => navigate(pageUrl(p), { replace });
  // from the account pages, Back is the package: the sign-up itself is not undone
  const back = () => (page === 'type' ? navigate('/business') : go(page === 'code' || page === 'trial' || page === 'signup' ? 'addons' : PAGES[PAGES.indexOf(page) - 1]));
  // an answered question loses its red mark at once
  const fixed = (k: string) => { setErr(''); setErrs((x) => { const { [k]: _, ...rest } = x; return rest; }); };
  const pick = (t: BusinessType) => { setErr(''); setD((x) => (x.type === t.key ? x : { ...x, type: t.key, tools: [], instead: '', answers: {} })); };
  const toggle = (k: string) => setD((x) => k === instead ? { ...x, instead: '' } : keeps && !instead && !x.tools.includes(k) ? { ...x, instead: k } : ({ ...x, tools: x.tools.includes(k) ? x.tools.filter((t) => t !== k) : [...x.tools, k] }));
  const field = (k: keyof typeof F0) => ({ name: k, must: true, value: d.f[k], err: errs[k], on: (v: string) => { fixed(k); setD((x) => ({ ...x, f: { ...x.f, [k]: v } })); } });
  const base = [...o.included.filter((k) => !keeps || k !== 'website'), ...(instead ? [instead] : [])].map(tool), items = [...base, ...extras];
  const biz = { type: d.type, tools: extras.map((t) => t.key), instead, answers, business_name: d.f.business_name, city: d.f.city };
  // the bill starts with the business's own name and city; what was typed there stays
  useEffect(() => { if (page === 'trial') setD((x) => ({ ...x, bill: { ...x.bill, name: x.bill.name || x.f.business_name, city: x.bill.city || x.f.city } })); }, [page]);
  /** shows what is wrong and moves to the first marked question */
  const wrong = (bad: Record<string, string>, text: string) => { setErrs(bad); setErr(text); window.setTimeout(() => document.querySelector<HTMLElement>('.b2b [aria-invalid=true], .b2b .b2b-err')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 30); };

  const next = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (page === 'type') return type ? go('business') : setErr('Please choose your kind of business.');
    if (page === 'business') { const bad = businessErrors(d, type); return Object.keys(bad).length ? wrong(bad, 'Please answer the questions marked in red.') : go('addons'); }
    if (page === 'addons') return go(account);
    if (page === 'trial') { const bad: Record<string, string> = { ...(billAsked(d.bill) ? billErrors(d.bill) : {}), ...(terms ? {} : { terms: 'Please accept the terms to continue.' }) }; if (Object.keys(bad).length) return wrong(bad, ''); }
    if (page === 'code' && !edit && sent === 'no') { setD((x) => ({ ...x, noCode: true })); return go('trial', true); }
    if (page === 'code' && !edit && code.length !== 6) return wrong({ code: 'x' }, 'Enter the 6-digit code from WhatsApp.');
    setBusy(true); setErr(''); setErrs({});
    try {
      if (page === 'signup') {
        const x = await b2bPost(have ? '/login' : '/signup', have ? { email: d.f.email, password } : { ...biz, ...d.f, password });
        setPassword('');
        if (x.order) return done(x, false);
        set(x);
        return go(x.mobileOk ? 'trial' : 'code', true);
      }
      if (page === 'code') {
        if (edit) { const x = await b2bPost(`/${edit.what}`, { [edit.what]: edit.value }); setEdit(null); setD((y) => ({ ...y, f: { ...y.f, [edit.what]: x[edit.what] } })); if (edit.what === 'mobile' && x.mobile === mobile) void sendCode(); return set(x); }
        set(await b2bPost('/mobile/verify', { code }));
        return go('trial', true);
      }
      const x = await b2bPost('/order', { ...biz, billing: d.bill, terms, total: sums(items, o.gst).total });
      try { sessionStorage.removeItem(DRAFT); } catch { /* private mode */ }
      done(x, true);
    } catch (x) {
      const f = x instanceof CabApiError ? x.fields : {};
      if (x instanceof CabApiError && x.status === 409 && page === 'signup') setHave(true);
      // a message already under its field is not repeated at the bottom
      const shown = f.terms || Object.keys(f).some((k) => k.startsWith('bill_')) || Object.keys(f).some((k) => k !== 'code' && document.getElementsByName(k).length);
      wrong(f, shown ? '' : (x as Error).message);
    } finally { setBusy(false); }
  };

  const [title, sub, cta] = ({
    type: ['List your business on TripGalileo', 'Your own website, CRM and WhatsApp, free for ' + o.trialDays + ' days.', 'Continue'],
    business: ['Tell us about your business', 'Questions marked * are mandatory.', 'Continue'],
    addons: [keeps && !instead ? 'Choose one thing instead of a website' : 'Add more to your package', `${keeps ? 'You have a website, so choose anything you like instead of ours.' : 'The first three come with every account.'} ${o.samplePrices ? 'Prices are samples for now.' : ''}`, 'Continue'],
    signup: have ? ['Sign in to continue', 'Use the email and password of your business account.', 'Sign in'] : ['Create your account', 'You will use this to sign in to your portal.', 'Create account'],
    code: edit ? (edit.what === 'mobile' ? ['Change your number', 'We will send a new code to this number on WhatsApp.', 'Save and send code'] : ['Change your email', 'We will email a link to this address.', 'Save']) : sent === 'no' ? ['We could not send your code', `Check that ${showMobile(mobile || '')} is on WhatsApp. You can also continue and open the link we email you instead.`, 'Continue'] : ['Enter the 6-digit code', sent === 'wait' ? `Sending a WhatsApp message to ${showMobile(mobile || '')}…` : `We sent it to ${showMobile(mobile || '')} on WhatsApp. It works for 10 minutes.`, 'Verify'],
    trial: ['Start your free trial', '', 'Start my free trial'], connect: []
  } as Record<Page, string[]>)[page];
  const photo = page === 'business' ? (TYPE_ART[d.type] || TYPE_ART.other)[1] : page === 'signup' ? 'home/luggage-tag-yellow-wide.webp' : page === 'code' ? 'home/bundle-trip-yellow-wide.webp' : '';

  return (
    <form onSubmit={next} noValidate className={`b2b-join is-${page}`}>
      <Steps page={page} keeps={keeps} />
      {page === 'type' ? (
        <div className="b2b-wrap b2b-body">
          <div className="b2b-hero"><div><h1 ref={head} tabIndex={-1} data-testid="b2b-title">{title}</h1><p>{sub}</p></div><img src="/images/home/bundle-trip-yellow-wide.webp" alt="" width={1200} height={675} /></div>
          <fieldset className="b2b-pick"><legend>What kind of business do you have?<Star /></legend>
            <div>{o.types.map((t) => { const art = (TYPE_ART[t.key] || TYPE_ART.other)[0]; return (
              <label key={t.key} className={d.type === t.key ? 'is-on' : ''} data-testid={`b2b-type-${t.key}`}><input type="radio" name="b2b-type" checked={d.type === t.key} onChange={() => pick(t)} />
                <img src={`/images/icons/${art}.webp`} alt="" width={112} height={112} /><b>{t.name}</b><small>{t.text}</small></label>); })}</div>
          </fieldset>
          {err && <p className="b2b-alert" role="alert">{err}</p>}
        </div>
      ) : (
        <div className={`b2b-wrap b2b-body ${photo ? 'has-photo' : ''}`}>
          <div className="b2b-main">
            {page === 'addons' && (site ? <SiteCard address={site} on={connect} toggle={() => use && setD((x) => ({ ...x, answers: { ...x.answers, site_use: use.options![connect ? 1 : 0] } }))} /> : <BuildCard />)}
            {page !== 'trial' && <h1 ref={head} tabIndex={-1} data-testid="b2b-title">{title}</h1>}
            {sub && <p className="b2b-sub">{sub}</p>}
            {page === 'business' && type && <div className="b2b-fields">
              <div className="b2b-two"><Text label="Business name" auto="organization" {...field('business_name')} /><Text label="City" auto="address-level2" {...field('city')} /></div>
              {type.ask.filter((q) => !q.later).map((q) => <Ask key={`${type.key}-${q.key}`} q={q} value={d.answers[q.key]} err={errs[q.key]} on={(v) => { fixed(q.key); setD((x) => ({ ...x, answers: { ...x.answers, [q.key]: v } })); }} />)}
            </div>}
            {page === 'addons' && type && <div className="b2b-groups"><section><h2>{keeps ? 'Your package' : 'Included for everyone'}</h2><div className="b2b-tools is-three">{base.map((t) => <ToolCard key={t.key} tool={t} id={`b2b-inc-${t.key}`} end={t.key === instead ? <button type="button" className="b2b-link" onClick={() => toggle(t.key)} data-testid="b2b-slot-change">Change</button> : <Check size={20} className="b2b-inc" aria-label="Included" />} />)}
                {keeps && !instead && <div className="b2b-tool is-slot" data-testid="b2b-slot"><i className="b2b-ic"><Plus size={22} /></i><span><b>Your choice</b><small>Choose anything below instead of a website</small></span></div>}</div></section>
              <AddOns tools={offered.filter((k) => k !== instead).map(tool)} groups={o.groups} cart={d.tools} add={keeps && !instead ? 'Choose' : 'Add'} best={type.extras.slice(0, type.best)} toggle={toggle} /></div>}
            {page === 'signup' && <div className="b2b-fields">
              {!have && <><Text label="Your name" auto="name" {...field('contact_name')} /><Text label="WhatsApp number" auto="tel" mode="tel" hint="We send a code to this number" {...field('mobile')} /></>}
              <Text label="Email" type="email" auto="username" mode="email" {...field('email')} />
              <Text name="password" label="Password" must type="password" auto={have ? 'current-password' : 'new-password'} hint={have ? undefined : '8 or more, with a letter and a number'} value={password} on={(v) => { fixed('password'); setPassword(v); }} err={errs.password} />
              <button type="button" className="b2b-link" onClick={() => { setHave(!have); setErr(''); setErrs({}); }} data-testid="b2b-have">{have ? 'I am new, create an account' : 'I already have an account'}</button>
              {have && <Link to="/b2b/login?forgot=1" className="b2b-link" onClick={() => { typedEmail = d.f.email; }}>Forgot your password?</Link>}
            </div>}
            {page === 'code' && <div className="b2b-fields">
              {edit ? <Text name={edit.what} label={edit.what === 'mobile' ? 'WhatsApp number' : 'Email'} must type={edit.what === 'mobile' ? 'text' : 'email'} auto={edit.what === 'mobile' ? 'tel' : 'email'} mode={edit.what === 'mobile' ? 'tel' : 'email'} value={edit.value} on={(value) => { fixed(edit.what); setEdit({ what: edit.what, value }); }} err={errs[edit.what]} />
                : sent !== 'no' && <CodeBox value={code} bad={!!errs.code} on={(v) => { fixed('code'); setCode(v); }} />}
              <div className="b2b-links">{edit ? <button type="button" className="b2b-link" onClick={() => { setEdit(null); setErr(''); setErrs({}); }}>Keep {edit.what === 'mobile' ? showMobile(mobile || '') : email}</button> : <>
                <button type="button" className="b2b-link" disabled={again > 0 || sent === 'wait'} onClick={() => void sendCode()} data-testid="b2b-resend">{again > 0 ? `Send again in ${again}s` : sent === 'no' ? 'Try again' : 'Send a new code'}</button>
                <button type="button" className="b2b-link" onClick={() => { setErr(''); setEdit({ what: 'mobile', value: mobile || '' }); }} data-testid="b2b-newmobile">Change number</button></>}</div>
              {!edit && a && !a.emailOk && <p className="b2b-sub">We also email a link to {email}, to confirm it is you. <button type="button" className="b2b-link" onClick={() => { setErr(''); setEdit({ what: 'email', value: email || '' }); }} data-testid="b2b-newemail">Change email</button></p>}
            </div>}
            {page === 'trial' && type && <Trial o={o} items={items} icons={TOOL_ICON} keeps={keeps} instead={instead} remove={toggle} more={() => go('addons')} bill={d.bill} setBill={(k, v) => setD((x) => ({ ...x, bill: { ...x.bill, [k]: v } }))} confirmed={!!a && (a.mobileOk || a.emailOk)}
              errs={errs} setErrs={(e) => { setErr(''); setErrs(e); }} terms={terms} setTerms={setTerms} busy={busy} head={head} />}
            {err && <p className="b2b-alert" role="alert">{err}</p>}
          </div>
          {photo && <img className="b2b-photo" src={`/images/${photo}`} alt="" />}
        </div>
      )}
      <Bar back={back} note={page === 'addons' ? <><ShoppingBag size={17} /> <span data-testid="b2b-count">{base.length} included{extras.length ? ` + ${extras.length} ${extras.length === 1 ? 'add-on' : 'add-ons'}` : ''} · {rupees(sums(items, o.gst).subtotal)} a month</span></> : undefined}>
        <button type="submit" className="b2b-btn" disabled={busy || (page === 'code' && sent === 'wait' && !edit)} data-testid="b2b-next">{busy ? 'Please wait…' : <>{cta} <ArrowRight size={17} /></>}</button>
      </Bar>
    </form>
  );
};

// ------------------------------------------------------------------ sign in, and a new password by a code (WhatsApp, and the email once it is confirmed)
/** the email typed at the checkout's sign-in, so "Forgot your password?" does not ask for it again */
let typedEmail = '';
const Login: React.FC<{ done: (a: B2bAccount) => void }> = ({ done }) => {
  const [mode, setMode] = useState<'in' | 'forgot' | 'reset'>(() => (/[?&]forgot=1/.test(window.location.search) ? 'forgot' : 'in'));
  const [f, setF] = useState({ email: typedEmail, password: '', code: '' });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const field = (k: keyof typeof f) => ({ name: k, value: f[k], err: errs[k], on: (v: string) => setF((x) => ({ ...x, [k]: v })) });
  const to = (m: typeof mode) => { setErr(''); setErrs({}); setF((x) => ({ ...x, password: '', code: '' })); setMode(m); };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'forgot' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) return setErrs({ email: 'Enter a valid email.' });
    setBusy(true); setErr(''); setErrs({});
    try {
      if (mode === 'forgot') { await b2bSend('/forgot', { email: f.email }); to('reset'); } else done(await b2bPost(mode === 'in' ? '/login' : '/reset', f));
    } catch (x) { setErr((x as Error).message); setErrs(x instanceof CabApiError ? x.fields : {}); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} noValidate>
      <div className="b2b-wrap b2b-body has-photo">
        <div className="b2b-main">
          <h1>{mode === 'in' ? 'Sign in to your business' : mode === 'forgot' ? 'Forgot your password?' : 'Choose a new password'}</h1>
          <p className="b2b-sub">{mode === 'in' ? 'Use the email and password you joined with. Your CRM has its own password.' : mode === 'forgot' ? 'Enter the email you joined with. We send a 6-digit code to the WhatsApp number of that account.' : <>If <b>{f.email.trim()}</b> has a business account, a 6-digit code is on its way to its WhatsApp number.</>}</p>
          <div className="b2b-fields">
            {mode !== 'reset' && <Text label="Email" type="email" auto="username" mode="email" {...field('email')} />}
            {mode === 'reset' && <CodeBox value={f.code} bad={!!errs.code} on={(v) => setF((x) => ({ ...x, code: v }))} />}
            {mode !== 'forgot' && <Text label={mode === 'in' ? 'Password' : 'New password'} hint={mode === 'reset' ? '8 or more, with a letter and a number' : undefined} type="password" auto={mode === 'in' ? 'current-password' : 'new-password'} {...field('password')} />}
            {mode === 'in' && <button type="button" className="b2b-link" onClick={() => to('forgot')}>Forgot your password?</button>}
            {mode === 'reset' && <p className="b2b-sub" data-testid="b2b-nocode">No code after a minute? You may have joined with a different email. <button type="button" className="b2b-link" onClick={() => to('forgot')}>Try another email</button></p>}
          </div>
          {err && <p className="b2b-alert" role="alert">{err}</p>}
        </div>
        <img className="b2b-photo" src="/images/home/travel-basket-yellow-wide.webp" alt="" />
      </div>
      <Bar back={() => (mode === 'in' ? navigate('/') : to(mode === 'reset' ? 'forgot' : 'in'))}><button type="submit" className="b2b-btn" disabled={busy} data-testid="b2b-login">{busy ? 'Please wait…' : mode === 'in' ? 'Sign in' : mode === 'forgot' ? 'Send me a code' : 'Save and sign in'}</button></Bar>
    </form>
  );
};

// ------------------------------------------------------------------ the portal: a page each for home, add-ons, account
const TOOL_STATUS = { setup: 'Being set up', requested: 'Asked for', on: 'Ready', declined: 'Not approved' } as const;
const TABS: [string, string, LucideIcon][] = [['home', 'Home', HomeIcon], ['website', 'My website', Globe], ['enquiries', 'Enquiries', Inbox], ['crm', 'My CRM', LayoutDashboard], ['addons', 'Add-ons', ShoppingBag]];
const tabUrl = (t: string) => `/b2b${t === 'home' ? '' : `?tab=${t}`}`;
const State: React.FC<{ s: keyof typeof TOOL_STATUS }> = ({ s }) => <em className={`b2b-tag is-${s}`}>{TOOL_STATUS[s]}</em>;

const HomeTab: React.FC<{ a: B2bAccount; set: (a: B2bAccount) => void; fresh: boolean; web: SiteSummary | null; crm: CrmSummary | null }> = ({ a, set, fresh, web, crm }) => {
  const mine = a.tools.filter((t) => t.included || t.status === 'setup' || t.status === 'on');
  const on = a.status === 'active', own = web?.own?.connect ? web.own : null, made = own ? !!a.instead : !!web?.live;
  const left = a.access.left;
  const stop = { paused: 'Your account is paused. Please talk to our team.', declined: 'We could not approve this account. Please talk to our team.' }[a.status as 'paused'];
  const end = (t: B2bAccount['tools'][number]) => (t.key === 'website' && !stop ? <Link className="b2b-btn is-line is-sm" to="/b2b?tab=website">{own ? 'Open' : made ? 'Edit' : 'Start'}</Link> : crm?.ready && t.key === 'crm' ? crm.login ? <OpenCrm small line id="b2b-home-crm">Open</OpenCrm> : <Link className="b2b-btn is-line is-sm" to="/b2b?tab=crm">Set up</Link> : crm?.making && t.key === 'crm' ? <em className="b2b-tag is-setup" role="status">Being made, about a minute</em> : <State s={t.status} />);
  return <>
    {fresh && a.order ? <div className="b2b-hero is-thanks" role="status" data-testid="b2b-thanks"><div><h1>{on ? 'Your free trial has started' : a.waiting ? `Thank you, ${a.name.split(' ')[0]}` : `Almost there, ${a.name.split(' ')[0]}`}</h1><p>{on ? 'Set up your portal below. It takes a few minutes, and you do it all yourself.' : a.waiting ? 'Your sign-up is complete.' : 'Confirm your WhatsApp number or your email below. Then we check your details and start your free trial.'} Order {a.order.ref}, all details go to {a.email}.</p></div><img src="/images/home/bundle-trip-yellow-wide.webp" alt="" width={1200} height={675} /></div>
      : <><h1>Welcome, {a.name.split(' ')[0]}</h1><p className="b2b-sub">{a.businessName}</p></>}
    <div className={on ? 'b2b-now' : undefined}>{stop ? <p className="b2b-alert" data-testid="b2b-status">{stop}</p>
      : on ? <div className="b2b-trial" data-testid="b2b-status"><strong>{left}</strong><span><b>{left === 1 ? 'day' : 'days'} left in your {a.access.phase === 'paid' ? 'plan' : 'free trial'}</b><small>{left ? `Ends on ${new Date(String(a.access.ends).replace(' ', 'T')).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}` : 'Activate to keep everything open.'}</small></span></div>
      : a.waiting ? <div className="b2b-start" data-testid="b2b-status"><h2>We are checking your details</h2><p>There is nothing for you to do. As soon as we approve your account, your free trial starts and we email you at {a.email}.</p></div>
      : <div className="b2b-start" data-testid="b2b-status"><h2>Confirm one of these to start your free trial</h2><VerifyCards a={a} set={set} /></div>}
    {!stop && (on && !web?.enquiries && !(made && crm?.login) ? <SetupSteps a={a} web={web} crm={crm} /> : web && (!made ? <section className="b2b-next" data-testid="b2b-next-step"><div><h2>{own ? 'Choose one thing instead of a website' : 'You can already make your website'}</h2><p>{own ? `You keep ${own.host}, so take anything else in its place.` : 'We have filled in your name and number. It opens to visitors when your free trial starts.'}</p><Link className="b2b-btn is-line" to={own ? '/b2b?tab=addons' : '/b2b?tab=website'}>{own ? 'Choose' : 'Make my website'}</Link></div></section>
      : <section className="b2b-next is-live" data-testid="b2b-next-step"><div><h2>{web.enquiries ? `${web.enquiries} new ${web.enquiries === 1 ? 'enquiry' : 'enquiries'}` : own ? (own.okAt ? 'Your website is connected' : 'Your package is complete') : on ? 'Your website is online' : 'Your website is ready'}</h2><p>{web.enquiries ? 'Reply soon, before they book somewhere else.' : own ? (own.okAt ? `Enquiries from ${own.host} come here and to your CRM.` : `You keep ${own.host}. You can also get its enquiries in your CRM.`) : on ? `${window.location.host}/w/${web.slug}` : 'It opens to visitors as soon as your free trial starts.'}</p>
        <div className="b2b-links">{web.enquiries > 0 && <Link className="b2b-btn" to="/b2b?tab=enquiries">See enquiries</Link>}<a className={`b2b-btn ${web.enquiries ? 'is-line' : ''}`} href={own ? own.url : `/w/${web.slug}`} target="_blank" rel="noopener noreferrer"><ExternalLink size={17} /> Open my website</a>{own && !own.okAt && <Link className="b2b-link" to="/b2b?tab=website">Get its enquiries here</Link>}{!own && !a.domainOk && <Link className="b2b-link" to="/b2b?tab=domain">Use your own web address</Link>}</div></div></section>))}</div>
    <h2>Your tools</h2>
    <div className="b2b-tools">{mine.map((t) => <ToolCard key={t.key} tool={{ ...t, ...(own && t.key === 'website' ? { name: own.host } : {}), text: '', parts: undefined }} id={`b2b-have-${t.key}`} end={end(t)} />)}</div>
  </>;
};

const AddOnsTab: React.FC<{ a: B2bAccount; own: string; groups?: Record<string, string>; set: (a: B2bAccount) => void }> = ({ a, own, groups, set }) => {
  const [swap, setSwap] = useState(false);
  const [cart, setCart] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const asked = a.tools.filter((t) => !t.included);
  const open = a.status !== 'paused' && a.status !== 'declined';
  // add-ons it does not have yet, or that were declined before
  const more: Tool[] = open ? [...a.more.filter((t) => !own || t.key !== 'domain'), ...asked.filter((t) => t.status === 'declined')] : [];
  const toggle = (k: string) => { setMsg(''); setCart((x) => (x.includes(k) ? x.filter((t) => t !== k) : [...x, k])); };
  const send = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { set(await b2bPost('/tools', { tools: cart, note })); setMsg('We got your request. Our team will contact you with the price.'); setCart([]); setNote(''); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  // it keeps its own website: one thing in the place of ours, until that is switched on
  const took = a.tools.find((t) => t.key === a.instead);
  const take = async (k: string) => { if (busy) return; setBusy(true); setErr(''); setMsg(''); try { set(await b2bPost('/instead', { tool: k })); setSwap(false); setCart([]); setMsg('Done. It is in your package, and our team is setting it up.'); window.scrollTo(0, 0); } catch (x) { setErr((x as Error).message); window.scrollTo(0, 0); } finally { setBusy(false); } };
  if (own && open && (a.choose || (swap && took))) { const list = [...a.more, ...asked.filter((t) => t.status !== 'on')].filter((t) => t.key !== 'domain'); return <div data-testid="b2b-instead">
    <h1>Choose one thing instead of a website</h1><p className="b2b-sub">You keep {own}. What you choose here takes the place of our website in your package.</p>{err && <p className="b2b-alert" role="alert">{err}</p>}
    {swap && <button type="button" className="b2b-link" onClick={() => setSwap(false)}>Keep {took?.name}</button>}
    <div className="b2b-groups"><AddOns tools={list} groups={groups} cart={[]} best={[]} add="Choose" toggle={(k) => void take(k)} /></div></div>; }
  return <>
    <h1>Add-ons</h1><p className="b2b-sub">We confirm the price with you before an add-on is switched on.</p>
    {msg && <p className="b2b-ok" role="status">{msg}</p>}{err && <p className="b2b-alert" role="alert">{err}</p>}
    {took && <><h2>Instead of a website</h2><div className="b2b-tools"><ToolCard tool={took} id="b2b-took" end={took.status === 'on' || !open ? <State s={took.status} /> : <button type="button" className="b2b-link" onClick={() => { setMsg(''); setSwap(true); }} data-testid="b2b-took-change">Change</button>} /></div></>}
    {asked.some((t) => t.status !== 'declined') && <><h2>Asked for</h2><div className="b2b-tools">{asked.filter((t) => t.status !== 'declined').map((t) => <ToolCard key={t.key} tool={t} end={<State s={t.status} />} />)}</div></>}
    {more.length > 0 && <div className="b2b-groups"><AddOns tools={more} groups={groups} cart={cart} best={[]} toggle={toggle} /></div>}
    {cart.length > 0 && <form className="b2b-card b2b-ask" onSubmit={send}><Text name="note" label={`Request ${cart.length} ${cart.length === 1 ? 'add-on' : 'add-ons'}`} hint="Anything we should know? Optional" value={note} on={(v) => setNote(v.slice(0, 300))} /><button className="b2b-btn" disabled={busy} data-testid="b2b-ask-send">{busy ? 'Please wait…' : 'Send request'}</button></form>}
  </>;
};

const AccountTab: React.FC<{ a: B2bAccount; set: (a: B2bAccount) => void }> = ({ a, set }) => {
  return <>
    <h1>Account</h1>
    {!a.order && <section className="b2b-card" data-testid="b2b-unfinished"><h2>Finish your sign-up</h2><p>Your details are saved. One more page and your sign-up is complete.</p><div className="b2b-links"><Link className="b2b-btn is-sm" to={pageUrl('trial')}>Continue</Link></div></section>}
    <VerifyCards a={a} set={set} />
    <SetupAndActivity />
    <div className={a.order ? 'b2b-three' : 'b2b-two'} data-testid="b2b-details"><section className="b2b-card"><h2>Sign-in details</h2><Rows list={[['Name', a.name], ['Email', <>{a.email} {a.emailOk && <em className="b2b-tag is-on">Verified</em>}</>], ['WhatsApp', <>{showMobile(a.mobile)} {a.mobileOk && <em className="b2b-tag is-on">Verified</em>}</>], ['Business ID', a.code]]} /></section>
    <section className="b2b-card"><h2>Your business</h2><Rows list={[['Business', a.businessName], ['Type', a.typeName], ['City', a.city], ...a.answers.map((x): [string, string] => [x.label, x.value])]} /></section>
      {a.order && <section className="b2b-card" data-testid="b2b-order"><h2>Your order</h2><Rows list={[['Order number', a.order.ref], ...(a.order.amounts ? [['Items', a.order.lines.map((l) => l.name).join(', ')], ['After the trial', `${rupees(a.order.amounts.total)} a month, GST included${a.order.amounts.sample ? ' (sample price)' : ''}`]] as [string, string][] : []), ...(a.order.pay ? [['Pay with', a.order.pay]] as [string, string][] : []), ['Ordered on', new Date(a.order.created_at.replace(' ', 'T')).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })], ...a.order.bill.map(([k, v]): [string, string] => [k === 'Name' ? 'Bill to' : k, v])]} />{a.order.emailed && <p>All details were emailed to {a.email}.</p>}</section>}</div>
  </>;
};

const Portal: React.FC<{ a: B2bAccount; groups?: Record<string, string>; fresh: boolean; tab: string; step: string; set: (a: B2bAccount) => void }> = ({ a, groups, fresh, tab, step, set }) => {
  const [web, setWeb] = useState<SiteSummary | null>(null);
  const [crm, setCrm] = useState<CrmSummary | null>(null);
  // again on every tab: the website or an enquiry may just have changed
  const look = () => b2bNow().then((r) => { setWeb(r.website); setCrm(r.crm); if (r.account) set(r.account); }).catch(() => undefined);
  useEffect(() => { void look(); }, [tab, a.status]);
  // its CRM is being made: the button appears by itself
  const every = a.waiting ? 30000 : !crm || crm.ready || a.status !== 'active' ? 0 : crm.making ? 4000 : 30000;
  useEffect(() => { if (!every) return; const t = window.setInterval(() => void look(), every); return () => window.clearInterval(t); }, [every]);
  // on a phone the tabs scroll sideways: the open one stays in view
  const nav = useRef<HTMLElement>(null);
  useEffect(() => { const on = nav.current?.querySelector<HTMLElement>('.is-on'); if (on && nav.current) nav.current.scrollLeft = on.offsetLeft - nav.current.offsetLeft - 20; }, [tab]);
  if (a.access.phase === 'locked') return <Locked a={a} set={set} />;
  // the website maker takes the whole page; its Back leads here
  const own = web?.own?.connect ? web.own.host : '';
  const mySite = tab === 'website' && (step === 'own' || !web || !!own);
  if (tab === 'website' && !mySite) return <Suspense fallback={<p className="b2b-wrap b2b-body b2b-sub">Loading…</p>}><SiteMaker step={step} own={web?.own?.host} leave={() => navigate('/b2b')} /></Suspense>;
  return (
  <div className="b2b-wrap b2b-portal" data-testid="b2b-home">
    <nav aria-label="Your portal" ref={nav}>{(a.order ? TABS : [['account', 'Account', Users] as typeof TABS[number]]).map(([k, l, I]) => <Link key={k} to={tabUrl(k)} className={tab === k || (tab === 'domain' && k === 'website') ? 'is-on' : ''} aria-current={tab === k ? 'page' : undefined} data-testid={`b2b-tab-${k}`}><I size={19} /> {l}{k === 'enquiries' && !!web?.enquiries && <em className="b2b-count" aria-label={`${web.enquiries} new`}>{web.enquiries}</em>}</Link>)}
      <Link to="/" className="is-back"><ArrowLeft size={19} /> <span>Back to TripGalileo</span></Link></nav>
    <div className="b2b-main"><OverNotice a={a} set={set} />{mySite ? web ? <OwnSiteTab on={a.status === 'active'} price={a.sitePrice && !a.tools.some((t) => t.key === 'website') ? `${rupees(a.sitePrice)} a month` : ''} changed={() => void look()} build={() => { void look().then(() => navigate('/b2b?tab=website')); }} /> : <p className="b2b-sub">Loading…</p> : tab === 'addons' ? <AddOnsTab a={a} own={own} groups={groups} set={set} /> : tab === 'enquiries' ? <Enquiries business={a.businessName} own={own} /> : tab === 'crm' ? <CrmTab a={a} crm={crm} own={own} set={(c) => { setCrm(c); void look(); }} /> : tab === 'domain' ? <DomainTab changed={() => void look()} /> : tab === 'account' ? <AccountTab a={a} set={set} /> : <HomeTab a={a} set={set} fresh={fresh} web={web} crm={crm} />}</div>
  </div>
  );
};

/** the sign-up page for someone who is signed in to a business already */
const Already: React.FC<{ a: B2bAccount; another: () => void }> = ({ a, another }) => (
  <div className="b2b-wrap b2b-body" data-testid="b2b-already">
    <div className="b2b-hero"><div><h1>List your business on TripGalileo</h1><p>You are signed in as {a.businessName}.</p>
      <div className="b2b-already"><Link to="/b2b" className="b2b-btn" data-testid="b2b-open-portal">Open my portal <ArrowRight size={17} /></Link>
        <button type="button" className="b2b-btn is-line" onClick={another} data-testid="b2b-another">Sign up another business</button></div></div>
      <img src="/images/home/bundle-trip-yellow-wide.webp" alt="" width={1200} height={675} /></div>
  </div>
);

export const B2bPage: React.FC<{ view: 'home' | 'join' | 'login' | 'confirm' | 'approve' }> = ({ view }) => {
  usePageTitle(view === 'join' ? 'List your business | TripGalileo' : 'TripGalileo for Business');
  const [o, setO] = useState<B2bOptions | null>(null);
  const [a, setA] = useState<B2bAccount | null>(null);
  const [failed, setFailed] = useState(false);
  // the thank-you, until the page is reloaded
  const [fresh, setFresh] = useState(false);
  const { query } = useRoute();
  const at = PAGES.find((p) => p === query.get('step')) || 'type';
  const tab = [...TABS.map(([k]) => k), 'account', 'domain'].find((k) => k === query.get('tab')) || 'home';
  // "List your business" always opens the sign-up, also for someone who already has a business here
  const listing = view === 'join' && at === 'type';
  const load = () => { setFailed(false); b2bOptions().then(async (r) => { if (r.on) setA(await b2bMe()); setO(r); }).catch(() => setFailed(true)); };
  useEffect(load, []);
  useEffect(() => {
    if (!o) return;
    if (!o.on) navigate('/business', { replace: true });
    // the link in the email works signed in or not; the details are there before the order too
    else if (view === 'confirm' || view === 'approve' || (a && view === 'home' && tab === 'account')) return;
    // signed in: its own portal, or the checkout until that is finished
    else if (a?.order && view === 'join' && at === 'connect' && (a.instead || a.choose)) return;
    else if (a?.order && view !== 'home' && !listing) navigate('/b2b', { replace: true });
    else if (a && !a.order && view !== 'join') navigate(pageUrl('trial'), { replace: true });
    else if (!a && view === 'home') navigate('/b2b/login', { replace: true });
  }, [o, a, view, tab, at]);
  const done = (x: B2bAccount, isNew = false) => { setFresh(isNew); setA(x); navigate(isNew && (x.instead || x.choose) ? pageUrl('connect') : x.order ? '/b2b' : pageUrl('trial'), { replace: view === 'join' }); };
  const signOut = (to = '/b2b/login') => void b2bSend('/logout').then(() => { try { sessionStorage.removeItem(DRAFT); } catch { /* private mode */ } setFresh(false); setA(null); navigate(to); }).catch(() => undefined);
  const right = a ? <BusinessMenu a={a} signOut={() => signOut()} />
    : view === 'join' ? <Link to="/b2b/login" className="nav-text is-white">Sign in</Link> : <Link to="/b2b/join" className="nav-text is-white">List your business</Link>;
  return (
    <div className="b2b">
      <header className="b2b-top"><ShiningLogo to="/business" height={52} /><span className="b2b-for">for Business</span><div className="b2b-right"><Link to="/contact" className="nav-text is-white is-support">Support</Link>{o?.on ? right : null}</div></header>
      {failed ? <div className="b2b-wrap b2b-body"><h1>This page could not load</h1><p className="b2b-sub"><button type="button" className="b2b-link" onClick={load}>Try again</button></p></div>
        : !o || !o.on ? <p className="b2b-wrap b2b-body b2b-sub">Loading…</p>
        : view === 'approve' ? <Approve token={query.get('t') || ''} />
        : view === 'confirm' ? <ConfirmEmail token={query.get('t') || ''} signedIn={!!a} done={() => void b2bMe().then(setA).catch(() => undefined)} />
        : a && view === 'home' && (a.order || tab === 'account') ? <Portal a={a} groups={o.groups} fresh={fresh} tab={tab} step={query.get('step') || ''} set={setA} /> : a?.order && view === 'join' && at === 'connect' ? <Connect a={a} /> : a?.order && listing ? <Already a={a} another={() => signOut('/b2b/join')} /> : !a?.order && view === 'join' ? <Join o={o} a={a} at={at} set={setA} done={done} /> : !a && view === 'login' ? <Login done={done} /> : null}
    </div>
  );
};
