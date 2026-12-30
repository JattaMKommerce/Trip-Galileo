/**
 * Questions about the hotel that is open on the page, for the box on that page (components/hotels/HotelAssistant.tsx)
 * and for Hannah's support call (components/support/SupportCall.tsx).
 * Prices, breakfast, cancelling and rooms come from the live rates on the page (hotelPrices.ts, nothing is guessed);
 * pool, parking, rules and the rest from Nuitee's hotel assistant (/stay-api/world/ask).
 */
import { useSyncExternalStore } from 'react';
import { stayApi } from './cabApi';
import { priceAnswer, sayOf, type PriceOffer, type PriceStay, type Say } from './hotelPrices';

export type HotelPart = 'rooms' | 'amenities' | 'reviews' | 'rules' | 'location' | 'similar' | 'todo' | 'photos';
export interface HotelHere { id: string; name: string; offers: PriceOffer[]; stay: PriceStay; canBook: boolean; money: (n: number, c: string) => string; book: (offerId: string) => void; go: (p: HotelPart) => boolean }
export interface HotelReply { text: string; offer?: PriceOffer; part?: HotelPart; /** the hotel has not said: our team can ask */ team?: boolean; /** the page has moved there already */ went?: boolean }

const PARTS: [HotelPart, RegExp, string][] = [
  ['photos', /\b(photos?|pics?|pictures?|images?|gallery)\b|फोटो|तस्वीर/i, 'See photos'],
  ['reviews', /\b(reviews?|ratings?|complain\w*|guests? (say|think|like))\b|रिव्यू/i, 'See guest reviews'],
  ['similar', /\b(similar|other hotels?|dusr[ae] hotels?)\b|दूसरे होटल/i, 'See similar hotels'],
  ['todo', /\b(things to do|sight\s?seeing|activit\w+|ghumne|attractions?)\b|घूमने/i, 'See things to do'],
  ['location', /\b(where|location|address|map|kahan|kaha|airport|station|beach|distance|far|door|near\w*|direction\w*)\b|कहाँ|कहां|पता|दूर/i, 'See location'],
  ['rules', /\b(rules?|pets?|dogs?|smok\w*|check.?in|check.?out|extra bed|deposit|child\w*|couples?|id proof|polic\w+)\b|नियम|चेक/i, 'See house rules'],
  ['amenities', /\b(amenit\w+|facilit\w+|pool|gym|spa|wi-?fi|internet|park\w*|restaurants?|bar|lift|elevator|laundry|ac|air condition\w*)\b|सुविधा|पूल|पार्किंग/i, 'See all amenities'],
  ['rooms', /\b(rooms?|price\w*|suites?|beds?)\b|कमर/i, 'See all rooms']
];
const SHOW = /\b(show|scroll|open|go to|take me|dikha\w*|le chalo|kholo)\b|दिखा|खोल|स्क्रॉल/i;
export const partOf = (q: string) => PARTS.find(([, re]) => re.test(q))?.[0];
export const partLabel = (p: HotelPart) => PARTS.find(([k]) => k === p)![2];
const say = (l: Say, en: string, hin: string, hi: string) => (l === 'hi' ? hi : l === 'hin' ? hin : en);

/* ---- the hotel on the page now ---- */
let here: HotelHere | null = null;
const watchers = new Set<() => void>();
export function setHotelHere(h: HotelHere | null) { here = h; watchers.forEach((f) => f()); }
export const useHotelHere = () => useSyncExternalStore((f) => { watchers.add(f); return () => { watchers.delete(f); }; }, () => here, () => null);

/** the caller's own booking, money or account, or another part of the site: not a question about the hotel on the page */
const OWN = /\b(my|mera|meri|mere)\s+(\w+\s+){0,2}(bookings?|reservations?|trips?|refund|money|payments?|account|profile|name|number|email|voucher|paise|paisa)\b|\b(bookings?|reservations?|otp|log ?in|sign ?(in|up|out)|password|account|invoice|receipt|refunds?|paid|payments?|paying|upi|emi|human|agent|complaint|tripgalileo|flights?|visas?|passport|packages?|cruises?|drivers?|website|lexi|currency)\b|\bhow (do|can|to|should)\b.*\b(book|pay|cancel|reserve)\b/i;
/** 'yes' = about this hotel, 'maybe' = it could be, 'no' = support's own subject */
export function aboutHotel(q: string, h: HotelHere): 'yes' | 'maybe' | 'no' {
  if (OWN.test(q)) return 'no';
  return partOf(q) || priceAnswer(q, h.offers, h.stay) ? 'yes' : 'maybe';
}

/** answers one question, in one or two parts (the price first: it is there at once); before = the question asked before it */
export async function askHotelHere(h: HotelHere, text: string, before: string, reply: (r: HotelReply) => void, busy: () => void = () => { /* nothing to show */ }): Promise<void> {
  const l = sayOf(text), part = partOf(text);
  // "photos dikhao", "show reviews": straight there
  if (SHOW.test(text) && part && text.split(/\s+/).length <= 7 && h.go(part)) return reply({ text: say(l, 'Here it is.', 'Yeh dekhiye.', 'यह देखिए।'), part, went: true });
  const price = priceAnswer(text, h.offers, h.stay);
  if (price) reply({ text: price.text, offer: price.offer || undefined, part: price.offer ? 'rooms' : undefined });
  const rest = price ? price.rest : text;
  if (!rest) return;
  busy();
  try {
    const short = rest.split(/\s+/).length <= 6 ? before : '';   // "and its timing?" needs the question before it
    const r = await stayApi<{ answer: string; known: boolean }>('/world/ask', { hotel_id: h.id, question: rest, ...(short ? { before: short } : {}) });
    if (r.known) reply({ text: r.answer, part: partOf(rest) });
    else reply({ team: true, part: partOf(rest), text: say(l, 'The hotel has not given this information. Our team can find out for you.', 'Hotel ne yeh jaankari nahi di hai. Hamari team aapke liye pata kar sakti hai.', 'होटल ने यह जानकारी नहीं दी है। हमारी टीम आपके लिए पता कर सकती है।') });
  } catch (e) {
    reply({ team: true, text: e instanceof Error && e.message ? e.message : 'I could not find out just now. Please try again.' });
  }
}
