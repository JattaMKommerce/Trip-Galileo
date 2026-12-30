/**
 * The hotel assistant's prices. Every number comes from the live rates on the page (the guest's own dates and people);
 * no AI is asked, because Nuitee's assistant makes room prices up. Understands English, Hinglish and Hindi and answers
 * in the same one. The rest of a question (pool, parking, pets) is given back in `rest`, for Nuitee's assistant.
 */
export interface PriceOffer { offerId: string; name: string; board: string; sleeps: number; total: number; currency: string; payAtHotel: number; refundable: boolean; freeCancelUntil: string | null }
export interface PriceStay { checkIn: string; checkOut: string; nights: number; rooms: number; adults: number; children: number }
export interface PriceAnswer { text: string; offer: PriceOffer | null; rest: string }
export type Say = 'en' | 'hin' | 'hi';

const HINGLISH = /\b(kya|hai|hain|kitna|kitne|kitni|kaisa|kaise|kaun|kaunsa|konsa|kahan|kaha|mein|mai|ka|ki|ke|se|aur|yaha|yahan|wala|wali|sabse|sasta|saste|sasti|chahiye|milega|milta|milti|nahi|dikhao|batao|bata|hoga|karo|log|liye)\b/i;
export const sayOf = (q: string): Say => (/[\u0900-\u097f]/.test(q) ? 'hi' : (q.match(new RegExp(HINGLISH.source, 'gi')) || []).length >= (q.trim().split(/\s+/).length > 4 ? 2 : 1) ? 'hin' : 'en');

const PRICE = /\b(price|prices|pricing|cost|costs|rate|rates|tariff|how much|cheap\w*|lowest|budget|expensive|costly|kitna|kitne|kitni|paisa|paise|rupay\w*|rupees?|sasta|saste|sasti|mehn?ga|mehn?gi|kimat|keemat|daam|kiraya|under|below|less than|per night|discount|coupon|deals?)\b|₹|सस्त|कीमत|क़ीमत|किराय|दाम|कितने (का|की|के|में)|कितना (का|पैसा|लगेगा)|रुपय|रुपए|पैसे|महंग|प्राइस|रेट/i;
/** a price of something else, which the hotel's own information may answer */
const OTHER = /\b(park\w*|airport|taxi|cabs?|shuttle|transfer|pool|gym|spa|massage|beach|distance|far|door|dur|km|minutes?|walk\w*|extra bed|cot|crib|deposit|pets?|dogs?|cats?|laundry|wi-?fi|internet|lunch|dinner|buffet|restaurants?|food|menu|bar|alcohol|ratings?|reviews?|check.?in|check.?out|early|late|tax|taxes)\b|पार्किंग|एयरपोर्ट|हवाई|समुद्र|बीच|दूर|पूल|जिम|स्पा|खाना|पालतू|कुत्त|चेक/i;
const MEAL = /\b(breakfast|nashta|naashta|meal plans?|half board|full board|all.inclusive)\b|नाश्त|ब्रेकफास्ट/i;
const MEAL_ELSE = /\b(tim(e|es|ing|ings)|kab|menu|buffet|veg\w*|jain|serve\w*|open\w*|kitne baje)\b|कब|समय|बजे|शाकाहारी/i;
const CANCEL = /\b(cancel\w*|refund\w*)\b|कैंसल|कैंसिल|रद्द|रिफंड|रिफ़ंड/i;
const TOP = /\b(most expensive|costliest|best rooms?|luxur\w+|top rooms?|sabse (mehn?ga|mehn?gi|accha|acha|achha))\b|सबसे (महंग|अच्छ)/i;
const FREE = /\b(availab\w*|rooms? (left|free)|room (milega|khali)|khali)\b|कमरा (मिलेगा|खाली)/i;
const DATES = /\b(tomorrow|tonight|today|weekend|next (week|month|year)|other dates?|kal|parso|aaj|jan(uary)?|feb(ruary)?|march|april|june|july|aug(ust)?|sept?(ember)?|oct(ober)?|nov(ember)?|dec(ember)?|\d{1,2}(st|nd|rd|th))\b|कल|परसों|आज|तारीख/i;
const DISCOUNT = /\b(discount|coupon|deals?)\b|छूट|कूपन/i;
const KINDS: [string, RegExp][] = [['suite', /\bsuites?\b|सुइट/i], ['villa', /\bvillas?\b|विला/i], ['deluxe', /\bdeluxe\b|डीलक्स/i], ['premium', /\bpremium\b/i], ['executive', /\bexecutive\b/i], ['superior', /\bsuperior\b/i], ['studio', /\bstudio\b/i], ['twin', /\btwin\b/i], ['king', /\bking\b/i], ['balcony', /\bbalcony\b|बालकनी/i], ['sea view', /\b(sea|ocean) ?(view|facing)\b/i], ['garden view', /\bgarden ?view\b/i], ['pool view', /\bpool ?view\b/i]];
const IN_NAME: Record<string, RegExp> = { 'sea view': /\b(sea|ocean)\b/i, 'garden view': /garden/i, 'pool view': /pool/i };
const WITH_MEAL = /breakfast|half board|full board|all.inclusive/i;

