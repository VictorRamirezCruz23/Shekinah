/* ========================================
   COLLABORATOR REPOSITORY - Firebase CRUD operations
   Solo se encarga de comunicarse con la base de datos
   ======================================== */

import { db, auth, getSecondaryAuth } from '../config/firebaseConfig.js';
import { 
    collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc,
    query, where, orderBy, limit, 
    addDoc, getCountFromServer, runTransaction
} from 'firebase/firestore';
import { 
    createUserWithEmailAndPassword, signInWithEmailAndPassword,
    signInWithPopup, GoogleAuthProvider, signOut,
    sendPasswordResetEmail, sendEmailVerification,
    updateProfile, updatePassword, reauthenticateWithCredential,
    EmailAuthProvider
} from 'firebase/auth';
import { Collaborator } from '../classes/collaboratorModel.js';

const COLLABORATORS_COLLECTION = 'collaborators';

export const CollaboratorRepository = {
    // ========== CREATE ==========

    /**
     * Save collaborator to Firestore
     */
    async save(collaboratorData) {
        const collaboratorRef = doc(db, COLLABORATORS_COLLECTION, collaboratorData.id);
        await setDoc(collaboratorRef, collaboratorData);
        return { id: collaboratorData.id, ...collaboratorData };
    },

    /**
     * Create a new collaborator document with auto-generated ID
     */
    async create(collaboratorData) {
        const collaboratorRef = await addDoc(collection(db, COLLABORATORS_COLLECTION), collaboratorData);
        const docSnap = await getDoc(collaboratorRef);
        return { id: docSnap.id, ...docSnap.data() };
    },

    // ========== READ ==========

    /**
     * Get collaborator by ID
     */
    async getById(collaboratorId) {
        if (!collaboratorId) return null;
        const collaboratorRef = doc(db, COLLABORATORS_COLLECTION, collaboratorId);
        const docSnap = await getDoc(collaboratorRef);
        return docSnap.exists() ? { id: docSnap.id, ...docSnap.data() } : null;
    },

    /**
     * Get collaborator by email
     */
    async getByEmail(email) {
        if (!email) return null;
        const q = query(
            collection(db, COLLABORATORS_COLLECTION), 
            where('email', '==', email.toLowerCase().trim()), 
            limit(1)
        );
        const querySnapshot = await getDocs(q);
        return querySnapshot.empty ? null : { id: querySnapshot.docs[0].id, ...querySnapshot.docs[0].data() };
    },

    /**
     * Get all collaborators (with optional filters)
     */
    async getAll(filters = {}) {
        let constraints = [];
        
        // Filters
        if (filters.role) {
            constraints.push(where('role', '==', filters.role));
        }
        if (filters.isActive !== undefined) {
            constraints.push(where('isActive', '==', filters.isActive));
        }
        if (filters.provider) {
            constraints.push(where('provider', '==', filters.provider));
        }
        if (filters.emailVerified !== undefined) {
            constraints.push(where('emailVerified', '==', filters.emailVerified));
        }
        
        // Sorting
        if (filters.orderBy) {
            constraints.push(orderBy(filters.orderBy.field, filters.orderBy.direction || 'asc'));
        } else {
            constraints.push(orderBy('createdAt', 'desc'));
        }
        
        // Limit
        if (filters.limit) {
            constraints.push(limit(filters.limit));
        }

        const q = query(collection(db, COLLABORATORS_COLLECTION), ...constraints);
        const querySnapshot = await getDocs(q);
        
        const collaborators = [];
        querySnapshot.forEach((doc) => {
            collaborators.push({ id: doc.id, ...doc.data() });
        });
        return collaborators;
    },

    /**
     * Get active collaborators only
     */
    async getActiveCollaborators() {
        return await this.getAll({ isActive: true });
    },

    /**
     * Get inactive collaborators only
     */
    async getInactiveCollaborators() {
        return await this.getAll({ isActive: false });
    },

    /**
     * Get collaborators by role
     */
    async getCollaboratorsByRole(role) {
        return await this.getAll({ role });
    },

    /**
     * Get total collaborator count
     */
    async getCount(filters = {}) {
        let constraints = [];
        
        if (filters.role) {
            constraints.push(where('role', '==', filters.role));
        }
        if (filters.isActive !== undefined) {
            constraints.push(where('isActive', '==', filters.isActive));
        }

        const q = query(collection(db, COLLABORATORS_COLLECTION), ...constraints);
        const snapshot = await getCountFromServer(q);
        return snapshot.data().count;
    },

    /**
     * Check if collaborator exists
     */
    async exists(collaboratorId) {
        const collaborator = await this.getById(collaboratorId);
        return !!collaborator;
    },

    /**
     * Check if email is already registered
     */
    async emailExists(email) {
        const collaborator = await this.getByEmail(email);
        return !!collaborator;
    },

    // ========== UPDATE ==========

    /**
     * Update collaborator
     */
    async update(collaboratorId, updateData) {
        if (!collaboratorId) throw new Error('Collaborator ID is required');
        
        const collaboratorRef = doc(db, COLLABORATORS_COLLECTION, collaboratorId);
        await updateDoc(collaboratorRef, { 
            ...updateData, 
            updatedAt: new Date().toISOString() 
        });
        return await this.getById(collaboratorId);
    },

    /**
     * Update collaborator status (activate/deactivate)
     */
    async updateStatus(collaboratorId, isActive) {
        return await this.update(collaboratorId, { isActive });
    },

    /**
     * Update collaborator role
     */
    async updateRole(collaboratorId, role) {
        return await this.update(collaboratorId, { role });
    },

    /**
     * Update collaborator profile photo
     */
    async updatePhoto(collaboratorId, photoURL) {
        return await this.update(collaboratorId, { photoURL });
    },

    /**
     * Update last login timestamp
     */
    async updateLastLogin(collaboratorId) {
        return await this.update(collaboratorId, { lastLogin: new Date().toISOString() });
    },

    /**
     * Mark email as verified
     */
    async verifyEmail(collaboratorId) {
        return await this.update(collaboratorId, { emailVerified: true });
    },

    // ========== DELETE ==========

    /**
     * Delete collaborator
     */
    async delete(collaboratorId) {
        if (!collaboratorId) throw new Error('Collaborator ID is required');
        const collaboratorRef = doc(db, COLLABORATORS_COLLECTION, collaboratorId);
        await deleteDoc(collaboratorRef);
        return true;
    },

    /**
     * Delete multiple collaborators (batch)
     */
    async deleteMany(collaboratorIds) {
        if (!collaboratorIds || collaboratorIds.length === 0) return true;
        
        const batch = db.batch();
        for (const collaboratorId of collaboratorIds) {
            const collaboratorRef = doc(db, COLLABORATORS_COLLECTION, collaboratorId);
            batch.delete(collaboratorRef);
        }
        await batch.commit();
        return true;
    },

    // ========== AUTHENTICATION ==========

    /**
     * Register collaborator with email/password
     */
  // En collaboratorRepository.js - registerWithEmail

async registerWithEmail(email, password, collaboratorData) {
    console.log('📝 registerWithEmail - Datos recibidos:', collaboratorData); // Debug
    const secondaryAuth = getSecondaryAuth();

    try {
        // Create auth user en instancia secundaria (preserva la sesión del admin actual)
        const userCredential = await createUserWithEmailAndPassword(secondaryAuth, email, password);
        const firebaseUser = userCredential.user;

        // Update profile (Firebase Auth solo acepta URLs cortas; las fotos Base64 se guardan en Firestore)
        const fullName = `${collaboratorData.firstName || ''} ${collaboratorData.lastName || ''}`.trim();
        const rawPhoto = collaboratorData.photoURL || '';
        const authPhotoURL = rawPhoto && !rawPhoto.startsWith('data:') && rawPhoto.length < 500 ? rawPhoto : null;

        await updateProfile(firebaseUser, {
            displayName: fullName || email,
            photoURL: authPhotoURL,
        });

        // Send verification email
        await sendEmailVerification(firebaseUser);

        // Save to Firestore (autenticado como el admin actual en la instancia principal)
        const collaboratorToSave = {
            id: firebaseUser.uid,
            firstName: collaboratorData.firstName || '',
            lastName: collaboratorData.lastName || '',
            email: firebaseUser.email,
            photoURL: collaboratorData.photoURL || '',
            role: collaboratorData.role || 'collaborator', // ✅ Asegurar que sea 'collaborator'
            isActive: true,
            emailVerified: false,
            provider: 'email',
            createdAt: new Date().toISOString(),
            lastLogin: null,
            updatedAt: null
        };

        console.log('💾 Guardando en Firestore:', collaboratorToSave); // Debug

        await this.save(collaboratorToSave);

        return { 
            user: firebaseUser, 
            collaboratorData: collaboratorToSave 
        };
    } finally {
        await signOut(secondaryAuth).catch(() => {});
    }
},

    /**
     * Login with email/password
     */
    async loginWithEmail(email, password) {
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        const firebaseUser = userCredential.user;
        
        let collaboratorData = await this.getById(firebaseUser.uid);
        
        if (collaboratorData) {
            // Update last login and sync email verification
            await this.update(firebaseUser.uid, { 
                lastLogin: new Date().toISOString(),
                emailVerified: firebaseUser.emailVerified
            });
            collaboratorData = await this.getById(firebaseUser.uid);
        }

        return { 
            user: firebaseUser, 
            collaboratorData: collaboratorData || null 
        };
    },

    /**
     * Login with Google
     */
    async loginWithGoogle() {
        const provider = new GoogleAuthProvider();
        const userCredential = await signInWithPopup(auth, provider);
        const firebaseUser = userCredential.user;

        let collaboratorData = await this.getById(firebaseUser.uid);

        if (!collaboratorData) {
            // Create new collaborator if doesn't exist
            const nameParts = firebaseUser.displayName?.split(' ') || [];
            const firstName = nameParts[0] || '';
            const lastName = nameParts.slice(1).join(' ') || '';

            collaboratorData = {
                id: firebaseUser.uid,
                firstName: firstName,
                lastName: lastName,
                email: firebaseUser.email,
                photoURL: firebaseUser.photoURL || '',
                role: 'collaborator',
                isActive: true,
                emailVerified: firebaseUser.emailVerified,
                provider: 'google',
                createdAt: new Date().toISOString(),
                lastLogin: new Date().toISOString(),
                updatedAt: null
            };
            await this.save(collaboratorData);
        } else {
            // Update existing collaborator
            await this.update(firebaseUser.uid, { 
                lastLogin: new Date().toISOString() 
            });
            collaboratorData = await this.getById(firebaseUser.uid);
        }

        return { 
            user: firebaseUser, 
            collaboratorData: collaboratorData 
        };
    },

    /**
     * Reset password
     */
    async resetPassword(email) {
        await sendPasswordResetEmail(auth, email);
        return true;
    },

    /**
     * Logout
     */
    async logout() {
        await signOut(auth);
        return true;
    },

    /**
     * Get current auth user
     */
    getCurrentAuthUser() {
        return auth.currentUser;
    },

    /**
     * Reauthenticate collaborator (for sensitive operations)
     */
    async reauthenticate(email, password) {
        const credential = EmailAuthProvider.credential(email, password);
        const user = auth.currentUser;
        if (!user) throw new Error('No collaborator logged in');
        await reauthenticateWithCredential(user, credential);
        return true;
    },

    /**
     * Update collaborator password
     */
    async updateCollaboratorPassword(newPassword) {
        const user = auth.currentUser;
        if (!user) throw new Error('No collaborator logged in');
        await updatePassword(user, newPassword);
        return true;
    },

    // ========== ERROR HANDLING ==========

    /**
     * Handle auth errors
     */
    _handleAuthError(error) {
        const errors = {
            'auth/email-already-in-use': 'Este correo ya está registrado',
            'auth/invalid-email': 'Correo electrónico inválido',
            'auth/weak-password': 'La contraseña debe tener al menos 6 caracteres',
            'auth/user-not-found': 'Colaborador no encontrado',
            'auth/wrong-password': 'Contraseña incorrecta',
            'auth/popup-closed-by-user': 'Ventana de Google cerrada',
            'auth/too-many-requests': 'Demasiados intentos, intente más tarde',
            'auth/network-request-failed': 'Error de conexión, verifique su internet',
            'auth/requires-recent-login': 'Por seguridad, inicie sesión nuevamente'
        };
        return new Error(errors[error.code] || `Error de autenticación: ${error.message}`);
    }
};