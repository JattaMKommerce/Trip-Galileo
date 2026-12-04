import { HolidayPackage } from '../../types/travel';
import { formatPrice } from '../../utils/currency';

/** "Bangkok · Pattaya · Phuket" from the day-by-day locations. */
export function routeOf(pkg: HolidayPackage, max = 4): string {
  const stops: string[] = [];
  pkg.dayItinerary.forEach((d) =>
    d.location
      .split(/\s*[/,&]\s*|\s+–\s+|\s+-\s+/)
      .map((s) => s.trim())
      .filter((s) => s && !/airport/i.test(s))
      .forEach((s) => !stops.includes(s) && stops.push(s))
  );
  if (!stops.length) return pkg.destinationName;
  return stops.slice(0, max).join(' · ') + (stops.length > max ? ' …' : '');
}

export const priceLabel = (pkg: HolidayPackage) => (pkg.startingPrice > 0 ? formatPrice(pkg.startingPrice, pkg.currency) : 'On request');

export const pad2 = (n: number) => String(n).padStart(2, '0');
