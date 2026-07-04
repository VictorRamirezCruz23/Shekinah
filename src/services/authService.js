/* ========================================
   AUTH SERVICE - Authentication management
   Shekinah Project - Supports Users and Admins
   ======================================== */

import { UserService, ROLES as UserRoles } from './userService.js';
import { AdminService, ROLES as AdminRoles } from './adminService.js';

export const ROLES = {
    USER: 'user',
    ADMIN: 'admin',
    SUPER_ADMIN: 'super_admin',
    GUEST: 'guest'
};

export const AuthService = {
    // ========== AUTH STATE OBSERVER ==========

    /**
     * Observe authentication state changes
     * Detecta si es admin o user y devuelve los datos correspondientes
     */
    onAuthStateChange(callback) {
        // Verificar si hay sesión de admin
        const adminData = AdminService.getSession();
        if (adminData) {
            callback(adminData);
        } else {
            // Si no hay admin, verificar sesión de user
            const userData = UserService.getSession();
            callback(userData);
        }
        
        const handler = (e) => callback(e.detail);
        window.addEventListener('auth:stateChanged', handler);
        
        return () => window.removeEventListener('auth:stateChanged', handler);
    },

    // ========== ROLE MANAGEMENT ==========

    /**
     * Get current user role (sync)
     */
    getCurrentRole() {
        // Primero verificar si es admin
        const adminSession = AdminService.getSession();
        if (adminSession) {
            return adminSession.role || ROLES.ADMIN;
        }
        
        // Si no, verificar si es user
        const userSession = UserService.getSession();
        if (userSession) {
            return userSession.role || ROLES.USER;
        }
        
        return ROLES.GUEST;
    },

    /**
     * Check if user is authenticated (admin or user)
     */
    isAuthenticated() {
        return AdminService.isAuthenticated() || UserService.isAuthenticated();
    },

    /**
     * Get current user (admin or user)
     */
    getCurrentUser() {
        const admin = AdminService.getSession();
        if (admin) return admin;
        
        return UserService.getSession();
    },

    /**
     * Check if current user is admin
     */
    isAdmin() {
        const session = this.getCurrentUser();
        if (!session) return false;
        return session.role === ROLES.ADMIN || session.role === ROLES.SUPER_ADMIN;
    },

    /**
     * Check if current user is super admin
     */
    isSuperAdmin() {
        const session = this.getCurrentUser();
        if (!session) return false;
        return session.role === ROLES.SUPER_ADMIN;
    },

    /**
     * Check if current user has specific role
     */
    hasRole(requiredRole) {
        const session = this.getCurrentUser();
        if (!session) return false;
        return session.role === requiredRole;
    },

    /**
     * Check if current user has one of the specified roles
     */
    hasAnyRole(roles) {
        const session = this.getCurrentUser();
        if (!session) return false;
        return roles.includes(session.role);
    },

    // ========== LOGOUT ==========

    /**
     * Logout (cierra sesión de admin o user)
     */
    async logout() {
        if (AdminService.isAuthenticated()) {
            await AdminService.logout();
        } else if (UserService.isAuthenticated()) {
            await UserService.logout();
        }
        
        // Limpiar cualquier dato de sesión adicional
        localStorage.removeItem('shekinah-auth-token');
        localStorage.removeItem('shekinah-user-type');
        
        return true;
    },

    // ========== LOGIN GENÉRICO ==========

    /**
     * Login genérico (intenta user primero, luego admin)
     */
    async login(email, password, isGoogle = false) {
        try {
            // Intentar como usuario
            return await this.loginUser(email, password, isGoogle);
        } catch (userError) {
            // Si el error es de usuario no encontrado, intentar como admin
            if (userError.code === 'auth/user-not-found' || 
                userError.message?.includes('user-not-found')) {
                try {
                    return await this.loginAdmin(email, password, isGoogle);
                } catch (adminError) {
                    // Si es admin no encontrado, lanzar el error original
                    throw userError;
                }
            }
            throw userError;
        }
    },

    // ========== ADMIN METHODS ==========

    /**
     * Login as admin
     */
    async loginAdmin(email, password, isGoogle = false) {
        const result = await AdminService.login(email, password, isGoogle);
        
        // Guardar tipo de usuario para referencia rápida
        localStorage.setItem('shekinah-user-type', 'admin');
        
        return result;
    },

    /**
     * Register new admin
     */
    async registerAdmin(adminData, password) {
        return await AdminService.register(adminData, password);
    },

    /**
     * Get admin session
     */
    getAdminSession() {
        return AdminService.getSession();
    },

    /**
     * Check if admin is authenticated
     */
    isAdminAuthenticated() {
        return AdminService.isAuthenticated();
    },

    /**
     * Get admin role
     */
    getAdminRole() {
        return AdminService.getAdminRoleSync();
    },

    /**
     * Get all admins
     */
    async getAdmins(filters = {}) {
        return await AdminService.getAdmins(filters);
    },

    /**
     * Promote admin to super admin
     */
    async promoteToSuperAdmin(adminId) {
        return await AdminService.promoteToSuperAdmin(adminId);
    },

    // ========== USER METHODS ==========

    /**
     * Login as regular user
     */
    async loginUser(email, password, isGoogle = false) {
        const result = await UserService.login(email, password, isGoogle);
        
        // Guardar tipo de usuario para referencia rápida
        localStorage.setItem('shekinah-user-type', 'user');
        
        return result;
    },

    /**
     * Register new user
     */
    async registerUser(userData, password) {
        return await UserService.register(userData, password);
    },

    /**
     * Get user session
     */
    getUserSession() {
        return UserService.getSession();
    },

    /**
     * Check if user is authenticated
     */
    isUserAuthenticated() {
        return UserService.isAuthenticated();
    },

    /**
     * Get user role
     */
    getUserRole() {
        return UserService.getUserRoleSync();
    },

    /**
     * Get all users
     */
    async getUsers(filters = {}) {
        return await UserService.getUsers(filters);
    },

    /**
     * Get active users
     */
    async getActiveUsers() {
        return await UserService.getActiveUsers();
    },

    /**
     * Get inactive users
     */
    async getInactiveUsers() {
        return await UserService.getInactiveUsers();
    },

    /**
     * Get user count
     */
    async getUserCount(filters = {}) {
        return await UserService.getUserCount(filters);
    },

    // ========== UTILITY METHODS ==========

    /**
     * Get user type (admin or user)
     */
    getUserType() {
        const adminSession = AdminService.getSession();
        if (adminSession) return 'admin';
        
        const userSession = UserService.getSession();
        if (userSession) return 'user';
        
        return 'guest';
    },

    /**
     * Get authentication token (for API calls)
     */
    async getAuthToken() {
        try {
            // Intentar obtener token del usuario autenticado en Firebase
            const auth = (await import('../../config/firebaseConfig.js')).auth;
            const user = auth.currentUser;
            if (user) {
                return await user.getIdToken();
            }
            return null;
        } catch (error) {
            console.error('❌ Error getting auth token:', error);
            return null;
        }
    },

    /**
     * Check if email is verified
     */
    isEmailVerified() {
        const session = this.getCurrentUser();
        return session?.emailVerified || false;
    },

    /**
     * Resend verification email
     */
    async resendVerificationEmail() {
        const auth = (await import('../../config/firebaseConfig.js')).auth;
        const user = auth.currentUser;
        if (!user) {
            throw new Error('No hay usuario autenticado');
        }
        await user.sendEmailVerification();
        return true;
    },

    // ========== SESSION CLEANUP ==========

    /**
     * Clear all auth data
     */
    clearAllAuthData() {
        localStorage.removeItem('shekinah-user-type');
        localStorage.removeItem('shekinah-auth-token');
        // Nota: Las sesiones específicas se limpian en los servicios individuales
    }
};