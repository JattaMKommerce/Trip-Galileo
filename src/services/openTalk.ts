/**
 * "Show me hotels in Goa", "Bangalore to Delhi flight tomorrow", "maldives ke package dikhao", "open cruises":
 * which page the visitor wants, already searched. Read here in the browser, so it works for everyone, always, without an
 * AI limit; what it does not understand goes to the guide. Used by Hannah's call and by the page's assistant.
 * Questions and troubles ("how do I book a hotel", "cancel my flight") are not page requests: those are answered.
 */
import type { OpenAction, OpenKind } from './lexiTrips';

export interface Wanted { /** what she says while the page opens */ say: string; label: string; /** false = a plain page; true = a place or a route was named */ exact: boolean; /** clear enough to leave a page that could answer it itself: a full route, or "show me hotels in Goa" */ firm?: boolean; to?: string; open?: OpenAction; sign?: 'signup' | 'otp' }

const GO = /\b(open|show|see|view|find|search|look(ing)? for|take me|go to|get me|give me|bring|browse|explore|list|book|need|want|plan|dikha\w*|dikhao|kholo?|khol\w*|le (chalo|jao)|chahiye|chahie|dhund\w*|dhoond\w*|batao|jana (hai|he)|jaana (hai|he))\b/i;
const ASKING = /\b(my|mine|mera|meri|mere|cancel\w*|refund\w*|problem|issue|not|didn'?t|haven'?t|can'?t|cannot|never|fail\w*|chang(e|ed|ing)|status|delay\w*|lost|otp|invoice|receipt|drivers?|baggage|check.?in|check.?out|wrong|complain\w*|paid|pay|payment|nahi|insurance|charged)\b|\b(how|why|when|who|kaise|kyon|kyun|kab)\b/i;
const GOING = /\b(ja+na|ghumna|ghoomna) (hai|he|h|chaht[ai]|chahiye|tha|thi)\b|\b(want|like|love|planning|plan|wish|thinking) (to|of) (go|going|travel|travell?ing|visit|visiting)\b/i;
const NOT_A_TRIP = /\b(beach|mountains?|hills?|office|home|ghar|page|settings|abroad|foreign|somewhere|kahin|kahi|bahar|airport|bookings?|account|profile|back|bathroom|next|step|website|site|crm|portal|solo|alone|temples?)\b/i;
const QUESTION = /^(is|are|does|do|can i|could i|should|will|what|which|where|kya)\b/i;

const KINDS: [OpenKind, RegExp, string][] = [
  ['flights', /\b(flights?|fly|flying|air ?tickets?|plane|udaan)\b/i, 'flights'],
  ['cruises', /\b(cruises?|boat trips?|ship)\b/i, 'cruises'],
  ['visa', /\bvisas?\b/i, 'visa help'],
  ['cabs', /\b(cabs?|taxis?|taxi|car rentals?|rent a car|airport transfers?)\b/i, 'cabs'],
  ['things', /\b(things to do|activit\w+|sight ?seeing|attractions?|ghumne|places to (see|visit))\b/i, 'things to do'],
  ['stays', /\b(hotels?|stays?|resorts?|rooms?|homestays?|villas?|hostels?|accommodation)\b/i, 'hotels'],
  ['holidays', /\b(packages?|holidays?|trips?|vacations?|honeymoon|tours?|getaway)\b/i, 'holiday packages']
];
/** pages by name; tried first, with a "show / open" word or as the whole sentence */
const PAGES: [RegExp, string, string][] = [
  [/\b(my|mera|meri|mere) (bookings?|trips?|orders?|reservations?|account)\b|\baccount page\b/i, '/account', 'your bookings'],
  [/\b(my )?rewards?\b/i, '/account/rewards', 'your rewards'], [/\bmy (profile|details)\b/i, '/account/profile', 'your profile'],
  [/\b(contact( us)?|office address)\b/i, '/contact', 'our contact page'], [/\babout( us)?\b/i, '/about', 'about us'],
  [/\b(pets?|paws|pet.?friendly)\b/i, '/pet-friendly', 'pet-friendly travel'], [/\bgroup (tours?|trips?|departures?)\b/i, '/group-tours', 'group tours'],
  [/\b(ai planner|trip planner|(make|plan|create|build) (my|your|our|a) own (package|trip|tour|holiday)|custom(ised?|ized?)? (package|trip|tour))\b/i, '/make-your-own-package', 'the trip planner'],
  [/\b(b2b|list (my|your) (business|property|hotel)|for business|business page|vendor (page|sign ?up))\b/i, '/business', 'TripGalileo for Business'],
  [/\b(corporate|mice|company (trip|travel))\b/i, '/corporate-mice', 'company trips'], [/\b(cart|saved trip)\b/i, '/trip', 'your cart'],
  [/\brefund (policy|page)\b/i, '/refund', 'the refund policy'], [/\b(privacy)( policy| page)?\b/i, '/privacy', 'the privacy policy'], [/\bterms( and conditions| page)?\b/i, '/terms', 'the terms'],
  [/\b(mobile )?app\b/i, '/app', 'our app'], [/\bhome ?page\b|^(go )?home$/i, '/', 'the home page']
];

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTH = String.raw`(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*`;
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const ahead = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return ymd(d); };
/** a date in the text, and the text without it */
function dateIn(t: string): { date: string; rest: string } {
  let date = '', rest = t;
  const take = (re: RegExp, f: (m: RegExpExecArray) => string) => { if (date) return; const m = re.exec(rest); if (m) { date = f(m); rest = rest.replace(m[0], ' '); } };
  const on = (d: number, mon: string, year?: string) => { const now = new Date(), m = MONTHS.indexOf(mon.slice(0, 3).toLowerCase()), x = new Date(year ? Number(year) : now.getFullYear(), m, d); if (x.getMonth() !== m) return ''; if (!year && ymd(x) < ymd(now)) x.setFullYear(x.getFullYear() + 1); return ymd(x); };
  take(new RegExp(String.raw`\b(?:on |for )?(?:the )?(\d{1,2})(?:st|nd|rd|th)?(?: of)? ${MONTH}\b(?: (20\d\d))?`, 'i'), (m) => on(Number(m[1]), m[2], m[3]));
  take(new RegExp(String.raw`\b(?:on |for )?${MONTH} (\d{1,2})(?:st|nd|rd|th)?\b(?: (20\d\d))?`, 'i'), (m) => on(Number(m[2]), m[1], m[3]));
  take(/\b(day after tomorrow|parso)\b/i, () => ahead(2)); take(/\b(tomorrow|kal)\b/i, () => ahead(1)); take(/\b(today|tonight|aaj)\b/i, () => ahead(0));
  take(/\b(this |coming )?weekend\b/i, () => ahead(((6 - new Date().getDay() + 7) % 7) || 7)); take(/\bnext week\b/i, () => ahead(7)); take(/\bnext month\b/i, () => ahead(30));
  return { date, rest };
}
/** words that are never part of a place's name */
const NOISE = new Set(('a an the me us i we you your our can could would please pls plz kindly just some any all best good nice great top cheap cheapest cheaper budget affordable luxury luxurious romantic family friendly beautiful popular new latest more other direct non stop nonstop one way round return '
  + 'open show see view find search look looking for take go to get give bring browse explore list book booking need want wanna like plan planning in at from of on near around with and or is are there have do does page pages section website site option options available availability price prices cost rate rates fare fares offer offers deal deals details information info about hey hi hello hannah lexi ok okay yes now here this that it them '
  + 'hotel hotels stay stays resort resorts room rooms homestay homestays villa villas hostel hostels accommodation package packages holiday holidays trip trips vacation vacations honeymoon tour tours getaway flight flights fly flying air ticket tickets plane cruise cruises boat ship cab cabs taxi taxis car cars rental rentals rent airport transfer transfers visa visas help things activities activity sightseeing attractions attraction places place visit '
  + 'ka ki ke ko mein me main se tak hai hain he ho kya koi kuch wala wale wali sabse sasta sasti saste accha achha acchi dikhao dikha dikhado do dedo de khol kholo kholna chahiye chahie dhundo dhoondo batao bata mujhe muje hume humko hame hamko liye jana jaana jao chalo le ek aur bhi bhai bro ji ghumne udaan day days night nights din raat adult adults people person persons guest guests travellers traveller log child children kids star stars under below upto within rs inr rupees k thousand lakh morning evening afternoon early late next week month weekend coming date dates kitne kitna kitni kaun kaunsa kaunsi kaisa kaise which what where deluxe suite suites king queen twin premium superior standard executive balcony sea view pool breakfast wifi parking emirates indigo akasa vistara spicejet etihad airlines airline airways business economy first class only every everything free included include night fastest quickest fast quick shortest longest earliest late last lowest highest expensive costly nearest closest nearby safe safest clean quiet big small large private shared international domestic perfect amazing awesome recommended suggest recommend another different few many much more most very really').split(' '));
