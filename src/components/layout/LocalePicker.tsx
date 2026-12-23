import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Globe, Search, X, Check } from 'lucide-react';
import { CURRENCIES, chosenCurrency, setDisplayCurrency, useCurrency } from '../../utils/currency';
import { LANGUAGES } from '../../data/languages';
import { browserLanguage, chosenLanguage, languageLabel, setLanguage, useLanguage } from '../../utils/language';
import { REGIONS, flagUrl, regionName, setRegion, useRegion } from '../../utils/region';

/** "Show prices in": a compact currency picker for the navbar and the mobile menu. Payments stay in INR. */
export const CurrencyPicker: React.FC<{ className?: string; long?: boolean }> = ({ className = '', long = false }) => {
  useCurrency();
  const value = chosenCurrency();
  return (
    <label className={`tg-cur notranslate ${className}`} title="Show prices in (you pay in INR)" translate="no">
      <span className="sr-only">Show prices in</span>
      <select value={value} onChange={(e) => setDisplayCurrency(e.target.value)} aria-label="Show prices in">
        {CURRENCIES.map(([c, n]) => <option key={c} value={c}>{long ? `${c} · ${n}` : c}</option>)}
      </select>
    </label>
  );
};

// Shown first: the languages most of our travellers read, Indian ones before the rest.
const SUGGESTED = ['en', 'hi', 'bn', 'ta', 'te', 'mr', 'gu', 'kn', 'ml', 'pa', 'or', 'ur', 'ar', 'zh-CN', 'es', 'fr', 'de', 'ru', 'ja', 'pt', 'id', 'th'];

const shortCode = (c: string) => (c === 'zh-CN' ? 'ZH' : c === 'zh-TW' ? '繁' : c === 'iw' ? 'HE' : c.split('-')[0].slice(0, 3).toUpperCase());

/** The whole site in another language: a globe button that opens a searchable list of every language offered. */
export const LanguagePicker: React.FC<{ className?: string; long?: boolean; onPicked?: () => void }> = ({ className = '', long = false, onPicked }) => {
  const lang = useLanguage();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className={`tg-lang notranslate ${long ? 'is-long' : ''} ${className}`}
        translate="no"
        onClick={() => setOpen(true)}
        aria-label={`Language: ${languageLabel(lang)}. Change language`}
        title="Change language"
        data-testid="lang-button"
      >
        <Globe size={long ? 18 : 16} />
        <span>{long ? languageLabel(lang) : shortCode(lang)}</span>
      </button>
      {open && createPortal(<LanguageDialog onClose={() => setOpen(false)} onPicked={() => { setOpen(false); onPicked?.(); }} />, document.body)}
    </>
  );
};

const LanguageDialog: React.FC<{ onClose: () => void; onPicked: () => void }> = ({ onClose, onPicked }) => {
  const [q, setQ] = useState('');
  const box = useRef<HTMLInputElement>(null);
  const now = chosenLanguage();

  useEffect(() => {
    box.current?.focus();
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', esc);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = prev; };
  }, [onClose]);

  const { top, rest } = useMemo(() => {
    const term = q.trim().toLowerCase();
    const match = (l: readonly [string, string, string?]) => !term || l[0].toLowerCase() === term || l[1].toLowerCase().includes(term) || (l[2] || '').toLowerCase().includes(term);
    const mine = browserLanguage();
    const firstCodes = [...new Set([now, ...(mine ? [mine] : []), ...SUGGESTED])];
    const byCode = new Map(LANGUAGES.map((l) => [l[0], l]));
    const first = firstCodes.map((c) => byCode.get(c)).filter((l): l is (typeof LANGUAGES)[number] => !!l && match(l));
    const firstSet = new Set(first.map((l) => l[0]));
    const others = LANGUAGES.filter((l) => !firstSet.has(l[0]) && match(l)).slice().sort((a, b) => a[1].localeCompare(b[1]));
    return term ? { top: [], rest: [...first, ...others] } : { top: first, rest: others };
  }, [q, now]);

  const pick = (code: string) => { setLanguage(code); onPicked(); };

  const item = (l: (typeof LANGUAGES)[number]) => (
    <li key={l[0]}>
      <button type="button" className={`tg-lang-item ${l[0] === now ? 'is-on' : ''}`} onClick={() => pick(l[0])} lang={l[0]} data-code={l[0]}>
        <span className="tg-lang-native">{l[2] || l[1]}</span>
        {l[2] && <span className="tg-lang-en">{l[1]}</span>}
        {l[0] === now && <Check size={16} className="tg-lang-tick" />}
      </button>
    </li>
  );

  return (
    <div className="tg-lang-back" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="tg-lang-dialog" role="dialog" aria-modal="true" aria-labelledby="tg-lang-title">
        <header>
          <div>
            <h2 id="tg-lang-title">Choose your language</h2>
            <p>TripGalileo in {LANGUAGES.length} languages. Pages are translated by machine; prices, bookings and payments stay the same.</p>
          </div>
          <button type="button" className="tg-lang-x" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </header>
        <label className="tg-lang-search">
          <Search size={17} />
          <input ref={box} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search: Hindi, தமிழ், Español…" aria-label="Search languages" />
        </label>
        <div className="tg-lang-scroll">
          {top.length > 0 && <>
            <h3>Suggested</h3>
            <ul className="tg-lang-grid notranslate" translate="no">{top.map(item)}</ul>
            <h3>All languages</h3>
          </>}
          {rest.length ? <ul className="tg-lang-grid notranslate" translate="no">{rest.map(item)}</ul> : <p className="tg-lang-none">No language matches “{q}”.</p>}
        </div>
      </div>
    </div>
  );
};

