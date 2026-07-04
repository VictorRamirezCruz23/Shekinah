/* ========================================
   USER REPOSITORY - Firebase CRUD operations
   Solo se encarga de comunicarse con la base de datos
   ======================================== */

import { db, auth } from '../../config/firebaseConfig.js';
import { 
    collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc,
    query, where, orderBy, limit, 
    addDoc, getCountFromServer, runTransaction
} from 'https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js';
import { 
    createUserWithEmailAndPassword, signInWithEmailAndPassword,
    signInWithPopup, GoogleAuthProvider, signOut,
    sendPasswordResetEmail, sendEmailVerification,
    updateProfile, updatePassword, reauthenticateWithCredential,
    EmailAuthProvider
} from 'https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js';
import { User } from '../classes/userModel.js';

const USERS_COLLECTION = 'users';

export const UserRepository = {
    // ========== CREATE ==========

    /**
     * Save user to Firestore
     */
    async save(userData) {
        const userRef = doc(db, USERS_COLLECTION, userData.id);
        await setDoc(userRef, userData);
        return { id: userData.id, ...userData };
    },

    /**
     * Create a new user document with auto-generated ID
     */
    async create(userData) {
        const userRef = await addDoc(collection(db, USERS_COLLECTION), userData);
        const docSnap = await getDoc(userRef);
        return { id: docSnap.id, ...docSnap.data() };
    },

    // ========== READ ==========

    /**
     * Get user by ID
     */
    async getById(userId) {
        if (!userId) return null;
        const userRef = doc(db, USERS_COLLECTION, userId);
        const docSnap = await getDoc(userRef);
        return docSnap.exists() ? { id: docSnap.id, ...docSnap.data() } : null;
    },

    /**
     * Get user by email
     */
    async getByEmail(email) {
        if (!email) return null;
        const q = query(
            collection(db, USERS_COLLECTION), 
            where('email', '==', email.toLowerCase().trim()), 
            limit(1)
        );
        const querySnapshot = await getDocs(q);
        return querySnapshot.empty ? null : { id: querySnapshot.docs[0].id, ...querySnapshot.docs[0].data() };
    },

    /**
     * Get all users (with optional filters)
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

        const q = query(collection(db, USERS_COLLECTION), ...constraints);
        const querySnapshot = await getDocs(q);
        
        const users = [];
        querySnapshot.forEach((doc) => {
            users.push({ id: doc.id, ...doc.data() });
        });
        return users;
    },

    /**
     * Get active users only
     */
    async getActiveUsers() {
        return await this.getAll({ isActive: true });
    },

    /**
     * Get inactive users only
     */
    async getInactiveUsers() {
        return await this.getAll({ isActive: false });
    },

    /**
     * Get users by role
     */
    async getUsersByRole(role) {
        return await this.getAll({ role });
    },

    /**
     * Get total user count
     */
    async getCount(filters = {}) {
        let constraints = [];
        
        if (filters.role) {
            constraints.push(where('role', '==', filters.role));
        }
        if (filters.isActive !== undefined) {
            constraints.push(where('isActive', '==', filters.isActive));
        }

        const q = query(collection(db, USERS_COLLECTION), ...constraints);
        const snapshot = await getCountFromServer(q);
        return snapshot.data().count;
    },

    /**
     * Check if user exists
     */
    async exists(userId) {
        const user = await this.getById(userId);
        return !!user;
    },

    /**
     * Check if email is already registered
     */
    async emailExists(email) {
        const user = await this.getByEmail(email);
        return !!user;
    },

    // ========== UPDATE ==========

    /**
     * Update user
     */
    async update(userId, updateData) {
        if (!userId) throw new Error('User ID is required');
        
        const userRef = doc(db, USERS_COLLECTION, userId);
        await updateDoc(userRef, { 
            ...updateData, 
            updatedAt: new Date().toISOString() 
        });
        return await this.getById(userId);
    },

    /**
     * Update user status (activate/deactivate)
     */
    async updateStatus(userId, isActive) {
        return await this.update(userId, { isActive });
    },

    /**
     * Update user role
     */
    async updateRole(userId, role) {
        return await this.update(userId, { role });
    },

    /**
     * Update user profile photo
     */
    async updatePhoto(userId, photoURL) {
        return await this.update(userId, { photoURL });
    },

    /**
     * Update last login timestamp
     */
    async updateLastLogin(userId) {
        return await this.update(userId, { lastLogin: new Date().toISOString() });
    },

    /**
     * Mark email as verified
     */
    async verifyEmail(userId) {
        return await this.update(userId, { emailVerified: true });
    },

    // ========== DELETE ==========

    /**
     * Delete user
     */
    async delete(userId) {
        if (!userId) throw new Error('User ID is required');
        const userRef = doc(db, USERS_COLLECTION, userId);
        await deleteDoc(userRef);
        return true;
    },

    /**
     * Delete multiple users (batch)
     */
    async deleteMany(userIds) {
        if (!userIds || userIds.length === 0) return true;
        
        const batch = db.batch();
        for (const userId of userIds) {
            const userRef = doc(db, USERS_COLLECTION, userId);
            batch.delete(userRef);
        }
        await batch.commit();
        return true;
    },

    // ========== AUTHENTICATION ==========

    /**
     * Register user with email/password
     */
    async registerWithEmail(email, password, userData) {
        // Create auth user
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const firebaseUser = userCredential.user;

        // Update profile
        const fullName = `${userData.firstName || ''} ${userData.lastName || ''}`.trim();
        await updateProfile(firebaseUser, { 
            displayName: fullName || email,
            photoURL: userData.photoURL || null
        });

        // Send verification email
        await sendEmailVerification(firebaseUser);

        // Save to Firestore
        const userToSave = {
            id: firebaseUser.uid,
            firstName: userData.firstName || '',
            lastName: userData.lastName || '',
            email: firebaseUser.email,
            photoURL: userData.photoURL || '',
            role: userData.role || 'user',
            isActive: true,
            emailVerified: false,
            provider: 'email',
            createdAt: new Date().toISOString(),
            lastLogin: null,
            updatedAt: null
        };

        await this.save(userToSave);

        return { 
            user: firebaseUser, 
            userData: userToSave 
        };
    },

    /**
     * Login with email/password
     */
    async loginWithEmail(email, password) {
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        const firebaseUser = userCredential.user;
        
        let userData = await this.getById(firebaseUser.uid);
        
        if (userData) {
            // Update last login and sync email verification
            await this.update(firebaseUser.uid, { 
                lastLogin: new Date().toISOString(),
                emailVerified: firebaseUser.emailVerified
            });
            userData = await this.getById(firebaseUser.uid);
        }

        return { 
            user: firebaseUser, 
            userData: userData || null 
        };
    },

    /**
     * Login with Google
     */
    async loginWithGoogle() {
        const provider = new GoogleAuthProvider();
        const userCredential = await signInWithPopup(auth, provider);
        const firebaseUser = userCredential.user;

        let userData = await this.getById(firebaseUser.uid);

        if (!userData) {
            // Create new user if doesn't exist
            const nameParts = firebaseUser.displayName?.split(' ') || [];
            const firstName = nameParts[0] || '';
            const lastName = nameParts.slice(1).join(' ') || '';

            userData = {
                id: firebaseUser.uid,
                firstName: firstName,
                lastName: lastName,
                email: firebaseUser.email,
                photoURL: firebaseUser.photoURL || '',
                role: 'user',
                isActive: true,
                emailVerified: firebaseUser.emailVerified,
                provider: 'google',
                createdAt: new Date().toISOString(),
                lastLogin: new Date().toISOString(),
                updatedAt: null
            };
            await this.save(userData);
        } else {
            // Update existing user
            await this.update(firebaseUser.uid, { 
                lastLogin: new Date().toISOString() 
            });
            userData = await this.getById(firebaseUser.uid);
        }

        return { 
            user: firebaseUser, 
            userData: userData 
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
     * Reauthenticate user (for sensitive operations)
     */
    async reauthenticate(email, password) {
        const credential = EmailAuthProvider.credential(email, password);
        const user = auth.currentUser;
        if (!user) throw new Error('No user logged in');
        await reauthenticateWithCredential(user, credential);
        return true;
    },

    /**
     * Update user password
     */
    async updateUserPassword(newPassword) {
        const user = auth.currentUser;
        if (!user) throw new Error('No user logged in');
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
            'auth/user-not-found': 'Usuario no encontrado',
            'auth/wrong-password': 'Contraseña incorrecta',
            'auth/popup-closed-by-user': 'Ventana de Google cerrada',
            'auth/too-many-requests': 'Demasiados intentos, intente más tarde',
            'auth/network-request-failed': 'Error de conexión, verifique su internet',
            'auth/requires-recent-login': 'Por seguridad, inicie sesión nuevamente'
        };
        return new Error(errors[error.code] || `Error de autenticación: ${error.message}`);
    }
};