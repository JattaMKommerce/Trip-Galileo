import React from 'react';
import { Download, FileDown, ShieldCheck, Smartphone } from 'lucide-react';
import { usePageTitle } from '../router';
import { ANDROID_APP } from '../data/appRelease';
import '../styles/app-page.css';

/** tripgalileo.com/app: download the Android app (the footer's QR code opens this page). */
export const AppPage: React.FC = () => {
  usePageTitle('TripGalileo app for Android', 'Download the TripGalileo app for Android: explore destinations, plan trips and chat with Lexi.');
  return (
    <div className="site-content-white">
      <section className="apg">
        <div className="container apg-inner">
          <div className="apg-main">
            <span className="apg-kicker"><Smartphone size={15} /> Android app</span>
            <h1>TripGalileo for Android</h1>
            <p className="apg-lede">Explore destinations, plan your trip and chat with Lexi, all from your phone.</p>
            <a className="apg-btn" href={ANDROID_APP.file} download="TripGalileo.apk">
              <Download size={18} /> Download the app
            </a>
            <p className="apg-meta">Version {ANDROID_APP.version} · {ANDROID_APP.size} · Android {ANDROID_APP.minAndroid} or newer</p>
          </div>
          <figure className="apg-qr">
            <img src={ANDROID_APP.qr} alt="QR code that opens tripgalileo.com/app" width={180} height={180} />
            <figcaption>On a computer? Scan this with your Android phone's camera.</figcaption>
          </figure>
        </div>
      </section>
      <section className="apg-steps-wrap">
        <div className="container">
          <h2>How to install</h2>
          <ol className="apg-steps">
            <li><FileDown size={20} /><div><strong>Download and open the file</strong><span>Chrome warns about every app downloaded outside the Play Store: tap "Download anyway". Then tap Open, or find TripGalileo.apk in your Downloads.</span></div></li>
            <li><ShieldCheck size={20} /><div><strong>Allow the install if Android asks</strong><span>Android asks once before it installs an app that isn't from the Play Store. Choose Settings, turn on "Allow from this source", then go back.</span></div></li>
            <li><Smartphone size={20} /><div><strong>Open TripGalileo</strong><span>Tap Install, then Open. Later versions install over this one, so you only do this once.</span></div></li>
          </ol>
          <p className="apg-note">Using an iPhone? The app is Android only for now. Everything in it also works on this website.</p>
        </div>
      </section>
    </div>
  );
};
