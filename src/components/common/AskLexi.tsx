import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useTester, ASK_LEXI_FOR_EVERYONE } from '../../services/tester';

/**
 * Ask Lexi: select text anywhere on the site and a small "Ask Lexi" button appears next to it. Tapping it
 * opens the usual Lexi chat (ContactDock) with what was selected and the text around it on the page (the card,
 * row or section it sits in), so Lexi explains it in this page's context or offers the right page to open.
 *
 * One listener for the whole site (mounted once in App). It works on all page text, also the text of a booking or
 * enquiry form; never on what is typed in a field, the sign-in window, editable text, Lexi's own chat or parts
 * marked data-no-ask (a guest's own details shown back to them). The browser's own selection, copy and context menu are untouched:
 * only the button itself keeps the selection from clearing when it is pressed.
 * What is sent: the selected words, the text around them with emails and long numbers (phones, cards) removed,
 * the page's heading and address. Never the value of any field, even where the page shows it again as text.
 */
export const ASK_LEXI_EVENT = 'tg:ask-lexi';
export interface AskLexiDetail { selection: string; context: string; heading: string; path: string }

/** where the button never shows: fields, the sign-in window, editable text, Lexi herself, anything marked data-no-ask */
const SKIP = 'input, textarea, select, option, [contenteditable]:not([contenteditable="false"]), .cdock, .ask-lexi, .signin-dialog, [data-no-ask]';
/** containers that hold one thing (a hotel card, a package, a row of facts): the context Lexi reads */
const UNIT = 'article, li, tr, figure, dl, [data-testid], .hc, .card, .hl-fblock, .booking-card, .faq-item, section';
const MAX_CONTEXT = 1600;

const tidy = (s: string) => s.replace(/\s+/g, ' ').trim();
/** private details never leave the page: emails and long digit runs (phones, card numbers, IDs) */
const redact = (s: string) => s
  .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email]')
  .replace(/(?:\+?\d[\s-]?){9,}/g, '[number]');
const meaningful = (s: string) => s.length >= 2 && /[\p{L}\p{N}]/u.test(s);
const elOf = (n: Node | null): Element | null => (!n ? null : n.nodeType === 1 ? (n as Element) : n.parentElement);
const skipped = (n: Node | null) => { const e = elOf(n); return !e || !!e.closest(SKIP); };

/** the selected words, without those in places we skip. A drag or a triple click often ends just inside the next
 *  element (a field, the chat): the words selected before it still count, so each piece of text is judged by itself. */
function wordsOf(s: Selection, range: Range): string {
  const root = range.commonAncestorContainer;
  if (root.nodeType === 3) return skipped(root) ? '' : tidy(range.toString());
  const kept: string[] = [];
  let all = true;
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (!range.intersectsNode(n)) { if (kept.length) break; continue; }
    const v = n.nodeValue || '';
    const part = v.slice(n === range.startContainer ? range.startOffset : 0, n === range.endContainer ? range.endOffset : v.length);
    if (!part.trim()) continue;
    if (skipped(n)) { all = false; continue; }
    if (n.parentElement?.getClientRects().length) kept.push(part);
  }
  return !kept.length ? '' : tidy(all ? s.toString() : kept.join(' '));
}

/** what was typed or marked private, to take out of the text around the selection */
function withoutPrivate(lines: string[], e: Element): string {
  const own = new Set<string>();
  e.querySelectorAll<HTMLElement>('select, textarea, [data-no-ask]').forEach((x) => (x.innerText || '').split(/\n+/).forEach((l) => own.add(tidy(l))));
  let text = lines.filter((l) => !own.has(l)).join(' | ');
  document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input:not([type=radio]):not([type=checkbox]):not([type=range]):not([type=hidden]), textarea').forEach((f) => {
    const v = tidy(f.value || '');
    if (v.length >= 3 && f.closest('form') && !f.closest('.ss, [role="search"]')) text = text.split(v).join('[typed by the customer]');
  });
  return text;
}
const coarse = () => typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;

/** the text around the selection: the smallest card or section that says enough, plus the page's headings */
function contextOf(range: Range): { context: string; heading: string } {
  const start = elOf(range.commonAncestorContainer);
  let best: Element | null = start;
  let wide: Element | null = null;   // the first bigger block, for a selection that sits alone (a heading, a label)
  for (let e: Element | null = start; e && e !== document.body && !e.matches('main, #root'); e = e.parentElement) {
    const len = ((e as HTMLElement).innerText || '').length;
    if (len > MAX_CONTEXT * 1.5) { wide = e; break; }
    best = e;
    if (len >= 140 && e.matches(UNIT)) break;
  }
  // one line of the card stays one piece ("Saver fare" | "₹5,412"), so a price is never read as part of the line before it
  const lines = (e: Element | null) => (e ? ((e as HTMLElement).innerText || '').split(/\n+/).map(tidy).filter(Boolean) : []);
  const textOf = (e: Element | null) => (e ? withoutPrivate(lines(e), e) : '');
  let text = textOf(best);
  if (!wide) wide = best?.closest('main') || document.querySelector('main');
  if (text.length < 140 && wide && wide !== best) {
    // too little around it: the start of the section it opens, from the selection on
    const all = textOf(wide);
    const at = Math.max(0, all.indexOf(tidy(range.toString())));
    text = all.slice(Math.max(0, at - 200), at - 200 + MAX_CONTEXT);
  }
  const near = best?.closest('section, article, aside')?.querySelector('h1, h2, h3')?.textContent || '';
  const top = document.querySelector('main h1, h1')?.textContent || '';
  const heading = [...new Set([tidy(top), tidy(near)].filter(Boolean))].join(' · ').slice(0, 200);
  return { context: redact(text).slice(0, MAX_CONTEXT), heading: redact(heading) };
}

