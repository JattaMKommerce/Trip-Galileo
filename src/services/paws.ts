import { CabApiError, Fields, cabApi } from './cabApi';
import { marketplaceUrl } from './marketplace';

/** The pet travel form (TripGalileo_Platform, src/paws): the request first, then its papers one by one. */
export type Trip = 'in' | 'out' | 'to';
export interface Paper { kind: string; label: string; why: string; must: boolean }
export interface PawStatus { ref: string; trip: Trip; flying: boolean; first: string; to: string; date: string; closed: boolean; have: { kind: string; name: string }[] }

/** which papers a trip needs. The CRM page marks the same ones as missing (tgw_must in scripts/crm/tg-paws.php) */
export function papersFor(trip: Trip, flying: boolean): Paper[] {
  const abroad = trip !== 'in', list: Paper[] = [
    { kind: 'vaccination', label: 'Vaccination record', why: 'The vet\'s book or card. The rabies vaccination must still be valid.', must: true },
    { kind: 'photo', label: 'Photo of your pet', why: 'A clear photo of the whole body, standing.', must: true }
  ];
  if (flying || abroad) list.push(
    { kind: 'health', label: 'Vet health certificate (fit to fly)', why: 'Signed and stamped by a registered vet, only a few days before you travel. Send it later: we tell you which day.', must: true },
    { kind: 'owner_id', label: abroad ? 'Your passport' : 'Your photo ID', why: abroad ? 'The page with your photo.' : 'Aadhaar, passport, driving licence or voter ID.', must: true });
  if (abroad) list.push(
    { kind: 'microchip', label: 'Microchip certificate', why: 'Shows the chip number. No chip yet? Your vet can put one in; it should be there before the rabies vaccination.', must: true },
    trip === 'out'
      ? { kind: 'aqcs', label: 'Export certificate (AQCS)', why: 'From India\'s animal quarantine office, just before you fly. We help you get it.', must: true }
      : { kind: 'aqcs', label: 'Permission to bring your pet to India (AQCS NOC)', why: 'The airline asks for it before your pet can board. We help you apply.', must: true });
  if (trip === 'out') list.push(
    { kind: 'titre', label: 'Rabies blood test (titre)', why: 'Only some countries ask for it, and it can take months. We check it for your country.', must: false },
    { kind: 'permit', label: 'Import permit or pet passport', why: 'Only if the country you go to asks for it.', must: false });
  if (flying) list.push({ kind: 'ticket', label: 'Your ticket', why: 'If you have already booked.', must: false });
  list.push({ kind: 'other', label: 'Anything else', why: 'For example a letter from your vet about medicines.', must: false });
  return list;
}

export const sendPaws = (body: object) => cabApi<{ ref: string; token: string }>('/paws', body);
export const pawStatus = (token: string) => cabApi<PawStatus>(`/paws/${encodeURIComponent(token)}`);

const MAX = 5 * 1024 * 1024;
export const TYPES = 'image/jpeg,image/png,image/webp,application/pdf';
/** a big phone photo made smaller, still sharp enough to read; anything else as it is */
async function ready(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/') || file.size < 1.5 * 1024 * 1024) return file;
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;
  const k = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height)), c = document.createElement('canvas');
  c.width = Math.round(bitmap.width * k); c.height = Math.round(bitmap.height * k);
  const x = c.getContext('2d')!;
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bitmap, 0, 0, c.width, c.height);
  bitmap.close();
  return (await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.85))) || file;
}
export async function sendPaper(token: string, kind: string, file: File): Promise<PawStatus> {
  const blob = await ready(file);
  if (blob.size > MAX) throw new CabApiError(`${file.name} is larger than 5 MB.`);
  const f = new FormData();
  f.append('file', blob, file.name || 'paper');
  const r = await fetch(marketplaceUrl(`/cab-api/paws/${encodeURIComponent(token)}/${kind}`), { method: 'POST', body: f, credentials: 'same-origin' });
  const d = (await r.json().catch(() => ({}))) as PawStatus & { error?: string; fields?: Fields };
  if (!r.ok) throw new CabApiError(d.error || 'Could not send this file. Please try again.', d.fields, r.status);
  return d;
}
/** what to say when something fails: our own words, or "no connection" */
export const said = (e: unknown) => (e instanceof CabApiError ? e.message : 'No connection. Please check your internet and try again.');
