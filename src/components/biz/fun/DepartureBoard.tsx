import React, { useEffect, useRef, useState } from 'react';
import { useInView } from '../../voyage/motion';

/**
 * "Today's departures": an airport split-flap board where each row is a sample trip and the status
 * column moves on by itself (enquiry → itinerary → quote → paid → vouchers), the way TripGalileo
 * runs an agency's bookings. Letters flip like a real board when they change.
 */

const CHARS = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789&·:+-';
const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** one board cell row of letters that flip to the new text */
const Flap: React.FC<{ text: string; width: number; tone?: string }> = ({ text, width, tone = '' }) => {
  const target = text.toUpperCase().padEnd(width).slice(0, width);
  const [shown, setShown] = useState(target);
  const cur = useRef(target);
  useEffect(() => {
    if (reduced()) { cur.current = target; setShown(target); return; }
    const from = cur.current.padEnd(width).split('');
    const left = target.split('').map((ch, i) => (ch === from[i] ? 0 : 3 + ((i * 7) % 6)));
    const id = window.setInterval(() => {
      let busy = false;
      for (let i = 0; i < width; i++) {
        if (left[i] > 0) {
          left[i]--;
          busy = true;
          from[i] = left[i] === 0 ? target[i] : CHARS[(CHARS.indexOf(from[i]) + 1 + i) % CHARS.length];
        }
      }
      cur.current = from.join('');
      setShown(cur.current);
      if (!busy) clearInterval(id);
    }, 55);
    return () => clearInterval(id);
  }, [target, width]);
  return (
    <span className={`db-flap ${tone}`}>
      {shown.split('').map((ch, i) => <i key={i}>{ch === ' ' ? ' ' : ch}</i>)}
    </span>
  );
};

const STATUS = [
  { t: 'NEW ENQUIRY', tone: 'is-blue' },
  { t: 'ITINERARY SENT', tone: 'is-violet' },
  { t: 'QUOTE ON WHATSAPP', tone: 'is-mint' },
  { t: 'ADVANCE PAID', tone: 'is-gold' },
  { t: 'VOUCHERS SENT', tone: 'is-gold' }
];

const TRIPS = [
  { time: '09:40', to: 'KYOTO', who: 'AARAV & MEERA', via: 'WEBSITE' },
  { time: '10:05', to: 'SANTORINI', who: 'RIYA & KABIR', via: 'INSTAGRAM' },
  { time: '10:30', to: 'MALDIVES', who: 'SARA & DEV', via: 'WHATSAPP' },
  { time: '11:15', to: 'SWISS ALPS', who: 'IYER FAMILY', via: 'MARKETPLACE' },
  { time: '11:50', to: 'BALI', who: '4 FRIENDS', via: 'WEBSITE' },
  { time: '12:20', to: 'CAPPADOCIA', who: 'THE KAPOORS', via: 'WHATSAPP' },
  { time: '13:05', to: 'DUBAI', who: 'JOSHI GROUP', via: 'PHONE' },
  { time: '13:40', to: 'PARIS', who: 'ANYA + 2', via: 'INSTAGRAM' }
];

export const DepartureBoard: React.FC = () => {
  const [ref, seen] = useInView<HTMLDivElement>(0.25);
  // each row: which trip, and how far it has got
  const [rows, setRows] = useState(() => [0, 1, 2, 3, 4].map((k) => ({ trip: k, step: (k * 2) % 4 })));
  const next = useRef(5);
  useEffect(() => {
    if (!seen || reduced()) return;
    let n = 0;
    const id = window.setInterval(() => {
      n++;
      setRows((rs) => rs.map((r, i) => {
        if ((n + i * 2) % 5 !== 0) return r;
        if (r.step < STATUS.length - 1) return { ...r, step: r.step + 1 };
        const trip = next.current++ % TRIPS.length;
        return { trip, step: 0 };
      }));
    }, 700);
    return () => clearInterval(id);
  }, [seen]);

  return (
    <div ref={ref} className="db">
      <div className="db-top">
        <span className="db-title"><PlaneUp /> Today&apos;s departures</span>
        <span className="db-live"><i /> Running by itself</span>
      </div>
      <div className="db-grid" role="table" aria-label="A sample board of trips TripGalileo is handling">
        <div className="db-row is-head" role="row">
          <span role="columnheader">Time</span><span role="columnheader">To</span><span role="columnheader">Traveller</span><span role="columnheader" className="db-via">From</span><span role="columnheader">Status</span>
        </div>
        {rows.map((r, i) => {
          const t = TRIPS[r.trip], s = STATUS[r.step];
          return (
            <div className="db-row" role="row" key={i}>
              <span role="cell"><Flap text={t.time} width={5} /></span>
              <span role="cell"><Flap text={t.to} width={10} /></span>
              <span role="cell"><Flap text={t.who} width={13} /></span>
              <span role="cell" className="db-via"><Flap text={t.via} width={11} /></span>
              <span role="cell"><Flap text={s.t} width={17} tone={s.tone} /></span>
            </div>
          );
        })}
      </div>
      <p className="db-note">Sample board. Every status change above is a step TripGalileo does on its own.</p>
    </div>
  );
};

const PlaneUp: React.FC = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" />
  </svg>
);
