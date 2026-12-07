import { HolidayPackage, GITSlot } from '../types/travel';
import { HOLIDAY_PACKAGES } from './packages';
import { EXTRA_PACKAGES } from './morePackages';
import { DOMESTIC_DESTINATIONS, INTERNATIONAL_DESTINATIONS } from './navDestinations';
import { ImageKey, destinationImage } from './images';

/** Theme / trip-style taxonomy used for filters and the "Shop by theme" section. */
export const THEMES: Array<{ key: string; label: string; blurb: string; image: ImageKey }> = [
  { key: 'honeymoon', label: 'Honeymoon', blurb: 'Private villas & sunsets', image: 'honeymoon' },
  { key: 'family', label: 'Family', blurb: 'Easy pace, kid-friendly', image: 'maldives' },
  { key: 'adventure', label: 'Adventure', blurb: 'Passes, treks & rafting', image: 'himalaya' },
  { key: 'beach', label: 'Beaches', blurb: 'Islands & coastlines', image: 'maldives2' },
  { key: 'hills', label: 'Hill Stations', blurb: 'Snow, tea & mountain air', image: 'manali' },
  { key: 'spiritual', label: 'Pilgrimage', blurb: 'Temples, ghats & aartis', image: 'varanasi' },
  { key: 'luxury', label: 'Luxury', blurb: 'Five-star & heritage stays', image: 'hotel' }
];

// Enrich the original 4 hand-written packages with theme + destination tags.
const ENRICH: Record<string, Partial<HolidayPackage>> = {
  thailand: { themes: ['beach', 'honeymoon', 'family'], destinationSlugs: ['thailand'], highlights: ['Coral Island speedboat', 'Phi Phi Islands & Maya Bay', 'Bangkok temples', 'Promthep Cape sunset'] },
  kashmir: { themes: ['hills', 'honeymoon', 'family'], destinationSlugs: ['kashmir'], highlights: ['Shikara ride on Dal Lake', 'Gulmarg Gondola', 'Betaab Valley, Pahalgam', 'Houseboat stay'] },
  dubai: { themes: ['family', 'luxury'], destinationSlugs: ['dubai'], highlights: ['Burj Khalifa 124th floor', 'Desert safari with BBQ', 'Marina dhow cruise', 'Abu Dhabi grand mosque'] },
  vietnam: { themes: ['adventure', 'beach'], destinationSlugs: ['vietnam'], highlights: ['Halong Bay overnight cruise', 'Hanoi old quarter', 'Ba Na Hills Golden Bridge', 'Hoi An lantern town'] }
};

const BASE = HOLIDAY_PACKAGES.map((p) => ({ ...p, ...(ENRICH[p.destinationId] || {}) }));

/** Built-in sample catalogue — used until the CRM is connected (or if it is unreachable). */
export const LOCAL_PACKAGES: HolidayPackage[] = [...BASE, ...EXTRA_PACKAGES];

/**
 * The live catalogue. ES module exports are live bindings, so every page that imports
 * ALL_PACKAGES sees the CRM packages once setCatalog() runs (App re-mounts the page).
 */
export let ALL_PACKAGES: HolidayPackage[] = LOCAL_PACKAGES;

export function setCatalog(list: HolidayPackage[]) {
  ALL_PACKAGES = list;
}

/** Replace one package (e.g. after its full CRM detail has loaded). */
export function updatePackage(pkg: HolidayPackage) {
  ALL_PACKAGES = ALL_PACKAGES.map((p) => (p.id === pkg.id ? pkg : p));
}

const todayIso = () => new Date().toISOString().slice(0, 10);

/** Departure slots that have not started yet. */
export function upcomingSlots(pkg: HolidayPackage): GITSlot[] {
  const today = todayIso();
  return (pkg.gitSlots || []).filter((s) => s.startDate >= today);
}

