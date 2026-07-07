/* ========================================
   ROUTER - Visitantes
   ======================================== */

import { routes } from './routes.js';

let isNavigating = false;

// ========================================
// 🔐 CONFIGURACIÓN DE RUTAS PROTEGIDAS
// ========================================

const ROUTE_CONFIG = {
    // Rutas que requieren autenticación
    protected: [
        '/dashboard',
        '/asistencia',
        '/asistencias',
        '/crearAdmin',
        '/crearColaborador'
    ],
    
    // Rutas públicas (accesibles sin autenticación)
    public: [
        '/',
        '/iniciarSesion',
        '/404'
    ],
    
    // Rutas de admin (requieren rol admin)
    adminOnly: [
        '/dashboard',
        '/asistencias',
        '/crearAdmin',
        '/crearColaborador'
    ],
    
    // Rutas de colaborador (requieren rol colaborador)
    collaboratorOnly: [
        '/asistencia'
    ]
};

/**
 * Inicializa el router
 */
export function initRouter() {
    document.addEventListener('click', async (e) => {
        const link = e.target.closest('[data-link]');
        if (link && !isNavigating) {
            e.preventDefault();
            e.stopPropagation();
            const href = link.getAttribute('href');
            if (href && !href.startsWith('http') && !href.startsWith('#')) {
                await navigateTo(href);
            }
        }
    });

    window.addEventListener('popstate', async () => {
        if (!isNavigating) {
            await handleRoute();
        }
    });

    window.navigateTo = navigateTo;
    handleRoute();
}

/**
 * Navega a una ruta específica
 */
async function navigateTo(path) {
    if (isNavigating) return;
    isNavigating = true;

    window.history.pushState({}, '', path);
    await handleRoute();

    isNavigating = false;
}

/**
 * 🔐 VERIFICA SI EL USUARIO TIENE SESIÓN ACTIVA
 */
function getSession() {
    try {
        const session = localStorage.getItem('shekinahSession');
        if (!session) return null;
        return JSON.parse(session);
    } catch {
        return null;
    }
}

/**
 * 🔐 VERIFICA SI UNA RUTA ESTÁ PROTEGIDA
 */
function isProtectedRoute(path) {
    return ROUTE_CONFIG.protected.some(route => path.startsWith(route));
}

/**
 * 🔐 VERIFICA SI UNA RUTA ES DE ADMIN
 */
function isAdminRoute(path) {
    return ROUTE_CONFIG.adminOnly.some(route => path.startsWith(route));
}

/**
 * 🔐 VERIFICA SI UNA RUTA ES DE COLABORADOR
 */
function isCollaboratorRoute(path) {
    return ROUTE_CONFIG.collaboratorOnly.some(route => path.startsWith(route));
}

/**
 * 🔐 OBTIENE LA RUTA DE REDIRECCIÓN SEGÚN EL ROL DEL USUARIO
 */
function getDefaultRouteForUser(session) {
    if (!session) return '/iniciarSesion';
    
    const role = session.role;
    if (role === 'admin' || role === 'super_admin') {
        return '/dashboard';
    }
    if (role === 'collaborator') {
        return '/asistencia';
    }
    return '/';
}

/**
 * 🔐 VALIDA QUE EL USUARIO TENGA ACCESO A LA RUTA
 */
function validateRouteAccess(path, session) {
    // Si la ruta es pública, siempre permitida
    if (ROUTE_CONFIG.public.includes(path)) {
        if (path === '/iniciarSesion' && session) {
            return {
                allowed: false,
                redirectTo: getDefaultRouteForUser(session)
            };
        }
        return { allowed: true, redirectTo: null };
    }

    // Si la ruta está protegida y NO hay sesión
    if (isProtectedRoute(path) && !session) {
        return {
            allowed: false,
            redirectTo: '/iniciarSesion'
        };
    }

    // Si hay sesión, validar roles
    if (session) {
        // ⭐ Si la ruta es de admin y el usuario es admin o super_admin, PERMITIR
        if (isAdminRoute(path)) {
            if (session.role === 'admin' || session.role === 'super_admin') {
                return { allowed: true, redirectTo: null };
            }
            // Si no es admin, redirigir a su página por defecto
            return {
                allowed: false,
                redirectTo: getDefaultRouteForUser(session)
            };
        }

        // Si la ruta es de colaborador y el usuario es colaborador, PERMITIR
        if (isCollaboratorRoute(path)) {
            if (session.role === 'collaborator') {
                return { allowed: true, redirectTo: null };
            }
            // Si no es colaborador, redirigir a su página por defecto
            return {
                allowed: false,
                redirectTo: getDefaultRouteForUser(session)
            };
        }
    }

    return { allowed: true, redirectTo: null };
}

/**
 * Maneja la ruta actual con validaciones de autenticación
 */
async function handleRoute() {
    const path = window.location.pathname;
    const session = getSession();

    console.log('📍 Navegando a:', path);
    console.log('👤 Sesión:', session ? `✅ ${session.role}` : '❌ No autenticado');

    // 🔐 VALIDAR ACCESO A LA RUTA
    const validation = validateRouteAccess(path, session);

    if (!validation.allowed && validation.redirectTo) {
        console.log(`🔒 Redirigiendo de "${path}" a "${validation.redirectTo}"`);
        
        if (validation.redirectTo === path) {
            return;
        }

        window.history.pushState({}, '', validation.redirectTo);
        await handleRoute();
        return;
    }

    document.dispatchEvent(new CustomEvent('route:changing', {
        detail: { path }
    }));

    let route = routes[path];

    if (!route) {
        route = routes['/404'] || routes['/'];
        console.warn(`⚠️ Ruta no encontrada: ${path}, redirigiendo a 404`);
    }

    try {
        const response = await fetch(route.view);

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const html = await response.text();

        const appContainer = document.getElementById('app');
        if (appContainer) {
            appContainer.innerHTML = html;
        }

        if (route.controller && typeof route.controller === 'function') {
            await route.controller();
        }

        window.scrollTo(0, 0);

        console.log(`✅ Vista cargada: ${path}`);

    } catch (error) {
        console.error('❌ Error cargando ruta:', error);
        const appContainer = document.getElementById('app');
        if (appContainer) {
            appContainer.innerHTML = `
                <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;background:#000c14;color:#fff;font-family:'Work Sans',sans-serif;padding:20px;text-align:center;">
                    <h1 style="font-family:'Hanken Grotesk',sans-serif;font-size:2rem;margin-bottom:12px;color:#3E92CC;">⚠️ Error</h1>
                    <p style="color:rgba(255,255,255,0.6);margin-bottom:20px;">${error.message}</p>
                    <button onclick="window.location.href='/'" style="background:#1F7A8C;border:none;color:#fff;padding:10px 24px;border-radius:8px;cursor:pointer;font-size:0.9rem;font-family:'Hanken Grotesk',sans-serif;">
                        Ir al inicio
                    </button>
                </div>
            `;
        }
    }

    document.dispatchEvent(new CustomEvent('route:changed', {
        detail: { path }
    }));
}

/**
 * 🔐 FUNCIONES DE UTILIDAD
 */
export function getCurrentUser() {
    return getSession();
}

export function isAuthenticated() {
    return !!getSession();
}

export function isAdmin() {
    const session = getSession();
    return session && (session.role === 'admin' || session.role === 'super_admin');
}

export function isCollaborator() {
    const session = getSession();
    return session && session.role === 'collaborator';
}

export function logout() {
    localStorage.removeItem('shekinahSession');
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
        }
    });
    window.dispatchEvent(new CustomEvent('auth:logout'));
    window.location.href = '/';
}