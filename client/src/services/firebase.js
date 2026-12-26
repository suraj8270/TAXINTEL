import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  browserLocalPersistence,
  setPersistence,
} from 'firebase/auth';

const configuredAuthDomain =
  import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'taxintel-demo.firebaseapp.com';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'demo-api-key',
  authDomain: configuredAuthDomain,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'taxintel-demo',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'taxintel-demo.appspot.com',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '000000000000',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:000000000000:web:000000000000',
};

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);

export const auth = getAuth(app);
// Ensure persistent first-party local storage across Edge/Safari tabs
setPersistence(auth, browserLocalPersistence).catch(() => {
  // Ignore when browser disables storage (private mode fallback handled by Firebase)
});

export const authDomain = configuredAuthDomain;
export const isSameOriginAuth =
  typeof window !== 'undefined' &&
  configuredAuthDomain.toLowerCase() === window.location.hostname.toLowerCase();

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
export default app;