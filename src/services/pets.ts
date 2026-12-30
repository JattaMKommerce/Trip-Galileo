import { CabApiError, Fields, cabApi } from './cabApi';
import { marketplaceUrl } from './marketplace';

/** Pet travel (TripGalileo_Platform, src/pets). Everything belongs to the customer who is signed in; the server checks every rule. */
export interface Field { key: string; label: string; type: 'text' | 'long' | 'number' | 'date' | 'select'; options?: string[]; must?: boolean; hint?: string }
export interface Method { key: string; label: string; subs: { key: string; label: string }[]; provider: string; number: string; fields: Field[] }
export interface PaperKind { key: string; label: string; whose: 'pet' | 'owner' | 'trip'; why: string }
export interface Options { methods: Method[]; papers: PaperKind[]; purposes: string[]; idTypes: string[]; docStatus: Record<string, string>; status: Record<string, string>; minPhotos: number; declaration: { version: string; lines: string[] }; operators: { method: string; name: string }[] }
export type Owner = Record<'name' | 'mobile' | 'email' | 'address' | 'id_type' | 'id_number' | 'emergency_name' | 'emergency_phone', string>;
export interface Pet { id: number; name: string; kind: string; breed: string; sex: string; dob: string; age: string; weight: number; colour: string; microchip: string; vaccines: string; rabies_date: string | null; allergies: string; conditions: string; medication: string; temperament: string; languages: string; crate_trained: string; special: string }
export interface Doc { id: number; pet: number | null; request: number | null; kind: string; name: string; image: boolean; issue: string | null; expiry: string | null; status: string; remarks: string; at: string }
export interface Brief { id: number; ref: string; method: string; sub: string; status: string; statusLabel: string; from: string; to: string; depart: string; back: string | null; pets: string[]; missing: { kind: string; pet: number | null; label: string; petName: string }[] }
export type Journey = Record<string, string | number | boolean | null>;
export interface Req extends Brief { reason: string; journey: Journey; details: Record<string, string | number>; petIds: number[]; needs: { kind: string; pet: number | null; must: boolean }[]; checks: { pet: string; level: 'ok' | 'stop' | 'ask'; text: string; source?: string }[]; docs: Doc[]; canCancel: boolean; booking: { provider: string; reference: string } | null }
export interface Home { owner: Owner; pets: Pet[]; docs: Doc[]; requests: Brief[]; pet?: number }

const id = encodeURIComponent;
export const petOptions = () => cabApi<Options>('/pets/options');
export const petHome = () => cabApi<Home>('/pets/me');
export const saveOwner = (o: object) => cabApi<Home>('/pets/owner', o);
export const savePet = (p: object) => cabApi<Home & { pet: number }>('/pets/pets', p);
export const removePet = (n: number) => cabApi<Home>(`/pets/pets/${n}/remove`, {});
export const removeDoc = (n: number) => cabApi<Home>(`/pets/docs/${n}/remove`, {});
export const saveRequest = (r: object) => cabApi<Req>('/pets/requests', r);
export const getRequest = (n: number | string) => cabApi<Req>(`/pets/requests/${id(n)}`);
export const submitRequest = (n: number, b: object) => cabApi<Req>(`/pets/requests/${n}/submit`, b);
export const cancelRequest = (n: number) => cabApi<Home>(`/pets/requests/${n}/cancel`, {});
export const petFile = (path: string) => marketplaceUrl(`/cab-api/pets${path}`);

export const FILES = 'image/jpeg,image/png,application/pdf';
export const PHOTOS = 'image/jpeg,image/png';
/** a big phone photo made smaller, still sharp enough to read (and any WEBP made a JPG); a PDF as it is */
async function ready(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/') || (file.size < 1.5 * 1024 * 1024 && file.type !== 'image/webp')) return file;
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;
  const k = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height)), c = document.createElement('canvas');
  c.width = Math.round(bitmap.width * k); c.height = Math.round(bitmap.height * k);
  const x = c.getContext('2d')!;
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bitmap, 0, 0, c.width, c.height);
  bitmap.close();
  return (await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.85))) || file;
}
export async function sendDoc(fields: Record<string, string | number | null | undefined>, file: File): Promise<Home> {
  const blob = await ready(file);
  if (blob.size > 5 * 1024 * 1024) throw new CabApiError(`${file.name} is larger than 5 MB.`);
  const f = new FormData();
  // the text first: the server reads the file last
  for (const [k, v] of Object.entries(fields)) if (v) f.append(k, String(v));
  f.append('file', blob, file.name || 'paper');
  const r = await fetch(petFile('/docs'), { method: 'POST', body: f, credentials: 'same-origin' });
  const d = (await r.json().catch(() => ({}))) as Home & { error?: string; fields?: Fields };
  if (!r.ok) throw new CabApiError(d.error || 'Could not send this file. Please try again.', d.fields, r.status);
  return d;
}
/** what to say when something fails: the server's own words, or "no connection" */
export const said = (e: unknown) => (e instanceof CabApiError ? e.message : 'No connection. Please check your internet and try again.');
export const fieldsOf = (e: unknown): Fields => (e instanceof CabApiError ? e.fields : {});
export const showDate = (d: string | null | undefined) => (d ? new Date(`${d.slice(0, 10)}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
/** today where the visitor is, as a date box wants it */
export const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
