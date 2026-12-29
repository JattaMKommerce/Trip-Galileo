/**
 * Phones: the page is laid out a little wider than the screen and fitted to it, so letters, cards and gaps are all
 * about 12% smaller and more of the computer's arrangement fits (owner 2026-12-29: "same as laptop").
 * Not in the Android app, tablets or computers.
 */
const MORE = 1.14;
export function fitPhones() {
  const meta = document.querySelector('meta[name="viewport"]');
  if (!meta || !window.matchMedia('(pointer: coarse)').matches) return;
  const fit = () => {
    const wide = window.matchMedia('(orientation: landscape)').matches;
    const side = wide ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
    const phone = Math.min(screen.width, screen.height) < 600;
    // an iPhone would jump closer at every box it types in; this stops that, two fingers still zoom
    const still = /iPhone/.test(navigator.userAgent) ? `, maximum-scale=${(1 / MORE).toFixed(3)}` : '';
    const v = phone && !wide ? `width=${Math.round(side * MORE)}${still}` : 'width=device-width, initial-scale=1';
    if (meta.getAttribute('content') !== v) meta.setAttribute('content', v);
  };
  fit();
  window.matchMedia('(orientation: landscape)').addEventListener?.('change', fit);
}
