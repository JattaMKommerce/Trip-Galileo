import { fitPhones } from './utils/phoneFit';
import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import './index.css';
import './styles/site.css';
import './styles/lux.css';
import './styles/voyage.css';
import './styles/experience.css';
import './styles/home.css';
import './styles/business.css';
import './styles/footer.css';
import './styles/explore.css';
import './styles/demo.css';
import './styles/buttons.css';
import './styles/contact.css';
import './styles/classic.css';
import './styles/welcome.css';
import './styles/app.css';
import './styles/language.css';
import './styles/compact.css';
import './styles/summer.css'; // the summer look: design tokens + type scale, loaded last
import './styles/phone.css'; // phones only: the same content as on a computer, fitted to a small screen
import { IS_APP, APP_SHELL_VERSION } from './services/apiBase';
import { startLanguage } from './utils/language';

// The phone app gets its own look (styles/app.css, all under html.is-app) and behaves like an app: no pinch zoom.
if (IS_APP) {
  document.documentElement.classList.add('is-app');
  document.querySelector('meta[name="viewport"]')?.setAttribute('content', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover');
} else fitPhones();

// The visitor's chosen language (if not English) is switched on before the first screen is drawn.
startLanguage();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// The installed app opens tripgalileo.com: its launch screen stays until the first screen is drawn.
if (APP_SHELL_VERSION) {
  requestAnimationFrame(() => setTimeout(() => {
    import('@capacitor/core')
      .then(({ Capacitor, registerPlugin }) => {
        if (Capacitor.isNativePlatform()) return registerPlugin<{ hide: (o?: { fadeOutDuration?: number }) => Promise<void> }>('SplashScreen').hide({ fadeOutDuration: 200 });
      })
      .catch(() => { /* the launch screen closes by itself anyway */ });
  }, 60));
}
