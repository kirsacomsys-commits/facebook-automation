import { initializeApp, getApps } from 'firebase/app';
import { getAuth, setPersistence, browserLocalPersistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';
import { getAnalytics, isSupported, type Analytics } from 'firebase/analytics';

// Firebase Web config is public client configuration, not an Admin SDK credential.
// Environment values can override these project-specific defaults at build time.
const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyDayvfeurOcsH-xlBWK4z_7w8kKkD419gU',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'aipect-command-centre.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'aipect-command-centre',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'aipect-command-centre.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '357262465575',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:357262465575:web:c353453670310af3470c02',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-E03XSJV12Y'
};

export const firebaseConfigured = Boolean(
  config.apiKey && config.authDomain && config.projectId && config.appId
);

const app = firebaseConfigured ? (getApps()[0] ?? initializeApp(config)) : null;
export const auth = app ? getAuth(app) : null;
export const db = app ? getFirestore(app) : null;

if (auth) {
  void setPersistence(auth, browserLocalPersistence).catch((error: unknown) => {
    console.error('Firebase Auth persistence initialization failed', error);
  });
}

const appCheckKey = import.meta.env.VITE_RECAPTCHA_V3_SITE_KEY;
if (app && appCheckKey) {
  initializeAppCheck(app, {
    provider: new ReCaptchaV3Provider(appCheckKey),
    isTokenAutoRefreshEnabled: true
  });
}

export const appCheckConfigured = Boolean(app && appCheckKey);

// Analytics is optional and only starts in supported browser environments.
export let analytics: Analytics | null = null;
export const analyticsReady: Promise<boolean> = app
  ? isSupported()
      .then((supported) => {
        if (!supported) return false;
        analytics = getAnalytics(app);
        return true;
      })
      .catch(() => false)
  : Promise.resolve(false);

export function firebaseStatus(): string {
  if (!firebaseConfigured) return 'Firebase web configuration missing';
  if (!appCheckConfigured) return 'Firebase configured · App Check setup required';
  return 'Firebase client configured · Firestore rules enforced';
}
