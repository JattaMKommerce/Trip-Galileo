/**
 * What Lexi knows by heart: TripGalileo's own support answers, the same ones support Hannah gives on video
 * (public/hannah-ai/support.json, written in scripts/hannah/support/answers.py). They come at once and use no AI,
 * so they never run out. Anything she is not sure of goes on to the guide (api/guide.php).
 */
import { supportBrain, type SupportData } from './supportBrain';
import { localTrip } from './lexiTrips';
import { SUPPORT_EMAIL } from './supportEmail';
import { chosenLanguage } from '../utils/language';

export interface Known { answer: string; page: string | null; team: boolean }

let brain: Promise<ReturnType<typeof supportBrain> | null> | null = null;
const load = () => (brain ??= fetch(`/hannah-ai/support.json?d=${new Date().toISOString().slice(0, 10)}`).then((r) => { if (!r.ok) throw new Error('support.json'); return r.json() as Promise<SupportData>; })
  .then(supportBrain).catch(() => { brain = null; return null; }));

/** the guide does these with the visitor (opens the page, searches, starts the sign-up); words alone are second best */
const GUIDE_DOES = new Set(['signup', 'signin', 'book-holiday', 'book-hotel', 'book-flight', 'book-cab', 'cruise', 'activities', 'visa', 'group-tours', 'honeymoon', 'make-own', 'family-senior', 'best-time', 'customise']);
/** answers that promise to pass something on: the call-back form opens, and carries the conversation to the team */
const TO_TEAM = new Set(['human', 'complaint', 'no-reply', 'signin-trouble', 'booking-not-showing', 'invoice', 'flight-change', 'pay-link', 'charged-twice', 'site-problem', 'emergency-cancel']);
/** where Hannah's words are about the video call, Lexi has her own */
const OWN: Record<string, string> = {
  human: 'Of course. Leave your name and mobile number here and our team will call you back. You can also email us with your details at support.tripgalileo@gmail.com, or WhatsApp us on +91 88847 00008.',
  lexi: "I'm Lexi, TripGalileo's AI guide. Ask me anything here, by typing or with the microphone, or select any words on a page and tap Ask Lexi. For help face to face, start a video call with Hannah.",
  'no-reply': "I'm sorry you've been waiting. Leave your name and mobile number here, with your booking reference, and our team will get a reminder. You can also email us with your details at support.tripgalileo@gmail.com.",
  complaint: "I'm sorry we let you down. Tell me what happened, with your booking reference, then leave your name and mobile number so our team can reply to you personally. You can also email us with your details at support.tripgalileo@gmail.com."
};
/** asks what a word means: that is for the guide */
const MEANS = /\b(mean|means|meaning|define|definition)\b|^what('?s| is| are) (an? )?(travel )?(gst|refund|insurance|visa|voucher|invoice|passport|baggage|otp|coupon|emi)s?\W*$/i;
const MOVE = /^(please |can you |could you )?(open|show|take|go|bring|search|find me|book|plan)\b/i;

const pick = (a: string[]) => a[Math.floor(Math.random() * a.length)];
/** hello, thanks, bye and the like: a warm answer at once, a different one each time */
export function lexiGreets(text: string, fullName = ''): Known | null {
  if (chosenLanguage() !== 'en') return null;
  const t = text.toLowerCase().replace(/['’]/g, '').replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/ (lexi|dear|there|team|maam|sir)$/, '');
  const first = /^[\p{L}]{2,20}$/u.test(fullName.trim().split(/\s+/)[0] || '') ? ` ${fullName.trim().split(/\s+/)[0]}` : '';
  const h = new Date().getHours(), day = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  const is = (re: RegExp, a: string[]): Known | null => (re.test(t) ? { answer: pick(a), page: null, team: false } : null);
  return is(/^(h+i+|h+e+l+o+w*|h+e+y+|hii+ hello|hi hello|hello hi|namaste|namaskar|hola|yo)$/, [
      `Hello${first}! So happy to see you here 😊 Where are we travelling next?`, `Hi${first}! Welcome to TripGalileo 👋 How can I make your day easier?`, `Hey${first}! Lovely to meet you 😊 A trip, a booking or just a question? I'm all yours.`])
    || is(/^(very )?good (morning|afternoon|evening|day)$/, [`${day}${first}! 😊 I hope your day is going beautifully. How can I help you?`, `${day}${first}! Lovely to hear from you. What can I do for you today?`])
    || is(/^(hi |hello |hey )?(lexi )?(how are you|how are you doing|how r u|how are u|how do you do|whats up|wassup|how is it going|hows it going)( today)?$/, [`I'm doing great, thank you for asking! 😊 I hope you're having a lovely day${first}. What can I help you with?`, "I'm wonderful, and even better now that you're here! 😊 Shall we plan something nice?"])
    || is(/^(ok |okay )?(thanks?( you)?|thank u|thx|ty|many thanks)( so much| a lot| very much)?$/, [`You're most welcome${first}! 😊 I'm right here if you need anything else.`, "Happy to help! 😊 Is there anything else you'd like to know?", "Anytime! It was a pleasure 😊"])
    || is(/^(good ?)?(bye+|night|bye bye|see you|see you later|take care)$/, [`Goodbye${first}, and take care! 😊 Come back anytime, I'd love to help you plan your next trip.`, "Bye for now! Wishing you a wonderful day and happy travels ✈️"])
    || is(/^(you are|youre|ur|u are) (so |very |really )?(nice|great|good|sweet|kind|lovely|amazing|awesome|cute|the best|helpful|smart)$|^(nice to meet you|good job|well done|love you|i love you|awesome|great|wow|nice|perfect|super)$/, ["Aww, thank you, you just made my day! 😊 What else can I do for you?", "That's so kind of you! 😊 I'm always happy to help."])
    || is(/^(who are you|what are you|whats your name|what is your name|introduce yourself|are you (a |an )?(robot|bot|ai|human|real)( person)?)$/, ["I'm Lexi, TripGalileo's AI guide 😊 I can find trips and stays, explain anything on the site, and help with bookings, payments and refunds. What would you like to do?"]);
}

/**
 * The answer to a TripGalileo question, or null.
 * sure: only when every word fits one answer (the AI is there for the rest); otherwise her best good match.
 */
export async function lexiKnows(text: string, sure: boolean): Promise<Known | null> {
  if (chosenLanguage() !== 'en' || text.length > 220) return null;
  const b = await load();
  const u = b?.understand(text);
  if (!u?.item) return null;
  if (sure && (u.score < 0.72 || !u.whole || GUIDE_DOES.has(u.item.id) || MEANS.test(text) || MOVE.test(text.trim()) || localTrip(text))) return null;
  const team = TO_TEAM.has(u.item.id), words = OWN[u.item.id] || u.item.answer;
  return { answer: team && !words.includes(SUPPORT_EMAIL) ? `${words} You can also email us with your details at ${SUPPORT_EMAIL}.` : words, page: u.item.page, team };
}
