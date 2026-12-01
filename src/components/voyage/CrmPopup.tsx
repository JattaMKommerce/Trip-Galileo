import React, { useEffect, useState } from 'react';
import { X, ArrowRight } from 'lucide-react';
import { navigate } from '../../router';
import { resolveCrmImage } from '../../services/crm';

const SEEN_KEY = 'tg.popupSeen';

/** Homepage popup controlled from CRM → Website Settings → Popup (on/off, text, image, button, delay, dates, repeat). */
export const CrmPopup: React.FC<{ settings: Record<string, string> }> = ({ settings: c }) => {
  const [open, setOpen] = useState(false);

  const enabled = c.popup_enabled === '1' && !!(c.popup_title || c.popup_description || c.popup_image);
  const today = new Date().toISOString().slice(0, 10);
  const inDates = (!c.popup_start_date || c.popup_start_date <= today) && (!c.popup_end_date || c.popup_end_date >= today);
  const image = resolveCrmImage(c.popup_image || '', '');

  useEffect(() => {
    if (!enabled || !inDates) return;
    if (c.popup_repeat_mode === 'once_session' && sessionStorage.getItem(SEEN_KEY)) return;
    const t = window.setTimeout(() => setOpen(true), Math.max(0, Number(c.popup_delay_seconds) || 0) * 1000);
    return () => window.clearTimeout(t);
  }, [enabled, inDates, c.popup_repeat_mode, c.popup_delay_seconds]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const close = () => {
    setOpen(false);
    try {
      sessionStorage.setItem(SEEN_KEY, '1');
    } catch {
      /* private mode */
    }
  };

  if (!open) return null;

  const url = (c.popup_button_url || '').trim();
  const go = () => {
    close();
    if (!url) return;
    if (/^https?:\/\//i.test(url) && !url.includes(window.location.host)) window.open(url, '_blank', 'noopener');
    else navigate(url.replace(/^https?:\/\/[^/]+/i, '') || '/');
  };

  return (
    <div className="cp-wrap" role="dialog" aria-modal="true" aria-label={c.popup_title || 'Offer'}>
      <div className="cp-backdrop" onClick={close} />
      <div className={`cp ${c.popup_position === 'bottom' ? 'is-bottom' : ''}`}>
        <button type="button" className="cp-x" onClick={close} aria-label="Close"><X size={18} /></button>
        {image && <img src={image} alt="" className="cp-img" />}
        <div className="cp-body">
          {c.popup_title && <h3>{c.popup_title}</h3>}
          {c.popup_description && <p>{c.popup_description}</p>}
          {c.popup_button_text && (
            <button type="button" className="vy-btn is-ink" onClick={go}>{c.popup_button_text} <ArrowRight size={16} /></button>
          )}
        </div>
      </div>
    </div>
  );
};
