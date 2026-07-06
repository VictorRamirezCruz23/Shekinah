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

const SESSION_KEY = 'shekinahSession';

export const CollaboratorService = {
    // ========== AUTHENTICATION ==========

    /**
     * Register new collaborator
     */
    async register(collaboratorData, password) {
        console.log('📝 CollaboratorService.register - Datos recibidos:', collaboratorData);
        
        // Validar datos
        if (!collaboratorData.firstName || collaboratorData.firstName.trim().length < 2) {
            throw new Error('El nombre debe tener al menos 2 caracteres');
        }
        if (!collaboratorData.lastName || collaboratorData.lastName.trim().length < 2) {
            throw new Error('El apellido debe tener al menos 2 caracteres');
        }
        if (!collaboratorData.email || !this._validateEmail(collaboratorData.email)) {
            throw new Error('Correo electrónico inválido');
        }
        if (!password || password.length < 6) {
            throw new Error('La contraseña debe tener al menos 6 caracteres');
        }

        // Verificar si ya existe
        const existing = await CollaboratorRepository.getByEmail(collaboratorData.email);
        if (existing) {
            throw new Error('Este correo ya está registrado');
        }

        // Registrar en Firebase
        const result = await CollaboratorRepository.registerWithEmail(
            collaboratorData.email.toLowerCase().trim(),
            password,
            {
                firstName: collaboratorData.firstName.trim(),
                lastName: collaboratorData.lastName.trim(),
                photoURL: collaboratorData.photoURL || '',
                role: ROLES.COLLABORATOR
            }
        );

        console.log('✅ CollaboratorService.register - Resultado:', result);
        
        // Asegurar que devolvemos los datos correctamente
        return {
            user: result.user,
            collaboratorData: result.collaboratorData,
            session: new Collaborator(result.collaboratorData).summary
        };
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

        return {
            ...result,
            session: collaboratorInstance.summary
        };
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

    /**
     * Get all collaborators
     */
    async getCollaborators(filters = {}) {
        const cacheKey = `collaborators_${JSON.stringify(filters)}`;
        const cached = await CacheService.getCache(STORES.USERS, cacheKey);
        if (cached) {
            console.log('📦 Collaborators from cache');
            return cached;
        }

        const collaborators = await CollaboratorRepository.getAll(filters);
        await CacheService.setCache(STORES.USERS, cacheKey, collaborators, 300000);
        return collaborators;
    },

    /**
     * Get active collaborators
     */
    async getActiveCollaborators() {
        return await this.getCollaborators({ isActive: true });
    },

    /**
     * Get inactive collaborators
     */
    async getInactiveCollaborators() {
        return await this.getCollaborators({ isActive: false });
    },

    /**
     * Get collaborator by ID
     */
    async getCollaboratorById(id) {
        if (!id) return null;
        const cached = await CacheService.getCache(STORES.USERS, id);
        if (cached) return cached;

        const data = await CollaboratorRepository.getById(id);
        if (data) {
            await CacheService.setCache(STORES.USERS, id, data);
        }
        return data;
    },

    /**
     * Update collaborator
     */
    async updateCollaborator(id, updateData) {
        const result = await CollaboratorRepository.update(id, updateData);
        await CacheService.deleteCacheItem(STORES.USERS, id);
        await CacheService.clearCache(STORES.USERS);
        return result;
    },

    /**
     * Delete collaborator
     */
    async deleteCollaborator(id) {
        const result = await CollaboratorRepository.delete(id);
        await CacheService.deleteCacheItem(STORES.USERS, id);
        await CacheService.clearCache(STORES.USERS);
        return result;
    },

    /**
     * Get collaborator count
     */
    async getCollaboratorCount(filters = {}) {
        return await CollaboratorRepository.getCount(filters);
    },

    /**
     * Activate collaborator
     */
    async activateCollaborator(id) {
        return await this.updateCollaborator(id, { isActive: true });
    },

    /**
     * Deactivate collaborator
     */
    async deactivateCollaborator(id) {
        return await this.updateCollaborator(id, { isActive: false });
    },

    // ========== PRIVATE METHODS ==========

    _validateEmail(email) {
        const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return re.test(email);
    },

    _saveSession(collaboratorData) {
        localStorage.setItem(SESSION_KEY, JSON.stringify(collaboratorData));
    },

    _getSession() {
        const session = localStorage.getItem(SESSION_KEY);
        if (!session) return null;
        try {
            const data = JSON.parse(session);
            if (data.role === ROLES.COLLABORATOR) {
                return data;
            }
            return null;
        } catch {
            return null;
        }
    },

    _clearSession() {
        localStorage.removeItem(SESSION_KEY);
    },

    _dispatchAuthChange(collaboratorData) {
        window.dispatchEvent(new CustomEvent('auth:stateChanged', { detail: collaboratorData }));
    }
};