/**
 * "Near me": where the traveller is, and the airport or city closest to them.
 *
 * The position comes only from the browser (it asks the traveller first), is rounded to about 1 km,
 * kept in this tab's sessionStorage and never sent to any server.
 * Nothing asks on page load: only a tap on a place or on "Use my current location" does,
 * or a visit where the traveller has already allowed it.
 */
import { ALL_AIRPORTS, AirportLocation } from '../data/airportsData';
import { AIRPORT_AT } from '../data/airportCoords';

export interface Spot { lat: number; lon: number }
export type LocateResult = { ok: true; spot: Spot } | { ok: false; reason: 'denied' | 'unavailable' };

const KEY = 'tg:near';
const RAD = Math.PI / 180;
const round = (v: number) => Math.round(v * 100) / 100;

const read = (): Spot | null => {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) || 'null');
    return v && typeof v.lat === 'number' && typeof v.lon === 'number' ? v : null;
  } catch { return null; }
};

let spot: Spot | null = typeof window !== 'undefined' ? read() : null;
let pending: Promise<LocateResult> | null = null;
const listeners = new Set<(s: Spot) => void>();

export const nearMe = () => spot;

/** call fn whenever the traveller's position becomes known; returns an unsubscribe */
export function onNearMe(fn: (s: Spot) => void) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

/** ask the browser for the traveller's position (shows the browser's own prompt the first time) */
export function locate(): Promise<LocateResult> {
  if (spot) return Promise.resolve({ ok: true, spot });
  if (pending) return pending;
  if (typeof navigator === 'undefined' || !navigator.geolocation) return Promise.resolve({ ok: false, reason: 'unavailable' });
  pending = new Promise<LocateResult>((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (p) => {
        spot = { lat: round(p.coords.latitude), lon: round(p.coords.longitude) };
        try { sessionStorage.setItem(KEY, JSON.stringify(spot)); } catch { /* private mode */ }
        listeners.forEach((fn) => fn(spot!));
        resolve({ ok: true, spot });
      },
      (e) => resolve({ ok: false, reason: e.code === e.PERMISSION_DENIED ? 'denied' : 'unavailable' }),
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 30 * 60 * 1000 }
    );
  }).finally(() => { pending = null; });
  return pending;
}

/** on a visit where the traveller has already said yes, find them without asking again */
export async function locateIfAllowed() {
  if (spot) { listeners.forEach((fn) => fn(spot!)); return; }
  try {
    const p = await navigator.permissions?.query({ name: 'geolocation' as PermissionName });
    if (p?.state === 'granted') await locate();
  } catch { /* Safari before 16 has no permissions API: wait for a tap */ }
}

export function distanceKm(a: Spot, b: Spot) {
  const dLat = (b.lat - a.lat) * RAD, dLon = (b.lon - a.lon) * RAD;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

const cityOnly = (c: string) => c.replace(/\s*\(.*\)\s*/, '');

/** the airport we know of that is closest to a point */
export function nearestAirport(at: Spot, only?: (a: AirportLocation) => boolean): { airport: AirportLocation; km: number } | null {
  let best: { airport: AirportLocation; km: number } | null = null;
  for (const a of ALL_AIRPORTS) {
    const ll = AIRPORT_AT[a.code];
    if (!ll || (only && !only(a))) continue;
    const km = distanceKm(at, { lat: ll[0], lon: ll[1] });
    if (!best || km < best.km) best = { airport: a, km };
  }
  return best;
}

/** the Indian city closest to a point, for trains and buses (none if the traveller is far from India) */
export function nearestIndianCity(at: Spot, maxKm = 200): { name: string; sub: string; km: number } | null {
  const n = nearestAirport(at, (a) => a.country === 'India');
  if (!n || n.km > maxKm) return null;
  return { name: cityOnly(n.airport.city), sub: n.airport.state || 'India', km: n.km };
}

/** the main airport for a country (its best-known city first), for "flights to" a place picked on the globe */
export function airportForCountry(country: string, city?: string): AirportLocation | null {
  const name = country === 'United States of America' ? 'United States' : country;
  const c = (city || '').toLowerCase();
  const inCountry = ALL_AIRPORTS.filter((a) => a.country === name);
  return (
    (c && inCountry.find((a) => cityOnly(a.city).toLowerCase() === c || a.aliases.includes(c))) ||
    inCountry.find((a) => a.isPopular) ||
    inCountry[0] ||
    null
  );
}

/** a short "12 km away" style note */
export const awayLabel = (km: number) => (km < 1 ? 'near you' : `${Math.round(km)} km from you`);
