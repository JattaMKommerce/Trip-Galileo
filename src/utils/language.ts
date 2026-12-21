import { useSyncExternalStore } from 'react';
import { LANGUAGES } from '../data/languages';

/**
 * Site language. The site is written in English; any other language is machine-translated in the
 * visitor's browser by the Google website translator, loaded only once someone picks a language
 * (English visitors never load it). The choice is kept in localStorage ('tg-lang') and in Google's
 * own "googtrans" cookie, so every page after a reload opens in that language too.
 * The AI trip planner and the chat are told the language as well, so their answers are written in it.
 */

const KEY = 'tg-lang';
const CODES = new Set(LANGUAGES.map(([c]) => c));
const RTL = new Set(['ar', 'iw', 'fa', 'ur', 'ps', 'sd', 'ug', 'yi', 'dv', 'ckb', 'pa-Arab', 'ms-Arab', 'fa-AF']);
const listeners = new Set<() => void>();

const read = (): string => {
  try {
    const v = localStorage.getItem(KEY) || '';
    return CODES.has(v) ? v : 'en';
  } catch { return 'en'; }
};

let current = typeof window === 'undefined' ? 'en' : read();

export const chosenLanguage = () => current;
export const languageName = (code = current) => LANGUAGES.find(([c]) => c === code)?.[1] || 'English';
export const languageLabel = (code = current) => {
  const l = LANGUAGES.find(([c]) => c === code);
  return l ? (l[2] || l[1]) : 'English';
};
export const isRtl = (code = current) => RTL.has(code);

export const useLanguage = () =>
  useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, chosenLanguage, () => 'en');

/** The browser's own language, when the site translator offers it and it is not English. */
export const browserLanguage = (): string => {
  const list = (typeof navigator !== 'undefined' && (navigator.languages?.length ? navigator.languages : [navigator.language])) || [];
  for (const raw of list) {
    if (!raw) continue;
    const l = raw.toLowerCase();
    if (l.startsWith('en')) return '';
    const map: Record<string, string> = { he: 'iw', jv: 'jw', 'zh-tw': 'zh-TW', 'zh-hk': 'zh-TW', 'zh-hant': 'zh-TW', zh: 'zh-CN', 'zh-cn': 'zh-CN', 'zh-hans': 'zh-CN', nb: 'no', fil: 'tl' };
    const base = l.split('-')[0];
    const pick = map[l] || map[base] || (CODES.has(raw) ? raw : CODES.has(base) ? base : '');
    if (pick && pick !== 'en') return pick;
  }
  return '';
};

/* ---------- the translator ---------- */

const cookieDomains = () => {
  const h = location.hostname;
  const parts = h.split('.');
  const out = [''];
  if (parts.length >= 2 && !/^\d+$/.test(parts[parts.length - 1])) out.push('; domain=.' + parts.slice(-2).join('.'), '; domain=' + h);
  return out;
};

const setCookie = (code: string) => {
  for (const d of cookieDomains()) {
    document.cookie = code === 'en'
      ? `googtrans=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${d}`
      : `googtrans=/en/${code}; path=/; max-age=31536000${d}`;
  }
};

/* React keeps hold of the text it drew; the translator swaps that text for its own. Without this,
 * React can stop with "removeChild: the node is not a child" the next time it updates such a part. */
let patched = false;
const patchDom = () => {
  if (patched || typeof Node !== 'function') return;
  patched = true;
  const remove = Node.prototype.removeChild;
  Node.prototype.removeChild = function <T extends Node>(this: Node, child: T): T {
    if (child.parentNode !== this) return child;
    return remove.call(this, child) as T;
  };
  const insert = Node.prototype.insertBefore;
  Node.prototype.insertBefore = function <T extends Node>(this: Node, node: T, ref: Node | null): T {
    if (ref && ref.parentNode !== this) return insert.call(this, node, null) as T;
    return insert.call(this, node, ref) as T;
  };
};

/* Prices and codes must reach the traveller exactly as written ("₹1,39,999", "≈ US$1,026", HELLO500):
 * left alone, the translator spells them out ("139999 Indian rupees") or swaps the digits. Any element
 * whose whole text is one price, or a promo code, gets translate="no" (React never rewrites that attribute) before the translator reads it. */
