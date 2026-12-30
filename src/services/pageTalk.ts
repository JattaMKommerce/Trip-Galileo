/**
 * What the page's assistant talks about: the hotel, the flights or the tour that is open now. The page registers it; the
 * box on the page (components/common/PageAssistant.tsx) and Hannah's support call (components/support/SupportCall.tsx)
 * both ask it. Answers come only from what the page's own API returned (hotelTalk, flightTalk, tourTalk), never guessed.
 */
import { useEffect, useSyncExternalStore } from 'react';
import type { Say } from './hotelPrices';

export interface TalkButton { label: string; run: () => void; /** the page may move there by itself while Hannah talks */ auto?: boolean; /** false = no longer possible (the offer is gone) */ alive?: () => boolean }
export interface TalkCard { title: string; lines: { text: string; good?: boolean; bad?: boolean }[]; price: string; per: string; act?: TalkButton }
export interface TalkReply { text: string; card?: TalkCard; go?: TalkButton; /** not known here: our team can ask */ team?: boolean; /** the page has moved there already */ went?: boolean }
export interface TalkPage {
  key: string; kind: 'hotel' | 'flight' | 'tour';
  /** "Park Inn Goa", "flights from BLR to DEL" */ name: string;
  title: string; hint: string; starters: string[];
  /** for our team, when the question becomes a request */ record: string;
  /** 'yes' = about this page, 'maybe' = it could be, 'no' = support's own subject */
  fits: (q: string) => 'yes' | 'maybe' | 'no';
  /** one or two replies; before = the question asked before it */
  ask: (q: string, before: string, reply: (r: TalkReply) => void, busy: () => void) => Promise<void>;
}
export const inWords = (l: Say) => (en: string, hin: string, hi: string) => (l === 'hi' ? hi : l === 'hin' ? hin : en);
export const SHOW = /\b(show|scroll|open|go to|take me|dikha\w*|le chalo|kholo)\b|दिखा|खोल|स्क्रॉल/i;
/** the caller's own booking, money or account: never a question about the page */
export const OWN = /\b(my|mera|meri|mere)\s+(\w+\s+){0,2}(bookings?|reservations?|trips?|flights?|tickets?|refund|money|payments?|account|profile|name|number|email|voucher|paise|paisa)\b|\b(bookings?|reservations?|otp|pnr|log ?in|sign ?(in|up|out)|password|account|invoice|receipt|paid|payments?|paying|upi|emi|human|agent|complaint|tripgalileo|visas?|passport|packages?|website|lexi|currency)\b|\bhow (do|can|to|should)\b.*\b(book|pay|cancel|reserve)\b/i;

let here: TalkPage | null = null;
const watchers = new Set<() => void>();
const put = (p: TalkPage | null) => { here = p; watchers.forEach((f) => f()); };
export const useTalkHere = () => useSyncExternalStore((f) => { watchers.add(f); return () => { watchers.delete(f); }; }, () => here, () => null);
/** the page that calls this is what Hannah answers about, until it closes */
export function useTalkPage(p: TalkPage | null) {
  useEffect(() => { if (!p) return; put(p); return () => { if (here === p) put(null); }; }, [p]);
}
