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
import './styles/app.css';
import { IS_APP } from './services/apiBase';

// The phone app gets its own look (styles/app.css, all under html.is-app) and behaves like an app: no pinch zoom.
if (IS_APP) {
  document.documentElement.classList.add('is-app');
  document.querySelector('meta[name="viewport"]')?.setAttribute('content', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover');
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
