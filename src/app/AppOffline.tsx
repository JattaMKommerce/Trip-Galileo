import React, { useEffect, useRef, useState } from 'react';
import { WifiOff } from 'lucide-react';

/**
 * In the app: when the phone loses its connection, a "No internet" screen with Galileo the dog
 * (public/offline-dog.js, loaded when the app starts so it is there offline). It goes away by itself
 * when the connection is back.
 */

type DogApi = { mount: (c: HTMLCanvasElement) => () => void };

/** loads the dog while there is still a connection */
export function preloadOfflineDog() {
  if ((window as unknown as { TGDog?: DogApi }).TGDog || document.getElementById('tg-dog-js')) return;
  const s = document.createElement('script');
  s.id = 'tg-dog-js';
  s.src = '/offline-dog.js';
  s.async = true;
  document.head.appendChild(s);
}

async function reachable() {
  try {
    const r = await fetch(`/favicon.svg?ping=${Date.now()}`, { cache: 'no-store' });
    return r.ok;
  } catch {
    return false;
  }
}

export const AppOffline: React.FC = () => {
  const [offline, setOffline] = useState(() => typeof navigator !== 'undefined' && navigator.onLine === false);
  const [checking, setChecking] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const down = () => setOffline(true);
    const up = async () => { if (await reachable()) setOffline(false); };
    window.addEventListener('offline', down);
    window.addEventListener('online', up);
    return () => { window.removeEventListener('offline', down); window.removeEventListener('online', up); };
  }, []);

  // while offline: check every few seconds (some phones never send "online")
  useEffect(() => {
    if (!offline) return;
    const t = setInterval(async () => { if (await reachable()) setOffline(false); }, 5000);
    return () => clearInterval(t);
  }, [offline]);

  useEffect(() => {
    const dog = (window as unknown as { TGDog?: DogApi }).TGDog;
    if (!offline || !canvas.current || !dog) return;
    return dog.mount(canvas.current);
  }, [offline]);

  if (!offline) return null;
  const hasDog = !!(window as unknown as { TGDog?: DogApi }).TGDog;
  return (
    <div className="offl" role="alertdialog" aria-labelledby="offl-title">
      {hasDog ? <canvas ref={canvas} className="offl-dog" aria-label="Galileo the dog. Tap to play while you wait." /> : <span className="offl-icon"><WifiOff size={34} /></span>}
      <h2 id="offl-title">No internet connection</h2>
      <p>Check your Wi-Fi or mobile data. We'll reconnect by ourselves.</p>
      <button
        type="button"
        className="app-btn is-primary"
        disabled={checking}
        onClick={async () => { setChecking(true); const ok = await reachable(); setChecking(false); if (ok) setOffline(false); }}
      >
        {checking ? 'Checking…' : 'Try again'}
      </button>
    </div>
  );
};
