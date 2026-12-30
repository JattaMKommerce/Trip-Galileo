/**
 * Questions about the hotel that is open on the page, for the box on that page and for Hannah's support call (pageTalk.ts).
 * Prices, breakfast, cancelling and rooms come from the live rates on the page (hotelPrices.ts, nothing is guessed);
 * pool, parking, rules and the rest from Nuitee's hotel assistant (/stay-api/world/ask).
 */
import { stayApi } from './cabApi';
import { priceAnswer, sayOf, type PriceOffer, type PriceStay } from './hotelPrices';
import { OWN, SHOW, inWords, type TalkPage } from './pageTalk';

export type HotelPart = 'rooms' | 'amenities' | 'reviews' | 'rules' | 'location' | 'similar' | 'todo' | 'photos';
export interface HotelHere { id: string; name: string; offers: PriceOffer[]; stay: PriceStay; canBook: () => boolean; alive: (offerId: string) => boolean; book: (offerId: string) => void; go: (p: HotelPart) => boolean; team: () => void }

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
export const partOf = (q: string) => PARTS.find(([, re]) => re.test(q))?.[0];
export const partLabel = (p: HotelPart) => PARTS.find(([k]) => k === p)![2];
const money = (n: number, c: string) => { try { return new Intl.NumberFormat('en-IN', { style: 'currency', currency: c, maximumFractionDigits: c === 'INR' ? 0 : 2 }).format(n); } catch { return `${c} ${n.toFixed(2)}`; } };
/** other parts of the site, which a hotel page cannot answer */
const ELSE = /(flights?|cruises?|drivers?|refunds?)/i;

export function hotelPage(h: HotelHere): TalkPage {
  const nights = Math.max(1, h.stay.nights), goTo = (p?: HotelPart, auto = p !== 'photos') => (p ? { label: partLabel(p), run: () => { h.go(p); }, auto } : undefined);
  return {
    key: `hotel:${h.id}`, kind: 'hotel', name: h.name, title: 'Ask about this hotel',
    hint: 'Live prices, rooms, breakfast, pool, parking, house rules. Ask in English, Hindi or your own language.',
    starters: ['What is the cheapest room?', 'Is breakfast included?', 'Can I cancel for free?', 'Is there a pool?', 'Is there parking?', 'Check-in time?'],
    record: `hotel ${h.name} (${h.id}), ${h.stay.checkIn} to ${h.stay.checkOut}`,
    fits: (q) => (OWN.test(q) || ELSE.test(q) ? 'no' : partOf(q) || priceAnswer(q, h.offers, h.stay) ? 'yes' : 'maybe'),
    ask: async (text, before, reply, busy) => {
      const t = inWords(sayOf(text)), part = partOf(text);
      // "photos dikhao", "show reviews": straight there
      if (SHOW.test(text) && part && text.split(/\s+/).length <= 7 && h.go(part)) return reply({ text: t('Here it is.', 'Yeh dekhiye.', 'यह देखिए।'), go: goTo(part), went: true });
      const price = priceAnswer(text, h.offers, h.stay), o = price?.offer;
      if (price) reply({ text: price.text, go: goTo(o ? 'rooms' : undefined), card: o ? {
        title: o.name, lines: [{ text: o.board || 'Room only' }, { text: o.refundable ? 'Free cancellation' : 'Non-refundable', good: o.refundable, bad: !o.refundable }], price: money(o.total / nights, o.currency), per: 'per night',
        act: { label: h.canBook() ? 'Select room' : 'Ask us to book', run: () => (h.canBook() ? h.book(o.offerId) : h.team()), alive: () => h.alive(o.offerId) } } : undefined });
      const rest = price ? price.rest : text;
      if (!rest) return;
      busy();
      try {
        const short = rest.split(/\s+/).length <= 6 ? before : '';   // "and its timing?" needs the question before it
        const r = await stayApi<{ answer: string; known: boolean }>('/world/ask', { hotel_id: h.id, question: rest, ...(short ? { before: short } : {}) });
        if (r.known) reply({ text: r.answer, go: goTo(partOf(rest)) });
        else reply({ team: true, go: goTo(partOf(rest)), text: t('The hotel has not given this information. Our team can find out for you.', 'Hotel ne yeh jaankari nahi di hai. Hamari team aapke liye pata kar sakti hai.', 'होटल ने यह जानकारी नहीं दी है। हमारी टीम आपके लिए पता कर सकती है।') });
      } catch (e) {
        reply({ team: true, text: e instanceof Error && e.message ? e.message : 'I could not find out just now. Please try again.' });
      }
    }
  };
}