/** "under 10k", "10,000 se kam", "10 hazaar tak": the most the guest wants to pay */
function budgetOf(q: string): number {
  const n = String.raw`(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k\b|hazaa?r|thousand|हज़ार|हजार|lakh|लाख)?`;
  const m = new RegExp(String.raw`\b(?:under|below|within|less than|max(?:imum)?|budget(?: is| of| hai)?|up ?to)\s*${n}`, 'i').exec(q) || new RegExp(String.raw`${n}\s*(?:rupay\w*|rupees?|रुपये|रुपए)?\s*(?:se kam|se niche|tak\b|ke andar|ke under|से कम|तक|के अंदर|के अन्दर|or less)`, 'i').exec(q);
  if (!m) return 0;
  const v = Number(m[1].replace(/,/g, '')) * (/lakh|लाख/i.test(m[2] || '') ? 100000 : m[2] ? 1000 : 1);
  return v >= 200 ? v : 0;
}

const money = (n: number, c: string) => { try { return new Intl.NumberFormat('en-IN', { style: 'currency', currency: c, maximumFractionDigits: c === 'INR' ? 0 : 2 }).format(n); } catch { return `${c} ${n.toFixed(2)}`; } };
const dayOf = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const people = (s: PriceStay) => s.adults + s.children;

