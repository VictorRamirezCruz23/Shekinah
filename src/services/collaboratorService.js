/* ========================================
   COLLABORATOR SERVICE - Business Logic & Validations
   Todas las reglas de negocio y validaciones
   ======================================== */

import { Collaborator, ROLES } from '../classes/collaboratorModel.js';
import { CollaboratorRepository } from '../repositories/collaboratorRepository.js';
import { CacheService, STORES } from '../services/cacheService.js';

export { ROLES };

export const CollaboratorService = {
    // ========== AUTHENTICATION ==========

    /**
     * Register new collaborator
     */
    async register(collaboratorData, password) {
        // ========== VALIDACIONES ==========
        // 1. Validar nombre
        if (!collaboratorData.firstName || collaboratorData.firstName.trim().length < 2) {
            throw new Error('El nombre debe tener al menos 2 caracteres');
        }

        // 2. Validar apellido
        if (!collaboratorData.lastName || collaboratorData.lastName.trim().length < 2) {
            throw new Error('El apellido debe tener al menos 2 caracteres');
        }

        // 3. Validar email
        if (!collaboratorData.email || !this._validateEmail(collaboratorData.email)) {
            throw new Error('Correo electrónico inválido');
        }

        // 4. Validar contraseña
        if (!password || password.length < 6) {
            throw new Error('La contraseña debe tener al menos 6 caracteres');
        }

        // 5. Verificar si el colaborador ya existe
        const normalizedEmail = collaboratorData.email.toLowerCase().trim();
        const existing = await CollaboratorRepository.getByEmail(normalizedEmail);
        if (existing) {
            throw new Error('Ya existe un colaborador registrado con este correo');
        }

        // ========== CREACIÓN ==========
        // Crear instancia del colaborador
        const collaborator = new Collaborator({
            firstName: collaboratorData.firstName.trim(),
            lastName: collaboratorData.lastName.trim(),
            email: normalizedEmail,
            photoURL: collaboratorData.photoURL || '',
            role: collaboratorData.role || ROLES.COLLABORATOR,
            isActive: true,
            provider: 'email'
        });

        // Validar el modelo
        const validation = collaborator.validateForRegistration();
        if (!validation.valid) {
            throw new Error(validation.errors.join(', '));
        }

        // Registrar en Firebase
        const result = await CollaboratorRepository.registerWithEmail(
            collaborator.email, 
            password, 
            collaborator.toFirestore()
        );

        // Limpiar cache
        await CacheService.clearCache(STORES.COLLABORATORS);

        return result;
    },

    /**
     * Login collaborator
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

        // Verificar si la cuenta está activa
        if (!result.collaboratorData.isActive) {
            throw new Error('Esta cuenta ha sido desactivada. Contacta al administrador.');
        }

        // ========== SESIÓN ==========
        // Guardar sesión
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

    /**
     * Get current collaborator session
     */
    getSession() {
        return this._getSession();
    },

    /**
     * Check if collaborator is authenticated
     */
    isAuthenticated() {
        const session = this._getSession();
        return !!session && !!CollaboratorRepository.getCurrentAuthUser();
    },

    /**
     * Get current collaborator role (sync)
     */
    getCollaboratorRoleSync() {
        const session = this._getSession();
        if (!session) return ROLES.GUEST;
        return session.role || ROLES.COLLABORATOR;
    },

    /**
     * Check if current collaborator is admin
     */
    isAdmin() {
        const session = this._getSession();
        if (!session) return false;
        return session.role === ROLES.ADMIN || session.role === ROLES.SUPER_ADMIN;
    },

    /**
     * Check if current collaborator is super admin
     */
    isSuperAdmin() {
        const session = this._getSession();
        if (!session) return false;
        return session.role === ROLES.SUPER_ADMIN;
    },

    // ========== COLLABORATOR MANAGEMENT ==========

    /**
     * Get current collaborator data from Firestore
     */
    async getCurrentCollaboratorData() {
        const session = this._getSession();
        if (!session || !session.id) return null;
        
        const collaboratorData = await CollaboratorRepository.getById(session.id);
        return collaboratorData ? new Collaborator(collaboratorData) : null;
    },

    /**
     * Get collaborator by ID (with cache)
     */
    async getCollaboratorById(collaboratorId) {
        // Try cache first
        const cached = await CacheService.getCache(STORES.COLLABORATORS, collaboratorId);
        if (cached) {
            return new Collaborator(cached);
        }

        const collaboratorData = await CollaboratorRepository.getById(collaboratorId);
        if (!collaboratorData) return null;

        const collaborator = new Collaborator(collaboratorData);
        
        // Cache for 1 hour
        await CacheService.setCache(STORES.COLLABORATORS, collaboratorId, collaborator.toFirestore(), 3600000);
        
        return collaborator;
    },

    /**
     * Get all collaborators (with filters)
     */
    async getCollaborators(filters = {}) {
        const collaboratorsData = await CollaboratorRepository.getAll(filters);
        return collaboratorsData.map(data => new Collaborator(data));
    },

    /**
     * Get active collaborators
     */
    async getActiveCollaborators() {
        const collaboratorsData = await CollaboratorRepository.getActiveCollaborators();
        return collaboratorsData.map(data => new Collaborator(data));
    },

    /**
     * Get inactive collaborators
     */
    async getInactiveCollaborators() {
        const collaboratorsData = await CollaboratorRepository.getInactiveCollaborators();
        return collaboratorsData.map(data => new Collaborator(data));
    },

    /**
     * Get collaborators by role
     */
    async getCollaboratorsByRole(role) {
        const collaboratorsData = await CollaboratorRepository.getCollaboratorsByRole(role);
        return collaboratorsData.map(data => new Collaborator(data));
    },

    /**
     * Get total collaborator count
     */
    async getCollaboratorCount(filters = {}) {
        return await CollaboratorRepository.getCount(filters);
    },

    // ========== UPDATE OPERATIONS ==========

    /**
     * Update collaborator profile
     */
    async updateProfile(collaboratorId, updateData) {
        // ========== VALIDACIONES ==========
        if (!collaboratorId) {
            throw new Error('ID de colaborador requerido');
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

        // Validar que el colaborador existe
        const existingCollaborator = await CollaboratorRepository.getById(collaboratorId);
        if (!existingCollaborator) {
            throw new Error('Colaborador no encontrado');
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
        const result = await CollaboratorRepository.update(collaboratorId, filteredData);
        
        // Actualizar sesión si es el colaborador actual
        const session = this._getSession();
        if (session && session.id === collaboratorId) {
            const updatedCollaborator = new Collaborator(result);
            this._saveSession(updatedCollaborator.summary);
            this._dispatchAuthChange(updatedCollaborator.summary);
        }

        // Limpiar cache
        await CacheService.clearCache(STORES.COLLABORATORS);

        return result;
    },

    /**
     * Update collaborator status (activate/deactivate)
     */
    async updateCollaboratorStatus(collaboratorId, isActive) {
        // ========== VALIDACIONES ==========
        if (!collaboratorId) {
            throw new Error('ID de colaborador requerido');
        }

        // Validar que el colaborador existe
        const existingCollaborator = await CollaboratorRepository.getById(collaboratorId);
        if (!existingCollaborator) {
            throw new Error('Colaborador no encontrado');
        }

        // No permitir desactivar la propia cuenta desde aquí
        const session = this._getSession();
        if (session && session.id === collaboratorId) {
            throw new Error('No puedes cambiar el estado de tu propia cuenta');
        }

        // ========== ACTUALIZACIÓN ==========
        const result = await CollaboratorRepository.updateStatus(collaboratorId, isActive);
        
        // Limpiar cache
        await CacheService.clearCache(STORES.COLLABORATORS);

        return result;
    },

    /**
     * Activate collaborator
     */
    async activateCollaborator(collaboratorId) {
        return await this.updateCollaboratorStatus(collaboratorId, true);
    },

    /**
     * Deactivate collaborator
     */
    async deactivateCollaborator(collaboratorId) {
        return await this.updateCollaboratorStatus(collaboratorId, false);
    },

    /**
     * Update collaborator role
     */
    async updateCollaboratorRole(collaboratorId, newRole) {
        // ========== VALIDACIONES ==========
        if (!collaboratorId) {
            throw new Error('ID de colaborador requerido');
        }

        if (!Object.values(ROLES).includes(newRole)) {
            throw new Error('Rol inválido');
        }

        // Validar que el colaborador existe
        const existingCollaborator = await CollaboratorRepository.getById(collaboratorId);
        if (!existingCollaborator) {
            throw new Error('Colaborador no encontrado');
        }

        // No permitir cambiar el rol de la propia cuenta
        const session = this._getSession();
        if (session && session.id === collaboratorId) {
            throw new Error('No puedes cambiar tu propio rol');
        }

        // ========== ACTUALIZACIÓN ==========
        const result = await CollaboratorRepository.updateRole(collaboratorId, newRole);
        
        // Limpiar cache
        await CacheService.clearCache(STORES.COLLABORATORS);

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
        
        // Verificar que el colaborador existe
        const collaborator = await CollaboratorRepository.getByEmail(email.toLowerCase().trim());
        if (!collaborator) {
            throw new Error('No existe un colaborador con este correo');
        }

        // ========== ENVIAR RESET ==========
        await CollaboratorRepository.resetPassword(email);
        return true;
    },

    /**
     * Change password (for authenticated collaborators)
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
        await CollaboratorRepository.reauthenticate(session.email, currentPassword);

        // Cambiar contraseña
        await CollaboratorRepository.updateCollaboratorPassword(newPassword);

        return true;
    },

    // ========== DELETE OPERATIONS ==========

    /**
     * Delete collaborator
     */
    async deleteCollaborator(collaboratorId) {
        // ========== VALIDACIONES ==========
        if (!collaboratorId) {
            throw new Error('ID de colaborador requerido');
        }

        // No permitir eliminar la propia cuenta
        const session = this._getSession();
        if (session && session.id === collaboratorId) {
            throw new Error('No puedes eliminar tu propia cuenta mientras estás autenticado');
        }

        // Verificar que el colaborador existe
        const existingCollaborator = await CollaboratorRepository.getById(collaboratorId);
        if (!existingCollaborator) {
            throw new Error('Colaborador no encontrado');
        }

        // ========== ELIMINAR ==========
        const result = await CollaboratorRepository.delete(collaboratorId);
        
        // Limpiar cache
        await CacheService.clearCache(STORES.COLLABORATORS);
        
        return result;
    },

    // ========== AUTH STATE OBSERVER ==========

    /**
     * Observe auth state changes
     */
    onAuthStateChange(callback) {
        // Disparar estado actual
        const collaboratorData = this._getSession();
        callback(collaboratorData);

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
    _saveSession(collaboratorData) {
        localStorage.setItem('collaboratorShekinah', JSON.stringify(collaboratorData));
    },

    /**
     * Get session from localStorage
     */
    _getSession() {
        const session = localStorage.getItem('collaboratorShekinah');
        return session ? JSON.parse(session) : null;
    },

    /**
     * Clear session from localStorage
     */
    _clearSession() {
        localStorage.removeItem('collaboratorShekinah');
    },

    /**
     * Dispatch auth state change event
     */
    _dispatchAuthChange(collaboratorData) {
        window.dispatchEvent(new CustomEvent('auth:stateChanged', { detail: collaboratorData }));
    }
};