const PRICE_CODE = /\b(?:[A-Z]{2,3}|Rs|kr|zł|Kč|Ft|lei|R)\b/g;
const isPrice = (t: string) => {
  if (!/\d/.test(t) || t.length > 40) return false;
  if (!/\p{Sc}/u.test(t) && !/\b[A-Z]{3}\b/.test(t)) return false;
  return t.replace(/\p{Sc}/gu, '').replace(PRICE_CODE, '').replace(/[\d.,\s  ≈~+\-–/*]/g, '') === '';
};
const KEEP = /^(?:HELLO500)$/;
const guard = (root: Node) => {
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walk.currentNode.nodeType === 3 ? walk.currentNode : walk.nextNode(); n; n = walk.nextNode()) {
    const t = (n.nodeValue || '').trim();
    if (!t) continue;
    const el = n.parentElement;
    if (!el || el.getAttribute('translate') === 'no') continue;
    if ((isPrice(t) || KEEP.test(t)) && (el.textContent || '').trim() === t) el.setAttribute('translate', 'no');
  }
};
let guarding = false;
const guardPrices = () => {
  if (guarding || !document.body) return;
  guarding = true;
  guard(document.body);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') guard(m.target);
      else m.addedNodes.forEach((a) => { if (a.nodeType === 1 || a.nodeType === 3) guard(a); });
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
};

let loading: Promise<void> | null = null;
const loadTranslator = (): Promise<void> => {
  if (loading) return loading;
  patchDom();
  guardPrices();
  loading = new Promise<void>((resolve, reject) => {
    const w = window as unknown as Record<string, unknown> & { google?: { translate?: { TranslateElement: new (o: object, id: string) => unknown } } };
    let box = document.getElementById('tg-translate');
    if (!box) {
      box = document.createElement('div');
      box.id = 'tg-translate';
      box.setAttribute('aria-hidden', 'true');
      document.body.appendChild(box);
    }
    w.tgTranslateReady = () => {
      try {
        new w.google!.translate!.TranslateElement({ pageLanguage: 'en', autoDisplay: false }, 'tg-translate');
        resolve();
      } catch (e) { reject(e); }
    };
    const s = document.createElement('script');
    s.src = 'https://translate.google.com/translate_a/element.js?cb=tgTranslateReady';
    s.async = true;
    s.onerror = () => { loading = null; reject(new Error('translator_unavailable')); };
    document.head.appendChild(s);
  });
  return loading;
};

/** Ask the loaded translator to switch language; its menu appears a moment after the script loads. */
const applyInWidget = (code: string, tries = 40) => {
  const combo = document.querySelector<HTMLSelectElement>('select.goog-te-combo');
  if (!combo || !combo.options.length) {
    if (tries > 0) setTimeout(() => applyInWidget(code, tries - 1), 150);
    return;
  }
  if (combo.value === code) return;
  combo.value = code;
  combo.dispatchEvent(new Event('change'));
};

const markDocument = (code: string) => {
  const html = document.documentElement;
  html.dataset.lang = code;
  html.classList.toggle('tg-rtl', isRtl(code));
};

export const setLanguage = (code: string) => {
  if (!CODES.has(code) || code === current) return;
  const wasTranslated = current !== 'en';
  current = code;
  try { localStorage.setItem(KEY, code); } catch { /* private mode: this visit only */ }
  setCookie(code);
  markDocument(code);
  listeners.forEach((fn) => fn());
  if (code === 'en') {
    // Turning the translator off cleanly needs a fresh page: the cookie is gone, so it opens in English.
    if (wasTranslated) location.reload();
    return;
  }
  loadTranslator().then(() => applyInWidget(code)).catch(() => { /* offline or blocked: the page stays in English */ });
};

/** Called once at start-up: re-opens the visitor's language on every visit. */
export const startLanguage = () => {
  if (typeof window === 'undefined') return;
  markDocument(current);
  if (current === 'en') {
    // A stale cookie from an earlier visit would make Google translate anyway; clear it.
    if (/googtrans=\/en\/(?!en)/.test(document.cookie)) setCookie('en');
    return;
  }
  setCookie(current);
  loadTranslator().then(() => applyInWidget(current)).catch(() => { /* stays in English */ });
};