/** null = nothing about prices in it */
export function priceAnswer(question: string, offers: PriceOffer[], stay: PriceStay): PriceAnswer | null {
  const parts = question.split(/[?？,;।]+|\band\b|\baur\b|\balso\b|और/i).map((x) => x.trim()).filter(Boolean);
  const kindOf = (x: string) => KINDS.find(([, re]) => re.test(x))?.[0] || '';
  const own = (x: string) => (!!kindOf(x) || !OTHER.test(x)) && (PRICE.test(x) || FREE.test(x) || CANCEL.test(x) || (MEAL.test(x) && !MEAL_ELSE.test(x)) || budgetOf(x) > 0);
  if (!parts.some(own)) return null;
  const mine = parts.filter((x) => own(x) || (!OTHER.test(x) && (!!kindOf(x) || TOP.test(x) || DATES.test(x) || x.split(/\s+/).length <= 2)) || (!!kindOf(x) && !!KINDS.find(([, re]) => re.test(x))));
  const rest = parts.filter((x) => !mine.includes(x)).join('? ');
  const q = mine.join(', '), L = sayOf(question), nights = Math.max(1, stay.nights);
  const t = (en: string, hin: string, hi: string) => (L === 'hi' ? hi : L === 'hin' ? hin : en);
  const dates = `${dayOf(stay.checkIn)} – ${dayOf(stay.checkOut)}`;
  if (!offers.length) return { rest, offer: null, text: t(`No room is free here for ${dates}. Try other dates above.`, `${dates} ke liye yahan koi room khali nahi hai. Upar dates badal ke dekhiye.`, `${dates} के लिए यहाँ कोई कमरा खाली नहीं है। ऊपर तारीख बदलकर देखिए।`) };

  const kind = kindOf(q), meal = MEAL.test(q) && !MEAL_ELSE.test(q), cancel = CANCEL.test(q), top = TOP.test(q), max = budgetOf(q), whole = /\btotal\b|कुल/i.test(q);
  const sorted = [...offers].sort((a, b) => a.total - b.total), per = (o: PriceOffer) => o.total / nights;
  const fits = sorted.filter((o) => (!kind || (IN_NAME[kind] || KINDS.find(([k]) => k === kind)![1]).test(o.name)) && (!meal || WITH_MEAL.test(o.board)) && (!cancel || o.refundable) && (!max || (whole ? o.total : per(o)) <= max));
  const pick = (top ? fits[fits.length - 1] : fits[0]) || null, shown = pick || sorted[0];
  const kindHi: Record<string, string> = { suite: 'सुइट', villa: 'विला', deluxe: 'डीलक्स कमरा', balcony: 'बालकनी वाला कमरा', 'sea view': 'सी व्यू कमरा' };
  const wants = (l: Say) => {
    const w: string[] = [];
    if (kind) w.push(l === 'hi' ? kindHi[kind] || kind : kind);
    if (meal) w.push(l === 'en' ? 'breakfast' : l === 'hin' ? 'breakfast' : 'नाश्ता');
    if (cancel) w.push(l === 'hi' ? 'फ्री कैंसिलेशन' : 'free cancellation');
    if (max) w.push(l === 'en' ? `under ${money(max, shown.currency)}${whole ? ' total' : ' a night'}` : l === 'hin' ? `${money(max, shown.currency)} ${whole ? 'total' : 'per night'} tak` : `${money(max, shown.currency)} ${whole ? 'कुल' : 'प्रति रात'} तक`);
    return w.join(l === 'hi' ? ', ' : ', ');
  };
  const w = wants(L), out: string[] = [];
  if (pick) {
    const n = fits.length;
    if (w) out.push(t(`Yes, ${n} of ${sorted.length} options for your dates ${n > 1 ? 'match' : 'matches'}: ${w}.`, `Haan, aapki dates ke ${sorted.length} mein se ${n} option${n > 1 ? 's' : ''} mein yeh hai: ${w}.`, `हाँ, आपकी तारीखों के ${sorted.length} में से ${n} विकल्पों में यह है: ${w}।`));
    out.push(top ? t('The highest-priced one is', 'Sabse mehnga wala hai', 'सबसे महंगा है') : t('The cheapest is', 'Sabse sasta hai', 'सबसे सस्ता है'));
  } else out.push(t(`No option for your dates matches: ${w}. The cheapest room is`, `Aapki dates mein aisa option nahi hai: ${w}. Sabse sasta room hai`, `आपकी तारीखों में ऐसा विकल्प नहीं है: ${w}। सबसे सस्ता कमरा है`));
  const o = shown, tax = o.payAtHotel > 0 ? t(`plus ${money(o.payAtHotel, o.currency)} local taxes paid at the hotel`, `aur ${money(o.payAtHotel, o.currency)} local tax hotel pe dena hoga`, `और ${money(o.payAtHotel, o.currency)} स्थानीय टैक्स होटल पर देना होगा`) : t('taxes included', 'tax included', 'टैक्स सहित');
  out[out.length - 1] += ` ${o.name} (${o.board || 'Room only'}): ${money(per(o), o.currency)} ${t('per night', 'per night', 'प्रति रात')}, ${t(`${money(o.total, o.currency)} total for ${nights} night${nights > 1 ? 's' : ''}`, `${nights} night${nights > 1 ? 's' : ''} ka total ${money(o.total, o.currency)}`, `${nights} रात का कुल ${money(o.total, o.currency)}`)}, ${tax}${L === 'hi' ? '।' : '.'}`;
  if (o.refundable) out.push(o.freeCancelUntil ? t(`You can cancel free until ${dayOf(o.freeCancelUntil)}.`, `${dayOf(o.freeCancelUntil)} tak free cancel kar sakte hain.`, `${dayOf(o.freeCancelUntil)} तक मुफ़्त कैंसिल कर सकते हैं।`) : t('It has free cancellation.', 'Isme free cancellation hai.', 'इसमें मुफ़्त कैंसिलेशन है।'));
  else out.push(t('It is non-refundable.', 'Yeh non-refundable hai.', 'यह नॉन-रिफंडेबल है।'));
  const asked = Number(/\b(\d{1,2})\s*(people|persons?|adults?|guests?|log|लोग)/i.exec(question)?.[1] || /(\d{1,2})\s*लोग/.exec(question)?.[1] || 0);
  if (DATES.test(q) || (asked > 0 && asked !== people(stay))) out.push(t(`These prices are for ${dates}, ${people(stay)} guest${people(stay) > 1 ? 's' : ''}. To see others, change your search.`, `Yeh price ${dates}, ${people(stay)} guest ke liye hai. Doosri date ya guests ke liye search badal dijiye.`, `ये कीमतें ${dates}, ${people(stay)} मेहमान के लिए हैं। दूसरी तारीख या मेहमानों के लिए खोज बदलिए।`));
  if (DISCOUNT.test(q)) out.push(t('This is the live price. If you have a coupon, enter it at checkout.', 'Yeh live price hai. Coupon ho toh checkout pe daal dijiye.', 'यह लाइव कीमत है। कूपन हो तो चेकआउट पर डालिए।'));
  return { text: out.join(' '), offer: o, rest };
}
