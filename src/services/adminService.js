/* ========================================
   ADMIN SERVICE - Valida, crea sesión y la guarda
   ======================================== */

import { Admin, ADMIN_ROLES } from '../classes/adminModel.js';
import { AdminRepository } from '../repositories/adminRepository.js';

export { ADMIN_ROLES };

// ========================================
// CONSTANTE DE SESIÓN - UNIFICADA
// ========================================

const SESSION_KEY = 'shekinahSession';

export const AdminService = {
    // ========== REGISTER ==========

    async register(adminData, password) {
        console.log('📝 AdminService.register:', { email: adminData.email });

        // 1. VALIDAR datos de entrada
        if (!adminData.firstName || adminData.firstName.trim().length < 2) {
            throw new Error('El nombre debe tener al menos 2 caracteres');
        }
        if (!adminData.lastName || adminData.lastName.trim().length < 2) {
            throw new Error('El apellido debe tener al menos 2 caracteres');
        }
        if (!adminData.email || !this._validateEmail(adminData.email)) {
            throw new Error('Correo electrónico inválido');
        }
        if (!password || password.length < 6) {
            throw new Error('La contraseña debe tener al menos 6 caracteres');
        }

        // 2. REPOSITORY: Crear admin en Firebase Auth y Firestore
        const result = await AdminRepository.registerWithEmail(
            adminData.email.toLowerCase().trim(),
            password,
            adminData
        );

        console.log('✅ Admin registrado:', result.adminData.id);
        console.log('📦 Datos completos:', result.adminData);

        // 3. CREAR instancia del Admin
        const adminInstance = new Admin(result.adminData);

        // 4. VERIFICAR que se guardó correctamente en Firestore
        const savedAdmin = await AdminRepository.getById(result.adminData.id);
        if (!savedAdmin) {
            throw new Error('Error al guardar el administrador en la base de datos');
        }

        // 5. NO guardar sesión automáticamente (el admin debe hacer login)
        // Solo retornamos el resultado

        return {
            user: result.user,
            adminData: result.adminData,
            adminInstance: adminInstance
        };
    },

    // ========================================
    // LOGIN - VALIDA, CREA SESIÓN Y LA GUARDA
    // ========================================

    async login(email, password) {
        console.log('🔐 AdminService.login:', { email });

        // 1. VALIDAR datos de entrada
        if (!email || !this._validateEmail(email)) {
            throw new Error('Correo electrónico inválido');
        }
        if (!password) {
            throw new Error('La contraseña es requerida');
        }

        // 2. REPOSITORY: Autenticar y obtener datos
        const result = await AdminRepository.loginWithEmail(
            email.toLowerCase().trim(), 
            password
        );

        console.log('📦 Datos del admin:', result.adminData ? 'Encontrado' : 'No encontrado');

        // 3. VERIFICAR que existe el admin en Firestore
        if (!result.adminData) {
            throw new Error('No eres un administrador registrado en el sistema');
        }

        // 4. VERIFICAR que la cuenta esté activa
        if (!result.adminData.isActive) {
            throw new Error('Esta cuenta de administrador ha sido desactivada');
        }

        // 5. CREAR instancia del Admin
        const adminInstance = new Admin(result.adminData);

        // 6. GUARDAR SESIÓN en localStorage (SOLO AQUÍ)
        const sessionData = adminInstance.summary;
        this._saveSession(sessionData);
        console.log('💾 Sesión guardada:', sessionData);

        // 7. LIMPIAR keys antiguas
        this._cleanupOldKeys();

        // 8. DISPARAR evento de autenticación
        this._dispatchAuthChange(sessionData);

        // 9. RETORNAR resultado (opcional, para el controller)
        return { 
            user: result.user, 
            adminData: result.adminData,
            session: sessionData
        };
    },

    // ========== LOGOUT ==========

    async logout() {
        await AdminRepository.logout();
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
        return !!session;
    },

    getAdminRoleSync() {
        const session = this._getSession();
        return session ? session.role : null;
    },

    async getAdmins(filters = {}) {
        // Implementar según necesidad
        console.warn('getAdmins no implementado aún');
        return [];
    },

    async promoteToSuperAdmin(adminId) {
        if (!adminId) throw new Error('Admin ID requerido');
        const adminData = await AdminRepository.getById(adminId);
        if (!adminData) throw new Error('Administrador no encontrado');
        
        adminData.role = ADMIN_ROLES.SUPER_ADMIN;
        adminData.permissions = {
            canManageUsers: true,
            canManageAdmins: true,
            canViewReports: true,
            canManageOperations: true,
            canManageSettings: true,
            canDeleteData: true
        };
        
        await AdminRepository.update(adminId, {
            role: adminData.role,
            permissions: adminData.permissions
        });
        
        return adminData;
    },

    // ========== PRIVATE METHODS ==========

    _validateEmail(email) {
        const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return re.test(email);
    },

    // ✅ GUARDAR SESIÓN - USANDO CLAVE UNIFICADA
    _saveSession(adminData) {
        localStorage.setItem(SESSION_KEY, JSON.stringify(adminData));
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

    // ✅ LIMPIAR KEYS ANTIGUAS
    _cleanupOldKeys() {
        const oldKeys = [
            'adminShekinah',
            'collaboratorShekinah',
            'shekinah-user-type',
            'shekinah-user-role',
            'shekinah-user-name',
            'admin-shekinah-session',
            'shekinah-auth-token'
        ];
        
        oldKeys.forEach(key => {
            if (localStorage.getItem(key) !== null) {
                localStorage.removeItem(key);
                console.log(`🗑️ Key eliminada: ${key}`);
            }
        });
    },

    // ✅ DISPARAR EVENTO
    _dispatchAuthChange(adminData) {
        window.dispatchEvent(new CustomEvent('auth:stateChanged', { detail: adminData }));
    }
};