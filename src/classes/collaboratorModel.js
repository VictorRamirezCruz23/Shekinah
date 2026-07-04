/* ========================================
   COLLABORATOR MODEL - Shekinah Collaborator Data Structure
   ======================================== */

export const ROLES = {
    COLLABORATOR: 'collaborator',  // ✅ CAMBIADO de USER a COLLABORATOR
    ADMIN: 'admin',
    SUPER_ADMIN: 'super_admin',
    GUEST: 'guest'
};

export const STATUS = {
    ACTIVE: true,
    INACTIVE: false
};

export class Collaborator {
    constructor(data = {}) {
        // Identification
        this.id = data.id || null;
        
        // Personal data
        this.firstName = data.firstName || '';
        this.lastName = data.lastName || '';
        this.email = data.email || '';
        this.password = data.password || ''; // ⚠️ Solo para uso temporal, nunca se guarda en Firestore
        this.photoURL = data.photoURL || '';
        
        // Account status
        this.isActive = data.isActive !== undefined ? data.isActive : true;
        this.emailVerified = data.emailVerified || false;
        
        // Role and permissions - Por defecto 'collaborator'
        this.role = data.role || ROLES.COLLABORATOR;  // ✅ CAMBIADO
        console.log('🔧 Collaborator role asignado:', this.role); // Debug
        
        // Auth provider
        this.provider = data.provider || 'email'; // 'email' | 'google'
        
        // Metadata
        this.createdAt = data.createdAt || new Date().toISOString();
        this.lastLogin = data.lastLogin || null;
        this.updatedAt = data.updatedAt || null;
    }

    // ========== GETTERS ==========

    get fullName() {
        return `${this.firstName} ${this.lastName}`.trim() || 'Colaborador';
    }

    get initials() {
        const first = this.firstName ? this.firstName.charAt(0) : '';
        const last = this.lastName ? this.lastName.charAt(0) : '';
        return (first + last).toUpperCase() || 'C';
    }

    get isAdmin() {
        return this.role === ROLES.ADMIN || this.role === ROLES.SUPER_ADMIN;
    }

    get isSuperAdmin() {
        return this.role === ROLES.SUPER_ADMIN;
    }

    get isActiveCollaborator() {
        return this.isActive === true;
    }

    get isInactiveCollaborator() {
        return this.isActive === false;
    }

    // Summary data for localStorage/session
    get summary() {
        return {
            id: this.id,
            firstName: this.firstName,
            lastName: this.lastName,
            email: this.email,
            fullName: this.fullName,
            initials: this.initials,
            photoURL: this.photoURL,
            role: this.role,
            isActive: this.isActive,
            provider: this.provider,
            emailVerified: this.emailVerified
        };
    }

    // ========== METHODS ==========

    /**
     * Activate collaborator account
     */
    activate() {
        this.isActive = true;
        this.updatedAt = new Date().toISOString();
        return this;
    }

    /**
     * Deactivate collaborator account
     */
    deactivate() {
        this.isActive = false;
        this.updatedAt = new Date().toISOString();
        return this;
    }

    /**
     * Toggle collaborator status
     */
    toggleStatus() {
        this.isActive = !this.isActive;
        this.updatedAt = new Date().toISOString();
        return this;
    }

    /**
     * Update collaborator role
     */
    updateRole(newRole) {
        if (!Object.values(ROLES).includes(newRole)) {
            throw new Error(`Rol inválido: ${newRole}`);
        }
        this.role = newRole;
        this.updatedAt = new Date().toISOString();
        return this;
    }

    /**
     * Update collaborator photo
     */
    updatePhoto(url) {
        this.photoURL = url;
        this.updatedAt = new Date().toISOString();
        return this;
    }

    /**
     * Register collaborator login
     */
    registerLogin() {
        this.lastLogin = new Date().toISOString();
        return this;
    }

    /**
     * Mark email as verified
     */
    verifyEmail() {
        this.emailVerified = true;
        this.updatedAt = new Date().toISOString();
        return this;
    }

    /**
     * Validate data for registration
     */
    validateForRegistration() {
        const errors = [];

        // Validar nombre
        if (!this.firstName || this.firstName.trim().length < 2) {
            errors.push('El nombre debe tener al menos 2 caracteres');
        }

        // Validar apellido
        if (!this.lastName || this.lastName.trim().length < 2) {
            errors.push('El apellido debe tener al menos 2 caracteres');
        }

        // Validar email
        if (!this.email || !this._validateEmail(this.email)) {
            errors.push('Correo electrónico inválido');
        }

        // Validar contraseña (si se proporciona)
        if (this.password && this.password.length < 6) {
            errors.push('La contraseña debe tener al menos 6 caracteres');
        }

        return {
            valid: errors.length === 0,
            errors
        };
    }

    /**
     * Validate collaborator login data
     */
    validateForLogin() {
        const errors = [];

        if (!this.email || !this._validateEmail(this.email)) {
            errors.push('Correo electrónico inválido');
        }

        if (!this.password || this.password.length < 6) {
            errors.push('La contraseña debe tener al menos 6 caracteres');
        }

        return {
            valid: errors.length === 0,
            errors
        };
    }

    /**
     * Validate collaborator update data
     */
    validateForUpdate() {
        const errors = [];

        if (this.firstName && this.firstName.trim().length < 2) {
            errors.push('El nombre debe tener al menos 2 caracteres');
        }

        if (this.lastName && this.lastName.trim().length < 2) {
            errors.push('El apellido debe tener al menos 2 caracteres');
        }

        if (this.email && !this._validateEmail(this.email)) {
            errors.push('Correo electrónico inválido');
        }

        return {
            valid: errors.length === 0,
            errors
        };
    }

    // ========== PRIVATE METHODS ==========

    /**
     * Validate email format
     */
    _validateEmail(email) {
        const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return re.test(email);
    }

    // ========== CONVERTERS ==========

    /**
     * Convert to plain object for Firestore
     * ⚠️ La contraseña NO se guarda en Firestore
     */
    toFirestore() {
        return {
            firstName: this.firstName,
            lastName: this.lastName,
            email: this.email,
            photoURL: this.photoURL || '',
            role: this.role, // ✅ Ahora envía 'collaborator'
            isActive: this.isActive,
            emailVerified: this.emailVerified,
            provider: this.provider,
            createdAt: this.createdAt,
            lastLogin: this.lastLogin,
            updatedAt: this.updatedAt
        };
    }

    /**
     * Create Collaborator instance from Firestore data
     */
    static fromFirestore(data) {
        return new Collaborator(data);
    }

    /**
     * Create Collaborator instance from Firebase Auth user
     */
    static fromFirebaseUser(firebaseUser, additionalData = {}) {
        const nameParts = firebaseUser.displayName?.split(' ') || [];
        const firstName = nameParts[0] || '';
        const lastName = nameParts.slice(1).join(' ') || '';

        return new Collaborator({
            id: firebaseUser.uid,
            firstName: additionalData.firstName || firstName,
            lastName: additionalData.lastName || lastName,
            email: firebaseUser.email || '',
            photoURL: firebaseUser.photoURL || '',
            emailVerified: firebaseUser.emailVerified || false,
            provider: additionalData.provider || 'email',
            ...additionalData
        });
    }
}