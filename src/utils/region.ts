/**
 * The visitor's region (where they live), chosen in Region, language and currency in the menu bar.
 * It shows as the flag beside the currency, and picking one switches the shown prices to that
 * region's currency (the visitor can still pick another currency). Kept in this browser only.
 */
import { useSyncExternalStore } from 'react';
import { setDisplayCurrency } from './currency';

export const REGIONS: Array<[code: string, name: string, currency: string]> = [
  ['IN', 'India', 'INR'], ['AE', 'United Arab Emirates', 'AED'], ['US', 'United States', 'USD'], ['GB', 'United Kingdom', 'GBP'],
  ['SA', 'Saudi Arabia', 'SAR'], ['QA', 'Qatar', 'QAR'], ['KW', 'Kuwait', 'KWD'], ['OM', 'Oman', 'OMR'], ['BH', 'Bahrain', 'BHD'],
  ['SG', 'Singapore', 'SGD'], ['MY', 'Malaysia', 'MYR'], ['TH', 'Thailand', 'THB'], ['ID', 'Indonesia', 'IDR'], ['VN', 'Vietnam', 'VND'],
  ['PH', 'Philippines', 'PHP'], ['JP', 'Japan', 'JPY'], ['KR', 'South Korea', 'KRW'], ['CN', 'China', 'CNY'], ['HK', 'Hong Kong', 'HKD'],
  ['AU', 'Australia', 'AUD'], ['NZ', 'New Zealand', 'NZD'], ['CA', 'Canada', 'CAD'], ['CH', 'Switzerland', 'CHF'], ['SE', 'Sweden', 'SEK'],
  ['NO', 'Norway', 'NOK'], ['DK', 'Denmark', 'DKK'], ['TR', 'Türkiye', 'TRY'], ['ZA', 'South Africa', 'ZAR'], ['KE', 'Kenya', 'KES'],
  ['EG', 'Egypt', 'EGP'], ['NG', 'Nigeria', 'NGN'], ['BR', 'Brazil', 'BRL'], ['MX', 'Mexico', 'MXN'], ['RU', 'Russia', 'RUB'],
  ['LK', 'Sri Lanka', 'LKR'], ['NP', 'Nepal', 'NPR'], ['BD', 'Bangladesh', 'BDT'], ['PK', 'Pakistan', 'PKR'], ['MV', 'Maldives', 'MVR'],
  ['MU', 'Mauritius', 'MUR'], ['SC', 'Seychelles', 'SCR'], ['GE', 'Georgia', 'GEL'], ['AZ', 'Azerbaijan', 'AZN'], ['DE', 'Germany', 'EUR'],
  ['FR', 'France', 'EUR'], ['IT', 'Italy', 'EUR'], ['ES', 'Spain', 'EUR'], ['NL', 'Netherlands', 'EUR'], ['IE', 'Ireland', 'EUR'],
  ['PT', 'Portugal', 'EUR'], ['AT', 'Austria', 'EUR'], ['BE', 'Belgium', 'EUR'], ['FI', 'Finland', 'EUR'], ['GR', 'Greece', 'EUR']
];
const BY_CODE = new Map(REGIONS.map((r) => [r[0], r]));
const KEY = 'tg-region';

function guess(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (/Kolkata|Calcutta/.test(tz)) return 'IN';
    const r = (navigator.language.split('-')[1] || '').toUpperCase();
    return BY_CODE.has(r) ? r : 'IN';
  } catch {
    return 'IN';
  }
}

let region = 'IN';
if (typeof window !== 'undefined') {
  try { const s = localStorage.getItem(KEY); region = s && BY_CODE.has(s) ? s : guess(); } catch { region = guess(); }
}
const listeners = new Set<() => void>();

export const chosenRegion = () => region;
export const regionName = (code: string) => BY_CODE.get(code)?.[1] || code;
/** a small flag picture (flagcdn.com) for a region code */
export const flagUrl = (code: string) => `https://flagcdn.com/w40/${code.toLowerCase()}.png`;

export function setRegion(code: string) {
  const r = BY_CODE.get(code);
  if (!r) return;
  region = code;
  try { localStorage.setItem(KEY, code); } catch { /* private mode */ }
  setDisplayCurrency(r[2]);
  listeners.forEach((l) => l());
}

export function useRegion(): string {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => listeners.delete(cb); },
    () => region,
    () => 'IN'
  );
}
