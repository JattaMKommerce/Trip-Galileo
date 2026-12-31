/**
 * Questions about one tour, activity or cruise: everything is read from what Viator gave for it (services/activities.ts).
 * The price is "from" until the traveller has checked a date; then it is that day's live price. Nothing is guessed.
 */
import type { Tour, TourCheck } from './activities';
import { sayOf } from './hotelPrices';
import { OWN, SHOW, inWords, type TalkPage } from './pageTalk';

export interface TourFacts { tour: Tour; cruise: boolean; guide: boolean; check: () => TourCheck | null; money: (n: number) => string; time: (t: string) => string }
export type TourPart = 'top' | 'included' | 'plan' | 'meeting' | 'cancel' | 'info' | 'reviews' | 'book';
const LABEL: Record<TourPart, string> = { top: 'See the overview', included: "See what's included", plan: 'See the full plan', meeting: 'See meeting and pickup', cancel: 'See the cancellation policy', info: 'See good to know', reviews: 'See reviews', book: 'Choose a date' };
const RE = {
  price: /\b(price|cost|how much|fare|rate|charges?|kitn[aei]|kiraya|paise|cheap\w*|discount)\b|कीमत|क़ीमत|कितने|कितना|दाम|किराया|पैसे/i,
  avail: /\b(availab\w*|free (on|tomorrow)|slots?|seats?|when can|which (days?|dates?)|tomorrow|today|kal|milega|khali)\b|उपलब्ध|मिलेगा|कल|खाली/i,
  time: /\b(what time|start(s|ing)? (time|at)|timings?|departure time|when does it|kitne baje|kab (shuru|start|nikal)\w*)\b|कितने बजे|कब शुरू|समय/i,
  long: /\b(how long|duration|hours|kitn[ae] (time|der|ghante))\b|कितनी देर|कितने घंटे|कितना समय/i,
  cancel: /\b(cancel\w*|refund\w*)\b|कैंसल|कैंसिल|रद्द|रिफंड|रिफ़ंड/i,
  meet: /\b(meet\w*|pick.?up|where (does|do|is|it|we).*(start|begin|meet|depart|leave|from)|starting point|departure point|location|address|hotel pick|drop.?off|kahan|kaha)\b|कहाँ|कहां|पिकअप/i,
  lang: /\b(languages?|hindi|english|guide speaks?|bhasha|audio guide)\b|भाषा|हिंदी|अंग्रेज़ी/i,
  group: /\b(group size|how many people|max(imum)?( people| size)?|small group|private|kitne log)\b|कितने लोग|प्राइवेट/i,
  kids: /\b(kids?|child(ren)?|bab(y|ies)|infants?|toddlers?|age|ages|years? old|senior\w*|bachch?\w*|bacch?\w*)\b|बच्च|उम्र|बुज़ुर्ग|बुजुर्ग/i,
  review: /\b(reviews?|ratings?|rated|good|worth|kais[aie]|guests? say|people say)\b|रिव्यू|कैसा|कैसी/i,
  plan: /\b(itinerary|plan|route|stops?|see|visit|expect|cover(s|ed)?|places|kya (dekh\w*|hoga)|schedule)\b|क्या देख|कार्यक्रम|जगह/i,
  inc: /\b(includ\w*|exclud\w*|provided|get|offered|shamil|milta|milega|with it)\b|शामिल|मिलता/i,
  who: /\b(who (runs|operates)|operator|company|provider)\b/i
};
const STOP = new Set('is are the a an it in on of to for and or any there do does we i you can with this that have has be will what which how when where who kya hai hain ka ki ke mein me se koi tour cruise trip activity included include allowed available provided get need bring much many please tell about'.split(' '));
const SAME: Record<string, string[]> = { lunch: ['lunch', 'meal'], dinner: ['dinner', 'meal', 'buffet'], food: ['food', 'meal', 'lunch', 'dinner', 'snack', 'buffet'], khana: ['food', 'meal', 'lunch', 'dinner'], drinks: ['drink', 'beverage', 'wine', 'beer', 'champagne'], drink: ['drink', 'beverage', 'wine', 'beer'], alcohol: ['alcohol', 'wine', 'beer', 'champagne'], tickets: ['ticket', 'admission', 'entry', 'entrance'], ticket: ['ticket', 'admission', 'entry', 'entrance'], entry: ['entry', 'entrance', 'admission'], toilet: ['toilet', 'restroom', 'bathroom'], toilets: ['toilet', 'restroom', 'bathroom'], wheelchair: ['wheelchair'], pets: ['pet', 'animal'], dog: ['pet', 'dog', 'animal'], pregnant: ['pregnan'], wear: ['wear', 'dress', 'clothes', 'shoes'], tip: ['gratuit', 'tip'], tips: ['gratuit', 'tip'], water: ['water'], transport: ['transport', 'vehicle', 'transfer'], transfer: ['transfer', 'transport', 'pickup'] };
const stem = (w: string) => w.replace(/(ies)$/, 'y').replace(/(\w{3})s$/, '$1'); // no look-behind here: iPhones before iOS 16.4 cannot read it
const cut = (s: string, n = 260) => (s.length > n ? `${s.slice(0, n).replace(/\s+\S*$/, '')}…` : s);
const dot = (x: string) => { const s = x.replace(/\s+/g, ' ').trim(); return /[.!?।…]$/.test(s) ? s : `${s}.`; };

