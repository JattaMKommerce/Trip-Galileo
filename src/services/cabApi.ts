import { marketplaceUrl } from './marketplace';

/**
 * The marketplace APIs (TripGalileo_Platform): /cab-api for cabs, /stay-api for hotels and homestays.
 * Prices, holds and bookings are worked out there, never here.
 */

export type Fields = Record<string, string>;

export class CabApiError extends Error {
  constructor(message: string, readonly fields: Fields = {}, readonly status = 0) {
    super(message);
  }
}

async function call<T>(prefix: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(marketplaceUrl(`${prefix}${path}`), body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), credentials: 'same-origin' } : undefined);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new CabApiError(data.error || (res.status === 429 ? 'Too many tries. Please wait a minute.' : 'Something went wrong. Please try again.'), data.fields || {}, res.status);
  return data as T;
}

export const cabApi = <T,>(path: string, body?: unknown) => call<T>('/cab-api', path, body);
export const stayApi = <T,>(path: string, body?: unknown) => call<T>('/stay-api', path, body);