export function getPackage(slug: string): HolidayPackage | undefined {
  return ALL_PACKAGES.find((p) => p.slug === slug);
}

export function packageSlugs(pkg: HolidayPackage): string[] {
  return pkg.destinationSlugs && pkg.destinationSlugs.length ? pkg.destinationSlugs : [pkg.destinationId];
}

export function packagesForDestination(slug: string): HolidayPackage[] {
  return ALL_PACKAGES.filter((p) => packageSlugs(p).includes(slug));
}

export interface DestinationInfo {
  slug: string;
  name: string; // e.g. "Kerala"
  place: string; // e.g. "Munnar"
  region: 'domestic' | 'international';
  image: string;
}

export function findDestination(slug: string): DestinationInfo | undefined {
  const d = DOMESTIC_DESTINATIONS.find((x) => x.slug === slug);
  if (d) return { slug, name: d.state, place: d.name, region: 'domestic', image: destinationImage(slug, 1800) };
  const i = INTERNATIONAL_DESTINATIONS.find((x) => x.slug === slug);
  if (i) return { slug, name: i.country, place: i.name, region: 'international', image: destinationImage(slug, 1800) };
  return undefined;
}

/** Display order for destination tiles and footer lists (most requested first). */
const POPULAR_DESTINATIONS: Record<'domestic' | 'international', string[]> = {
  domestic: ['kashmir', 'ladak', 'munnar', 'manali', 'goa', 'rajasthan', 'sikkim', 'andaman', 'uttarakhand', 'meghalaya'],
  international: ['thailand', 'dubai', 'bali', 'maldives', 'singapore', 'vietnam', 'turkey', 'srilanka', 'mauritius', 'batumi']
};

/** Destinations that currently have at least one package, most popular first. */
export function destinationsWithPackages(region: 'domestic' | 'international') {
  const list = region === 'domestic' ? DOMESTIC_DESTINATIONS : INTERNATIONAL_DESTINATIONS;
  return list
    .map((d) => ({
      slug: d.slug,
      name: 'state' in d ? d.state : d.country,
      place: d.name,
      image: destinationImage(d.slug, 700),
      count: packagesForDestination(d.slug).length,
      from: Math.min(...packagesForDestination(d.slug).map((p) => p.startingPrice || Infinity))
    }))
    .filter((d) => d.count > 0)
    .sort((a, b) => rank(region, a.slug) - rank(region, b.slug));
}

function rank(region: 'domestic' | 'international', slug: string) {
  const i = POPULAR_DESTINATIONS[region].indexOf(slug);
  return i === -1 ? 99 : i;
}

/** All upcoming group departures across packages, soonest first. */
export function allUpcomingDepartures() {
  return ALL_PACKAGES.flatMap((pkg) => upcomingSlots(pkg).map((slot) => ({ pkg, slot }))).sort((a, b) =>
    a.slot.startDate.localeCompare(b.slot.startDate)
  );
}

/** Featured first; CRM packages that aren't in this list follow in their CRM order. */
const FEATURED_ORDER = [
  'thailand-bangkok-pattaya-phuket',
  'maldives-overwater-villa',
  'paradise-kashmir-srinagar-gulmarg-pahalgam',
  'bali-ubud-kintamani-seminyak',
  'europe-paris-switzerland',
  'leh-ladakh-nubra-pangong',
  'glamorous-dubai-burj-desert-safari',
  'kerala-munnar-thekkady-alleppey',
  'turkey-istanbul-cappadocia',
  'sikkim-gangtok-pelling-darjeeling'
];

/** Every package, the featured ones first (marketplace home and the app's home). */
export function featuredPackages(): HolidayPackage[] {
  return [
    ...(FEATURED_ORDER.map((s) => ALL_PACKAGES.find((p) => p.slug === s)).filter(Boolean) as HolidayPackage[]),
    ...ALL_PACKAGES.filter((p) => !FEATURED_ORDER.includes(p.slug))
  ];
}
