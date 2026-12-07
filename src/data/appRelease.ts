/**
 * The Android app offered on tripgalileo.com/app and in the footer.
 * After building a new APK (cd mobile && npm run android:apk), copy it to public/download/TripGalileo.apk
 * and update the version and size here. The QR code points at /app, so it never needs to change.
 */
export const ANDROID_APP = {
  version: '1.3',
  size: '1.3 MB',
  minAndroid: '8.0',
  file: '/download/TripGalileo.apk',
  page: '/app',
  qr: '/images/app/tripgalileo-app-qr.svg'
};
