import { HolidayPackage } from '../types/travel';

/**
 * Sample "from" prices for TESTERS ONLY (tester mode, see components/auth/TesterAccess.tsx), so the
 * team can see the site with every trip priced while most CRM trips are still "Price on request".
 * Never shown to customers and never sent anywhere: the CRM price always wins when there is one.
 * A price is steady for a trip (worked out from its slug and length), rounded to ₹500.
 */
const PER_NIGHT = { domestic: 4500, international: 9500 } as const;

function spread(key: string): number {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return 0.85 + (h % 41) / 100; // 0.85 to 1.25
}
const round500 = (n: number) => Math.max(500, Math.round(n / 500) * 500);

export function demoPackagePrice(p: HolidayPackage): number {
  const nights = Math.max(1, p.durationNights || 3);
  return round500(PER_NIGHT[p.region === 'international' ? 'international' : 'domestic'] * nights * spread(p.slug));
}

export function demoDestinationPrice(slug: string, region: 'domestic' | 'international'): number {
  return round500(PER_NIGHT[region] * 4 * spread(slug));
}

/** the price to show and sort by: the CRM's, else (testers only) a demo one; 0 = on request */
export function shownPrice(p: HolidayPackage, tester: boolean): { amount: number; demo: boolean } {
  if (p.startingPrice > 0) return { amount: p.startingPrice, demo: false };
  return tester ? { amount: demoPackagePrice(p), demo: true } : { amount: 0, demo: false };
}

/** cheapest first; trips with no price last, in their old order */
export const byPrice = (a: number, b: number) => (a > 0 ? a : Infinity) - (b > 0 ? b : Infinity);
