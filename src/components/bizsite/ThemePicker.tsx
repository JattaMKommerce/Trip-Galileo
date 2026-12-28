import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import type { BizSite as Site } from '../../services/bizsite';
import { BizSite } from './BizSite';
import { GROUPS, THEMES, Theme, photoOf, themeOf, useThemeFonts } from './themes';

const PAGE = 12;
/** the business's own website in this theme, made small. Drawn only when it comes near the screen. */
const Mini: React.FC<{ t: Theme; site: Site; type: string }> = ({ t, site, type }) => {
  const box = useRef<HTMLElement>(null);
  const [w, setW] = useState(0);
  const [near, setNear] = useState(false);
  useLayoutEffect(() => {
    const o = new ResizeObserver(() => setW(box.current?.clientWidth || 0)); o.observe(box.current!);
    const see = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { setNear(true); see.disconnect(); } }, { rootMargin: '400px' }); see.observe(box.current!);
    return () => { o.disconnect(); see.disconnect(); };
  }, []);
  // nothing in the small picture can be clicked or reached with the keyboard
  return <i className="sm-thumb" ref={box} aria-hidden="true" {...{ inert: '' }}>{near && w > 0 && <div style={{ width: 1180, zoom: w / 1180 }}><BizSite site={{ ...site, theme: t.key, items: site.items.slice(0, 3), about: '', policy: '', holidays: false }} slug="" type={type} preview /></div>}</i>;
};

/** all themes, a page at a time; choosing one also takes its own colour and (without an own photo) its photo; both can be changed after */
export const ThemePicker: React.FC<{ site: Site; type: string; allowed: string[]; covers: string[]; example: string; on: (p: Partial<Site>) => void }> = ({ site, type, allowed, covers, example, on }) => {
  const now = themeOf(site.theme);
  const comes = (t: Theme) => ({ color: t.color, cover: covers.includes(site.cover) && covers.includes(photoOf(t)) ? photoOf(t) : site.cover });
  const [group, setGroup] = useState('');
  const [many, setMany] = useState(PAGE);
  const all = THEMES.filter((t) => allowed.includes(t.key));
  // the chosen one first, so it is always in sight when the page opens
  const [top] = useState(now.key);
  const list = all.filter((t) => !group || t.group === group).sort((a, b) => Number(b.key === top) - Number(a.key === top));
  const show = list.slice(0, many);
  useThemeFonts(show.map((t) => t.font));
  useEffect(() => setMany(PAGE), [group]);
  // without trips yet, an example shows how they will look (only in these small pictures)
  const filled: Site = site.items.length ? site : { ...site, items: [1, 2, 3].map(() => ({ title: example, place: '', days: 0, price: 0, photo: site.cover, text: '' })) };
  return (
    <fieldset className="b2b-f"><legend>Theme<small data-testid="sm-theme-count">{all.length} themes. Yours: {now.name}</small></legend>
      <div className="b2b-chips" role="group" aria-label="Style">{[['', 'All'] as [string, string], ...GROUPS].filter(([k]) => !k || all.some((t) => t.group === k)).map(([k, l]) => <label key={k} className={group === k ? 'is-on' : ''}><input type="radio" name="theme-style" checked={group === k} onChange={() => setGroup(k)} data-testid={`sm-style-${k || 'all'}`} />{l}</label>)}</div>
      <div className="sm-themes">{show.map((t) => { const mine = site.theme === t.key; return <label key={t.key} className={mine ? 'is-on' : ''}><input type="radio" name="theme" checked={mine} onChange={() => on({ theme: t.key, ...comes(t) })} data-testid={`sm-theme-${t.key}`} />
        <Mini t={t} site={mine ? filled : { ...filled, ...comes(t) }} type={type} /><b>{t.name}{mine && <Check size={17} aria-hidden="true" />}</b></label>; })}</div>
      {many < list.length && <button type="button" className="b2b-btn is-line sm-many" onClick={() => setMany(many + PAGE)} data-testid="sm-more-themes">Show more themes ({list.length - many})</button>}
    </fieldset>
  );
};
