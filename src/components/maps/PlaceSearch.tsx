import React, { useEffect, useRef, useState } from 'react';
import { MapPin } from 'lucide-react';
import { loadMaps, type Point } from '../../services/googleMaps';

/**
 * An address box with Google's place search (Place Autocomplete). The customer picks a place and the page
 * gets its address and point on the map. With no Maps key, or if Google does not load, it is a plain
 * address box, as before.
 */
export const PlaceSearch: React.FC<{
  id: string;
  value: string;
  placeholder: string;
  onType: (address: string) => void;
  onPick: (address: string, point: Point) => void;
}> = ({ id, value, placeholder, onType, onPick }) => {
  const box = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<'wait' | 'google' | 'plain'>('wait');
  const pick = useRef(onPick);
  pick.current = onPick;

  useEffect(() => {
    let el: HTMLElement | null = null;
    let gone = false;
    void (async () => {
      const g = await loadMaps();
      if (gone) return;
      try {
        const lib = g ? await g.importLibrary('places') : null;
        if (!lib?.PlaceAutocompleteElement || !box.current) throw new Error('no place search');
        el = new lib.PlaceAutocompleteElement({}) as HTMLElement;
        el.id = id;
        el.setAttribute('placeholder', placeholder);
        el.style.width = '100%';
        el.style.colorScheme = 'light';
        const chosen = async (place: any) => {
          await place.fetchFields({ fields: ['displayName', 'formattedAddress', 'location'] });
          const loc = place.location;
          if (!loc) return;
          const name = String(place.displayName || '');
          const addr = String(place.formattedAddress || '');
          const text = name && !addr.startsWith(name) ? `${name}, ${addr}` : addr || name;
          pick.current(text.slice(0, 300), { lat: loc.lat(), lng: loc.lng() });
        };
        // the newer event (gmp-select) and the earlier one (gmp-placeselect)
        el.addEventListener('gmp-select', (ev: any) => void chosen(ev.placePrediction.toPlace()));
        el.addEventListener('gmp-placeselect', (ev: any) => void chosen(ev.place));
        box.current.appendChild(el);
        setMode('google');
      } catch {
        setMode('plain');
      }
    })();
    return () => {
      gone = true;
      el?.remove();
    };
  }, [id, placeholder]);

  return (
    <>
      <div ref={box} className="place-search" hidden={mode !== 'google'} />
      {mode !== 'google' && (
        <input id={id} className="form-control" value={value} onChange={(e) => onType(e.target.value)} placeholder={placeholder} />
      )}
      {mode === 'google' && value && <div className="place-chosen"><MapPin size={13} /> {value}</div>}
    </>
  );
};
