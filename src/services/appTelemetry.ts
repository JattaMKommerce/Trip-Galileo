/**
 * The app tells TripGalileo's CRM about itself (the CRM's "Mobile app" page): when it is opened, who
 * signed in on it, which phone it is on, and, only after the customer allows location, where it is.
 * Only in the TripGalileo app; the website sends nothing. POST /api/app.php (see that file).
 */
import { APP_SHELL_VERSION, apiUrl } from './apiBase';
import { installId } from './installId';

type Perm = 'granted' | 'denied' | 'prompt' | '';
interface Where { lat: number; lng: number; accuracy: number }

interface GeoPlugin {
  checkPermissions(): Promise<{ location: string; coarseLocation?: string }>;
  requestPermissions(o?: { permissions: string[] }): Promise<{ location: string; coarseLocation?: string }>;
  getCurrentPosition(o?: { enableHighAccuracy?: boolean; timeout?: number; maximumAge?: number }): Promise<{ coords: { latitude: number; longitude: number; accuracy: number } }>;
}
interface DevicePlugin {
  getInfo(): Promise<{ model?: string; manufacturer?: string; operatingSystem?: string; osVersion?: string; webViewVersion?: string; platform?: string }>;
}

export const IN_APP = !!APP_SHELL_VERSION;

// A Capacitor plugin answers to any property, `then` included, so it must never be the value of a
// promise (awaiting it would wait forever): it is handed over inside an object.
async function pluginBox<T>(name: string): Promise<{ p: T } | null> {
  try {
    const { Capacitor, registerPlugin } = await import('@capacitor/core');
    return Capacitor.isPluginAvailable(name) ? { p: registerPlugin<T>(name) } : null;
  } catch {
    return null;
  }
}


async function device() {
  const box = await pluginBox<DevicePlugin>('Device');
  if (box) {
    const d = box.p;
    try {
      const i = await d.getInfo();
      return { maker: i.manufacturer || '', model: i.model || '', os: i.operatingSystem === 'ios' ? 'iOS' : i.operatingSystem === 'android' ? 'Android' : i.operatingSystem || '', os_version: i.osVersion || '', webview: i.webViewVersion || '' };
    } catch { /* fall back to what the browser says */ }
  }
  const ua = navigator.userAgent;
  const android = /Android\s([\d.]+)/.exec(ua);
  const ios = /OS (\d+[_\d]*) like Mac/.exec(ua);
  const model = /;\s*([^;)]+?)\s+Build\//.exec(ua) || /Android [\d.]+;\s*([^;)]+)\)/.exec(ua);
  const chrome = /Chrome\/([\d.]+)/.exec(ua);
  return {
    maker: ios ? 'Apple' : '',
    model: model ? model[1].trim() : ios ? (/iPad/.test(ua) ? 'iPad' : 'iPhone') : '',
    os: android ? 'Android' : ios ? 'iOS' : '',
    os_version: android ? android[1] : ios ? ios[1].replace(/_/g, '.') : '',
    webview: chrome ? chrome[1] : ''
  };
}

export async function locationPermission(): Promise<Perm> {
  const g = (await pluginBox<GeoPlugin>('Geolocation'))?.p || null;
  if (g) {
    try {
      const p = await g.checkPermissions();
      const v = p.location === 'granted' || p.coarseLocation === 'granted' ? 'granted' : p.location;
      return v === 'granted' || v === 'denied' ? v : 'prompt';
    } catch {
      return '';
    }
  }
  try {
    const p = await navigator.permissions.query({ name: 'geolocation' as PermissionName });
    return p.state as Perm;
  } catch {
    return '';
  }
}

/** the phone's position: the quick network fix first, then GPS when that does not come */
async function position(maximumAge: number): Promise<Where | null> {
  return (await positionOnce(maximumAge, false)) || (await positionOnce(maximumAge, true));
}

async function positionOnce(maximumAge: number, enableHighAccuracy: boolean): Promise<Where | null> {
  const g = (await pluginBox<GeoPlugin>('Geolocation'))?.p || null;
  try {
    if (g) {
      const p = await g.getCurrentPosition({ enableHighAccuracy, timeout: enableHighAccuracy ? 20000 : 10000, maximumAge });
      return { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy };
    }
    return await new Promise<Where | null>((resolve) =>
      navigator.geolocation.getCurrentPosition(
        (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }),
        () => resolve(null),
        { enableHighAccuracy, timeout: enableHighAccuracy ? 20000 : 10000, maximumAge }
      )
    );
  } catch {
    return null;
  }
}

async function send(event: string, extra: Record<string, unknown> = {}) {
  if (!IN_APP) return;
  const body = {
    install_id: installId(),
    event,
    platform: /iPhone|iPad/.test(navigator.userAgent) ? 'ios' : 'android',
    app_version: APP_SHELL_VERSION,
    device: await device(),
    language: navigator.language || '',
    timezone: (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return ''; } })(),
    screen: `${Math.round(screen.width)}x${Math.round(screen.height)}`,
    ...extra
  };
  try {
    await fetch(apiUrl('/api/app.php'), { method: 'POST', credentials: 'include', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    // offline: the next open reports again
  }
}

let lastOpen = 0;

/** the app was opened or came back after a while: report it (with the place, when allowed) */
export async function reportOpen() {
  if (!IN_APP || Date.now() - lastOpen < 30 * 60 * 1000) return;
  lastOpen = Date.now();
  const perm = await locationPermission();
  const where = perm === 'granted' ? await position(30 * 60 * 1000) : null;
  await send('open', { location_permission: perm, ...(where ? { location: where } : {}) });
}

/** someone signed in on this phone (the server takes who it was from the session) */
export function reportSignIn() {
  void send('signin');
}

/**
 * Asks the phone for location (the system's own prompt). Before calling this, the app explains why
 * on its own screen (AppPermissions). Reports the answer.
 */
export async function askLocation(): Promise<boolean> {
  const g = (await pluginBox<GeoPlugin>('Geolocation'))?.p || null;
  let granted = false;
  if (g) {
    try {
      const p = await g.requestPermissions({ permissions: ['location', 'coarseLocation'] });
      granted = p.location === 'granted' || p.coarseLocation === 'granted';
    } catch {
      granted = false;
    }
  }
  const where = granted || !g ? await position(0) : null;
  granted = granted || !!where;
  await send('location', { location_permission: granted ? 'granted' : 'denied', ...(where ? { location: where } : {}) });
  return granted;
}
