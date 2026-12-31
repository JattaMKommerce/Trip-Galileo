/**
 * The support call's ears and voice.
 * hearCaller(): records one question, stops by itself when the caller stops talking, and comes back with the words, the
 *   language that was spoken and what it means in English (api/voice.php?for=support).
 * sayLine(): plays Hannah's own recording of one of her lines in another language, when there is one.
 * sayIn(): says a text in a language: a real woman's voice from our server for Indian languages (api/speak.php), else the
 *   device's own voice. false = nothing could say it.
 */
import { apiUrl } from './apiBase';
import { LANGUAGES } from '../data/languages';
import { allowSpeech, isMan, speak, stopSpeaking, voiceFor } from './guide';

export interface Heard { text: string; language: string; english: string }
export interface Listening { stop: () => void; cancel: () => void }

/** Whisper's names that differ from the site's */
const NAMES: Record<string, string> = { chinese: 'zh-CN', mandarin: 'zh-CN', cantonese: 'zh-TW', hebrew: 'iw', javanese: 'jw', tagalog: 'tl', filipino: 'tl', punjabi: 'pa', panjabi: 'pa', odia: 'or', oriya: 'or', myanmar: 'my', burmese: 'my', nynorsk: 'no', norwegian: 'no', 'haitian creole': 'ht', kurdish: 'ku', portuguese: 'pt', castilian: 'es', flemish: 'nl', valencian: 'ca', moldovan: 'ro', sinhalese: 'si', pushto: 'ps' };
const CODES = new Set(LANGUAGES.map(([c]) => c));
/** the site's code for a language name; '' when it does not know it */
export function codeOf(name: string): string {
  const n = name.trim().toLowerCase(), c = NAMES[n] || LANGUAGES.find(([code, label]) => label.toLowerCase() === n || code.toLowerCase() === n)?.[0] || '';
  return n === 'english' ? 'en' : CODES.has(c) ? c : '';
}
/** the language of a typed text, by its letters ('' for Latin letters: they fit too many languages) */
export function codeOfLetters(s: string): string {
  const SETS: [string, RegExp][] = [['kn', /[\u0c80-\u0cff]/g], ['te', /[\u0c00-\u0c7f]/g], ['ta', /[\u0b80-\u0bff]/g], ['ml', /[\u0d00-\u0d7f]/g], ['bn', /[\u0980-\u09ff]/g], ['gu', /[\u0a80-\u0aff]/g], ['pa', /[\u0a00-\u0a7f]/g], ['or', /[\u0b00-\u0b7f]/g], ['hi', /[\u0900-\u097f]/g], ['ar', /[\u0600-\u06ff]/g], ['iw', /[\u0590-\u05ff]/g], ['th', /[\u0e00-\u0e7f]/g], ['ko', /[\uac00-\ud7af]/g], ['ja', /[\u3040-\u30ff]/g], ['zh-CN', /[\u4e00-\u9fff]/g], ['el', /[\u0370-\u03ff]/g], ['ru', /[\u0400-\u04ff]/g]];
  const best = SETS.map(([c, re]) => [c, (s.match(re) || []).length] as const).sort((a, b) => b[1] - a[1])[0];
  return best[1] >= 3 && CODES.has(best[0]) ? best[0] : '';
}

export const canHear = () => typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
export async function hearCaller(on: { ready: () => void; busy: () => void; text: (h: Heard) => void; fail: (why: string) => void }): Promise<Listening | null> {
  let stream: MediaStream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
  catch { on.fail('Please allow the microphone in your browser, or type your question.'); return null; }
  const type = ['audio/webm', 'audio/mp4', 'audio/ogg'].find((t) => MediaRecorder.isTypeSupported(t)) || '';
  const r = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
  const parts: Blob[] = [];
  let dropped = false, spoke = false, quietSince = 0, loud = 0;
  // stops 1.6 seconds after the caller's last word
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  let ctx: AudioContext | null = null, tick = 0;
  try {
    ctx = new AC!(); const a = ctx.createAnalyser(); a.fftSize = 1024; ctx.createMediaStreamSource(stream).connect(a);
    const data = new Uint8Array(a.fftSize); let floor = 0.012;
    void ctx.resume();
    tick = window.setInterval(() => {
      a.getByteTimeDomainData(data);
      let e = 0; for (const x of data) e += ((x - 128) / 128) ** 2;
      const v = Math.sqrt(e / data.length), now = Date.now();
      if (v > Math.max(0.018, floor * 2.6)) { loud++; quietSince = 0; if (loud >= 3) spoke = true; }
      else { loud = Math.max(0, loud - 1); floor = floor * 0.95 + v * 0.05; quietSince ||= now; if (spoke && now - quietSince > 1600) stop(); }
    }, 100);
  } catch { /* no meter: the caller taps to send */ }
  const tidy = () => { window.clearInterval(tick); window.clearTimeout(cap); stream.getTracks().forEach((t) => t.stop()); void ctx?.close().catch(() => { /* closed */ }); };
  const stop = () => { if (r.state === 'recording') r.stop(); };
  const cap = window.setTimeout(stop, 25000);
  r.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
  r.onstop = async () => {
    tidy();
    if (dropped) return;
    const blob = new Blob(parts, { type: (r.mimeType || 'audio/webm').split(';')[0] });
    on.busy();
    try {
      const ctrl = new AbortController(), t = window.setTimeout(() => ctrl.abort(), 45000);
      const res = await fetch(apiUrl('/api/voice.php?for=support'), { method: 'POST', headers: { 'Content-Type': blob.type }, body: blob, signal: ctrl.signal });
      window.clearTimeout(t);
      const j = await res.json().catch(() => ({}));
      if (dropped) return;
      if (res.ok && j.text) on.text({ text: String(j.text), language: codeOf(String(j.language || '')), english: String(j.english || '') });
      else on.fail(j.error === 'no_speech' || j.error === 'too_short' ? 'I could not hear anything. Tap the microphone and speak a little longer.' : res.status === 429 || res.status === 503 ? 'Many people are calling right now. Please type your question.' : 'I could not understand that. Please try again, or type it.');
    } catch { if (!dropped) on.fail('I could not understand that. Please try again, or type it.'); }
  };
  r.start(); on.ready();
  return { stop, cancel: () => { dropped = true; stop(); tidy(); } };
}

