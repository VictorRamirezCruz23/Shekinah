/* ========================================
   FIREBASE CONFIG - SHEKINAH Logistics
   Configuración mediante variables de entorno Vite
   ======================================== */

import { initializeApp, getApps } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
    getFirestore,
    initializeFirestore,
    persistentLocalCache,
    persistentMultipleTabManager,
} from 'firebase/firestore';

const firebaseConfig = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID,
    measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);

let db;
try {
    db = initializeFirestore(app, {
        localCache: persistentLocalCache({
            tabManager: persistentMultipleTabManager(),
        }),
    });
} catch {
    db = getFirestore(app);
}

const SECONDARY_APP_NAME = 'shekinah-user-provisioning';

/**
 * Instancia secundaria de Auth para crear cuentas desde el panel admin
 * sin cerrar ni sobrescribir la sesión activa del administrador.
 */
export function getSecondaryAuth() {
    const existing = getApps().find((a) => a.name === SECONDARY_APP_NAME);
    const secondaryApp = existing || initializeApp(firebaseConfig, SECONDARY_APP_NAME);
    return getAuth(secondaryApp);
}

export { app, auth, db };
