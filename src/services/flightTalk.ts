/**
 * Questions about the flights in the results. Every fare, time and bag comes from the live search on the page (Nuitee);
 * nothing is guessed: meals, seats and wifi are not in the fares, so those go to our team. English, Hinglish and Hindi.
 */
import { sayOf } from './hotelPrices';
import { OWN, SHOW, inWords, type TalkPage } from './pageTalk';

export interface TalkFare { offerId: string; total: number; currency: string; family: string; refundable: boolean; changeable: boolean; checkedBag: string; cabinBag: string; seatsLeft: number; terms: string[] }
export interface TalkLeg { from: string; to: string; dep: string; arr: string; minutes: number; stops: number; via: string[]; dayChange: number; segments: { airline: string; number: string; from: string; dep: string; arr: string }[] }
export interface TalkFlight { key: string; legs: TalkLeg[]; minutes: number; airlines: string[]; fares: TalkFare[] }
export interface FlightTrip { from: string; to: string; date: string; ret: string; adults: number; children: number; infants: number }
export interface FlightWant { stops: 'any' | '0' | '1'; dep: string[]; airlines: string[]; maxPrice: number; refundable: boolean; bag: boolean }
export interface FlightFacts { flights: TalkFlight[]; trip: FlightTrip; /** lowest fare on the days around */ days: () => Record<string, number | null>; /** the days around are still being searched (15 to 30 seconds) */ waiting: () => boolean }
export interface FlightAnswer { text: string; flight: TalkFlight | null; fare: TalkFare | null; /** filters understood */ want: FlightWant; count: number; team?: boolean }

const B = String.raw`(?:^|[^\p{L}\p{M}])`, E = String.raw`(?![\p{L}\p{M}])`;
const hi = (words: string) => new RegExp(`${B}(${words})${E}`, 'iu');
const either = (en: RegExp, h: RegExp) => ({ test: (q: string) => en.test(q) || h.test(q) });

