import { useEffect } from 'react';
import { HolidayPackage } from '../../types/travel';
import { formatPrice } from '../../utils/currency';

/** Adds .is-in to every .reveal element as it scrolls into view. Re-scans when deps change. */
export function useReveal(deps: unknown[] = []) {
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>('.reveal:not(.is-in)'));
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-in'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('is-in');
            io.unobserve(e.target);
          }
        }),
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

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
