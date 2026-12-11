import { apiUrl } from './apiBase';

/** The cab marketplace API (TripGalileo_Platform, /cab-api): prices and bookings are worked out there. */

export type Fields = Record<string, string>;

export class CabApiError extends Error {
  constructor(message: string, readonly fields: Fields = {}) {
    super(message);
  }
}

export async function cabApi<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(apiUrl(`/cab-api${path}`), body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), credentials: 'same-origin' } : undefined);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new CabApiError(data.error || (res.status === 429 ? 'Too many tries. Please wait a minute.' : 'Something went wrong. Please try again.'), data.fields || {});
  return data as T;
}
