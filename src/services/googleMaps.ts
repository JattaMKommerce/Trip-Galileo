import { cabApi } from './cabApi';

/**
 * Google Maps for the cabs page and the customer's booking page. The browser key comes from
 * TripGalileo_Platform (/cab-api/options, GOOGLE_MAPS_BROWSER_KEY): with no key, the pages keep their
 * typed-address forms and nothing is loaded from Google.
 *
 * Google's own libraries have no types here, so they are used through the small shapes below.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Gmaps = any;
export interface Point { lat: number; lng: number }

let keyP: Promise<string> | null = null;
/** the Maps key, or '' when maps are off */
export function mapsKey(): Promise<string> {
  keyP ??= cabApi<{ mapsKey?: string }>('/options').then((o) => String(o.mapsKey || '')).catch(() => '');
  return keyP;
}

let loadP: Promise<Gmaps | null> | null = null;
/** google.maps, loaded once; null when there is no key or it cannot load */
export function loadMaps(): Promise<Gmaps | null> {
  loadP ??= mapsKey().then(
    (key) =>
      new Promise<Gmaps | null>((resolve) => {
        if (!key) return resolve(null);
        const w = window as any;
        if (w.google?.maps?.importLibrary) return resolve(w.google.maps);
        const cb = `__tgMaps${Date.now()}`;
        const timer = setTimeout(() => resolve(null), 20000);
        w[cb] = () => {
          clearTimeout(timer);
          resolve(w.google?.maps ?? null);
          delete w[cb];
        };
        // Google calls this when the key is refused (wrong site, APIs not turned on, no billing)
        w.gm_authFailure = () => console.warn('Google Maps refused the key: check its website limits and APIs in Google Cloud.');
        const s = document.createElement('script');
        s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly&loading=async&libraries=places,routes,geometry&callback=${cb}`;
        s.async = true;
        s.onerror = () => {
          clearTimeout(timer);
          resolve(null);
        };
        document.head.appendChild(s);
      })
  );
  return loadP;
}

/** straight-line distance in km (a fallback when Google cannot give the road route) */
export function crowKm(a: Point, b: Point): number {
  const r = (d: number) => (d * Math.PI) / 180;
  const x = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

export interface Route { km: number; minutes: number; path: Point[]; byRoad: boolean }

/** the road route from a to b: Google's Route class, else the older directions service, else a straight line */
export async function roadRoute(g: Gmaps, a: Point, b: Point): Promise<Route> {
  try {
    const { Route } = await g.importLibrary('routes');
    if (Route?.computeRoutes) {
      const { routes } = await Route.computeRoutes({ origin: a, destination: b, travelMode: 'DRIVING', fields: ['distanceMeters', 'durationMillis', 'path'] });
      const r = routes?.[0];
      if (r && r.distanceMeters) {
        const path = (r.path || []).map((p: any) => ({ lat: typeof p.lat === 'function' ? p.lat() : p.lat, lng: typeof p.lng === 'function' ? p.lng() : p.lng }));
        return { km: r.distanceMeters / 1000, minutes: Math.round((r.durationMillis || 0) / 60000), path, byRoad: true };
      }
    }
  } catch {
    /* try the older service */
  }
  try {
    const svc = new g.DirectionsService();
    const res = await svc.route({ origin: a, destination: b, travelMode: 'DRIVING' });
    const leg = res?.routes?.[0]?.legs?.[0];
    if (leg?.distance?.value) {
      const path = (res.routes[0].overview_path || []).map((p: any) => ({ lat: p.lat(), lng: p.lng() }));
      return { km: leg.distance.value / 1000, minutes: Math.round((leg.duration?.value || 0) / 60), path, byRoad: true };
    }
  } catch {
    /* fall back to a straight line */
  }
  const km = crowKm(a, b) * 1.3;
  return { km, minutes: 0, path: [a, b], byRoad: false };
}

/** a link that opens Google Maps at a point (works without a key) */
export const mapsLink = (p: Point) => `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;
