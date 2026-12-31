import React from 'react';
import { Compass, Share, PlusSquare, Download, FileDown, ShieldCheck, Smartphone } from 'lucide-react';
import { usePageTitle } from '../router';
import { ANDROID_APP } from '../data/appRelease';
import '../styles/app-page.css';

/** the Android file is no use on an iPhone or iPad: they get the Home Screen steps */
const IOS = /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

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
            {IOS ? <a className="apg-btn" href="#iphone" data-testid="apg-iphone"><Smartphone size={18} /> See the iPhone steps</a> : <a className="apg-btn" href={ANDROID_APP.file} download="TripGalileo.apk">
              <Download size={18} /> Download the app
            </a>}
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
          <h2 id="iphone" style={{ marginTop: 48 }}>Using an iPhone or iPad?</h2>
          <p className="apg-note" style={{ marginTop: 0 }}>There is no App Store app yet. You can keep TripGalileo on your Home Screen instead: it opens this website with one tap, with nothing to download.</p>
          <ol className="apg-steps">
            <li><Compass size={20} /><div><strong>Open tripgalileo.com in Safari</strong><span>Use the Safari browser on your iPhone or iPad.</span></div></li>
            <li><Share size={20} /><div><strong>Tap Share</strong><span>It is the square with an arrow pointing up. On newer iPhones, tap the three dots first.</span></div></li>
            <li><PlusSquare size={20} /><div><strong>Tap Add to Home Screen</strong><span>Scroll down the list to find it, then tap Add. The TripGalileo icon appears with your apps.</span></div></li>
          </ol>
        </div>
      </section>
    </div>
  );
};
