import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MapPin } from 'lucide-react';
import { InnerSearch } from '../explore/InnerSearch';
import { PlaceField, RangeField } from '../explore/SuperSearch';
import { ActivityPlace, ActivityQuery, activityPlaces } from '../../services/activities';

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const inDays = (n: number) => { const d = new Date(Date.now() + n * 86400000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/**
 * The tours search, in the same panel as every inner page: "Where to" (places from Viator, typed words
 * also work) and an optional date. Suggestions load from our server as the visitor types.
 */
export const ActivitySearchBar: React.FC<{ value: ActivityQuery; onSearch: (v: ActivityQuery) => void; busy?: boolean }> = ({ value, onSearch, busy }) => {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  const [found, setFound] = useState<Record<string, ActivityPlace[]>>({});
  const timer = useRef<number>();
  const asked = useRef(new Set<string>());
  const options = useCallback((q: string) => {
    const k = q.trim().toLowerCase();
    if (k.length >= 2 && !found[k] && !asked.current.has(k)) {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        asked.current.add(k);
        activityPlaces(k).then((list) => setFound((f) => ({ ...f, [k]: list })));
      }, 220);
    }
    // while the newest answer loads, show the answer for the words typed so far
    let best: ActivityPlace[] = found[k] || [];
    if (!found[k]) for (let i = k.length - 1; i >= 2 && !best.length; i--) best = found[k.slice(0, i)] || [];
    return best.slice(0, 8).map((p) => ({ name: p.name, sub: p.parent ? `${p.parent}` : 'Destination', code: undefined, id: p.id }));
  }, [found]);
  return (
    <InnerSearch kind="things" onSearch={() => onSearch({ ...v, pg: 1 })} busy={busy} testId="act-search">
      <PlaceField
        label="Where to?"
        placeholder="A city, place or activity"
        value={{ name: v.where || v.q, sub: '' }}
        options={options}
        onPick={(o) => {
          const id = (o as { id?: string }).id || '';
          setV((x) => ({ ...x, dest: id, where: o.name, q: id ? '' : o.name, pg: 1 }));
        }}
        icon={<MapPin size={20} />}
        testId="act-where"
      />
      <RangeField
        single
        label="Date"
        placeholder="Any date"
        start={v.date}
        end=""
        min={today()}
        max={inDays(365)}
        onChange={(s) => setV((x) => ({ ...x, date: s }))}
        testId="act-date"
      />
    </InnerSearch>
  );
};
