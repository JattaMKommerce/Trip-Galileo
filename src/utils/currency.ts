/**
 * Prices are stored and charged in INR. Visitors can choose the currency prices are SHOWN in: other
 * currencies are converted with daily rates from /api/fx.php and shown as "≈" (for reference).
 * formatPrice() is used everywhere, so the chosen currency applies across the whole site.
 */
import { useSyncExternalStore } from 'react';
import { apiUrl } from '../services/apiBase';

export const CURRENCIES: Array<[code: string, name: string]> = [
  ['INR', 'Indian rupee'], ['USD', 'US dollar'], ['EUR', 'Euro'], ['GBP', 'British pound'], ['AED', 'UAE dirham'],
  ['SAR', 'Saudi riyal'], ['QAR', 'Qatari riyal'], ['KWD', 'Kuwaiti dinar'], ['OMR', 'Omani rial'], ['BHD', 'Bahraini dinar'],
  ['SGD', 'Singapore dollar'], ['MYR', 'Malaysian ringgit'], ['THB', 'Thai baht'], ['IDR', 'Indonesian rupiah'], ['VND', 'Vietnamese dong'],
  ['PHP', 'Philippine peso'], ['JPY', 'Japanese yen'], ['KRW', 'South Korean won'], ['CNY', 'Chinese yuan'], ['HKD', 'Hong Kong dollar'],
  ['AUD', 'Australian dollar'], ['NZD', 'New Zealand dollar'], ['CAD', 'Canadian dollar'], ['CHF', 'Swiss franc'], ['SEK', 'Swedish krona'],
  ['NOK', 'Norwegian krone'], ['DKK', 'Danish krone'], ['TRY', 'Turkish lira'], ['ZAR', 'South African rand'], ['KES', 'Kenyan shilling'],
  ['EGP', 'Egyptian pound'], ['NGN', 'Nigerian naira'], ['BRL', 'Brazilian real'], ['MXN', 'Mexican peso'], ['RUB', 'Russian ruble'],
  ['LKR', 'Sri Lankan rupee'], ['NPR', 'Nepalese rupee'], ['BDT', 'Bangladeshi taka'], ['PKR', 'Pakistani rupee'], ['MVR', 'Maldivian rufiyaa'],
  ['MUR', 'Mauritian rupee'], ['SCR', 'Seychellois rupee'], ['GEL', 'Georgian lari'], ['AZN', 'Azerbaijani manat']
];
const KNOWN = new Set(CURRENCIES.map(([c]) => c));
const KEY = 'tg-currency';

/** a sensible first guess from the browser's region (only when the visitor has not chosen) */
function guess(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (/Kolkata|Calcutta/.test(tz)) return 'INR';
    const region = (navigator.language.split('-')[1] || '').toUpperCase();
    const byRegion: Record<string, string> = {
      US: 'USD', GB: 'GBP', AE: 'AED', SA: 'SAR', QA: 'QAR', KW: 'KWD', OM: 'OMR', BH: 'BHD', SG: 'SGD', MY: 'MYR', TH: 'THB', ID: 'IDR',
      VN: 'VND', PH: 'PHP', JP: 'JPY', KR: 'KRW', CN: 'CNY', HK: 'HKD', AU: 'AUD', NZ: 'NZD', CA: 'CAD', CH: 'CHF', SE: 'SEK', NO: 'NOK',
      DK: 'DKK', TR: 'TRY', ZA: 'ZAR', KE: 'KES', EG: 'EGP', NG: 'NGN', BR: 'BRL', MX: 'MXN', LK: 'LKR', NP: 'NPR', BD: 'BDT', PK: 'PKR',
      DE: 'EUR', FR: 'EUR', IT: 'EUR', ES: 'EUR', NL: 'EUR', IE: 'EUR', PT: 'EUR', AT: 'EUR', BE: 'EUR', FI: 'EUR', GR: 'EUR', IN: 'INR'
    };
    return byRegion[region] || 'INR';
  } catch {
    return 'INR';
  }
}

let display = 'INR';
let rates: Record<string, number> = { INR: 1 };
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

let loading: Promise<void> | null = null;
function loadRates(): Promise<void> {
  if (loading) return loading;
  loading = fetch(apiUrl('/api/fx.php'))
    .then((r) => r.json())
    .then((j) => { if (j && j.rates && typeof j.rates === 'object') { rates = { ...j.rates, INR: 1 }; notify(); } })
    .catch(() => { loading = null; /* stay in INR, try again on the next change */ });
  return loading;
}

if (typeof window !== 'undefined') {
  try {
    const saved = localStorage.getItem(KEY);
    display = saved && KNOWN.has(saved) ? saved : guess();
  } catch { /* private mode */ }
  if (display !== 'INR') void loadRates();
}

/** the currency prices are shown in right now (INR until the rates have loaded) */
export function displayCurrency(): string {
  return display !== 'INR' && rates[display] ? display : 'INR';
}
/** the visitor's choice, even while its rate is still loading */
export function chosenCurrency(): string {
  return display;
}

export function setDisplayCurrency(code: string) {
  if (!KNOWN.has(code)) return;
  display = code;
  try { localStorage.setItem(KEY, code); } catch { /* private mode */ }
  if (code !== 'INR') void loadRates();
  notify();
}

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
const snapshot = () => `${display}|${rates[display] || 0}`;
/** re-renders the caller when the shown currency (or its rate) changes */
export function useCurrency(): string {
  useSyncExternalStore(subscribe, snapshot, () => 'INR|1');
  return displayCurrency();
}

/** always rupees: for notes sent to our team, invoices and payments */
export function formatInr(amount: number): string {
  return '₹' + Math.round(amount).toLocaleString('en-IN');
}

/** a price for the page: INR amounts are shown in the visitor's chosen currency ("≈" when converted) */
export function formatPrice(amount: number, currency = 'INR'): string {
  const rounded = Math.round(amount);
  if (currency === 'INR' || currency === '₹') {
    const to = displayCurrency();
    if (to === 'INR') return formatInr(rounded);
    const v = rounded * rates[to];
    try {
      return '≈ ' + new Intl.NumberFormat(undefined, { style: 'currency', currency: to, maximumFractionDigits: v >= 100 ? 0 : 2 }).format(v);
    } catch {
      return `≈ ${to} ${Math.round(v).toLocaleString()}`;
    }
  }
  return currency + ' ' + rounded.toLocaleString('en-US');
}

/** an amount the visitor typed in the shown currency, back in INR (for budgets sent to our planner) */
export function toInr(amount: number): number {
  const c = displayCurrency();
  return c === 'INR' || !rates[c] ? Math.round(amount) : Math.round(amount / rates[c]);
}

/** today's rate for 1 INR in another currency (0 until the daily rates have loaded) */
export function useRate(code: string): number {
  useSyncExternalStore(subscribe, () => `${code}|${rates[code] || 0}`, () => `${code}|0`);
  if (code !== 'INR' && !rates[code]) void loadRates();
  return rates[code] || 0;
}