/** First visit from a browser set to another language: one small, polite offer to switch. */
export const LanguageSuggest: React.FC = () => {
  const [code, setCode] = useState('');
  useEffect(() => {
    try {
      if (localStorage.getItem('tg-lang') || localStorage.getItem('tg-lang-asked')) return;
    } catch { return; }
    const b = browserLanguage();
    if (!b) return;
    const t = setTimeout(() => setCode(b), 2500);
    return () => clearTimeout(t);
  }, []);
  if (!code) return null;
  const done = () => { try { localStorage.setItem('tg-lang-asked', '1'); } catch { /* ignore */ } setCode(''); };
  return (
    <div className="tg-lang-offer notranslate" translate="no" role="dialog" aria-label="Change language">
      <Globe size={18} />
      <span>See TripGalileo in <b lang={code}>{languageLabel(code)}</b>?</span>
      <button type="button" className="is-yes" onClick={() => { done(); setLanguage(code); }} lang={code}>{languageLabel(code)}</button>
      <button type="button" onClick={done}>Keep English</button>
    </div>
  );
};

/** a region's flag; hidden if the picture cannot load */
export const Flag: React.FC<{ code: string }> = ({ code }) => (
  <img className="tg-flag" src={flagUrl(code)} alt="" width={22} height={15} loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
);

/** Region, language and currency, together (the panel opened from the menu bar, and the phone menu's section) */
export const LocaleFields: React.FC<{ onLanguagePicked?: () => void }> = ({ onLanguagePicked }) => {
  const region = useRegion();
  return (
    <div className="tg-locale-fields">
      <label className="tg-locale-row">
        <span>Region</span>
        <span className="tg-locale-select">
          <Flag code={region} />
          <select value={region} onChange={(e) => setRegion(e.target.value)} aria-label="Region" data-testid="region-select">
            {REGIONS.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
          </select>
        </span>
      </label>
      <div className="tg-locale-row">
        <span>Language</span>
        <LanguagePicker className="is-menu" long onPicked={onLanguagePicked} />
      </div>
      <div className="tg-locale-row">
        <span>Currency</span>
        <CurrencyPicker className="is-menu" long />
      </div>
      <p className="tg-locale-note">Changing your region switches prices to its currency. You always pay in INR; other currencies are shown for reference.</p>
    </div>
  );
};

/** The menu bar's "INR • flag" button: opens Region, language and currency */
export const LocaleSettings: React.FC<{ className?: string }> = ({ className = '' }) => {
  useCurrency();
  const region = useRegion();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      // the language list opens as its own dialog: choosing in it must not close this panel first
      if ((e.target as HTMLElement).closest?.('.tg-lang-back')) return;
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.tg-lang-back')) setOpen(false); };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <div className="tg-locale notranslate" translate="no" ref={box}>
      <button type="button" className={`tg-locale-btn ${className}`} onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="dialog"
        aria-label={`Region ${regionName(region)}, currency ${chosenCurrency()}. Change region, language and currency`} data-testid="locale-button">
        <span>{chosenCurrency()}</span><i aria-hidden="true">•</i><Flag code={region} />
      </button>
      {open && (
        <div className="tg-locale-panel" role="dialog" aria-label="Region, language and currency" data-testid="locale-panel">
          <header>
            <h2>Region, language and currency</h2>
            <button type="button" className="tg-lang-x" onClick={() => setOpen(false)} aria-label="Close"><X size={18} /></button>
          </header>
          <LocaleFields />
          <button type="button" className="tg-locale-done" onClick={() => setOpen(false)}>Done</button>
        </div>
      )}
    </div>
  );
};