const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const title = (s: string) => s.replace(/\b[a-z]/g, (c) => c.toUpperCase());
/** what is left of a phrase once everything that is not a place is out; '' when it is not a clear place */
const placeOf = (s: string) => { const w = plain(s).replace(/\bnew (?=(york|delhi|zealand|jersey|orleans|mexico|caledonia)\b)/g, 'new_').split(' ').filter((x) => x && !NOISE.has(x) && !/^\d/.test(x)).map((x) => x.replace('_', ' ')); return w.length && w.length <= 3 && w.join('').length >= 3 ? title(w.join(' ')) : ''; };

export function wanted(said: string): Wanted | null {
  const text = said.trim().replace(/[?!.।]+$/, '');
  if (!text || text.length > 160 || (text.match(/[^\u0000-\u024f\u2000-\u206f\u20b9]/g) || []).length > 2) return null;
  const go = GO.test(text), few = text.split(/\s+/).length;
  if (/\bsign ?up\b|\b(create|make|open) (an |a )?(new )?account\b/i.test(text) && (go || few <= 2) && !/\b(how|not|can'?t|problem|why)\b/i.test(text)) return { say: 'Opening sign up.', label: 'Sign up', exact: false, sign: 'signup' };
  if (/\b(sign|log) ?in\b/i.test(text) && few <= 5 && !/\b(how|not|can'?t|problem|why|unable|cannot)\b/i.test(text)) return { say: 'Opening sign in.', label: 'Sign in', exact: false, sign: 'otp' };
  const trouble = /\b(how|why|when|not|can'?t|cannot|problem|cancel\w*|refund(?! (policy|page))|change|lost|never|status|allowed|contact number)\b/i.test(text);
  if ((go || few <= 2) && !trouble) {
    const p = PAGES.find(([re]) => re.test(text));
    if (p && !(p[1] === '/pet-friendly' && /\bin\b/i.test(text)) && !(p[1] === '/about' && !/\babout us\b|\babout( page| tripgalileo)?$/i.test(text))) return { say: `Opening ${p[2]}.`, label: `Open ${p[2]}`, exact: false, to: p[1] };
  }
  if (ASKING.test(text)) return null;
  const hit = KINDS.find(([, re]) => re.test(text));
  const { date, rest } = dateIn(plain(text));

  // a route: "from Bangalore to Delhi", "Bangalore to Delhi flight", "Bangalore se Delhi"
  const route = /\bfrom ([a-z ]{3,40}?) to ([a-z ]{3,60})$/.exec(rest) || /\bto ([a-z ]{3,40}?) from ([a-z ]{3,60})$/.exec(rest) || /^([a-z ]{3,60}?) (?:to|se) ([a-z ]{3,60})$/.exec(rest);
  if (route && (!hit || hit[0] === 'flights')) {
    const back = /\bto [a-z ]{3,40}? from /.test(route[0]), a = placeOf(back ? route[2] : route[1]), b = placeOf(back ? route[1] : route[2]);
    if (a && b && (hit || /^from /.test(route[0]))) return { say: `Here are the flights from ${a} to ${b}.`, label: `See flights to ${b}`, exact: true, firm: true, open: { type: 'open', kind: 'flights', fromName: a, place: b, checkin: date || undefined, adults: Number(/\b(\d{1,2}) (?:adults?|people|persons?|log)\b/.exec(rest)?.[1]) || undefined } };
  }
  if (!hit) {
    // "mujhe Goa jaana hai", "I want to go to Kerala": a trip there, though no hotel, flight or package was named
    const there = GOING.test(text) && !/\b(from|se)\b/.test(rest) && !NOT_A_TRIP.test(text) && few <= 10 ? placeOf(rest.replace(/^.*\b(?:to|of) (?:go|going|travel|travell?ing|visit|visiting)\b/, ' ').replace(new RegExp(String.raw`\b${MONTH}\b`, 'gi'), ' ').replace(/\b(karu|karun|karna|karoon|kru|karein|kare|am|with|my|wife|husband|friends?|parents|mom|dad|this|year|summer|winter|ghumna|ghoomna|soon|agle|agla|is|mahine|mahina|hafte|saal|kal|parso)\b/g, ' ')) : '';
    return there ? { say: `Let's plan your trip to ${there}. Here is what we have.`, label: `See ${there}`, exact: true, firm: true, open: { type: 'open', kind: 'holidays', place: there, checkin: date || undefined } } : null;
  }
  const [kind, , name] = hit;
  let place = placeOf(rest);
  if (kind === 'flights' && !place && /\bto\b/.test(rest)) place = placeOf(rest.replace(/^.*\bto\b/, ''));
  const joined = !!place && (new RegExp(`\\b(in|at|to|for|of|near|around|from) (the )?${plain(place)}\\b`).test(rest) || new RegExp(`\\b${plain(place)} (ka|ki|ke|mein|me|main|hotels?|packages?|flights?|trips?|tours?|cruises?|visas?|cabs?|taxis?|holidays?|resorts?|stays?|honeymoon|activities)\\b`).test(rest));
  // "is there a pool in the room" asks something; "are there hotels in Goa" wants the page
  if (QUESTION.test(text) && !joined) return null;
  if (!go && !joined && few > 2) return null;
  if (place && !joined && few > 6) place = '';
  const num = (re: RegExp) => Number(re.exec(rest)?.[1]) || undefined;
  const nights = num(/\b(\d{1,2}) (?:nights?|raat)\b/), days = num(/\b(\d{1,2}) (?:days?|din)\b/), max = /\b(?:under|below|upto|up to|within|budget(?: of)?) (?:rs |inr )?(\d[\d ]*?)\s?(k|thousand|lakh)?\b(?! (?:people|adults))/.exec(plain(text));
  const open: OpenAction = { type: 'open', kind, place: place || undefined, nights: nights || (days ? Math.max(1, days - 1) : undefined), checkin: date || undefined, adults: num(/\b(\d{1,2}) (?:adults?|people|persons?|guests?|log)\b/) || (/\b(couple|honeymoon)\b/.test(rest) ? 2 : undefined),
    stars: kind === 'stays' ? num(/\b([3-5]) stars?\b/) : undefined, theme: /\bhoneymoon\b/.test(rest) ? 'honeymoon' : /\bfamily\b/.test(rest) ? 'family' : undefined,
    budget: max ? Number(max[1].replace(/ /g, '')) * (max[2] === 'lakh' ? 100000 : max[2] ? 1000 : 1) || undefined : undefined };
  if (kind === 'flights' && place) return { say: `Opening flights to ${place}. Choose where you fly from.`, label: `See flights to ${place}`, exact: true, open };
  const what = place ? (kind === 'visa' ? `visa help for ${place}` : kind === 'things' ? `things to do in ${place}` : kind === 'stays' || kind === 'cabs' ? `${name} in ${place}` : `${place} ${name}`) : name;
  return { say: place ? `Here ${kind === 'visa' ? 'is' : 'are'} ${what}.` : `Opening ${what}.`, label: `See ${what}`, exact: !!place, firm: !!place && go, open };
}

/** opens it; openSignIn = the site's sign-in box */
export async function goWanted(w: Wanted, openSignIn: (start: 'signup' | 'otp') => void): Promise<void> {
  const { runActions } = await import('./guide');
  if (w.sign) return runActions([{ type: w.sign === 'signup' ? 'signup' : 'signin' }], openSignIn);
  await runActions([w.open || { type: 'navigate', to: w.to! }], openSignIn);
}
/** should another page open, or can the open page answer it? (fits: services/pageTalk.ts; 'no' without a page) */
export const leaves = (w: Wanted | null, fits: 'yes' | 'maybe' | 'no'): w is Wanted => !!w && (fits !== 'yes' || !!w.firm);
