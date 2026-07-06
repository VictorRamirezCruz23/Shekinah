/* ========================================
   AUTH SERVICE - Authentication management
   Shekinah Project - Supports Collaborators and Admins
   ======================================== */

import { CollaboratorService, ROLES as CollaboratorRoles } from './collaboratorService.js';
import { AdminService, ADMIN_ROLES } from './adminService.js';

// Exportar roles unificados
export const ROLES = {
    COLLABORATOR: 'collaborator',
    ADMIN: 'admin',
    SUPER_ADMIN: 'super_admin',
    GUEST: 'guest'
};

export const AuthService = {
    // ========== AUTH STATE OBSERVER ==========

    /**
     * Observe authentication state changes
     * Detecta si es admin o collaborator y devuelve los datos correspondientes
     */
    onAuthStateChange(callback) {
        // Verificar si hay sesión de admin
        const adminData = AdminService.getSession();
        if (adminData) {
            callback(adminData);
            // Guardar tipo para referencia
            localStorage.setItem('shekinah-user-type', 'admin');
        } else {
            // Si no hay admin, verificar sesión de collaborator
            const collaboratorData = CollaboratorService.getSession();
            if (collaboratorData) {
                callback(collaboratorData);
                localStorage.setItem('shekinah-user-type', 'collaborator');
            } else {
                callback(null);
                localStorage.removeItem('shekinah-user-type');
            }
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
        
        // Si no, verificar si es collaborator
        const collaboratorSession = CollaboratorService.getSession();
        if (collaboratorSession) {
            return collaboratorSession.role || ROLES.COLLABORATOR;
        }
        
        return ROLES.GUEST;
    },

    /**
     * Check if user is authenticated (admin or collaborator)
     */
    isAuthenticated() {
        return AdminService.isAuthenticated() || CollaboratorService.isAuthenticated();
    },

    /**
     * Get current user (admin or collaborator)
     */
    getCurrentUser() {
        const admin = AdminService.getSession();
        if (admin) return admin;
        
        return CollaboratorService.getSession();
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
     * Check if current user is collaborator
     */
    isCollaborator() {
        const session = this.getCurrentUser();
        if (!session) return false;
        return session.role === ROLES.COLLABORATOR;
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

    /**
     * Get user type (admin or collaborator)
     */
    getUserType() {
        const adminSession = AdminService.getSession();
        if (adminSession) return 'admin';
        
        const collaboratorSession = CollaboratorService.getSession();
        if (collaboratorSession) return 'collaborator';
        
        return 'guest';
    },

    // ========== LOGOUT ==========

    /**
     * Logout (cierra sesión de admin o collaborator)
     */
    async logout() {
        if (AdminService.isAuthenticated()) {
            await AdminService.logout();
        } else if (CollaboratorService.isAuthenticated()) {
            await CollaboratorService.logout();
        }
        
        // Limpiar cualquier dato de sesión adicional
        localStorage.removeItem('shekinah-auth-token');
        localStorage.removeItem('shekinah-user-type');
        localStorage.removeItem('shekinahSession');
        
        // Disparar evento de logout
        window.dispatchEvent(new CustomEvent('auth:logout'));
        
        return true;
    },

    // ========== LOGIN GENÉRICO ==========

    /**
     * Login genérico - Primero intenta como admin, luego como collaborator
     */
    async login(email, password) {
        console.log('🔐 AuthService.login:', { email });
        
        // 1. PRIMERO: Intentar como Admin
        try {
            console.log('👑 Intentando como Administrador...');
            const adminResult = await AdminService.login(email, password);
            // Si llegamos aquí, es admin
            localStorage.setItem('shekinah-user-type', 'admin');
            return {
                success: true,
                userType: 'admin',
                data: adminResult,
                role: ROLES.ADMIN
            };
        } catch (adminError) {
            console.log('⚠️ No es Administrador, intentando como Colaborador...');
            // Si el error es específico de "no es admin", continuar
            if (adminError.message?.includes('administrador registrado')) {
                // Intentar como collaborator
                try {
                    const collaboratorResult = await CollaboratorService.login(email, password);
                    localStorage.setItem('shekinah-user-type', 'collaborator');
                    return {
                        success: true,
                        userType: 'collaborator',
                        data: collaboratorResult,
                        role: ROLES.COLLABORATOR
                    };
                } catch (collabError) {
                    console.error('❌ Error en login de Colaborador:', collabError);
                    throw new Error('Credenciales incorrectas. Verifica tu email y contraseña.');
                }
            }
            // Si el error no es "no es admin", relanzar
            throw adminError;
        }
    },

    // ========== ADMIN METHODS ==========

    /**
     * Login as admin
     */
    async loginAdmin(email, password) {
        const result = await AdminService.login(email, password);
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
        return AdminService.getAdminRoleSync ? AdminService.getAdminRoleSync() : null;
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

    // ========== COLLABORATOR METHODS ==========

    /**
     * Login as collaborator
     */
    async loginCollaborator(email, password, isGoogle = false) {
        const result = await CollaboratorService.login(email, password, isGoogle);
        localStorage.setItem('shekinah-user-type', 'collaborator');
        return result;
    },

    /**
     * Register new collaborator
     */
    async registerCollaborator(collaboratorData, password) {
        return await CollaboratorService.register(collaboratorData, password);
    },

    /**
     * Get collaborator session
     */
    getCollaboratorSession() {
        return CollaboratorService.getSession();
    },

    /**
     * Check if collaborator is authenticated
     */
    isCollaboratorAuthenticated() {
        return CollaboratorService.isAuthenticated();
    },

    /**
     * Get collaborator role
     */
    getCollaboratorRole() {
        return CollaboratorService.getCollaboratorRoleSync();
    },

    /**
     * Get all collaborators
     */
    async getCollaborators(filters = {}) {
        return await CollaboratorService.getCollaborators(filters);
    },

    /**
     * Get active collaborators
     */
    async getActiveCollaborators() {
        return await CollaboratorService.getActiveCollaborators();
    },

    /**
     * Get inactive collaborators
     */
    async getInactiveCollaborators() {
        return await CollaboratorService.getInactiveCollaborators();
    },

    /**
     * Get collaborator count
     */
    async getCollaboratorCount(filters = {}) {
        return await CollaboratorService.getCollaboratorCount(filters);
    },

    // ========== UTILITY METHODS ==========

    /**
     * Get authentication token (for API calls)
     */
    async getAuthToken() {
        try {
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
        localStorage.removeItem('shekinahSession');
        // Nota: Las sesiones específicas se limpian en los servicios individuales
    }
};