/* ========================================
   USER MODEL - Shekinah User Data Structure
   ======================================== */

export const ROLES = {
    USER: 'user',
    ADMIN: 'admin',
    SUPER_ADMIN: 'super_admin',
    GUEST: 'guest'
};

export const STATUS = {
    ACTIVE: true,
    INACTIVE: false
};

export class User {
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
        
        // Role and permissions
        this.role = data.role || ROLES.USER;
        
        // Auth provider
        this.provider = data.provider || 'email'; // 'email' | 'google'
        
        // Metadata
        this.createdAt = data.createdAt || new Date().toISOString();
        this.lastLogin = data.lastLogin || null;
        this.updatedAt = data.updatedAt || null;
    }

    // ========== GETTERS ==========

    get fullName() {
        return `${this.firstName} ${this.lastName}`.trim() || 'Usuario';
    }

    get initials() {
        const first = this.firstName ? this.firstName.charAt(0) : '';
        const last = this.lastName ? this.lastName.charAt(0) : '';
        return (first + last).toUpperCase() || 'U';
    }

    get isAdmin() {
        return this.role === ROLES.ADMIN || this.role === ROLES.SUPER_ADMIN;
    }

    get isSuperAdmin() {
        return this.role === ROLES.SUPER_ADMIN;
    }

    get isActiveUser() {
        return this.isActive === true;
    }

    get isInactiveUser() {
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
     * Activate user account
     */
    activate() {
        this.isActive = true;
        this.updatedAt = new Date().toISOString();
        return this;
    }

    /**
     * Deactivate user account
     */
    deactivate() {
        this.isActive = false;
        this.updatedAt = new Date().toISOString();
        return this;
    }

    /**
     * Toggle user status
     */
    toggleStatus() {
        this.isActive = !this.isActive;
        this.updatedAt = new Date().toISOString();
        return this;
    }

    /**
     * Update user role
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
     * Update user photo
     */
    updatePhoto(url) {
        this.photoURL = url;
        this.updatedAt = new Date().toISOString();
        return this;
    }

    /**
     * Register user login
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
     * Validate user login data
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
     * Validate user update data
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
            role: this.role,
            isActive: this.isActive,
            emailVerified: this.emailVerified,
            provider: this.provider,
            createdAt: this.createdAt,
            lastLogin: this.lastLogin,
            updatedAt: this.updatedAt
        };
    }

    /**
     * Create User instance from Firestore data
     */
    static fromFirestore(data) {
        return new User(data);
    }

    /**
     * Create User instance from Firebase Auth user
     */
    static fromFirebaseUser(firebaseUser, additionalData = {}) {
        const nameParts = firebaseUser.displayName?.split(' ') || [];
        const firstName = nameParts[0] || '';
        const lastName = nameParts.slice(1).join(' ') || '';

        return new User({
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