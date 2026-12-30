/**
 * Support Hannah's understanding: which of her answers (public/hannah-ai/support.json) fits what the customer said.
 * No AI and no limits: it runs in the browser. When it is not sure it says so (options to choose from, or nothing),
 * so she never gives a wrong answer with a straight face.
 * Train her in scripts/hannah/support/answers.py.
 */
export interface SupportItem { id: string; answer: string; page: string | null; q: string[] }
export interface SupportData { groups: { title: string; items: SupportItem[] }[]; say: Record<string, string> }
export interface Understood { item: SupportItem | null; options: SupportItem[]; score: number; /** every word said is one her answers know */ whole: boolean }

const FILLER = new Set('a an the is are am was were be been i me my mine we our you your u it its this that these those to of for in on at by with and or so do does did can could would will shall should may please pls plz kindly hi hello hey dear sir madam mam hannah there here want need like know tell say about just very really some any get got have has had how what when which who why im ive id ill if then from as up out also too now still yet me who won write match hai ka ki ke ko kya mujhe mera meri'.split(' '));
/** one word for each idea, so "taxi" finds the cab answers */
const SAME: Record<string, string> = {};
for (const line of [
  'cab taxi car uber', 'booking reservation reserve booked book bookings', 'cancel cancellation cancelling cancelled canceling canceled cancle cancell cancelation', 'refund refunded refunds moneyback',
  'otp code verification', 'signin login logon signing', 'signup register registration enroll enrol', 'account profile', 'pay payment paid paying payments transaction', 'hotel stay stays resort homestay accommodation hotels', 'flight plane air flights airplane', 'holiday package vacation tour trip packages holidays',
  'price cost rate fare amount', 'change modify edit update reschedule alter', 'late delayed delay', 'driver chauffeur', 'pet dog cat puppy paws pets', 'coupon promo hello500 discount offer discounts offers', 'invoice bill receipt', 'human person agent executive representative', 'contact call phone reach', 'number no num', 'document documents papers paperwork docs',
  'baggage luggage bag bags suitcase', 'complaint complain grievance', 'money cash rupees rs', 'deducted debited charged', 'received receive arrived arrive come came coming', 'employee staff', 'business vendor agency b2b partner', 'website site page', 'kid kids child children baby', 'language languages', 'mobile cell'
]) { const w = line.split(' '); w.forEach((x) => { SAME[x] = w[0]; }); }

