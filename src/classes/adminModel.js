/* ========================================
   ADMIN MODEL - Shekinah Admin Data Structure
   ======================================== */

export const ADMIN_ROLES = {
    ADMIN: 'admin',
    SUPER_ADMIN: 'super_admin',
};

export const ADMIN_STATUS = {
    ACTIVE: true,
    INACTIVE: false
};

export class Admin {
    constructor(data = {}) {
        // Identification
        this.id = data.id || null;
        
        // Personal data
        this.firstName = data.firstName || '';
        this.lastName = data.lastName || '';
        this.email = data.email || '';
        this.password = data.password || ''; // ⚠️ Solo para uso temporal
        this.photoURL = data.photoURL || '';
        
        // Account status
        this.isActive = data.isActive !== undefined ? data.isActive : true;
        this.emailVerified = data.emailVerified || false;
        
        // Role - Por defecto 'admin'
        this.role = data.role || ADMIN_ROLES.ADMIN;
        
        // Auth provider
        this.provider = data.provider || 'email';
        
        // Metadata
        this.createdAt = data.createdAt || new Date().toISOString();
        this.lastLogin = data.lastLogin || null;
        this.updatedAt = data.updatedAt || null;
        
        // Admin specific fields
        this.permissions = data.permissions || this._getDefaultPermissions();
        this.phone = data.phone || '';
    }

    // ========== GETTERS ==========

    get fullName() {
        return `${this.firstName} ${this.lastName}`.trim() || 'Administrador';
    }

    get initials() {
        const first = this.firstName ? this.firstName.charAt(0) : '';
        const last = this.lastName ? this.lastName.charAt(0) : '';
        return (first + last).toUpperCase() || 'A';
    }

    get isSuperAdmin() {
        return this.role === ADMIN_ROLES.SUPER_ADMIN;
    }

    get isAdmin() {
        return this.role === ADMIN_ROLES.ADMIN;
    }

    get isActiveAdmin() {
        return this.isActive === true;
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
            emailVerified: this.emailVerified,
            phone: this.phone
        };
    }

    // ========== PRIVATE METHODS ==========

    _getDefaultPermissions() {
        return {
            canManageUsers: true,
            canManageAdmins: this.role === ADMIN_ROLES.SUPER_ADMIN,
            canViewReports: true,
            canManageOperations: true,
            canManageSettings: this.role === ADMIN_ROLES.SUPER_ADMIN,
            canDeleteData: this.role === ADMIN_ROLES.SUPER_ADMIN
        };
    }

    // ========== METHODS ==========

    activate() {
        this.isActive = true;
        this.updatedAt = new Date().toISOString();
        return this;
    }

    deactivate() {
        this.isActive = false;
        this.updatedAt = new Date().toISOString();
        return this;
    }

    toggleStatus() {
        this.isActive = !this.isActive;
        this.updatedAt = new Date().toISOString();
        return this;
    }

    updateRole(newRole) {
        if (!Object.values(ADMIN_ROLES).includes(newRole)) {
            throw new Error(`Rol inválido: ${newRole}`);
        }
        this.role = newRole;
        this.permissions = this._getDefaultPermissions();
        this.updatedAt = new Date().toISOString();
        return this;
    }

    updatePermissions(newPermissions) {
        this.permissions = { ...this.permissions, ...newPermissions };
        this.updatedAt = new Date().toISOString();
        return this;
    }

    // ========== VALIDATIONS ==========

    validateForRegistration() {
        const errors = [];

        if (!this.firstName || this.firstName.trim().length < 2) {
            errors.push('El nombre debe tener al menos 2 caracteres');
        }

        if (!this.lastName || this.lastName.trim().length < 2) {
            errors.push('El apellido debe tener al menos 2 caracteres');
        }

        if (!this.email || !this._validateEmail(this.email)) {
            errors.push('Correo electrónico inválido');
        }

        if (this.password && this.password.length < 6) {
            errors.push('La contraseña debe tener al menos 6 caracteres');
        }

        return {
            valid: errors.length === 0,
            errors
        };
    }

    _validateEmail(email) {
        const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return re.test(email);
    }

    // ========== CONVERTERS ==========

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
            updatedAt: this.updatedAt,
            permissions: this.permissions,
            phone: this.phone
        };
    }

    static fromFirestore(data) {
        return new Admin(data);
    }

    static fromFirebaseUser(firebaseUser, additionalData = {}) {
        const nameParts = firebaseUser.displayName?.split(' ') || [];
        const firstName = nameParts[0] || '';
        const lastName = nameParts.slice(1).join(' ') || '';

        return new Admin({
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