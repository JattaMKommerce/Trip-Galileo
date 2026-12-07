/// <reference lib="webworker" />
/**
 * Solves the human check off the main thread: finds a number n so that SHA-256("salt:n") starts with
 * `bits` zero bits (public/api/secure.php checks the answer). About a quarter of a million tries: well
 * under a second on a phone, far too slow for a bot sending thousands of requests.
 */
import { solveHumanCheck } from './humanCheckSolve';

self.onmessage = (e: MessageEvent<{ salt: string; bits: number }>) => {
  const { salt, bits } = e.data;
  (self as unknown as Worker).postMessage({ nonce: solveHumanCheck(salt, bits) });
};
