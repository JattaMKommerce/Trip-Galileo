import { HolidayPackage } from '../../types/travel';
import { packageSlugs, upcomingSlots } from '../../data/catalog';
import { BEST_MONTHS } from '../../data/siteContent';

/** Airport-style codes for the boarding-pass cards (nearest main airport to each destination). */
const CODES: Record<string, string> = {
  thailand: 'BKK', dubai: 'DXB', bali: 'DPS', maldives: 'MLE', singapore: 'SIN', malaysia: 'KUL', vietnam: 'HAN',
  turkey: 'IST', srilanka: 'CMB', mauritius: 'MRU', batumi: 'BUS', georgia: 'TBS', nepal: 'KTM', bhutan: 'PBH',
  seoul: 'ICN', japan: 'NRT', france: 'CDG', switzerland: 'ZRH', italy: 'FCO', uk: 'LHR', spain: 'MAD', greece: 'ATH',
  netherlands: 'AMS', germany: 'FRA', austria: 'VIE', egypt: 'CAI', kenya: 'NBO', southafrica: 'CPT', australia: 'SYD',
  newzealand: 'AKL', usa: 'JFK', hongkong: 'HKG', azerbaijan: 'GYD', oman: 'MCT', saudi: 'RUH', seychelles: 'SEZ',
  philippines: 'MNL',
  kashmir: 'SXR', ladak: 'IXL', manali: 'KUU', shimla: 'SLV', munnar: 'COK', kerala: 'COK', goa: 'GOI', andaman: 'IXZ',
  rajasthan: 'JAI', delhi: 'DEL', uttarpradesh: 'AGR', uttarakhand: 'DED', karnataka: 'BLR', sikkim: 'PYG',
  westbengal: 'IXB', meghalaya: 'SHL', assam: 'GAU', arunachal: 'IXT', punjab: 'ATQ', gujarat: 'AMD',
  tamilnadu: 'MAA', odisha: 'BBI', maharashtra: 'BOM', madhyapradesh: 'IDR', lakshadweep: 'AGX', puducherry: 'PNY'
};

export function destCode(pkg: HolidayPackage): string {
  for (const s of packageSlugs(pkg)) if (CODES[s]) return CODES[s];
  return (pkg.destinationName || pkg.destinationId || 'TRP').replace(/[^a-z]/gi, '').slice(0, 3).toUpperCase();
}

export const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** True when this month (1–12) is a recommended season for the package's destination. */
export function isBestIn(pkg: HolidayPackage, month = new Date().getMonth() + 1): boolean {
  return packageSlugs(pkg).some((s) => BEST_MONTHS[s]?.includes(month));
}

export function bestInSlug(slug: string, month = new Date().getMonth() + 1): boolean {
  return !!BEST_MONTHS[slug]?.includes(month);
}

/** The soonest group departure with seats, if any. */
export function nextDeparture(pkg: HolidayPackage) {
  return upcomingSlots(pkg).find((s) => s.remainingSeats > 0);
}

/** Months (short names) when the destination is at its best, e.g. "Nov–Apr" style list trimmed to 3. */
export function bestMonthsLabel(pkg: HolidayPackage): string | null {
  for (const s of packageSlugs(pkg)) {
    const m = BEST_MONTHS[s];
    if (m?.length) return m.length >= 10 ? 'All year' : [...m].sort((a, b) => a - b).slice(0, 3).map((x) => MONTH_SHORT[x - 1]).join(' · ') + (m.length > 3 ? ' +' : '');
  }
  return null;
}

/** Short words for the trip style, from the package themes. */
const THEME_WORD: Record<string, string> = {
  honeymoon: 'Romance', family: 'Family', adventure: 'Adventure', beach: 'Beach', hills: 'Mountains', spiritual: 'Pilgrimage', luxury: 'Luxury'
};
export const themeWords = (pkg: HolidayPackage) => (pkg.themes || []).map((t) => THEME_WORD[t]).filter(Boolean);

/** Package title for display: drops the ":" subtitle and turns ALL-CAPS CRM titles into Title Case. */
export function niceTitle(title: string): string {
  const t = title.split(':')[0].trim();
  if (t !== t.toUpperCase() || !/[A-Z]{3}/.test(t)) return t;
  const small = new Set(['of', 'and', 'with', 'the', 'in', 'to', 'a', 'for', 'on']);
  return t.toLowerCase().split(' ').map((w, i) => (i > 0 && small.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(' ');
}
