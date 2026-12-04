/**
 * Where the Sun is, from the clock alone (NOAA's solar position formulas, good to about a minute).
 * Used for the day/night line on the globe and for sunrise and sunset at each destination.
 */

const RAD = Math.PI / 180;

function solar(at: Date) {
  const start = Date.UTC(at.getUTCFullYear(), 0, 1);
  const doy = Math.floor((at.getTime() - start) / 864e5) + 1;
  const hour = at.getUTCHours() + at.getUTCMinutes() / 60 + at.getUTCSeconds() / 3600;
  const g = ((2 * Math.PI) / 365) * (doy - 1 + (hour - 12) / 24);
  const eqTime = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  return { eqTime, decl, hour };
}

/** the point on Earth where the Sun is straight overhead right now */
export function subsolar(at: Date): { lat: number; lon: number } {
  const { eqTime, decl, hour } = solar(at);
  let lon = -15 * (hour - 12 + eqTime / 60);
  lon = ((lon + 540) % 360) - 180;
  return { lat: decl / RAD, lon };
}

/** the Sun's height above the horizon at a place, in degrees (negative = below) */
export function sunAltitude(at: Date, lat: number, lon: number): number {
  const s = subsolar(at);
  const c = Math.sin(lat * RAD) * Math.sin(s.lat * RAD) + Math.cos(lat * RAD) * Math.cos(s.lat * RAD) * Math.cos((lon - s.lon) * RAD);
  return 90 - Math.acos(Math.max(-1, Math.min(1, c))) / RAD;
}

export type Daylight = 'day' | 'twilight' | 'night';
export const daylight = (at: Date, lat: number, lon: number): Daylight => {
  const a = sunAltitude(at, lat, lon);
  return a > 0 ? 'day' : a > -6 ? 'twilight' : 'night';
};

/**
 * Sunrise and sunset for the local day that contains `at` at this place.
 * polar: 'day' = the Sun doesn't set, 'night' = it doesn't rise.
 */
export function sunTimes(at: Date, lat: number, lon: number): { rise: Date | null; set: Date | null; polar?: 'day' | 'night' } {
  // the local calendar day (by the Sun), its noon in UTC
  const localMs = at.getTime() + (lon / 15) * 3600e3;
  const d = new Date(localMs);
  const noonGuess = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 12) - (lon / 15) * 3600e3);
  const { eqTime, decl } = solar(noonGuess);
  const noonUtcMin = 720 - 4 * lon - eqTime;
  const cosH = (Math.cos(90.833 * RAD) - Math.sin(lat * RAD) * Math.sin(decl)) / (Math.cos(lat * RAD) * Math.cos(decl));
  if (cosH > 1) return { rise: null, set: null, polar: 'night' };
  if (cosH < -1) return { rise: null, set: null, polar: 'day' };
  const h = Math.acos(cosH) / RAD;                          // degrees
  const day0 = Date.UTC(noonGuess.getUTCFullYear(), noonGuess.getUTCMonth(), noonGuess.getUTCDate());
  // noonUtcMin can fall outside 0..1440 for far-east/west places: keep it next to the guess
  let noon = day0 + noonUtcMin * 60e3;
  while (noon - noonGuess.getTime() > 12 * 3600e3) noon -= 864e5;
  while (noonGuess.getTime() - noon > 12 * 3600e3) noon += 864e5;
  return { rise: new Date(noon - h * 4 * 60e3), set: new Date(noon + h * 4 * 60e3) };
}

/** great-circle distance in km */
export function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const dLat = (b.lat - a.lat) * RAD, dLon = (b.lon - a.lon) * RAD;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}