const SERVER = new Set(['kn', 'hi', 'ta', 'te', 'ml', 'mr', 'bn', 'gu', 'pa', 'or']);
const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';
let line: HTMLAudioElement | null = null, turn = 0, serverOff = false, stopped: (() => void) | null = null;
let face: HTMLVideoElement | null = null;
/** the video started in the tap that began the call, for Hannah to talk in: iPhones allow a video's sound later only if that video was started in a tap */
export function tappedVideo(): HTMLVideoElement | null { const v = face; face = null; return v; }
/** in the tap that starts the call: phones let a page make sound later only through something started in a tap */
export function openLine() {
  allowSpeech();
  try {
    face = document.createElement('video');
    face.setAttribute('playsinline', ''); face.playsInline = true; face.src = SILENCE;
    void face.play().catch(() => { /* she shows "Tap to hear Hannah" then */ });
  } catch { face = null; }
  try { line ||= new Audio(); line.src = SILENCE; void line.play().catch(() => { /* asked again at the next tap */ }); } catch { /* the device's voice then */ }
}
export function hush() { turn++; stopSpeaking(); if (line) { line.onended = line.onerror = null; line.pause(); } stopped?.(); }
/** plays a sound to its end; false = it could not be played */
const play = (sound: Blob) => new Promise<boolean>((ok) => {
  const url = URL.createObjectURL(sound), a = (line ||= new Audio());
  const end = (good: boolean) => { URL.revokeObjectURL(url); a.onended = a.onerror = stopped = null; ok(good); };
  stopped = () => end(true);
  a.onended = () => end(true); a.onerror = () => end(false);
  a.src = url; a.play().catch(() => end(false));
});
const ask = async (body: object, ms: number) => {
  const ctrl = new AbortController(), t = window.setTimeout(() => ctrl.abort(), ms);
  try { const r = await fetch(apiUrl('/api/speak.php'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctrl.signal }); return { r, blob: r.ok ? await r.blob() : null }; }
  finally { window.clearTimeout(t); }
};
let recorded: Promise<Set<string>> | null = null;
const RECORDED: Record<string, string> = { iw: 'he', 'zh-CN': 'zh', 'zh-TW': 'zh' };
/** false = there is no recording of this line in this language: use sayIn */
export async function sayLine(english: string, lang: string, started: () => void): Promise<boolean> {
  hush();
  const mine = turn, code = RECORDED[lang] || lang;
  try {
    recorded ||= ask({ list: true }, 6000).then(async ({ blob }) => new Set<string>(blob ? JSON.parse(await blob.text()).languages : [])).catch(() => { recorded = null; return new Set<string>(); });
    if (!(await recorded).has(code)) return mine !== turn;
    const { blob } = await ask({ en: english, lang: code }, 12000);
    if (mine !== turn) return true;
    if (!blob || !blob.type.startsWith('audio')) return false;
    started();
    return (await play(blob)) || mine !== turn;
  } catch { return mine !== turn; }
}
export async function sayIn(text: string, lang: string): Promise<boolean> {
  hush();
  const mine = turn, words = text.replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 880);
  const device = () => new Promise<boolean>((ok) => { speak(text, lang, ok); });
  if (!SERVER.has(lang) || serverOff) return device();
  try {
    const { r, blob } = await ask({ text: words, lang }, 26000);
    if (mine !== turn) return true;
    if (!blob) { if (r.status === 404 || r.status === 402) serverOff = true; return device(); }
    return (await play(blob)) || mine !== turn ? true : await device();
  } catch { return mine === turn ? device() : true; }
}
/** Hannah's new sentences in the English call (a hotel's live prices): the device's voice, but never a man's. false = not said */
export async function sayWoman(text: string, lang: string): Promise<boolean> {
  hush();
  const mine = turn;
  let { voice, none } = await voiceFor(lang), say = lang;
  if ((none || (voice && isMan(voice.name))) && lang !== 'en') { say = 'en'; ({ voice, none } = await voiceFor('en')); }
  if (mine !== turn) return true;
  if (none || (voice && isMan(voice.name))) return false;
  return new Promise<boolean>((ok) => { stopped = () => { stopped = null; ok(true); }; speak(text, say, (good) => { stopped = null; ok(good); }); });
}
