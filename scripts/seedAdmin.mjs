/* ========================================================
   SEED ADMIN GENÉRICO — SHEKINAH Logistics
   Ejecutar con: npm run seed:admin
   Crea o verifica la cuenta administrativa inicial en Firebase Auth + Firestore
   ======================================================== */

import fs from 'node:fs';
import path from 'node:path';
import { initializeApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { getFirestore, doc, setDoc, getDoc } from 'firebase/firestore';

function loadEnv() {
    const envPath = path.resolve(process.cwd(), '.env');
    if (!fs.existsSync(envPath)) {
        throw new Error('No se encontró el archivo .env en la raíz del proyecto.');
    }
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    const env = {};
    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const idx = trimmed.indexOf('=');
        if (idx > 0) {
            env[trimmed.slice(0, idx).trim()] = trimmed.slice(idx + 1).trim();
        }
    }
    return env;
}

const env = loadEnv();
const firebaseConfig = {
    apiKey: env.VITE_FIREBASE_API_KEY,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: env.VITE_FIREBASE_APP_ID,
};

const GENERIC_ADMIN = {
    email: process.env.SEED_ADMIN_EMAIL || 'admin@shekinahlogistics.mx',
    password: process.env.SEED_ADMIN_PASSWORD || 'ShekinahAdmin2026!',
    firstName: 'Administrador',
    lastName: 'SHEKINAH',
    phone: '5563532420',
};

async function run() {
    const app = initializeApp(firebaseConfig);
    const auth = getAuth(app);
    const db = getFirestore(app);

    let user = null;
    try {
        const cred = await createUserWithEmailAndPassword(auth, GENERIC_ADMIN.email, GENERIC_ADMIN.password);
        user = cred.user;
        await updateProfile(user, { displayName: `${GENERIC_ADMIN.firstName} ${GENERIC_ADMIN.lastName}` });
        console.log('✅ Usuario admin creado en Firebase Auth:', user.uid);
    } catch (err) {
        if (err.code === 'auth/email-already-in-use') {
            const cred = await signInWithEmailAndPassword(auth, GENERIC_ADMIN.email, GENERIC_ADMIN.password);
            user = cred.user;
            console.log('ℹ️ El usuario admin ya existía en Firebase Auth:', user.uid);
        } else {
            throw err;
        }
    }

    const adminRef = doc(db, 'admins', user.uid);
    const snap = await getDoc(adminRef);
    const now = new Date().toISOString();

    if (!snap.exists()) {
        await setDoc(adminRef, {
            id: user.uid,
            firstName: GENERIC_ADMIN.firstName,
            lastName: GENERIC_ADMIN.lastName,
            email: GENERIC_ADMIN.email,
            photoURL: '',
            role: 'super_admin',
            isActive: true,
            emailVerified: true,
            provider: 'email',
            createdAt: now,
            lastLogin: null,
            updatedAt: now,
            phone: GENERIC_ADMIN.phone,
            permissions: {
                canManageUsers: true,
                canManageAdmins: true,
                canViewReports: true,
                canManageOperations: true,
                canManageSettings: true,
                canDeleteData: true,
            },
        });
        console.log('✅ Documento super_admin guardado en Firestore: admins/' + user.uid);
    } else {
        console.log('ℹ️ Documento admin ya existe en Firestore: admins/' + user.uid);
    }

    console.log('\nCredenciales listas para iniciar sesión en /iniciarSesion:');
    console.log('  Email:      ' + GENERIC_ADMIN.email);
    console.log('  Contraseña: ' + GENERIC_ADMIN.password);
    process.exit(0);
}

run().catch((err) => {
    console.error('❌ Error creando admin genérico:', err.code || err.message);
    process.exit(1);
});
