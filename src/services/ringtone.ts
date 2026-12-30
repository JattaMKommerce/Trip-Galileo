/**
 * The ringing before Hannah picks up: our own short, cheerful marimba-like tune, made in the browser (no sound file).
 * startRing() belongs in the tap that starts the call: iPhones only let a page make sound from a tap.
 */
const TUNE: [number, number][] = [[0, 659.25], [0.16, 783.99], [0.32, 987.77], [0.56, 880], [0.72, 1174.66], [1.04, 987.77], [1.2, 783.99]];
const EVERY = 2.1;   // seconds from one round to the next
let ctx: AudioContext | null = null, out: GainNode | null = null, timer = 0, next = 0;

const note = (at: number, hz: number, loud = 0.2, long = 0.42) => {
  if (!ctx || !out) return;
  for (const [mult, part] of [[1, 1], [4, 0.16]]) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = hz * mult;
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(loud * part, at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, at + (mult === 1 ? long : 0.09));
    o.connect(g).connect(out); o.start(at); o.stop(at + long + 0.05);
  }
};

export const isRinging = () => !!ctx;
export function startRing(): void {
  if (ctx) return;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  try {
    ctx = new AC(); out = ctx.createGain(); out.connect(ctx.destination);
    void ctx.resume().catch(() => { /* rings silently: the screen shows it too */ });
    next = ctx.currentTime + 0.05;
    const more = () => { while (ctx && next < ctx.currentTime + 1) { TUNE.forEach(([t, hz]) => note(next + t, hz)); next += EVERY; } };
    more(); timer = window.setInterval(more, 300);
  } catch { ctx = null; }
}
/** picked = true: two quick rising notes, as when a call is answered */
export function stopRing(picked = false): void {
  const c = ctx, o = out;
  window.clearInterval(timer);
  if (!c || !o) return;
  o.gain.setTargetAtTime(0, c.currentTime, 0.03);
  if (picked) { out = c.createGain(); out.connect(c.destination); note(c.currentTime + 0.1, 783.99, 0.14, 0.2); note(c.currentTime + 0.2, 1174.66, 0.14, 0.26); }
  ctx = out = null;
  window.setTimeout(() => { void c.close().catch(() => { /* closed already */ }); }, 700);
}
