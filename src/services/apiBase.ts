/**
 * Where the site's server endpoints live (/api/*.php).
 *
 * On the website they are on the same origin, so this is empty and every call stays relative.
 * The mobile app (mobile/, Capacitor) carries its own copy of the site and is built with
 * VITE_API_ORIGIN=https://tripgalileo.com, so the same calls go to the live server.
 */
export const API_ORIGIN = ((import.meta.env.VITE_API_ORIGIN as string | undefined) || '').replace(/\/+$/, '');

/** true inside the Android / iPhone app build (VITE_APP_PREVIEW=1 shows the app look on the dev server) */
export const IS_APP = API_ORIGIN !== '' || import.meta.env.VITE_APP_PREVIEW === '1';

export const apiUrl = (path: string) => API_ORIGIN + path;
