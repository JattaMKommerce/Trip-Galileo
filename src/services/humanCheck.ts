/**
 * The human check before sending an OTP, creating an account, checking a password or sending a reset
 * code (public/api/secure.php). It runs by itself: as soon as a sign-in screen opens, the phone or
 * browser fetches a puzzle and solves it in the background, so it is usually ready before the person
 * taps the button. Nothing is sent to another company.
 */
import { solveHumanCheck } from './humanCheckSolve';

export interface HumanProof {
  salt: string;
  bits: number;
  expires: number;
  sig: string;
  nonce: string;
}
type Challenge = Omit<HumanProof, 'nonce'>;
export type HumanState = 'idle' | 'working' | 'ready' | 'error';

function solveOffThread(salt: string, bits: number): Promise<string> {
  return new Promise((resolve, reject) => {
    let worker: Worker | null = null;
    try {
      worker = new Worker(new URL('./humanCheck.worker.ts', import.meta.url), { type: 'module' });
    } catch {
      worker = null;
    }
    if (worker) {
      const w = worker;
      const t = window.setTimeout(() => { w.terminate(); reject(new Error('timeout')); }, 60000);
      w.onmessage = (e: MessageEvent<{ nonce: string | null }>) => {
        clearTimeout(t);
        w.terminate();
        if (e.data.nonce) resolve(e.data.nonce);
        else reject(new Error('unsolved'));
      };
      w.onerror = () => { clearTimeout(t); w.terminate(); solveInSlices(salt, bits).then(resolve, reject); };
      w.postMessage({ salt, bits });
      return;
    }
    solveInSlices(salt, bits).then(resolve, reject);
  });
}

/** no workers (very old phones): small slices that leave the screen responsive */
function solveInSlices(salt: string, bits: number): Promise<string> {
  return new Promise((resolve) => {
    let from = 0;
    const step = () => {
      const r = solveHumanCheck(salt, bits, from, from + 20000);
      if (r !== null) return resolve(r);
      from += 20000;
      setTimeout(step, 0);
    };
    step();
  });
}

export function createHumanCheck(fetchChallenge: () => Promise<Partial<Challenge> & { status?: string }>) {
  let proof: HumanProof | null = null;
  let pending: Promise<HumanProof> | null = null;
  let state: HumanState = 'idle';
  const listeners = new Set<(s: HumanState) => void>();
  const set = (s: HumanState) => { state = s; listeners.forEach((l) => l(s)); };
  const fresh = (p: HumanProof | null) => !!p && p.expires * 1000 - Date.now() > 60000;

  const prepare = (): Promise<HumanProof> => {
    if (fresh(proof)) return Promise.resolve(proof as HumanProof);
    if (pending) return pending;
    set('working');
    pending = (async () => {
      const c = await fetchChallenge();
      if (c.status !== 'success' || !c.salt || !c.sig || !c.bits || !c.expires) throw new Error('challenge');
      const nonce = await solveOffThread(c.salt, c.bits);
      proof = { salt: c.salt, bits: c.bits, expires: c.expires, sig: c.sig, nonce };
      set('ready');
      return proof;
    })();
    pending.catch(() => set('error')).finally(() => { pending = null; });
    return pending;
  };

  return {
    /** start solving now (when a sign-in screen opens) */
    prepare: () => { prepare().catch(() => undefined); },
    /** a solved check for one request (each can be used once); the next one starts solving right away */
    take: async (): Promise<HumanProof> => {
      const p = await prepare();
      proof = null;
      set('working');
      setTimeout(() => { prepare().catch(() => undefined); }, 50);
      return p;
    },
    state: () => state,
    subscribe: (fn: (s: HumanState) => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; }
  };
}
