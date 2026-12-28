import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { askAi, BizSite } from '../../services/bizsite';
import { Err, Text } from '../b2b/parts';

/** "Ask AI" under a text: a few words from the business in, a text to check out. What was there before can come back. */
export const AskAi: React.FC<{ what: 'about' | 'tagline'; site: BizSite; on: (text: string) => void }> = ({ what, site, on }) => {
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [old, setOld] = useState<string | null>(null);
  const write = async () => {
    setBusy(true); setErr('');
    try { const before = site[what], t = await askAi(what, notes, site); if (old === null) setOld(before); on(t); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const id = `sm-ai-${what}`;
  if (!open) return <button type="button" className="b2b-btn is-line is-sm sm-ai" onClick={() => { setOpen(true); if (what === 'tagline') void write(); }} data-testid={id}><Sparkles size={16} /> Ask AI to write it</button>;
  return <div className="sm-aibox">
    {what === 'about' && <Text name="ai-notes" label="Tell AI a few words about you" hint="Optional. For example: since 2015, family business, honeymoons in Kerala" long max={500} value={notes} on={setNotes} />}
    <div className="b2b-links"><button type="button" className="b2b-btn is-sm" disabled={busy} onClick={() => void write()} data-testid={`${id}-go`}><Sparkles size={16} /> {busy ? 'Writing…' : old === null ? 'Write it' : 'Write another'}</button>
      {old !== null && !busy && <button type="button" className="b2b-link" onClick={() => { on(old); setOld(null); }} data-testid={`${id}-undo`}>Bring back the old text</button>}</div>
    {old !== null && !busy && <p className="b2b-sub" role="status">Please read it and change anything that is not right.</p>}<Err text={err} />
  </div>;
};
