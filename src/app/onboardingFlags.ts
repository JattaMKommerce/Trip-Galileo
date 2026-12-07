// whether this phone has seen the app's welcome screen and the location note (AppOnboarding.tsx)
const FLAG = 'tg.app.onboarded';
const LOC_FLAG = 'tg.app.location-asked';

export const onboardingDone = () => { try { return localStorage.getItem(FLAG) === '1'; } catch { return true; } };
export const markOnboarded = () => { try { localStorage.setItem(FLAG, '1'); } catch { /* ignore */ } };
export const locationAsked = () => { try { return localStorage.getItem(LOC_FLAG) === '1'; } catch { return true; } };
export const markLocationAsked = () => { try { localStorage.setItem(LOC_FLAG, '1'); } catch { /* ignore */ } };
