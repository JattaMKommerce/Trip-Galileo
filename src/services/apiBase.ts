/**
 * Where the site's server endpoints live (/api/*.php), and whether this is the phone app.
 *
 * The Android app (mobile/, Capacitor 1.3 and later) opens the live tripgalileo.com itself, so every
 * change pushed to the website reaches the app at once, with no new install. The app adds
 * "TripGalileoApp/<version>" to its user agent: that is how the site knows to show the app look.
 * The endpoints are then on the same origin, so API_ORIGIN stays empty.
 *
 * (Builds made with VITE_API_ORIGIN=https://tripgalileo.com carry their own copy of the site: app 1.2 and
 * earlier worked that way, and it is still possible for an offline build.)
 */
export const API_ORIGIN = ((import.meta.env.VITE_API_ORIGIN as string | undefined) || '').replace(/\/+$/, '');

const UA_APP = typeof navigator !== 'undefined' ? /TripGalileoApp\/([\d.]+)/.exec(navigator.userAgent) : null;

/** the installed app's own version ("1.3"), or '' on the website */
export const APP_SHELL_VERSION = UA_APP ? UA_APP[1] : '';

/** true inside the Android / iPhone app (VITE_APP_PREVIEW=1 shows the app look on the dev server) */
export const IS_APP = API_ORIGIN !== '' || !!UA_APP || import.meta.env.VITE_APP_PREVIEW === '1';

export const apiUrl = (path: string) => API_ORIGIN + path;
