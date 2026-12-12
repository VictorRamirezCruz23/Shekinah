/* ========================================
   ADMIN REPOSITORY - Solo comunicación con Firebase
   ======================================== */

import { db, auth, getSecondaryAuth } from '../config/firebaseConfig.js';
import { 
    collection, doc, getDoc, getDocs, setDoc, updateDoc,
    query, where, limit
} from 'firebase/firestore';
import { 
    createUserWithEmailAndPassword, signInWithEmailAndPassword,
    signOut, sendPasswordResetEmail, sendEmailVerification,
    updateProfile
} from 'firebase/auth';

const ADMINS_COLLECTION = 'admins';

export const AdminRepository = {
    // ========== CREATE ==========

    async save(adminData) {
        if (!adminData.id) {
            throw new Error('El campo id es requerido para guardar un administrador');
        }
        const adminRef = doc(db, ADMINS_COLLECTION, adminData.id);
        await setDoc(adminRef, adminData);
        return { id: adminData.id, ...adminData };
    },

    // ========== READ ==========

    async getById(adminId) {
        if (!adminId) return null;
        const adminRef = doc(db, ADMINS_COLLECTION, adminId);
        const docSnap = await getDoc(adminRef);
        return docSnap.exists() ? { id: docSnap.id, ...docSnap.data() } : null;
    },

    async getByEmail(email) {
        if (!email) return null;
        const q = query(
            collection(db, ADMINS_COLLECTION), 
            where('email', '==', email.toLowerCase().trim()), 
            limit(1)
        );
        const querySnapshot = await getDocs(q);
        return querySnapshot.empty ? null : { id: querySnapshot.docs[0].id, ...querySnapshot.docs[0].data() };
    },

    // ========== AUTHENTICATION ==========

    async registerWithEmail(email, password, adminData) {
        console.log('📝 registerWithEmail:', { email });
        const secondaryAuth = getSecondaryAuth();
        
        try {
            // 1. Crear usuario en Firebase Auth usando instancia secundaria (no cierra sesión del admin actual)
            const userCredential = await createUserWithEmailAndPassword(secondaryAuth, email, password);
            const firebaseUser = userCredential.user;

            // 2. Actualizar perfil (Base64 se guarda en Firestore, no en Auth photoURL)
            const fullName = `${adminData.firstName || ''} ${adminData.lastName || ''}`.trim();
            const rawPhoto = adminData.photoURL || '';
            const authPhotoURL = rawPhoto && !rawPhoto.startsWith('data:') && rawPhoto.length < 500 ? rawPhoto : null;
            await updateProfile(firebaseUser, { 
                displayName: fullName || email,
                photoURL: authPhotoURL
            });

            // 3. Enviar email de verificación
            await sendEmailVerification(firebaseUser);

            // 4. Crear objeto admin con TODOS los campos necesarios
            const adminToSave = {
                id: firebaseUser.uid,
                firstName: adminData.firstName || '',
                lastName: adminData.lastName || '',
                email: firebaseUser.email,
                photoURL: adminData.photoURL || '',
                role: 'admin',
                isActive: true,
                emailVerified: false,
                provider: 'email',
                createdAt: new Date().toISOString(),
                lastLogin: null,
                updatedAt: null,
                phone: adminData.phone || '',
                permissions: {
                    canManageUsers: true,
                    canManageAdmins: false,
                    canViewReports: true,
                    canManageOperations: true,
                    canManageSettings: false,
                    canDeleteData: false
                }
            };

            // 5. Guardar en Firestore (autenticado como el admin actual en la instancia principal)
            console.log('💾 Guardando admin en Firestore:', adminToSave);
            await this.save(adminToSave);

            // 6. Obtener el admin guardado para verificar
            const savedAdmin = await this.getById(firebaseUser.uid);
            console.log('✅ Admin guardado correctamente:', savedAdmin);

            return { 
                user: firebaseUser, 
                adminData: adminToSave 
            };
        } catch (error) {
            console.error('❌ Error en registerWithEmail:', error);
            throw error;
        } finally {
            await signOut(secondaryAuth).catch(() => {});
        }
    },

    // ========================================
    // LOGIN - SOLO AUTENTICA Y DEVUELVE DATOS
    // ========================================

    async loginWithEmail(email, password) {
        console.log('🔐 loginWithEmail:', { email });
        
        try {
            // 1. Autenticar con Firebase Auth
            const userCredential = await signInWithEmailAndPassword(auth, email, password);
            const firebaseUser = userCredential.user;
            console.log('✅ Usuario autenticado:', firebaseUser.uid);

            // 2. Buscar en Firestore si existe en la colección 'admins'
            let adminData = await this.getById(firebaseUser.uid);
            console.log('📦 Admin por ID:', adminData ? 'Encontrado' : 'No encontrado');
            
            // 3. Si no existe por ID, buscar por email
            if (!adminData) {
                adminData = await this.getByEmail(firebaseUser.email);
                console.log('📦 Admin por Email:', adminData ? 'Encontrado' : 'No encontrado');
            }
            
            // 4. Si existe, actualizar lastLogin
            if (adminData) {
                await this.update(firebaseUser.uid, { 
                    lastLogin: new Date().toISOString(),
                    emailVerified: firebaseUser.emailVerified
                });
                // Obtener datos actualizados
                adminData = await this.getById(firebaseUser.uid);
            }

            // 5. RETORNAR SOLO LOS DATOS (sin guardar sesión aquí)
            return { 
                user: firebaseUser, 
                adminData: adminData || null 
            };
        } catch (error) {
            console.error('❌ Error en loginWithEmail:', error);
            throw error;
        }
    },

    // ========== UPDATE ==========

    async update(adminId, updateData) {
        if (!adminId) throw new Error('Admin ID is required');
        
        const adminRef = doc(db, ADMINS_COLLECTION, adminId);
        await updateDoc(adminRef, { 
            ...updateData, 
            updatedAt: new Date().toISOString() 
        });
        return await this.getById(adminId);
    },

    // ========== LOGOUT ==========

    async logout() {
        await signOut(auth);
        return true;
    },

    // ========== UTILITY ==========

    getCurrentAuthUser() {
        return auth.currentUser;
    }
};