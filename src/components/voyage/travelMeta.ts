import { HolidayPackage } from '../../types/travel';
import { packageSlugs, upcomingSlots } from '../../data/catalog';
import { BEST_MONTHS } from '../../data/siteContent';

export const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** True when this month (1–12) is a recommended season for the package's destination. */
export function isBestIn(pkg: HolidayPackage, month = new Date().getMonth() + 1): boolean {
  return packageSlugs(pkg).some((s) => BEST_MONTHS[s]?.includes(month));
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
  // "Kenya Safari: Masai Mara" → "Kenya Safari"; but a one-word lead ("USA: New York…", "Japan: Tokyo…") keeps its places
  const [lead, ...rest] = title.split(':');
  const t = (lead.trim().split(/\s+/).length === 1 && rest.length ? title : lead).trim();
  if (t !== t.toUpperCase() || !/[A-Z]{4}/.test(t.replace(/\b[A-Z]{2,3}\b/g, ''))) return t;
  const small = new Set(['of', 'and', 'with', 'the', 'in', 'to', 'a', 'for', 'on']);
  return t.split(' ').map((w, i) => (/^[A-Z]{2,3}$/.test(w) && i === 0 ? w : i > 0 && small.has(w.toLowerCase()) ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())).join(' ');
}
