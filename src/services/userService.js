/* ========================================
   USER SERVICE - Business Logic & Validations
   Todas las reglas de negocio y validaciones
   ======================================== */

import { User, ROLES } from '../classes/userModel.js';
import { UserRepository } from '../repositories/userRepository.js';
import { CacheService, STORES } from '../services/cacheService.js';

export { ROLES };

export const UserService = {
    // ========== AUTHENTICATION ==========

    /**
     * Register new user
     */
    async register(userData, password) {
        // ========== VALIDACIONES ==========
        // 1. Validar nombre
        if (!userData.firstName || userData.firstName.trim().length < 2) {
            throw new Error('El nombre debe tener al menos 2 caracteres');
        }

        // 2. Validar apellido
        if (!userData.lastName || userData.lastName.trim().length < 2) {
            throw new Error('El apellido debe tener al menos 2 caracteres');
        }

        // 3. Validar email
        if (!userData.email || !this._validateEmail(userData.email)) {
            throw new Error('Correo electrónico inválido');
        }

        // 4. Validar contraseña
        if (!password || password.length < 6) {
            throw new Error('La contraseña debe tener al menos 6 caracteres');
        }

        // 5. Verificar si el usuario ya existe
        const normalizedEmail = userData.email.toLowerCase().trim();
        const existing = await UserRepository.getByEmail(normalizedEmail);
        if (existing) {
            throw new Error('Ya existe un usuario registrado con este correo');
        }

        // ========== CREACIÓN ==========
        // Crear instancia del usuario
        const user = new User({
            firstName: userData.firstName.trim(),
            lastName: userData.lastName.trim(),
            email: normalizedEmail,
            photoURL: userData.photoURL || '',
            role: userData.role || ROLES.USER,
            isActive: true,
            provider: 'email'
        });

        // Validar el modelo
        const validation = user.validateForRegistration();
        if (!validation.valid) {
            throw new Error(validation.errors.join(', '));
        }

        // Registrar en Firebase
        const result = await UserRepository.registerWithEmail(
            user.email, 
            password, 
            user.toFirestore()
        );

        // Limpiar cache
        await CacheService.clearCache(STORES.USERS);

        return result;
    },

    /**
     * Login user
     */
    async login(email, password, isGoogle = false) {
        // ========== VALIDACIONES ==========
        if (!isGoogle) {
            // Validar email
            if (!email || !this._validateEmail(email)) {
                throw new Error('Correo electrónico inválido');
            }
            
            // Validar contraseña
            if (!password) {
                throw new Error('La contraseña es requerida');
            }
        }

        // ========== AUTENTICACIÓN ==========
        let result;

        if (isGoogle) {
            result = await UserRepository.loginWithGoogle();
        } else {
            result = await UserRepository.loginWithEmail(
                email.toLowerCase().trim(), 
                password
            );
        }

        // ========== VERIFICACIONES ==========
        if (!result.userData) {
            throw new Error('No se encontró información del usuario');
        }

        // Verificar si la cuenta está activa
        if (!result.userData.isActive) {
            throw new Error('Esta cuenta ha sido desactivada. Contacta al administrador.');
        }

        // ========== SESIÓN ==========
        // Guardar sesión
        const userInstance = new User(result.userData);
        this._saveSession(userInstance.summary);
        this._dispatchAuthChange(userInstance.summary);

        return result;
    },

    /**
     * Logout user
     */
    async logout() {
        await UserRepository.logout();
        this._clearSession();
        this._dispatchAuthChange(null);
        return true;
    },

    // ========== SESSION MANAGEMENT ==========

    /**
     * Get current user session
     */
    getSession() {
        return this._getSession();
    },

    /**
     * Check if user is authenticated
     */
    isAuthenticated() {
        const session = this._getSession();
        return !!session && !!UserRepository.getCurrentAuthUser();
    },

    /**
     * Get current user role (sync)
     */
    getUserRoleSync() {
        const session = this._getSession();
        if (!session) return ROLES.GUEST;
        return session.role || ROLES.USER;
    },

    /**
     * Check if current user is admin
     */
    isAdmin() {
        const session = this._getSession();
        if (!session) return false;
        return session.role === ROLES.ADMIN || session.role === ROLES.SUPER_ADMIN;
    },

    /**
     * Check if current user is super admin
     */
    isSuperAdmin() {
        const session = this._getSession();
        if (!session) return false;
        return session.role === ROLES.SUPER_ADMIN;
    },

    // ========== USER MANAGEMENT ==========

    /**
     * Get current user data from Firestore
     */
    async getCurrentUserData() {
        const session = this._getSession();
        if (!session || !session.id) return null;
        
        const userData = await UserRepository.getById(session.id);
        return userData ? new User(userData) : null;
    },

    /**
     * Get user by ID (with cache)
     */
    async getUserById(userId) {
        // Try cache first
        const cached = await CacheService.getCache(STORES.USERS, userId);
        if (cached) {
            return new User(cached);
        }

        const userData = await UserRepository.getById(userId);
        if (!userData) return null;

        const user = new User(userData);
        
        // Cache for 1 hour
        await CacheService.setCache(STORES.USERS, userId, user.toFirestore(), 3600000);
        
        return user;
    },

    /**
     * Get all users (with filters)
     */
    async getUsers(filters = {}) {
        const usersData = await UserRepository.getAll(filters);
        return usersData.map(data => new User(data));
    },

    /**
     * Get active users
     */
    async getActiveUsers() {
        const usersData = await UserRepository.getActiveUsers();
        return usersData.map(data => new User(data));
    },

    /**
     * Get inactive users
     */
    async getInactiveUsers() {
        const usersData = await UserRepository.getInactiveUsers();
        return usersData.map(data => new User(data));
    },

    /**
     * Get users by role
     */
    async getUsersByRole(role) {
        const usersData = await UserRepository.getUsersByRole(role);
        return usersData.map(data => new User(data));
    },

    /**
     * Get total user count
     */
    async getUserCount(filters = {}) {
        return await UserRepository.getCount(filters);
    },

    // ========== UPDATE OPERATIONS ==========

    /**
     * Update user profile
     */
    async updateProfile(userId, updateData) {
        // ========== VALIDACIONES ==========
        if (!userId) {
            throw new Error('ID de usuario requerido');
        }

        // Campos permitidos para actualización
        const allowedFields = ['firstName', 'lastName', 'photoURL', 'role'];
        const filteredData = {};
        
        for (const key of allowedFields) {
            if (updateData[key] !== undefined) {
                filteredData[key] = updateData[key];
            }
        }

        if (Object.keys(filteredData).length === 0) {
            throw new Error('No hay datos válidos para actualizar');
        }

        // Validar que el usuario existe
        const existingUser = await UserRepository.getById(userId);
        if (!existingUser) {
            throw new Error('Usuario no encontrado');
        }

        // Validar campos
        if (filteredData.firstName && filteredData.firstName.trim().length < 2) {
            throw new Error('El nombre debe tener al menos 2 caracteres');
        }
        if (filteredData.lastName && filteredData.lastName.trim().length < 2) {
            throw new Error('El apellido debe tener al menos 2 caracteres');
        }
        if (filteredData.role && !Object.values(ROLES).includes(filteredData.role)) {
            throw new Error('Rol inválido');
        }

        // ========== ACTUALIZACIÓN ==========
        const result = await UserRepository.update(userId, filteredData);
        
        // Actualizar sesión si es el usuario actual
        const session = this._getSession();
        if (session && session.id === userId) {
            const updatedUser = new User(result);
            this._saveSession(updatedUser.summary);
            this._dispatchAuthChange(updatedUser.summary);
        }

        // Limpiar cache
        await CacheService.clearCache(STORES.USERS);

        return result;
    },

    /**
     * Update user status (activate/deactivate)
     */
    async updateUserStatus(userId, isActive) {
        // ========== VALIDACIONES ==========
        if (!userId) {
            throw new Error('ID de usuario requerido');
        }

        // Validar que el usuario existe
        const existingUser = await UserRepository.getById(userId);
        if (!existingUser) {
            throw new Error('Usuario no encontrado');
        }

        // No permitir desactivar la propia cuenta desde aquí
        const session = this._getSession();
        if (session && session.id === userId) {
            throw new Error('No puedes cambiar el estado de tu propia cuenta');
        }

        // ========== ACTUALIZACIÓN ==========
        const result = await UserRepository.updateStatus(userId, isActive);
        
        // Limpiar cache
        await CacheService.clearCache(STORES.USERS);

        return result;
    },

    /**
     * Activate user
     */
    async activateUser(userId) {
        return await this.updateUserStatus(userId, true);
    },

    /**
     * Deactivate user
     */
    async deactivateUser(userId) {
        return await this.updateUserStatus(userId, false);
    },

    /**
     * Update user role
     */
    async updateUserRole(userId, newRole) {
        // ========== VALIDACIONES ==========
        if (!userId) {
            throw new Error('ID de usuario requerido');
        }

        if (!Object.values(ROLES).includes(newRole)) {
            throw new Error('Rol inválido');
        }

        // Validar que el usuario existe
        const existingUser = await UserRepository.getById(userId);
        if (!existingUser) {
            throw new Error('Usuario no encontrado');
        }

        // No permitir cambiar el rol de la propia cuenta
        const session = this._getSession();
        if (session && session.id === userId) {
            throw new Error('No puedes cambiar tu propio rol');
        }

        // ========== ACTUALIZACIÓN ==========
        const result = await UserRepository.updateRole(userId, newRole);
        
        // Limpiar cache
        await CacheService.clearCache(STORES.USERS);

        return result;
    },

    // ========== PASSWORD MANAGEMENT ==========

    /**
     * Reset password
     */
    async resetPassword(email) {
        // ========== VALIDACIONES ==========
        if (!email || !this._validateEmail(email)) {
            throw new Error('Correo electrónico inválido');
        }
        
        // Verificar que el usuario existe
        const user = await UserRepository.getByEmail(email.toLowerCase().trim());
        if (!user) {
            throw new Error('No existe un usuario con este correo');
        }

        // ========== ENVIAR RESET ==========
        await UserRepository.resetPassword(email);
        return true;
    },

    /**
     * Change password (for authenticated users)
     */
    async changePassword(currentPassword, newPassword) {
        // ========== VALIDACIONES ==========
        if (!currentPassword) {
            throw new Error('Contraseña actual requerida');
        }
        if (!newPassword || newPassword.length < 6) {
            throw new Error('La nueva contraseña debe tener al menos 6 caracteres');
        }

        // ========== VERIFICAR SESIÓN ==========
        const session = this._getSession();
        if (!session) {
            throw new Error('No hay sesión activa');
        }

        // Reautenticar
        await UserRepository.reauthenticate(session.email, currentPassword);

        // Cambiar contraseña
        await UserRepository.updateUserPassword(newPassword);

        return true;
    },

    // ========== DELETE OPERATIONS ==========

    /**
     * Delete user
     */
    async deleteUser(userId) {
        // ========== VALIDACIONES ==========
        if (!userId) {
            throw new Error('ID de usuario requerido');
        }

        // No permitir eliminar la propia cuenta
        const session = this._getSession();
        if (session && session.id === userId) {
            throw new Error('No puedes eliminar tu propia cuenta mientras estás autenticado');
        }

        // Verificar que el usuario existe
        const existingUser = await UserRepository.getById(userId);
        if (!existingUser) {
            throw new Error('Usuario no encontrado');
        }

        // ========== ELIMINAR ==========
        const result = await UserRepository.delete(userId);
        
        // Limpiar cache
        await CacheService.clearCache(STORES.USERS);
        
        return result;
    },

    // ========== AUTH STATE OBSERVER ==========

    /**
     * Observe auth state changes
     */
    onAuthStateChange(callback) {
        // Disparar estado actual
        const userData = this._getSession();
        callback(userData);

        // Escuchar cambios
        const handler = (e) => callback(e.detail);
        window.addEventListener('auth:stateChanged', handler);

        // Return unsubscribe function
        return () => window.removeEventListener('auth:stateChanged', handler);
    },

    // ========== PRIVATE METHODS ==========

    /**
     * Validate email format
     */
    _validateEmail(email) {
        const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return re.test(email);
    },

    /**
     * Save session to localStorage
     */
    _saveSession(userData) {
        localStorage.setItem('user-shekinah-session', JSON.stringify(userData));
    },

    /**
     * Get session from localStorage
     */
    _getSession() {
        const session = localStorage.getItem('user-shekinah-session');
        return session ? JSON.parse(session) : null;
    },

    /**
     * Clear session from localStorage
     */
    _clearSession() {
        localStorage.removeItem('user-shekinah-session');
    },

    /**
     * Dispatch auth state change event
     */
    _dispatchAuthChange(userData) {
        window.dispatchEvent(new CustomEvent('auth:stateChanged', { detail: userData }));
    }
};