type Spot = { x: number; y: number; below: boolean };

export const AskLexi: React.FC = () => {
  const tester = useTester();
  const on = ASK_LEXI_FOR_EVERYONE || tester === true || import.meta.env.DEV;
  const [spot, setSpot] = useState<Spot | null>(null);
  const picked = useRef<{ text: string; range: Range } | null>(null);
  const down = useRef(false);
  const frame = useRef(0);

  const hide = useCallback(() => { picked.current = null; setSpot(null); }, []);

  const place = useCallback(() => {
    const s = window.getSelection();
    if (!s || s.isCollapsed || !s.rangeCount) return hide();
    const range = s.getRangeAt(0);
    const text = wordsOf(s, range);
    if (!meaningful(text)) return hide();
    const rects = range.getClientRects();
    const box = range.getBoundingClientRect();
    if (!rects.length || (!box.width && !box.height)) return hide();
    // beside the end of the selection on a computer; under it on a phone (the phone's own menu sits above)
    const last = rects[rects.length - 1];
    const touch = coarse();
    const vw = window.innerWidth, vh = window.innerHeight;
    let below = touch;
    let y = touch ? box.bottom + 14 : box.top - 58;
    if (!touch && y < 76) { below = true; y = box.bottom + 10; }
    if (y > vh - 66) { below = false; y = Math.max(76, box.top - 62); }
    const x = Math.min(Math.max(touch ? box.left + box.width / 2 : last.right, 84), vw - 84);
    picked.current = { text, range: range.cloneRange() };
    // scrolled out of view: no button for now, it comes back when the selection is on screen again
    if (box.bottom < 0 || box.top > vh) return setSpot(null);
    setSpot({ x, y, below });
  }, [hide]);

  const later = useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => { if (!down.current) place(); });
  }, [place]);

  useEffect(() => {
    if (!on) return undefined;
    const sel = () => later();
    const press = (e: PointerEvent) => { if (!(e.target as Element)?.closest?.('.ask-lexi')) down.current = true; };
    const lift = () => { down.current = false; window.setTimeout(later, 10); };
    const move = () => { const s = window.getSelection(); if (picked.current || (s && !s.isCollapsed)) later(); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') hide(); else if (e.shiftKey || e.key === 'Shift') later(); };
    document.addEventListener('selectionchange', sel);
    document.addEventListener('pointerdown', press, true);
    document.addEventListener('pointerup', lift, true);
    // a press that ends without a "pointerup": a phone's long press or scroll, a dragged link or picture
    document.addEventListener('pointercancel', lift, true);
    document.addEventListener('dragend', lift, true);
    document.addEventListener('keyup', key);
    window.addEventListener('scroll', move, { passive: true, capture: true });
    window.addEventListener('resize', move);
    return () => {
      cancelAnimationFrame(frame.current);
      document.removeEventListener('selectionchange', sel);
      document.removeEventListener('pointerdown', press, true);
      document.removeEventListener('pointerup', lift, true);
      document.removeEventListener('pointercancel', lift, true);
      document.removeEventListener('dragend', lift, true);
      document.removeEventListener('keyup', key);
      window.removeEventListener('scroll', move, { capture: true } as EventListenerOptions);
      window.removeEventListener('resize', move);
    };
  }, [on, later, hide]);

  // a new page: nothing selected any more
  useEffect(() => {
    const away = () => hide();
    window.addEventListener('popstate', away);
    return () => window.removeEventListener('popstate', away);
  }, [hide]);

  if (!on || !spot) return null;
  const go = () => {
    const p = picked.current;
    if (!p) return;
    const { context, heading } = contextOf(p.range);
    const detail: AskLexiDetail = { selection: redact(p.text).slice(0, 500), context, heading, path: window.location.pathname + window.location.search };
    hide();
    window.getSelection()?.removeAllRanges();
    window.dispatchEvent(new CustomEvent<AskLexiDetail>(ASK_LEXI_EVENT, { detail }));
  };
  return (
    <button
      type="button"
      className={`ask-lexi${spot.below ? ' is-below' : ''}`}
      style={{ left: spot.x, top: spot.y }}
      // keep the selection while the button is pressed
      onPointerDown={(e) => e.preventDefault()}
      onMouseDown={(e) => e.preventDefault()}
      onClick={go}
      data-testid="ask-lexi"
    >
      <span className="ask-lexi-ic" aria-hidden="true"><Sparkles size={15} /></span>
      <span className="ask-lexi-t">Ask Lexi</span>
    </button>
  );
};