const stem = (w: string) => (w.length > 5 && w.endsWith('ing') ? w.slice(0, -3) : w.length > 4 && w.endsWith('ies') ? `${w.slice(0, -3)}y` : w.length > 4 && w.endsWith('ed') ? w.slice(0, -2) : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
/** something went wrong: such a question is not a "how do I" question */
const TROUBLE = new Set(['cannot', 'not', 'problem', 'error', 'fail', 'wrong', 'invalid', 'stuck', 'bad', 'refus', 'deni', 'missing', 'nobody', 'issue', 'unable']);
const SHORT: Record<string, string> = { cant: 'cannot', unable: 'cannot', failed: 'fail', failing: 'fail', failure: 'fail', missed: 'miss', saying: 'say', says: 'say', issue: 'problem', trouble: 'problem', why: 'why', dont: 'not', didnt: 'not', doesnt: 'not', isnt: 'not', wasnt: 'not', havent: 'not', hasnt: 'not', wont: 'not', arent: 'not', nt: 'not', never: 'not', nobody: 'nobody', msg: 'message', acc: 'account', pwd: 'password', pass: 'password', tkt: 'ticket', amt: 'amount' };
const raw = (s: string) => s.toLowerCase().replace(/[’‘']/g, '').replace(/\b(sign|log)\s*(in|up)\b/g, (_, _a, b) => (b === 'up' ? ' signup ' : ' signin ')).replace(/\be[\s-]?mail/g, 'email').replace(/\bcheck[\s-]?(in|out)\b/g, 'check$1').replace(/web[\s-]?site/g, 'website').replace(/\b(not able|no able|unable) to\b/g, 'cannot').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
const same = (w: string) => { const x = SHORT[w] || w; return SAME[x] || SAME[stem(x)] || SHORT[stem(x)] || stem(x); };

/** typing slips: one letter wrong, missing, extra or swapped (two in long words) */
function near(a: string, b: string): boolean {
  const max = a.length >= 8 ? 2 : 1;
  if (a.length < 4 || Math.abs(a.length - b.length) > max || (a[0] !== b[0] && a[1] !== b[1])) return false;
  let p: number[] = [], c = Array.from({ length: b.length + 1 }, (_, i) => i), pp: number[] = [];
  for (let i = 1; i <= a.length; i++) {
    pp = p; p = c; c = [i];
    for (let j = 1; j <= b.length; j++) {
      c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], pp[j - 2] + 1);
    }
  }
  return c[b.length] <= max;
}

/** general knowledge, not support: never answered with a support clip */
const ELSEWHERE = /\b(prime minister|president|chief minister|capital of|cricket|football|ipl|movie|song|joke|recipe|homework|stock market|bitcoin)\b/i;

export function supportBrain(data: SupportData) {
  const items = data.groups.flatMap((g) => g.items);
  const known = new Set<string>();
  const ways = items.flatMap((item) => item.q.map((q) => { const all = raw(q); all.forEach((w) => known.add(w)); const w = [...new Set(all.filter((x) => !FILLER.has(x)).map(same))]; return { item, w: w.length ? w : all.map(same), text: all.map(same).join(' ') }; }));
  Object.keys(SAME).forEach((w) => known.add(w)); Object.keys(SHORT).forEach((w) => known.add(w));
  const vocabulary = [...known].filter((w) => w.length >= 4);
  // a word found under few answers says more than one found everywhere
  const under = new Map<string, Set<string>>();
  ways.forEach(({ item, w }) => w.forEach((x) => (under.get(x) || under.set(x, new Set()).get(x)!).add(item.id)));
  const weight = (w: string) => { const n = under.get(w)?.size; return n ? Math.log(1 + items.length / n) : 1.6; };
  const fix = (w: string) => (known.has(w) || FILLER.has(w) || known.has(stem(w)) || w.length < 4 ? w : vocabulary.find((v) => near(w, v)) || w);

  return {
    items,
    byId: (id: string) => items.find((x) => x.id === id) || null,
    understand(said: string): Understood {
      // Hindi, Arabic, Chinese …: she reads only the few Latin words in it ("OTP"), which is not enough to be sure
      if ((said.match(/[^\u0000-\u024f\u2000-\u206f]/g) || []).length > 2) return { item: null, options: [], score: 0, whole: false };
      if (ELSEWHERE.test(said)) return { item: null, options: [], score: 0, whole: false };
      const all = raw(said).map(fix);
      let asked = [...new Set(all.filter((w) => !FILLER.has(w)).map(same))];
      if (!asked.length) asked = [...new Set(all.map(same))];
      const text = ` ${all.map(same).join(' ')} `;
      const total = asked.reduce((n, w) => n + weight(w), 0) || 1;
      const trouble = asked.some((w) => TROUBLE.has(w));
      const best = new Map<string, number>();
      for (const way of ways) {
        const hit = way.w.filter((w) => asked.includes(w));
        if (!hit.length) continue;
        const got = hit.reduce((n, w) => n + weight(w), 0), need = way.w.reduce((n, w) => n + weight(w), 0);
        // how much of her question was said, and how much of what was said it explains
        let s = (got / need) * 0.5 + (got / total) * 0.5;
        if (trouble !== way.w.some((w) => TROUBLE.has(w))) s -= 0.12;
        if (got / total < 0.46) s = Math.min(s, 0.5);
        if (way.w.length > 1 && text.includes(` ${way.text} `)) s += 0.12;
        if (s > (best.get(way.item.id) || 0)) best.set(way.item.id, s);
      }
      const ranked = [...best].sort((a, b) => b[1] - a[1]);
      const top = ranked[0]?.[1] || 0, next = ranked[1]?.[1] || 0;
      const options = ranked.filter(([, s]) => s >= 0.38 && s >= top - 0.25).slice(0, 3).map(([id]) => items.find((x) => x.id === id)!);
      const sure = top >= 0.72 || (top >= 0.52 && top - next >= 0.07);
      return { item: sure ? options[0] : null, options, score: top, whole: asked.every((w) => under.has(w)) };
    }
  };
}
