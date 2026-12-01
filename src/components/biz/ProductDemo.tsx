import React, { useEffect, useState } from 'react';
import { Pause, Play, Inbox, Sparkles, MessageCircle, Wallet, BarChart3, Check, CircleDashed, Store } from 'lucide-react';
import { useInView } from '../voyage/motion';

/**
 * Product demo "video": an animated walkthrough of the TripGalileo CRM with sample data.
 * If CRM → Website Settings has a real video (demo_video_url), that plays instead.
 */
const SCENES = [
  { k: 'leads', t: 'Leads arrive', icon: Inbox },
  { k: 'ai', t: 'AI builds the trip', icon: Sparkles },
  { k: 'quote', t: 'Quote on WhatsApp', icon: MessageCircle },
  { k: 'pay', t: 'Get paid', icon: Wallet },
  { k: 'dash', t: 'See your business', icon: BarChart3 }
] as const;
const SCENE_MS = 5200;

const LEADS = [
  { n: 'Riya S.', d: 'Bali · 5N · 2 adults', s: 'Marketplace', c: 'mk' },
  { n: 'Arjun M.', d: 'Kashmir · 6N · family of 4', s: 'WhatsApp', c: 'wa' },
  { n: 'Neha K.', d: 'Dubai · 4N · 2 adults', s: 'Website', c: 'web' },
];
const DAYS = ['Arrive Bali · Seminyak beach evening', 'Ubud · rice terraces & monkey forest', 'Kintamani volcano · coffee plantation', 'Nusa Penida day trip', 'Free day · spa & shopping', 'Departure'];

export const ProductDemo: React.FC<{ videoUrl?: string }> = ({ videoUrl }) => {
  const [ref, seen] = useInView<HTMLDivElement>(0.3);
  const [scene, setScene] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (videoUrl || !seen || !playing) return;
    const t = window.setTimeout(() => setScene((s) => (s + 1) % SCENES.length), SCENE_MS);
    return () => window.clearTimeout(t);
  }, [seen, playing, scene, videoUrl]);

  if (videoUrl) {
    return (
      <div className="pd pd-video" ref={ref}>
        <video src={videoUrl} controls playsInline muted autoPlay loop preload="metadata" />
      </div>
    );
  }

  const k = SCENES[scene].k;
  return (
    <div className={`pd ${seen ? 'is-in' : ''}`} ref={ref} aria-label="TripGalileo product demo">
      <div className="pd-chrome">
        <span className="pd-dots"><i /><i /><i /></span>
        <span className="pd-url">crm.tripgalileo.com</span>
        <span className="pd-sample">Sample data</span>
      </div>
      <div className="pd-app">
        <aside className="pd-side">
          <span className="pd-logo">T</span>
          {SCENES.map((s, i) => {
            const I = s.icon;
            return <span key={s.k} className={i === scene ? 'is-on' : ''}><I size={16} /></span>;
          })}
          <span><Store size={16} /></span>
        </aside>
        <div className="pd-stage" key={k}>
          {k === 'leads' && (
            <div className="pd-s">
              <div className="pd-h"><b>New enquiries</b><em>4 new today</em></div>
              {LEADS.map((l, i) => (
                <div key={l.n} className="pd-row" style={{ ['--i' as string]: i } as React.CSSProperties}>
                  <span className="pd-av">{l.n.charAt(0)}</span>
                  <span className="pd-row-t"><b>{l.n}</b><small>{l.d}</small></span>
                  <span className={`pd-chip ${l.c}`}>{l.s}</span>
                </div>
              ))}
              <div className="pd-toast"><Check size={14} /> Assigned to sales automatically</div>
            </div>
          )}

          {k === 'ai' && (
            <div className="pd-s">
              <div className="pd-prompt"><Sparkles size={15} /><span className="pd-type">5 nights Bali for a couple, 4-star, honeymoon</span></div>
              <div className="pd-days">
                {DAYS.map((d, i) => (
                  <div key={d} className="pd-day" style={{ ['--i' as string]: i } as React.CSSProperties}><b>Day {i + 1}</b><span>{d}</span></div>
                ))}
              </div>
              <div className="pd-toast is-late"><Sparkles size={14} /> Itinerary, hotels and photos drafted in seconds</div>
            </div>
          )}

          {k === 'quote' && (
            <div className="pd-s pd-chat">
              <div className="pd-msg out" style={{ ['--i' as string]: 0 } as React.CSSProperties}>Hi Riya! Your Bali honeymoon quote is ready 🌴 Tap to view the day-by-day plan.</div>
              <div className="pd-card" style={{ ['--i' as string]: 1 } as React.CSSProperties}>
                <small>Quotation</small><b>Bali Honeymoon · 5N / 6D</b>
                <span><Check size={13} /> 4-star villa with breakfast</span>
                <span><Check size={13} /> Private transfers & sightseeing</span>
              </div>
              <div className="pd-msg in" style={{ ['--i' as string]: 2 } as React.CSSProperties}>Looks perfect, approved! ✅</div>
              <div className="pd-toast is-late"><Check size={14} /> Quote approved · moved to Confirmed</div>
            </div>
          )}

          {k === 'pay' && (
            <div className="pd-s">
              <div className="pd-h"><b>Payment schedule</b><em>Bali Honeymoon</em></div>
              {[['Advance to confirm', 'Received', true], ['Second instalment', 'Due 21 days before', false], ['Balance', 'Due 7 days before', false]].map(([t, s, ok], i) => (
                <div key={t as string} className={`pd-pay ${ok ? 'is-ok' : ''}`} style={{ ['--i' as string]: i } as React.CSSProperties}>
                  {ok ? <Check size={15} /> : <CircleDashed size={15} />}<span><b>{t}</b><small>{s}</small></span>
                </div>
              ))}
              <div className="pd-toast is-late"><Check size={14} /> Receipt sent to the customer on WhatsApp & email</div>
            </div>
          )}

          {k === 'dash' && (
            <div className="pd-s">
              <div className="pd-h"><b>This month</b><em>Owner dashboard</em></div>
              <div className="pd-kpis">
                {[['Enquiries', '128'], ['Confirmed', '31'], ['Conversion', '24%']].map(([l, v], i) => (
                  <div key={l} style={{ ['--i' as string]: i } as React.CSSProperties}><small>{l}</small><b>{v}</b></div>
                ))}
              </div>
              <div className="pd-bars">
                {[38, 52, 46, 70, 64, 88, 76, 95].map((h, i) => <i key={i} style={{ ['--h' as string]: `${h}%`, ['--i' as string]: i } as React.CSSProperties} />)}
              </div>
            </div>
          )}
        </div>
      </div>
      <div className="pd-timeline">
        <button type="button" className="pd-play" onClick={() => setPlaying(!playing)} aria-label={playing ? 'Pause demo' : 'Play demo'}>
          {playing ? <Pause size={15} /> : <Play size={15} />}
        </button>
        {SCENES.map((s, i) => (
          <button key={s.k} type="button" className={`pd-seg ${i === scene ? 'is-on' : i < scene ? 'is-done' : ''}`} onClick={() => { setScene(i); setPlaying(false); }}>
            <i>{i === scene && <span style={{ animationDuration: `${SCENE_MS}ms`, animationPlayState: playing && seen ? 'running' : 'paused' }} />}</i>
            <em>{s.t}</em>
          </button>
        ))}
      </div>
    </div>
  );
};
