import { stayApi } from './cabApi';
import { marketplaceUrl } from './marketplace';

/** The website every business gets, at /w/<its name> (TripGalileo_Platform src/b2b/website.ts). */
export interface SiteItem { title: string; place: string; days: number; price: number; photo: string; text: string }
export interface BizSite {
  theme: string; color: string; name: string; tagline: string; about: string; logo: string; cover: string;
  phone: string; whatsapp: string; email: string; address: string; instagram: string; points: string[]; policy: string; items: SiteItem[]; holidays: boolean;
}
/** made in the business's CRM with "Show on Website" on */
export interface CrmPackage { title: string; place: string; days: number; price: number; image: string; text: string }
export interface MySite { slug: string; live: boolean; open: boolean; type: string; canHolidays: boolean; ai?: boolean; crm?: boolean; packages?: CrmPackage[]; site: BizSite; themes: string[]; colors: string[]; covers: string[]; points: string[]; maxPoints: number; maxItems: number }
export interface PublicSite { slug: string; type: string; preview: boolean; site: BizSite; packages?: CrmPackage[] }
export interface Enquiry { id: number; name: string; mobile: string; email: string; about: string; travel_date: string; message: string; done: number; created_at: string }

export const getMySite = () => stayApi<MySite>('/b2b/website');
export const saveMySite = (body: { site: BizSite; slug: string; live: boolean }) => stayApi<MySite>('/b2b/website', body);
/** a first text by AI, from what the business told us and its own few words; it checks and saves it itself */
export const askAi = (what: 'about' | 'tagline', notes: string, site: BizSite) => stayApi<{ text: string }>('/b2b/website/write', { what, notes, name: site.name, points: site.points, items: site.items.map((x) => x.title) }).then((r) => r.text);
export const getSite = (slug: string) => stayApi<PublicSite>(`/b2b/w/${encodeURIComponent(slug)}`);
export const sendEnquiry = (slug: string, body: object) => stayApi<{ ok: true; whatsapp: string }>(`/b2b/w/${encodeURIComponent(slug)}/enquiry`, body);
/** the page behind the button on a business's own website */
export interface AskPage { type: string; name: string; city: string; host: string; url: string }
export const getAsk = (key: string) => stayApi<AskPage>(`/b2b/ask/${encodeURIComponent(key)}`);
export const sendAsk = (key: string, body: object) => stayApi<{ ok: true; whatsapp: string }>(`/b2b/ask/${encodeURIComponent(key)}`, body);
export const getEnquiries = () => stayApi<{ list: Enquiry[]; ai?: boolean }>('/b2b/enquiries');
export const askReply = (id: number) => stayApi<{ text: string }>('/b2b/enquiries/reply', { id }).then((r) => r.text);
export const markEnquiry = (id: number, done: boolean) => stayApi<{ list: Enquiry[] }>('/b2b/enquiries', { id, done }).then((r) => r.list);

const KEY = /^[a-f0-9]{32}$/;
/** a business's own photo, or one of ours by name */
export const photoUrl = (p: string) => (KEY.test(p) ? marketplaceUrl(`/stay-api/b2b/photo/${p}`) : p ? `/images/w/${p}.webp` : '');

/** makes the photo smaller in the browser and sends it; returns its key */
export async function uploadPhoto(file: File, max = 1600): Promise<string> {
  const bitmap = await createImageBitmap(file).catch(() => { throw new Error('Please choose a JPG, PNG or WEBP photo.'); });
  const k = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bitmap.width * k)); c.height = Math.max(1, Math.round(bitmap.height * k));
  c.getContext('2d')!.drawImage(bitmap, 0, 0, c.width, c.height);
  bitmap.close();
  // a logo with a clear background stays clear: WEBP keeps it; browsers that cannot make WEBP give PNG
  let data = c.toDataURL('image/webp', 0.84);
  if (data.length > 2_600_000) data = c.toDataURL('image/jpeg', 0.8);
  return (await stayApi<{ key: string }>('/b2b/website/photo', { data })).key;
}

/** the words that fit each kind of business */
export interface Words { many: string; one: string; menu: string; lead: string; unit: string; days: boolean; button: string; example: string }
const TRIPS: Words = { many: 'Our trips', one: 'trip', menu: 'Trips', lead: 'Pick one you like, or tell us what you have in mind.', unit: 'per person', days: true, button: 'Plan my trip', example: 'Kerala backwaters' };
const WORDS: Record<string, Words> = {
  hotel: { many: 'Our rooms', one: 'room', menu: 'Rooms', lead: 'Choose your room and send us your dates.', unit: 'per night', days: false, button: 'Ask for a room', example: 'Deluxe room with a view' },
  cab: { many: 'Our vehicles', one: 'vehicle', menu: 'Vehicles', lead: 'Tell us where you are going and we will confirm the fare.', unit: 'per day', days: false, button: 'Book a ride', example: 'Innova Crysta, 7 seats' },
  activity: { many: 'What we offer', one: 'activity', menu: 'Activities', lead: 'Pick an activity and send us your date.', unit: 'per person', days: false, button: 'Ask for a date', example: 'Sunset boat ride' }
};
export const wordsFor = (type: string) => WORDS[type] || TRIPS;
export const waLink = (number: string, text: string) => `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
export const showPhone = (n: string) => (/^91\d{10}$/.test(n) ? `+91 ${n.slice(2, 7)} ${n.slice(7)}` : `+${n}`);