const CHEAP = either(/\b(cheap\w*|lowest|least expensive|sast[aei]|kam (price|paise|daam)|price|prices|fare|fares|cost|costs|how much|kitn[aei](?! (baje|time|samay|ghant|seat|flight|der|stop))|kiraya|budget)\b/i, hi('सस्त[ाीे]|किराया|किराए|कीमत|क़ीमत|कितने (?:का|की|के|में)|कितना (?:किराया|पैसा)|दाम'));
const DEAR = either(/\b(most expensive|costliest|highest fare|sabse mehn?g[aie])\b/i, hi('सबसे महंग[ाीे]'));
const FAST = either(/\b(fast\w*|quick\w*|shortest|least time|sabse (jaldi|tez)|jaldi pahun\w*|kam time)\b/i, hi('तेज़|तेज|कम समय|जल्दी पहुंच\\S*|जल्दी पहुँच\\S*'));
const EARLY = either(/\b(earliest|first flight|sabse pehl[ei]|pehli flight)\b/i, hi('सबसे पहली|पहली फ्लाइट'));
const LATE = either(/\b(latest|last flight|aakhri|akhri|sabse late)\b/i, hi('आखिरी|आख़िरी'));
const BEST = either(/\b(best|recommend\w*|suggest\w*|sabse (acch?[aie]|ach?h?[aie])|kaunsi (lu|loon|sahi))\b/i, hi('सबसे अच्छ[ाीे]|बेस्ट'));
const NONSTOP = either(/\b(non.?stop|direct|no stops?|without (a )?stop|bina (stop|ruke))\b/i, hi('नॉन.?स्टॉप|सीधी|डायरेक्ट|बिना रुके'));
const ONESTOP = either(/\b(1|one|single|ek) stop\b/i, hi('एक स्टॉप'));
const STOPS = either(/\b(stops?|layover|connect\w*|change planes?|via|halt|kahan? ruk\w*)\b/i, hi('स्टॉप|रुक\\S*'));
const BAG = either(/\b(bags?|baggage|luggage|saamaa?n|saman|suitcase|kilo|kgs?)\b/i, hi('सामान|बैग|बैगेज|लगेज|किलो'));
const CABIN = /\b(cabin|hand|carry.?on|haath)\b|हैंड|केबिन/i;
const REFUND = either(/\b(refund\w*|cancel\w*|non.?refundable|wapas)\b/i, hi('रिफंड|रिफ़ंड|कैंसल|कैंसिल|रद्द|वापस'));
const CHANGE = either(/\b(chang(e|es|eable|ing)( the)?( my)? (date|dates|flight|ticket|allowed)|changes? allowed|changeable|reschedul\w*|date change|date badal\w*)\b/i, hi('तारीख बदल\\S*|डेट चेंज'));
const TIME = either(/\b(what time|when does|timings?|departure|arrival|depart\w*|arriv\w*|kitne baje|kab (nikal\w*|pahun\w*|hai)|reach(es)?|leaves?)\b/i, hi('कितने बजे|कब निकल\\S*|कब पहुंच\\S*|समय'));
const LONG = either(/\b(how long|duration|hours|kitna (time|samay)|kitne ghante|travel time)\b/i, hi('कितना समय|कितने घंटे'));
const AIRLINES = either(/\b(which|what|all|kaun ?s[ie]|kon ?s[ie]) (airlines?|carriers?|compan\w+)\b|\bairlines? (list|available)\b/i, hi('कौन.?स[ीे] एयरलाइन\\S*'));
const COUNT = either(/\b(how many (flights|options)|kitni flights?|number of flights)\b/i, hi('कितनी फ्लाइट\\S*|कितनी उड़ान\\S*'));
const SEATS = either(/\b(seats? (left|available|bachi\w*)|kitni seats?|how many seats)\b/i, hi('कितनी सीट\\S*'));
const DAYS = either(/\b(other|another|different|next|cheaper|which) (day|date|days|dates)\b|\b(doosr[aie]|dusr[aie]|kis|kaun ?s[ei]) (din|date)\b|\bcheap\w* (on|if)\b.*\b(day|date)\b/i, hi('दूसरे दिन|दूसरी तारीख|किस दिन|किस तारीख'));
const DATED = /\b(tomorrow|tonight|today|weekend|next (week|month)|kal|parso|aaj|\d{1,2}(st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*|(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\s+\d{1,2})\b/i;
/** not in the fares */
const NOT_HERE = either(/\b(meals?|food|khana|veg\w*|wi-?fi|leg ?room|window seat|aisle|seat (number|map|selection)|choose (a )?seat|wheelchair|entertainment|terminal|aircraft|which plane|boeing|airbus|on.?time|lounge|infant food|pets?|dogs?)\b/i, hi('खाना|खाने|वाईफाई|व्हीलचेयर|टर्मिनल|खिड़की'));
const FLIGHTY = /\b(flights?|fly\w*|airlines?|udaan|ticket)\b|फ्लाइट|उड़ान|एयरलाइन|टिकट/i;
const LAST = /\b(it|its|this|that|is ?m[ei]i?n?|us ?m[ei]i?n?|iska|uska|iski|uski|yeh|ye|woh|wo)\b|इसमें|उसमें|इसका|इसकी|उसका|उसकी|यह|ये|वह/i;
const SLOTS: [string, RegExp][] = [
  ['early', /\b(before 6|red.?eye|early morning|subah subah)\b|भोर/i], ['morning', /\b(morning|subah|savere)\b|सुबह/i],
  ['afternoon', /\b(afternoon|noon|dopah?ar)\b|दोपहर/i], ['evening', /\b(evening|night|shaam|sham|raat|after 6)\b|शाम|रात/i]
];
const AIR_HI: [RegExp, RegExp][] = [[/इंडिगो|\bindigo\b|\b6e\b/i, /indigo/i], [/एयर इंडिया एक्सप्रेस|\bair india express\b/i, /air india express/i], [/एयर इंडिया(?! एक्सप्रेस)|\bair india\b(?! express)/i, /^air india$/i], [/अकासा|\bakasa\b/i, /akasa/i], [/स्पाइस ?जेट|\bspice ?jet\b/i, /spice/i], [/विस्तारा|\bvistara\b/i, /vistara/i], [/एमिरेट्स|\bemirates\b/i, /emirates/i], [/कतर|क़तर|\bqatar\b/i, /qatar/i], [/एतिहाद|\betihad\b/i, /etihad/i]];

const hour = (iso: string) => Number(iso.slice(11, 13));
const slotOf = (iso: string) => { const h = hour(iso); return h < 6 ? 'early' : h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening'; };
const clock = (iso: string) => { const h = hour(iso); return `${((h + 11) % 12) + 1}:${iso.slice(14, 16)} ${h < 12 ? 'AM' : 'PM'}`; };
const long = (m: number) => `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
const cash = (n: number, c: string) => { try { return new Intl.NumberFormat('en-IN', { style: 'currency', currency: c, maximumFractionDigits: c === 'INR' ? 0 : 2 }).format(n); } catch { return `${c} ${n.toFixed(2)}`; } };
const day = (d: string) => new Date(`${d.slice(0, 10)}T12:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
const minutes = (f: TalkFlight) => f.minutes || f.legs.reduce((n, l) => n + l.minutes, 0);
const named = (a: string) => a.toLowerCase().replace(/^6e$/, 'IndiGo').replace(/\b[a-z]/g, (c) => c.toUpperCase());
export const nameOf = (f: TalkFlight) => `${f.airlines.join(' + ')} ${[...new Set(f.legs.flatMap((l) => l.segments.map((s) => s.number)))].join(', ')}`;

function budget(q: string): number {
  const n = String.raw`(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k\b|hazaa?r|thousand|हज़ार|हजार|lakh|लाख)?`;
  const m = new RegExp(String.raw`\b(?:under|below|within|less than|cheaper than|max(?:imum)?|budget(?: is| of| hai)?|up ?to)\s*${n}`, 'i').exec(q) || new RegExp(String.raw`${n}\s*(?:rupay\w*|rupees?|रुपये|रुपए)?\s*(?:se kam|tak\b|ke andar|ke under|से कम|तक|के अंदर|or less)`, 'i').exec(q);
  if (!m) return 0;
  const v = Number(m[1].replace(/,/g, '')) * (/lakh|लाख/i.test(m[2] || '') ? 100000 : m[2] ? 1000 : 1);
  return v >= 500 ? v : 0;
}
export function wantOf(q: string, airlines: string[]): FlightWant {
  const slots = SLOTS.filter(([, re]) => re.test(q)).map(([k]) => k);
  if (slots.includes('early') && slots.includes('morning')) slots.splice(slots.indexOf('morning'), 1);
  const named = airlines.filter((a) => AIR_HI.some(([said, is]) => said.test(q) && is.test(a)) || (a.length > 3 && !/^air india/i.test(a) && q.toLowerCase().includes(a.toLowerCase())));
  return { stops: NONSTOP.test(q) ? '0' : ONESTOP.test(q) ? '1' : 'any', dep: slots, airlines: named, maxPrice: budget(q), refundable: REFUND.test(q) && !/\bnon.?refundable\b/i.test(q), bag: BAG.test(q) && !CABIN.test(q) };
}
const faresOf = (f: TalkFlight, w: FlightWant) => [...f.fares].sort((a, b) => a.total - b.total).filter((x) => (!w.refundable || x.refundable) && (!w.bag || !!x.checkedBag));

/** null = nothing about the flights in it; last = the flight answered before ("does it have a bag?") */
export function flightAnswer(q: string, facts: FlightFacts, last: string): FlightAnswer | null {
  const { flights, trip } = facts, L = sayOf(q), t = inWords(L), end = L === 'hi' ? '।' : '.';
  const airlines = [...new Set(flights.flatMap((f) => f.airlines))], want = wantOf(q, airlines), max = want.maxPrice;
  const special = want.stops !== 'any' || want.dep.length > 0 || want.airlines.length > 0 || max > 0;
  const none = { flight: null, fare: null, want, count: 0 };
  const topic = CHEAP.test(q) || DEAR.test(q) || FAST.test(q) || EARLY.test(q) || LATE.test(q) || BEST.test(q) || STOPS.test(q) || BAG.test(q) || REFUND.test(q) || CHANGE.test(q) || TIME.test(q) || LONG.test(q) || AIRLINES.test(q) || COUNT.test(q) || SEATS.test(q) || DAYS.test(q) || special || CABIN.test(q) || AIR_HI.some(([said]) => said.test(q));
  if (NOT_HERE.test(q) && !special && !CHEAP.test(q)) return { ...none, team: true, text: t('The airline has not given this with its fares. Our team can find out for you.', 'Airline ne fare ke saath yeh jaankari nahi di hai. Hamari team aapke liye pata kar sakti hai.', 'एयरलाइन ने किराए के साथ यह जानकारी नहीं दी है। हमारी टीम आपके लिए पता कर सकती है।') };
  if (!topic && !(SHOW.test(q) && FLIGHTY.test(q))) return null;
  if (!flights.length) return null;

  const who = trip.adults + trip.children + trip.infants, route = `${trip.from} → ${trip.to}`, cheapestOf = (f: TalkFlight) => faresOf(f, want)[0]?.total ?? Infinity;
  const describe = (f: TalkFlight, x: TalkFare) => {
    const legs = f.legs.map((l, i) => {
      const stop = l.stops === 0 ? t('non-stop', 'non-stop', 'नॉन-स्टॉप') : `${l.stops} ${t(`stop${l.stops > 1 ? 's' : ''}`, `stop${l.stops > 1 ? 's' : ''}`, 'स्टॉप')}${l.via.length ? ` (${l.via.join(', ')})` : ''}`;
      const next = l.dayChange > 0 ? t(' the next day', ' agle din', ' अगले दिन') : '';
      const back = i > 0 ? t('Return: ', 'Wapsi: ', 'वापसी: ') : '';
      return back + t(`leaves ${l.from} at ${clock(l.dep)}, reaches ${l.to} at ${clock(l.arr)}${next}, ${long(l.minutes)}, ${stop}`, `${l.from} se ${clock(l.dep)} pe nikalti hai, ${l.to} ${clock(l.arr)} pe${next} pahunchti hai, ${long(l.minutes)}, ${stop}`, `${l.from} से ${clock(l.dep)} पर निकलती है, ${l.to} ${clock(l.arr)} पर${next} पहुँचती है, ${long(l.minutes)}, ${stop}`);
    }).join('. ');
    return `${nameOf(f)}, ${cash(x.total, x.currency)}${who > 1 ? t(` for all ${who} travellers`, ` (${who} logon ka total)`, ` (${who} लोगों का कुल)`) : ''}: ${legs}${end}`;
  };
  const bagLine = (x: TalkFare) => t(`${x.checkedBag ? `Check-in bag ${x.checkedBag}` : 'No check-in bag'}, cabin bag ${x.cabinBag || 'not stated'}.`, `${x.checkedBag ? `Check-in bag ${x.checkedBag}` : 'Check-in bag nahi hai'}, cabin bag ${x.cabinBag || 'nahi bataya gaya'}.`, `${x.checkedBag ? `चेक-इन बैग ${x.checkedBag}` : 'चेक-इन बैग नहीं है'}, केबिन बैग ${x.cabinBag || 'नहीं बताया गया'}।`);
  const terms = (x: TalkFare, re: RegExp) => x.terms.filter((s) => re.test(s) && /^\w+ fee/i.test(s)).join('. ');
  const refundLine = (x: TalkFare) => { const fee = terms(x, /refund/i); return x.refundable ? t(`It is refundable${fee ? ` (${fee})` : ', a fee may apply'}.`, `Yeh refundable hai${fee ? ` (${fee})` : ', fee lag sakti hai'}.`, `यह रिफंडेबल है${fee ? ` (${fee})` : ', शुल्क लग सकता है'}।`) : t('It is non-refundable.', 'Yeh non-refundable hai.', 'यह नॉन-रिफंडेबल है।'); };
  const changeLine = (x: TalkFare) => { const fee = terms(x, /change/i); return x.changeable ? t(`Changes are allowed${fee ? ` (${fee})` : ', a fee may apply'}.`, `Date change ho sakti hai${fee ? ` (${fee})` : ', fee lag sakti hai'}.`, `तारीख बदल सकते हैं${fee ? ` (${fee})` : ', शुल्क लग सकता है'}।`) : t('Changes are not allowed on this fare.', 'Is fare mein change nahi ho sakta.', 'इस किराए में बदलाव नहीं हो सकता।'); };

  // an airline that is not among the results
  const other = AIR_HI.find(([said, is]) => said.test(q) && !airlines.some((a) => is.test(a)));
  if (other && !want.airlines.length) return { ...none, text: t(`${named(other[0].exec(q)![0])} has no flight in these results for ${route}. The airlines here: ${airlines.join(', ')}.`, `${route} ke in results mein ${named(other[0].exec(q)![0])} ki flight nahi hai. Yahan yeh airlines hain: ${airlines.join(', ')}.`, `${route} के इन नतीजों में ${named(other[0].exec(q)![0])} की फ्लाइट नहीं है। यहाँ ये एयरलाइन हैं: ${airlines.join(', ')}।`) };
  // the flight we just talked about
  const sorting = CHEAP.test(q) || DEAR.test(q) || FAST.test(q) || EARLY.test(q) || LATE.test(q) || BEST.test(q);
  const was = flights.find((f) => f.key === last);
  if (was && !special && !sorting && !COUNT.test(q) && !AIRLINES.test(q) && !DAYS.test(q) && (LAST.test(q) || q.trim().split(/\s+/).length <= 5)) {
    const x = [...was.fares].sort((a, b) => a.total - b.total)[0], out: string[] = [];
    if (BAG.test(q) || CABIN.test(q)) out.push(bagLine(x));
    if (REFUND.test(q)) out.push(refundLine(x));
    if (CHANGE.test(q)) out.push(changeLine(x));
    if (SEATS.test(q)) out.push(x.seatsLeft > 0 ? t(`${x.seatsLeft} left at this fare.`, `Is fare pe ${x.seatsLeft} seats bachi hain.`, `इस किराए पर ${x.seatsLeft} सीटें बची हैं।`) : t('The airline does not say how many seats are left.', 'Airline ne bachi hui seats nahi batayi.', 'एयरलाइन ने बची हुई सीटें नहीं बताई हैं।'));
    if (!out.length || TIME.test(q) || LONG.test(q) || STOPS.test(q)) return { want, count: 1, flight: was, fare: x, text: describe(was, x) };
    return { want, count: 1, flight: was, fare: x, text: `${nameOf(was)}: ${out.join(' ')}` };
  }
  if (DAYS.test(q)) {
    const near = Object.entries(facts.days()).filter((e): e is [string, number] => e[1] != null).sort((a, b) => a[1] - b[1])[0];
    const now = Math.min(...flights.map((f) => Math.min(...f.fares.map((x) => x.total)))), cur = flights[0].fares[0].currency;
    if (!near && facts.waiting()) return { ...none, text: t('I am still checking the days around your date with the airlines. Please ask me again in about half a minute.', 'Main aas paas ke dino ke price abhi airlines se check kar rahi hoon. Aadhe minute baad phir poochiye.', 'मैं आसपास के दिनों की कीमत अभी एयरलाइनों से देख रही हूँ। आधे मिनट बाद फिर पूछिए।') };
    if (!near) return { ...none, text: t(`These fares are for ${day(trip.date)}. Change the date above to see other days.`, `Yeh fares ${day(trip.date)} ke hain. Doosre din ke liye upar date badal dijiye.`, `ये किराए ${day(trip.date)} के हैं। दूसरे दिन के लिए ऊपर तारीख बदलिए।`) };
    return { ...none, text: near[1] < now ? t(`Yes: ${day(near[0])} is cheaper, from ${cash(near[1], cur)}. On ${day(trip.date)} it starts at ${cash(now, cur)}. Change the date above to see it.`, `Haan, ${day(near[0])} ko sasta hai: ${cash(near[1], cur)} se. ${day(trip.date)} ko ${cash(now, cur)} se shuru hai. Upar date badal ke dekhiye.`, `हाँ, ${day(near[0])} को सस्ता है: ${cash(near[1], cur)} से। ${day(trip.date)} को ${cash(now, cur)} से शुरू है। ऊपर तारीख बदलकर देखिए।`)
      : t(`Your date is already the cheapest of the days around it: from ${cash(now, cur)} on ${day(trip.date)}.`, `Aas paas ke dino mein aapki date hi sabse sasti hai: ${day(trip.date)} ko ${cash(now, cur)} se.`, `आसपास के दिनों में आपकी तारीख ही सबसे सस्ती है: ${day(trip.date)} को ${cash(now, cur)} से।`) };
  }
  if (AIRLINES.test(q)) {
    const from = (a: string) => Math.min(...flights.filter((f) => f.airlines.includes(a)).map((f) => Math.min(...f.fares.map((x) => x.total)))), cur = flights[0].fares[0].currency;
    const list = airlines.map((a) => [a, from(a)] as const).sort((a, b) => a[1] - b[1]);
    const said = list.slice(0, 6).map(([a, n]) => `${a} ${t('from', 'se', 'से')} ${cash(n, cur)}`.replace(/^(.*) (se|से) (.*)$/, '$1 $3 $2')).join(', ');
    return { ...none, text: t(`${list.length} airline${list.length > 1 ? 's' : ''} on ${route}: ${said}.`, `${route} pe ${list.length} airline${list.length > 1 ? 's' : ''}: ${said}.`, `${route} पर ${list.length} एयरलाइन: ${said}।`) };
  }

  const ok = flights.filter((f) => faresOf(f, want).length && (want.stops === 'any' || f.legs.every((l) => l.stops <= Number(want.stops))) && (!want.dep.length || want.dep.includes(slotOf(f.legs[0].dep))) && (!want.airlines.length || f.airlines.some((a) => want.airlines.includes(a))) && (!max || cheapestOf(f) <= max));
  const w: string[] = [];
  if (want.stops !== 'any') w.push(want.stops === '0' ? t('non-stop', 'non-stop', 'नॉन-स्टॉप') : t('up to 1 stop', '1 stop tak', '1 स्टॉप तक'));
  want.dep.forEach((k) => w.push(({ early: t('before 6 AM', 'subah 6 se pehle', 'सुबह 6 से पहले'), morning: t('morning', 'subah', 'सुबह'), afternoon: t('afternoon', 'dopahar', 'दोपहर'), evening: t('evening', 'shaam', 'शाम') } as Record<string, string>)[k]));
  want.airlines.forEach((a) => w.push(a));
  if (want.bag) w.push(t('check-in bag', 'check-in bag', 'चेक-इन बैग'));
  if (want.refundable) w.push(t('refundable', 'refundable', 'रिफंडेबल'));
  if (max) w.push(t(`up to ${cash(max, flights[0].fares[0].currency)}`, `${cash(max, flights[0].fares[0].currency)} tak`, `${cash(max, flights[0].fares[0].currency)} तक`));
  const out: string[] = [];
  let f: TalkFlight, pool = ok;
  if (!ok.length) {
    pool = flights;
    out.push(t(`No flight on ${day(trip.date)} matches: ${w.join(', ')}. The cheapest is`, `${day(trip.date)} ko aisi flight nahi hai: ${w.join(', ')}. Sabse sasti hai`, `${day(trip.date)} को ऐसी फ्लाइट नहीं है: ${w.join(', ')}। सबसे सस्ती है`));
    f = [...flights].sort((a, b) => Math.min(...a.fares.map((x) => x.total)) - Math.min(...b.fares.map((x) => x.total)))[0];
  } else {
    if (COUNT.test(q) && !w.length) out.push(t(`There are ${flights.length} flights on ${day(trip.date)}.`, `${day(trip.date)} ko ${flights.length} flights hain.`, `${day(trip.date)} को ${flights.length} फ्लाइट हैं।`));
    else if (w.length) out.push(t(`${ok.length} of ${flights.length} flights${w.length ? ` match: ${w.join(', ')}` : ''}.`, `${flights.length} mein se ${ok.length} flights${w.length ? ` mein yeh hai: ${w.join(', ')}` : ''}.`, `${flights.length} में से ${ok.length} फ्लाइट${w.length ? ` में यह है: ${w.join(', ')}` : ''}।`));
    const by = (n: (x: TalkFlight) => number) => [...pool].sort((a, b) => n(a) - n(b) || cheapestOf(a) - cheapestOf(b))[0];
    const [pick, word] = DEAR.test(q) ? [by((x) => -cheapestOf(x)), t('The highest fare is', 'Sabse mehngi hai', 'सबसे महंगी है')]
      : FAST.test(q) ? [by(minutes), t('The fastest is', 'Sabse tez hai', 'सबसे तेज़ है')]
      : EARLY.test(q) ? [by((x) => Date.parse(x.legs[0].dep)), t('The first one is', 'Sabse pehli hai', 'सबसे पहली है')]
      : LATE.test(q) ? [by((x) => -Date.parse(x.legs[0].dep)), t('The last one is', 'Aakhri hai', 'आखिरी है')]
      : BEST.test(q) ? [(() => { const p = pool.map(cheapestOf), d = pool.map(minutes), p0 = Math.min(...p), d0 = Math.min(...d), ps = Math.max(...p) - p0 || 1, ds = Math.max(...d) - d0 || 1; return by((x) => (cheapestOf(x) - p0) / ps + 0.7 * ((minutes(x) - d0) / ds) + 0.05 * x.legs.reduce((n, l) => n + l.stops, 0)); })(), t('The best mix of price and time is', 'Price aur time dono mein sabse achhi hai', 'कीमत और समय दोनों में सबसे अच्छी है')]
      : [by(cheapestOf), t('The cheapest is', 'Sabse sasti hai', 'सबसे सस्ती है')];
    f = pick; out.push(word);
  }
  const x = (ok.length ? faresOf(f, want)[0] : null) || [...f.fares].sort((a, b) => a.total - b.total)[0];
  out[out.length - 1] += ` ${describe(f, x)}`;
  if (BAG.test(q) || CABIN.test(q) || !w.length) out.push(bagLine(x));
  if (REFUND.test(q)) out.push(refundLine(x));
  if (CHANGE.test(q)) out.push(changeLine(x));
  if (x.seatsLeft > 0 && x.seatsLeft < 6) out.push(t(`Only ${x.seatsLeft} left at this fare.`, `Is fare pe sirf ${x.seatsLeft} seats bachi hain.`, `इस किराए पर सिर्फ़ ${x.seatsLeft} सीटें बची हैं।`));
  if (DATED.test(q)) out.push(t(`These fares are for ${day(trip.date)}. For another day, change the date above.`, `Yeh fares ${day(trip.date)} ke hain. Doosre din ke liye upar date badal dijiye.`, `ये किराए ${day(trip.date)} के हैं। दूसरे दिन के लिए ऊपर तारीख बदलिए।`));
  return { text: out.join(' '), flight: f, fare: x, want, count: ok.length };
}

export interface FlightDoes { /** opens this flight's fares and scrolls to it */ open: (key: string) => void; /** puts these filters on the list */ filter: (w: FlightWant) => void }
export function flightPage(facts: FlightFacts, does: FlightDoes): TalkPage {
  const { trip, flights } = facts;
  let last = '';
  return {
    key: `flight:${trip.from}:${trip.to}:${trip.date}:${trip.ret}:${flights.length}`, kind: 'flight', name: `flights from ${trip.from} to ${trip.to}`, title: 'Ask about these flights',
    hint: 'Cheapest, fastest, non-stop, bags, refunds, other days. Ask in English, Hindi or Hinglish.',
    starters: ['Which is the cheapest?', 'Which is the fastest?', 'Any non-stop flight?', 'Is a check-in bag included?', 'Is it cheaper on another day?', 'Morning flights?'],
    record: `flights ${trip.from} to ${trip.to}, ${trip.date}${trip.ret ? ` back ${trip.ret}` : ''}, ${trip.adults} adults ${trip.children} children ${trip.infants} infants`,
    fits: (q) => (OWN.test(q) ? 'no' : flightAnswer(q, facts, last) ? 'yes' : 'no'),
    ask: async (q, _before, reply) => {
      const a = flightAnswer(q, facts, last), t = inWords(sayOf(q));
      if (!a) return reply({ team: true, text: t('I can answer about these flights: fares, times, stops, bags, refunds and other days. For anything else, our team will help.', 'Main in flights ke baare mein bata sakti hoon: fare, time, stops, bags, refund aur doosre din. Baaki ke liye hamari team madad karegi.', 'मैं इन फ्लाइटों के बारे में बता सकती हूँ: किराया, समय, स्टॉप, बैग, रिफंड और दूसरे दिन। बाकी के लिए हमारी टीम मदद करेगी।') });
      const f = a.flight, x = a.fare, w = a.want, set = w.stops !== 'any' || w.dep.length > 0 || w.airlines.length > 0 || w.maxPrice > 0 || w.refundable || w.bag;
      if (f) last = f.key;
      const list = set && a.count > 1 ? { label: `Show these ${a.count} flights`, run: () => does.filter(w) } : undefined;
      const now = !!list && SHOW.test(q);
      if (now) list!.run();
      reply({ text: a.text, team: a.team, went: now, go: now ? undefined : list, card: f && x ? {
        title: nameOf(f), price: cash(x.total, x.currency), per: trip.adults + trip.children + trip.infants > 1 ? 'for everyone' : 'total',
        lines: [...f.legs.map((l) => ({ text: `${clock(l.dep)} ${l.from} → ${clock(l.arr)} ${l.to} · ${l.stops ? `${l.stops} stop${l.stops > 1 ? 's' : ''}` : 'Non-stop'}` })), { text: x.refundable ? 'Refundable, a fee may apply' : 'Non-refundable', good: x.refundable, bad: !x.refundable }],
        act: { label: 'See fares', run: () => does.open(f.key) } } : undefined });
    }
  };
}
