/**
 * Places and road routes for the cabs map without a Google key: our own /api/places.php asks open data
 * (Photon for place search and names, OSRM for the road route) and caches every answer on the server.
 * Nothing about the visitor is sent, only the place typed or the points on the map.
 */

export interface LatLng { lat: number; lng: number }
export interface Place extends LatLng { name: string; address: string; city?: string; country?: string }
export interface RoadRoute { km: number; minutes: number; path: LatLng[]; byRoad: boolean }

const memo = new Map<string, Promise<unknown>>();
function getJSON<T>(url: string): Promise<T> {
  let p = memo.get(url) as Promise<T> | undefined;
  if (!p) {
    p = fetch(url).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))));
    p.catch(() => memo.delete(url));
    memo.set(url, p);
  }
  return p;
}

export async function searchPlaces(q: string, near?: LatLng | null): Promise<Place[]> {
  const s = new URLSearchParams({ kind: 'search', q: q.trim().slice(0, 100) });
  if (near) { s.set('lat', near.lat.toFixed(3)); s.set('lng', near.lng.toFixed(3)); }
  const r = await getJSON<{ places: Place[] }>(`/api/places.php?${s}`).catch(() => ({ places: [] }));
  return r.places || [];
}

export async function placeName(p: LatLng): Promise<{ name: string; address: string; city: string; country: string }> {
  const s = new URLSearchParams({ kind: 'reverse', lat: p.lat.toFixed(5), lng: p.lng.toFixed(5) });
  return getJSON<{ name: string; address: string; city: string; country: string }>(`/api/places.php?${s}`).catch(() => ({ name: '', address: '', city: '', country: '' }));
}

/** km between two points as the crow flies */
export function crowKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

/** the road route through these points, in order; without one, a straight line with an estimate */
export async function roadRoute(points: LatLng[]): Promise<RoadRoute> {
  const pts = points.slice(0, 6);
  const s = new URLSearchParams({ kind: 'route', points: pts.map((p) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`).join(';') });
  const r = await getJSON<{ km: number | null; minutes: number | null; path: [number, number][] }>(`/api/places.php?${s}`).catch(() => null);
  if (r && r.km && r.path?.length) return { km: r.km, minutes: r.minutes || Math.ceil((r.km / 22) * 60), path: r.path.map(([lat, lng]) => ({ lat, lng })), byRoad: true };
  const km = pts.slice(1).reduce((sum, p, i) => sum + crowKm(pts[i]!, p), 0) * 1.3;
  return { km, minutes: Math.ceil((km / 22) * 60) + 2, path: pts, byRoad: false };
}