/** the tour's own lines about a word in the question: "is lunch included", "wheelchair" */
function findLines(q: string, t: Tour) {
  const words = [...new Set((q.toLowerCase().match(/[a-z]{3,}/g) || []).filter((w) => !STOP.has(w)).flatMap((w) => SAME[w] || [stem(w)]))].filter((w) => w.length >= 3);
  const hit = (s: string) => words.some((w) => new RegExp(`\\b${w}`, 'i').test(s));
  return words.length ? { yes: t.included.filter(hit), no: t.excluded.filter(hit), info: t.info.filter(hit), said: t.description.replace(/([.!?])\s+/g, '$1\n').split(/\n+/).map((x) => x.trim()).filter((s) => s.length > 14 && hit(s)) } : { yes: [], no: [], info: [], said: [] };
}

export function tourAnswer(q: string, f: TourFacts): { text: string; part?: TourPart } | null {
  const { tour } = f, t = inWords(sayOf(q)), c = f.check(), free = c?.options.filter((o) => o.available) || [], lines = findLines(q, tour);
  const guide = f.guide ? t(' This is a guide price: our team confirms it before you pay.', ' Yeh guide price hai: payment se pehle hamari team confirm karegi.', ' यह अनुमानित कीमत है: भुगतान से पहले हमारी टीम पुष्टि करेगी।') : '';
  const price = () => (free.length ? t(`For ${c!.people} ${c!.people === 1 ? 'traveller' : 'travellers'} on ${c!.date}, it starts at ${f.money(Math.min(...free.map((o) => o.total)))} in total.`, `${c!.date} ko ${c!.people} logon ka total ${f.money(Math.min(...free.map((o) => o.total)))} se shuru hai.`, `${c!.date} को ${c!.people} लोगों का कुल ${f.money(Math.min(...free.map((o) => o.total)))} से शुरू है।`)
    : tour.from > 0 ? t(`It starts from ${f.money(tour.from)}. Choose your date to see the exact price.`, `Yeh ${f.money(tour.from)} se shuru hota hai. Exact price ke liye date chuniye.`, `यह ${f.money(tour.from)} से शुरू होता है। सही कीमत के लिए तारीख चुनिए।`)
      : t('Choose your date and group to see the price.', 'Price ke liye apni date aur group chuniye.', 'कीमत के लिए तारीख और लोगों की संख्या चुनिए।')) + guide;
  if (SHOW.test(q)) { const p: TourPart | null = RE.review.test(q) ? 'reviews' : RE.plan.test(q) ? 'plan' : RE.meet.test(q) ? 'meeting' : null; if (p) return { text: t('Here it is.', 'Yeh dekhiye.', 'यह देखिए।'), part: p }; }
  if (RE.cancel.test(q)) return tour.cancellation ? { text: `${tour.freeCancellation ? t('It has free cancellation. ', 'Isme free cancellation hai. ', 'इसमें मुफ़्त कैंसिलेशन है। ') : ''}${cut(dot(tour.cancellation), 420)}`, part: 'cancel' } : null;
  if (RE.kids.test(q)) {
    const b = tour.bands.map((x) => `${x.band.charAt(0)}${x.band.slice(1).toLowerCase()} ${x.from}${x.to > 98 ? '+' : `–${x.to}`}`).join(', ');
    return b || lines.info.length ? { text: [b && t(`Ages accepted: ${b}.`, `Umar: ${b}.`, `उम्र: ${b}।`), tour.needsAdult ? t('An adult must come along.', 'Saath mein ek adult hona zaroori hai.', 'साथ में एक वयस्क होना ज़रूरी है।') : '', ...lines.info.slice(0, 2).map(dot)].filter(Boolean).join(' '), part: 'info' } : null;
  }
  if (RE.price.test(q) && !lines.yes.length && !lines.no.length) return { text: price(), part: 'book' };
  if (RE.long.test(q)) return tour.duration ? { text: t(`It takes ${tour.duration}.`, `Isme ${tour.duration} lagte hain.`, `इसमें ${tour.duration} लगते हैं।`), part: 'top' } : null;
  if (RE.time.test(q)) return free.some((o) => o.time) ? { text: t(`On ${c!.date} it starts at ${[...new Set(free.map((o) => f.time(o.time)).filter(Boolean))].slice(0, 8).join(', ')}.`, `${c!.date} ko yeh ${[...new Set(free.map((o) => f.time(o.time)).filter(Boolean))].slice(0, 8).join(', ')} pe shuru hota hai.`, `${c!.date} को यह ${[...new Set(free.map((o) => f.time(o.time)).filter(Boolean))].slice(0, 8).join(', ')} पर शुरू होता है।`), part: 'book' }
    : { text: t('Start times depend on the day. Choose your date and tap Check availability to see them.', 'Time din ke hisaab se hota hai. Date chun ke Check availability dabaiye.', 'समय दिन के अनुसार होता है। तारीख चुनकर Check availability दबाइए।'), part: 'book' };
  if (RE.lang.test(q)) return tour.languages.length ? { text: (/\bhindi\b|हिंदी/i.test(q) && !tour.languages.some((x) => /hindi/i.test(x)) ? t('Hindi is not listed. ', 'Hindi list mein nahi hai. ', 'हिंदी सूची में नहीं है। ') : '') + t(`Languages: ${tour.languages.join(', ')}.`, `Bhasha: ${tour.languages.join(', ')}.`, `भाषाएँ: ${tour.languages.join(', ')}।`), part: 'top' } : null;
  if (RE.group.test(q)) return tour.privateTour || tour.maxGroup > 0 ? { text: tour.privateTour ? t('It is a private tour: only your group.', 'Yeh private tour hai: sirf aapka group.', 'यह प्राइवेट टूर है: सिर्फ़ आपका समूह।') : t(`It is a shared group of up to ${tour.maxGroup} people.`, `Yeh shared group hai, zyada se zyada ${tour.maxGroup} log.`, `यह साझा समूह है, अधिकतम ${tour.maxGroup} लोग।`), part: 'top' } : null;
  if (RE.meet.test(q) && (tour.meeting.start.length || tour.meeting.pickup || tour.meeting.pickupNote)) return { text: cut([tour.meeting.pickup && dot(tour.meeting.pickup), tour.meeting.pickupNote && dot(tour.meeting.pickupNote), tour.meeting.start.length ? dot(`${t('Start', 'Shuru', 'शुरू')}: ${tour.meeting.start.slice(0, 2).join(' · ')}`) : '', tour.meeting.end.length && tour.meeting.end[0] !== tour.meeting.start[0] ? dot(`${t('End', 'Khatam', 'समाप्ति')}: ${tour.meeting.end[0]}`) : ''].filter(Boolean).join(' '), 420), part: 'meeting' };
  // a thing by name: lunch, tickets, wheelchair
  if (lines.no.length && !lines.yes.length) return { text: t(`Not included: ${lines.no.slice(0, 3).join('; ')}.`, `Shamil nahi hai: ${lines.no.slice(0, 3).join('; ')}.`, `शामिल नहीं है: ${lines.no.slice(0, 3).join('; ')}।`), part: 'included' };
  if (lines.yes.length) return { text: t(`Included: ${lines.yes.slice(0, 3).join('; ')}.`, `Shamil hai: ${lines.yes.slice(0, 3).join('; ')}.`, `शामिल है: ${lines.yes.slice(0, 3).join('; ')}।`) + (lines.no.length ? t(` Not included: ${lines.no.slice(0, 2).join('; ')}.`, ` Shamil nahi: ${lines.no.slice(0, 2).join('; ')}.`, ` शामिल नहीं: ${lines.no.slice(0, 2).join('; ')}।`) : ''), part: 'included' };
  if (lines.info.length) return { text: lines.info.slice(0, 2).map(dot).join(' '), part: 'info' };
  if (RE.review.test(q)) return tour.reviewCount > 0 ? { text: t(`Travellers rate it ${tour.rating.toFixed(1)} out of 5 from ${tour.reviewCount.toLocaleString('en-IN')} reviews.`, `Travellers ne ise 5 mein se ${tour.rating.toFixed(1)} diya hai, ${tour.reviewCount.toLocaleString('en-IN')} reviews se.`, `यात्रियों ने इसे 5 में से ${tour.rating.toFixed(1)} दिया है, ${tour.reviewCount.toLocaleString('en-IN')} रिव्यू से।`) + (tour.reviews[0]?.text ? ` “${cut(tour.reviews[0].text, 150)}”` : ''), part: 'reviews' } : null;
  if (RE.inc.test(q) && /\b(what|kya|everything|all)\b|क्या/i.test(q) && tour.included.length) return { text: t(`Included: ${tour.included.slice(0, 5).join('; ')}.`, `Shamil hai: ${tour.included.slice(0, 5).join('; ')}.`, `शामिल है: ${tour.included.slice(0, 5).join('; ')}।`) + (tour.excluded.length ? t(` Not included: ${tour.excluded.slice(0, 4).join('; ')}.`, ` Shamil nahi: ${tour.excluded.slice(0, 4).join('; ')}.`, ` शामिल नहीं: ${tour.excluded.slice(0, 4).join('; ')}।`) : ''), part: 'included' };
  if (RE.avail.test(q)) return { text: free.length ? price() : t('Choose your date and tap Check availability to see the free times and the price.', 'Date chun ke Check availability dabaiye, khali time aur price dikh jayega.', 'तारीख चुनकर Check availability दबाइए, खाली समय और कीमत दिख जाएगी।'), part: 'book' };
  if (RE.who.test(q) && tour.operator) return { text: t(`It is run by ${tour.operator}.`, `Ise ${tour.operator} chalata hai.`, `इसे ${tour.operator} चलाता है।`) };
  if (RE.plan.test(q) && (tour.itinerary.stops.length || tour.itinerary.days.length || tour.itinerary.text)) {
    const places = [...tour.itinerary.stops, ...tour.itinerary.days.flatMap((d) => d.stops)].map((s) => s.place.replace(/\s*\(.*$/, '')).filter(Boolean);
    return { text: places.length ? t(`You will see: ${places.slice(0, 6).join(', ')}${places.length > 6 ? ` and ${places.length - 6} more` : ''}.`, `Aap dekhenge: ${places.slice(0, 6).join(', ')}${places.length > 6 ? ` aur ${places.length - 6} aur` : ''}.`, `आप देखेंगे: ${places.slice(0, 6).join(', ')}${places.length > 6 ? ` और ${places.length - 6} और` : ''}।`) : cut(tour.itinerary.text), part: 'plan' };
  }
  if (lines.said.length) return { text: cut(lines.said.slice(0, 2).map(dot).join(' ')), part: 'top' };
  return null;
}

export function tourPage(f: TourFacts, go: (p: TourPart) => boolean): TalkPage {
  const { tour } = f, what = f.cruise ? 'cruise' : 'activity';
  return {
    key: `tour:${tour.code}`, kind: 'tour', name: tour.title, title: `Ask about this ${what}`, hint: "Price, what's included, meeting point, cancellation, children. Ask in English, Hindi or Hinglish.",
    starters: ['How much does it cost?', "What's included?", 'Where does it start?', 'Can I cancel for free?', 'Can children come?', 'What will we see?'],
    record: `${what} ${tour.title} (Viator ${tour.code})`,
    fits: (q) => (OWN.test(q) ? 'no' : tourAnswer(q, f) ? 'yes' : 'maybe'),
    ask: async (q, _before, reply) => {
      const a = tourAnswer(q, f), t = inWords(sayOf(q));
      if (!a) return reply({ team: true, text: t('The operator has not given this information. Our team can find out for you.', 'Operator ne yeh jaankari nahi di hai. Hamari team aapke liye pata kar sakti hai.', 'संचालक ने यह जानकारी नहीं दी है। हमारी टीम आपके लिए पता कर सकती है।') });
      const p = a.part, now = !!p && SHOW.test(q) && go(p);
      reply({ text: a.text, went: now || undefined, go: p ? { label: LABEL[p], run: () => { go(p); }, auto: true } : undefined });
    }
  };
}
