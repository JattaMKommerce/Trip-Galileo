/**
 * Sends a chat conversation to the CRM (public/api/chat-log.php), where it becomes an enquiry with
 * the whole transcript. Used by Lexi (ContactDock); Hannah (public/hannah-ai/hannah.js) does the same.
 */
export type ChatTurn = { who: 'user' | 'bot'; text: string; at?: string };

export function sendChatLog(url: string, payload: { bot: 'hannah' | 'lexi'; id: string; part: number; page: string; lead?: { name?: string; phone?: string; email?: string }; turns: ChatTurn[] }) {
  if (!payload.turns.some((t) => t.who === 'user')) return;
  const body = JSON.stringify(payload);
  try {
    // keepalive: still delivered while the page is closing
    fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: body.length < 60000 }).catch(() => undefined);
  } catch {
    /* very old browser */
  }
}
