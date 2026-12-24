import React, { useRef, useState } from 'react';
import { CalendarDays, MapPin, Users } from 'lucide-react';
import { Counter, Field, PlaceField } from '../explore/SuperSearch';
import { findCruisePlaces } from '../../data/cruisePlaces';
import { CRUISE_LENGTHS, CruiseQuery, guestsName, lengthName, monthName, nextMonths } from '../../services/cruises';

/**
 * The cruise search's three parts (where, when and how long, guests), the same pill segments as stays and
 * flights. Used in the home search panel's Cruises tab and at the top of /cruises.
 */
export const CruiseFields: React.FC<{ value: CruiseQuery; onChange: (c: CruiseQuery) => void; idPrefix?: string }> = ({ value: c, onChange, idPrefix = 'cr' }) => {
  const [whenOpen, setWhenOpen] = useState(false);
  const [paxOpen, setPaxOpen] = useState(false);
  // quick taps (a month, then a length) each build on the latest choice, not on the last render's
  const latest = useRef(c);
  latest.current = c;
  const set = (p: Partial<CruiseQuery>) => { latest.current = { ...latest.current, ...p }; onChange(latest.current); };
  return (
    <>
      <PlaceField label="Sailing from or region" value={{ name: c.where, sub: c.whereSub }} options={findCruisePlaces} onPick={(v) => set({ where: v.name, whereSub: v.sub })}
        placeholder="Port, country or sea" icon={<MapPin size={20} />} testId={`${idPrefix}-where`} />
      <Field label="When" main={c.month || c.nights ? `${monthName(c.month)}${c.nights ? ` · ${lengthName(c.nights)}` : ''}` : 'Any month, any length'}
        open={whenOpen} onClick={() => setWhenOpen(!whenOpen)} onClose={() => setWhenOpen(false)} icon={<CalendarDays size={20} />} popClass="cr-when-pop" testId={`${idPrefix}-when`}>
        <p className="cr-pop-h">Sailing month</p>
        <div className="ss-chips cr-months">
          <button type="button" className={!c.month ? 'is-on' : ''} onClick={() => set({ month: '' })}>Any month</button>
          {nextMonths().map((m) => <button key={m} type="button" className={c.month === m ? 'is-on' : ''} onClick={() => set({ month: m })}>{monthName(m)}</button>)}
        </div>
        <p className="cr-pop-h">Cruise length</p>
        <div className="ss-chips">
          {CRUISE_LENGTHS.map(([k, l]) => <button key={k || 'any'} type="button" className={c.nights === k ? 'is-on' : ''} onClick={() => set({ nights: k })}>{l}</button>)}
        </div>
        <button type="button" className="bz-btn is-primary ss-apply" onClick={() => setWhenOpen(false)}>Done</button>
      </Field>
      <Field label="Guests" main={guestsName(c)} open={paxOpen} onClick={() => setPaxOpen(!paxOpen)} onClose={() => setPaxOpen(false)} className="is-right" icon={<Users size={20} />} testId={`${idPrefix}-guests`}>
        <Counter label="Cabins" value={c.cabins} min={1} max={6} onChange={(n) => set({ cabins: n, a: Math.max(c.a, n), c: Math.min(c.c, n * 3) })} />
        <Counter label="Adults" hint="12+ yrs" value={c.a} min={c.cabins} max={c.cabins * 4} onChange={(n) => set({ a: n })} />
        <Counter label="Children" hint="0–11 yrs" value={c.c} min={0} max={c.cabins * 3} onChange={(n) => set({ c: n })} />
        <button type="button" className="bz-btn is-primary ss-apply" onClick={() => setPaxOpen(false)}>Done</button>
      </Field>
    </>
  );
};
