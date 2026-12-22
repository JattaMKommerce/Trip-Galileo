import React, { useEffect, useRef, useState } from 'react';
import { LocateFixed, MapPin, MousePointerClick, X } from 'lucide-react';
import { searchPlaces, type LatLng, type Place } from '../../services/openMap';

/**
 * A place box for the ride panel: type and pick from the list (open map data, near the pickup),
 * use the current location (pickup only), or tap the map.
 */

export interface Spot { text: string; point: LatLng | null }

interface Props {
  id: string;
  dot: 'pickup' | 'stop' | 'drop';
  label: string;
  placeholder: string;
  value: Spot;
  near: LatLng | null;
  onChange: (s: Spot) => void;
  onHere?: () => void;
  locating?: boolean;
  onMap?: () => void;
  onRemove?: () => void;
  autoFocus?: boolean;
}

export const PlaceField: React.FC<Props> = ({ id, dot, label, placeholder, value, near, onChange, onHere, locating, onMap, onRemove, autoFocus }) => {
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<Place[]>([]);
  const [busy, setBusy] = useState(false);
  const [hi, setHi] = useState(-1);
  const typed = useRef('');
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const q = value.text.trim();
    if (!open || value.point || q.length < 2) { setList([]); return; }
    typed.current = q;
    setBusy(true);
    const t = window.setTimeout(() => {
      void searchPlaces(q, near).then((r) => {
        if (typed.current !== q) return;
        setList(r);
        setHi(r.length ? 0 : -1);
        setBusy(false);
      });
    }, 280);
    return () => clearTimeout(t);
  }, [value.text, value.point, open, near]);

  useEffect(() => {
    const off = (e: MouseEvent) => { if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', off);
    return () => document.removeEventListener('mousedown', off);
  }, []);

  const choose = (p: Place) => {
    onChange({ text: p.address ? `${p.name}, ${p.address}` : p.name, point: { lat: p.lat, lng: p.lng } });
    setOpen(false);
  };
  const key = (e: React.KeyboardEvent) => {
    if (!open || !list.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setHi((h) => (h + 1) % list.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => (h - 1 + list.length) % list.length); }
    else if (e.key === 'Enter' && hi >= 0) { e.preventDefault(); choose(list[hi]!); }
    else if (e.key === 'Escape') setOpen(false);
  };

  return (
    <div className={`rd-field is-${dot}`} ref={wrap}>
      <span className="rd-dot" aria-hidden="true" />
      <label htmlFor={id} className="visually-hidden">{label}</label>
      <input
        id={id}
        className="rd-input"
        value={value.text}
        placeholder={placeholder}
        autoComplete="off"
        autoFocus={autoFocus}
        onFocus={() => setOpen(true)}
        onKeyDown={key}
        onChange={(e) => { onChange({ text: e.target.value, point: null }); setOpen(true); }}
        role="combobox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        data-testid={`rd-${id}`}
      />
      {value.text && (
        <button type="button" className="rd-clear" aria-label={`Clear ${label.toLowerCase()}`} onClick={() => onChange({ text: '', point: null })}><X size={14} /></button>
      )}
      {onRemove && <button type="button" className="rd-clear rd-remove" aria-label="Remove this stop" onClick={onRemove}><X size={15} /></button>}
      {open && (
        <div className="rd-suggest" id={`${id}-list`} role="listbox">
          {onHere && (
            <button type="button" className="rd-sug is-action" onMouseDown={(e) => e.preventDefault()} onClick={() => { setOpen(false); onHere(); }} data-testid="rd-here">
              <LocateFixed size={16} /> <span><b>{locating ? 'Finding you…' : 'Use my current location'}</b><small>Your browser asks once</small></span>
            </button>
          )}
          {onMap && (
            <button type="button" className="rd-sug is-action" onMouseDown={(e) => e.preventDefault()} onClick={() => { setOpen(false); onMap(); }}>
              <MousePointerClick size={16} /> <span><b>Choose on the map</b><small>Tap the exact spot</small></span>
            </button>
          )}
          {busy && list.length === 0 && value.text.trim().length >= 2 && <div className="rd-sug-note">Searching…</div>}
          {list.map((p, i) => (
            <button type="button" key={`${p.lat},${p.lng},${i}`} role="option" aria-selected={i === hi} className={`rd-sug${i === hi ? ' is-hi' : ''}`} onMouseDown={(e) => e.preventDefault()} onClick={() => choose(p)} data-testid="rd-sug">
              <MapPin size={16} /> <span><b>{p.name}</b>{p.address && <small>{p.address}</small>}</span>
            </button>
          ))}
          {!busy && value.text.trim().length >= 2 && !value.point && list.length === 0 && <div className="rd-sug-note">No place found. Try a landmark, or choose on the map.</div>}
        </div>
      )}
    </div>
  );
};
