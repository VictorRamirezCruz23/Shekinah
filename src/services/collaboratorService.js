/* ========================================
   COLLABORATOR SERVICE - Business Logic & Validations
   Todas las reglas de negocio y validaciones
   ======================================== */

import { Collaborator, ROLES } from '../classes/collaboratorModel.js';
import { CollaboratorRepository } from '../repositories/collaboratorRepository.js';
import { CacheService, STORES } from '../services/cacheService.js';

export { ROLES };

// ========================================
// CONSTANTE DE SESIÓN - UNIFICADA
// ========================================

const SESSION_KEY = 'shekinahSession';  // ✅ CAMBIADO

export const CollaboratorService = {
    // ========== AUTHENTICATION ==========

    /**
     * Register new collaborator
     */
    async register(collaboratorData, password) {
        // ... (igual, sin cambios)
    },

    /**
     * Login collaborator
     */
    async login(email, password, isGoogle = false) {
        // ========== VALIDACIONES ==========
        if (!isGoogle) {
            if (!email || !this._validateEmail(email)) {
                throw new Error('Correo electrónico inválido');
            }
            if (!password) {
                throw new Error('La contraseña es requerida');
            }
        }

        // ========== AUTENTICACIÓN ==========
        let result;

        if (isGoogle) {
            result = await CollaboratorRepository.loginWithGoogle();
        } else {
            result = await CollaboratorRepository.loginWithEmail(
                email.toLowerCase().trim(), 
                password
            );
        }

        // ========== VERIFICACIONES ==========
        if (!result.collaboratorData) {
            throw new Error('No se encontró información del colaborador');
        }

        if (!result.collaboratorData.isActive) {
            throw new Error('Esta cuenta ha sido desactivada. Contacta al administrador.');
        }

        // ========== SESIÓN ==========
        const collaboratorInstance = new Collaborator(result.collaboratorData);
        this._saveSession(collaboratorInstance.summary);
        this._dispatchAuthChange(collaboratorInstance.summary);

        return result;
    },

    /**
     * Logout collaborator
     */
    async logout() {
        await CollaboratorRepository.logout();
        this._clearSession();
        this._dispatchAuthChange(null);
        return true;
    },

    // ========== SESSION MANAGEMENT ==========

    getSession() {
        return this._getSession();
    },

    isAuthenticated() {
        const session = this._getSession();
        return !!session && !!CollaboratorRepository.getCurrentAuthUser();
    },

    getCollaboratorRoleSync() {
        const session = this._getSession();
        if (!session) return ROLES.GUEST;
        return session.role || ROLES.COLLABORATOR;
    },

    isAdmin() {
        const session = this._getSession();
        if (!session) return false;
        return session.role === ROLES.ADMIN || session.role === ROLES.SUPER_ADMIN;
    },

    isSuperAdmin() {
        const session = this._getSession();
        if (!session) return false;
        return session.role === ROLES.SUPER_ADMIN;
    },

    // ========== COLLABORATOR MANAGEMENT ==========

    // ... (todos los demás métodos sin cambios)

    // ========== PRIVATE METHODS ==========

    _validateEmail(email) {
        const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return re.test(email);
    },

    // ✅ GUARDAR SESIÓN - USANDO CLAVE UNIFICADA
    _saveSession(collaboratorData) {
        localStorage.setItem(SESSION_KEY, JSON.stringify(collaboratorData));
    },

    // ✅ OBTENER SESIÓN - USANDO CLAVE UNIFICADA
    _getSession() {
        const session = localStorage.getItem(SESSION_KEY);
        return session ? JSON.parse(session) : null;
    },

    // ✅ LIMPIAR SESIÓN
    _clearSession() {
        localStorage.removeItem(SESSION_KEY);
    },

    _dispatchAuthChange(collaboratorData) {
        window.dispatchEvent(new CustomEvent('auth:stateChanged', { detail: collaboratorData }));
    }
};