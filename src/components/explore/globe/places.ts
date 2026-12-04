import { HolidayPackage } from '../../../types/travel';
import { INTERNATIONAL_DESTINATIONS, DOMESTIC_DESTINATIONS } from '../../../data/navDestinations';
import { packageSlugs } from '../../../data/catalog';

/**
 * Which country each tour belongs to, for the globe on /explore.
 * Country names follow the world map file (world-atlas); the small island countries it leaves out
 * (Maldives, Singapore…) are still on the globe as pins.
 */

/** navbar country name → the map's name for it */
const MAP_NAME: Record<string, string> = {
  UAE: 'United Arab Emirates',
  'United States': 'United States of America'
};

/** a point to pin each destination country on (lat, lon): its main travel area */
export const PIN_AT: Record<string, [number, number]> = {
  India: [22.5, 79],
  Australia: [-25, 134],
  Austria: [47.5, 14.5],
  Azerbaijan: [40.4, 49.9],
  Bhutan: [27.5, 90.4],
  Egypt: [26.8, 30.8],
  France: [46.6, 2.4],
  Georgia: [42.1, 43.5],
  Germany: [51.2, 10.4],
  Greece: [39.1, 22.9],
  'Hong Kong': [22.32, 114.17],
  Indonesia: [-8.4, 115.2],
  Italy: [42.8, 12.6],
  Japan: [36.2, 138.3],
  Kenya: [0.2, 37.9],
  Malaysia: [3.1, 101.7],
  Maldives: [3.2, 73.2],
  Mauritius: [-20.3, 57.6],
  Nepal: [28.4, 84.1],
  Netherlands: [52.1, 5.3],
  'New Zealand': [-41.5, 172.5],
  Oman: [21.5, 55.9],
  Philippines: [12.9, 121.8],
  'Saudi Arabia': [23.9, 45.1],
  Seychelles: [-4.68, 55.49],
  Singapore: [1.35, 103.82],
  'South Africa': [-30.6, 22.9],
  'South Korea': [36.5, 127.9],
  Spain: [40.5, -3.7],
  'Sri Lanka': [7.9, 80.8],
  Switzerland: [46.8, 8.2],
  Thailand: [15.9, 100.9],
  Turkey: [39.0, 35.2],
  'United Arab Emirates': [25.0, 55.3],
  'United Kingdom': [54, -2.5],
  'United States of America': [39.8, -98.6],
  Vietnam: [16.0, 107.8]
};

/** how people say it (the map says "United States of America") */
export const displayName = (mapName: string) =>
  mapName === 'United States of America' ? 'United States' : mapName === 'United Arab Emirates' ? 'UAE' : mapName;

const DOMESTIC = new Set(DOMESTIC_DESTINATIONS.map((d) => d.slug));
const COUNTRY_OF = new Map(INTERNATIONAL_DESTINATIONS.map((d) => [d.slug, MAP_NAME[d.country] || d.country]));

/** the countries a tour visits (a Paris & Switzerland tour is in both) */
export function countriesOf(pkg: HolidayPackage): string[] {
  if (pkg.region === 'domestic') return ['India'];
  const out = new Set<string>();
  for (const s of packageSlugs(pkg)) {
    if (DOMESTIC.has(s)) out.add('India');
    const c = COUNTRY_OF.get(s);
    if (c) out.add(c);
  }
  return [...out];
}

export interface Place {
  country: string;          // the map's name
  lat: number;
  lon: number;
  tours: HolidayPackage[];
  from: number;             // lowest starting price, 0 = on request
}

/** every country that has at least one tour, with its tours (cheapest first) */
export function placesFrom(packages: HolidayPackage[]): Place[] {
  const by = new Map<string, HolidayPackage[]>();
  for (const p of packages) for (const c of countriesOf(p)) by.set(c, [...(by.get(c) || []), p]);
  const out: Place[] = [];
  for (const [country, tours] of by) {
    const at = PIN_AT[country];
    if (!at) continue;
    const priced = tours.filter((t) => t.startingPrice > 0).map((t) => t.startingPrice);
    tours.sort((a, b) => (a.startingPrice || 9e9) - (b.startingPrice || 9e9));
    out.push({ country, lat: at[0], lon: at[1], tours, from: priced.length ? Math.min(...priced) : 0 });
  }
  return out.sort((a, b) => b.tours.length - a.tours.length);
}
