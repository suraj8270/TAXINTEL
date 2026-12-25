import * as firebaseAdminModule from 'firebase-admin';
import { initializeApp, getApps, cert } from 'firebase-admin/app';

const admin = firebaseAdminModule?.default || firebaseAdminModule;

function initFirebaseAdmin() {
  try {
    if (getApps().length > 0) {
      return admin;
    }

    const projectId = process.env.FIREBASE_PROJECT_ID;
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const rawPrivateKey = process.env.FIREBASE_PRIVATE_KEY;

    if (projectId && clientEmail && rawPrivateKey) {
      const privateKey = rawPrivateKey.replace(/\\n/g, '\n');
      initializeApp({
        credential: cert({
          projectId,
          clientEmail,
          privateKey,
        }),
      });
    }
  } catch (err) {
    console.warn('[Firebase Admin] Initialization skipped:', err.message);
  }

  return admin;
}

const initializedAdmin = initFirebaseAdmin();

export default initializedAdmin;