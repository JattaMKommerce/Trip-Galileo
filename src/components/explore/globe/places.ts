import { HolidayPackage } from '../../../types/travel';
import { INTERNATIONAL_DESTINATIONS, DOMESTIC_DESTINATIONS } from '../../../data/navDestinations';
import { packageSlugs } from '../../../data/catalog';
import { BEST_MONTHS } from '../../../data/siteContent';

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

/**
 * For the details on the globe: the city whose weather and clock we show, its time zone, and the
 * climate in a line. Only countries we have tours to; anywhere else shows sunrise/sunset only.
 */
export interface CityInfo { city: string; lat: number; lon: number; tz: string; climate: string }
export const CITY: Record<string, CityInfo> = {
  India: { city: 'New Delhi', lat: 28.61, lon: 77.21, tz: 'Asia/Kolkata', climate: 'Tropical south, Himalayan north; monsoon June to September' },
  Australia: { city: 'Sydney', lat: -33.87, lon: 151.21, tz: 'Australia/Sydney', climate: 'Tropical north, temperate south; seasons reversed' },
  Austria: { city: 'Vienna', lat: 48.21, lon: 16.37, tz: 'Europe/Vienna', climate: 'Alpine: snowy winters, warm summers' },
  Azerbaijan: { city: 'Baku', lat: 40.41, lon: 49.87, tz: 'Asia/Baku', climate: 'Dry: hot summers, mild winters on the coast' },
  Bhutan: { city: 'Thimphu', lat: 27.47, lon: 89.64, tz: 'Asia/Thimphu', climate: 'Mountain climate; monsoon June to September' },
  Egypt: { city: 'Cairo', lat: 30.04, lon: 31.24, tz: 'Africa/Cairo', climate: 'Desert: hot, dry and sunny; mild winters' },
  France: { city: 'Paris', lat: 48.86, lon: 2.35, tz: 'Europe/Paris', climate: 'Temperate: warm summers, cool winters' },
  Georgia: { city: 'Tbilisi', lat: 41.72, lon: 44.79, tz: 'Asia/Tbilisi', climate: 'Subtropical coast, colder mountains' },
  Germany: { city: 'Berlin', lat: 52.52, lon: 13.4, tz: 'Europe/Berlin', climate: 'Temperate: cold winters, mild summers' },
  Greece: { city: 'Athens', lat: 37.98, lon: 23.73, tz: 'Europe/Athens', climate: 'Mediterranean: hot dry summers, mild winters' },
  'Hong Kong': { city: 'Hong Kong', lat: 22.32, lon: 114.17, tz: 'Asia/Hong_Kong', climate: 'Subtropical: humid summers, typhoons July to September' },
  Indonesia: { city: 'Bali', lat: -8.65, lon: 115.22, tz: 'Asia/Makassar', climate: 'Tropical; dry season April to October' },
  Italy: { city: 'Rome', lat: 41.9, lon: 12.5, tz: 'Europe/Rome', climate: 'Mediterranean: hot summers, mild winters' },
  Japan: { city: 'Tokyo', lat: 35.68, lon: 139.69, tz: 'Asia/Tokyo', climate: 'Four clear seasons; rainy season in June' },
  Kenya: { city: 'Nairobi', lat: -1.29, lon: 36.82, tz: 'Africa/Nairobi', climate: 'Tropical highland; long rains March to May' },
  Malaysia: { city: 'Kuala Lumpur', lat: 3.14, lon: 101.69, tz: 'Asia/Kuala_Lumpur', climate: 'Tropical: hot and humid all year' },
  Maldives: { city: 'Malé', lat: 4.18, lon: 73.51, tz: 'Indian/Maldives', climate: 'Tropical; dry season November to April' },
  Mauritius: { city: 'Port Louis', lat: -20.16, lon: 57.5, tz: 'Indian/Mauritius', climate: 'Tropical; cooler and drier May to November' },
  Nepal: { city: 'Kathmandu', lat: 27.72, lon: 85.32, tz: 'Asia/Kathmandu', climate: 'Mountain climate; monsoon June to September' },
  Netherlands: { city: 'Amsterdam', lat: 52.37, lon: 4.9, tz: 'Europe/Amsterdam', climate: 'Temperate maritime: mild and often rainy' },
  'New Zealand': { city: 'Auckland', lat: -36.85, lon: 174.76, tz: 'Pacific/Auckland', climate: 'Temperate; seasons reversed' },
  Oman: { city: 'Muscat', lat: 23.59, lon: 58.41, tz: 'Asia/Muscat', climate: 'Desert: very hot summers, warm winters' },
  Philippines: { city: 'Manila', lat: 14.6, lon: 120.98, tz: 'Asia/Manila', climate: 'Tropical; rainy season June to November' },
  'Saudi Arabia': { city: 'Riyadh', lat: 24.71, lon: 46.68, tz: 'Asia/Riyadh', climate: 'Desert: very hot summers, mild winters' },
  Seychelles: { city: 'Victoria', lat: -4.62, lon: 55.45, tz: 'Indian/Mahe', climate: 'Tropical: warm all year' },
  Singapore: { city: 'Singapore', lat: 1.35, lon: 103.82, tz: 'Asia/Singapore', climate: 'Tropical: hot, humid, showers all year' },
  'South Africa': { city: 'Cape Town', lat: -33.92, lon: 18.42, tz: 'Africa/Johannesburg', climate: 'Mostly temperate; seasons reversed' },
  'South Korea': { city: 'Seoul', lat: 37.57, lon: 126.98, tz: 'Asia/Seoul', climate: 'Four seasons: cold winters, monsoon summers' },
  Spain: { city: 'Madrid', lat: 40.42, lon: -3.7, tz: 'Europe/Madrid', climate: 'Mediterranean: hot dry summers' },
  'Sri Lanka': { city: 'Colombo', lat: 6.93, lon: 79.86, tz: 'Asia/Colombo', climate: 'Tropical; two monsoons that reach different coasts' },
  Switzerland: { city: 'Zurich', lat: 47.37, lon: 8.54, tz: 'Europe/Zurich', climate: 'Alpine: snowy winters, mild summers' },
  Thailand: { city: 'Bangkok', lat: 13.76, lon: 100.5, tz: 'Asia/Bangkok', climate: 'Tropical; cool dry season November to February' },
  Turkey: { city: 'Istanbul', lat: 41.01, lon: 28.98, tz: 'Europe/Istanbul', climate: 'Mediterranean coast, continental interior' },
  'United Arab Emirates': { city: 'Dubai', lat: 25.2, lon: 55.27, tz: 'Asia/Dubai', climate: 'Desert: very hot summers, warm winters' },
  'United Kingdom': { city: 'London', lat: 51.51, lon: -0.13, tz: 'Europe/London', climate: 'Temperate maritime: mild and changeable' },
  'United States of America': { city: 'New York', lat: 40.71, lon: -74.01, tz: 'America/New_York', climate: 'Varies widely from coast to coast' },
  Vietnam: { city: 'Hanoi', lat: 21.03, lon: 105.85, tz: 'Asia/Ho_Chi_Minh', climate: 'Tropical south, seasonal north' }
};

/** the months (1–12) that the site recommends for this country's destinations; India varies by region */
export function bestMonths(country: string): number[] {
  if (country === 'India') return [];
  const slugs = INTERNATIONAL_DESTINATIONS.filter((d) => (MAP_NAME[d.country] || d.country) === country).map((d) => d.slug);
  const set = new Set<number>();
  for (const s of slugs) for (const m of BEST_MONTHS[s] || []) set.add(m);
  return [...set].sort((a, b) => a - b);
}
