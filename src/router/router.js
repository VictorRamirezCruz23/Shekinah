/* ========================================
   ROUTER - SPA con code-splitting, cleanup y SEO dinámico
   ======================================== */

import { routes } from './routes.js';
import { escapeHtml } from '../utils/sanitize.js';
import { ensureSwal } from '../utils/alerts.js';

let currentCleanup = null;
let navigationToken = 0;
let authStateInitialized = false;
let authStatePromise = null;

/**
 * Valida la sesión real de Firebase Auth (lazy-loaded solo en rutas protegidas)
 * Evita accesos con localStorage manipulado o sesiones caducadas sin penalizar '/'
 */
async function ensureFirebaseAuthUser() {
    const [{ onAuthStateChanged }, { auth }] = await Promise.all([
        import('firebase/auth'),
        import('../config/firebaseConfig.js'),
    ]);

    if (authStateInitialized) {
        return auth.currentUser;
    }

    if (!authStatePromise) {
        authStatePromise = new Promise((resolve) => {
            const unsubscribe = onAuthStateChanged(auth, (user) => {
                authStateInitialized = true;
                unsubscribe();
                resolve(user);
            });
        });
    }

    return authStatePromise;
}

// Caché en memoria de plantillas HTML y módulos de controladores para cambios instantáneos de vista
const viewHtmlCache = new Map();
const controllerCache = new Map();

async function fetchViewHtml(viewUrl) {
    if (viewHtmlCache.has(viewUrl)) {
        return viewHtmlCache.get(viewUrl);
    }
    const response = await fetch(viewUrl);
    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
    }
    const html = await response.text();
    viewHtmlCache.set(viewUrl, html);
    return html;
}

async function loadRouteController(path, route) {
    if (!route.loadController) return null;
    if (controllerCache.has(path)) {
        return controllerCache.get(path);
    }
    const mod = await route.loadController();
    controllerCache.set(path, mod);
    return mod;
}

function prefetchRoute(path) {
    const route = routes[path];
    if (!route) return;
    if (!viewHtmlCache.has(route.view)) {
        fetchViewHtml(route.view).catch(() => {});
    }
    if (route.loadController && !controllerCache.has(path)) {
        loadRouteController(path, route).catch(() => {});
    }
}

const ROUTE_CONFIG = {
    protected: [
        '/dashboard',
        '/asistencia',
        '/asistencias',
        '/colaboradores',
        '/crearAdmin',
        '/crearColaborador',
    ],
    public: ['/', '/iniciarSesion', '/404'],
    adminOnly: ['/dashboard', '/asistencias', '/colaboradores', '/crearAdmin', '/crearColaborador'],
    collaboratorOnly: ['/asistencia'],
};

/**
 * Actualiza metadatos SEO y clase de página en cada navegación
 */
function updateRouteMeta(meta = {}) {
    if (meta.title) {
        document.title = meta.title;
    }

    if (meta.description) {
        let descTag = document.querySelector('meta[name="description"]');
        if (!descTag) {
            descTag = document.createElement('meta');
            descTag.name = 'description';
            document.head.appendChild(descTag);
        }
        descTag.setAttribute('content', meta.description);
    }

    if (meta.robots) {
        let robotsTag = document.querySelector('meta[name="robots"]');
        if (!robotsTag) {
            robotsTag = document.createElement('meta');
            robotsTag.name = 'robots';
            document.head.appendChild(robotsTag);
        }
        robotsTag.setAttribute('content', meta.robots);
    }

    document.body.classList.remove('page-home', 'page-login', 'page-admin', 'page-collaborator', 'page-404');
    if (meta.pageClass) {
        document.body.classList.add(meta.pageClass);
    }
}

const CHUNK_RELOAD_KEY = 'shekinah_chunk_reload';

function isChunkLoadError(error) {
    const msg = String(error?.message || error || '');
    return (
        msg.includes('Failed to fetch dynamically imported module') ||
        msg.includes('Importing a module script failed') ||
        msg.includes('error loading dynamically imported module') ||
        msg.includes('Loading chunk')
    );
}

function reloadOnceForNewBuild() {
    try {
        const lastReload = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) || 0);
        // Evitar bucle infinito: solo recargar automáticamente si no se recargó en los últimos 15s
        if (Date.now() - lastReload > 15000) {
            sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
            window.location.reload();
            return true;
        }
    } catch {
        // Si sessionStorage no está disponible, no forzar bucle
    }
    return false;
}

/**
 * Inicializa el router
 */
export function initRouter() {
    // Recuperación automática cuando hay un nuevo deploy en producción y un chunk antiguo ya no existe
    window.addEventListener('vite:preloadError', (event) => {
        event.preventDefault();
        reloadOnceForNewBuild();
    });

    document.addEventListener('click', async (e) => {
        const link = e.target.closest('[data-link]');
        if (link) {
            e.preventDefault();
            e.stopPropagation();
            const href = link.getAttribute('href');
            if (href && !href.startsWith('http') && !href.startsWith('#')) {
                await navigateTo(href);
            }
        }
    });

    // Precarga silenciosa al pasar el cursor sobre enlaces internos
    document.addEventListener(
        'pointerenter',
        (e) => {
            const link = e.target?.closest?.('[data-link]');
            if (!link) return;
            const href = link.getAttribute('href');
            if (href && routes[href]) {
                prefetchRoute(href);
            }
        },
        true
    );

    window.addEventListener('popstate', async () => {
        await handleRoute();
    });

    window.navigateTo = navigateTo;
    handleRoute();
}

/**
 * Navega a una ruta específica
 */
async function navigateTo(path) {
    if (window.location.pathname !== path) {
        window.history.pushState({}, '', path);
    }
    await handleRoute();
}

function getSession() {
    try {
        const session = localStorage.getItem('shekinahSession');
        if (!session) return null;
        return JSON.parse(session);
    } catch {
        return null;
    }
}

function isProtectedRoute(path) {
    return ROUTE_CONFIG.protected.some((route) => path.startsWith(route));
}

function isAdminRoute(path) {
    return ROUTE_CONFIG.adminOnly.some((route) => path.startsWith(route));
}

function isCollaboratorRoute(path) {
    return ROUTE_CONFIG.collaboratorOnly.some((route) => path.startsWith(route));
}

function getDefaultRouteForUser(session) {
    if (!session) return '/iniciarSesion';
    if (session.role === 'admin' || session.role === 'super_admin') return '/dashboard';
    if (session.role === 'collaborator') return '/asistencia';
    return '/';
}

function validateRouteAccess(path, session) {
    if (ROUTE_CONFIG.public.includes(path)) {
        if (path === '/iniciarSesion' && session) {
            return { allowed: false, redirectTo: getDefaultRouteForUser(session) };
        }
        return { allowed: true, redirectTo: null };
    }

    if (isProtectedRoute(path) && !session) {
        return { allowed: false, redirectTo: '/iniciarSesion' };
    }

    if (session) {
        if (isAdminRoute(path)) {
            if (session.role === 'admin' || session.role === 'super_admin') {
                return { allowed: true, redirectTo: null };
            }
            return { allowed: false, redirectTo: getDefaultRouteForUser(session) };
        }

        if (isCollaboratorRoute(path)) {
            if (session.role === 'collaborator') {
                return { allowed: true, redirectTo: null };
            }
            return { allowed: false, redirectTo: getDefaultRouteForUser(session) };
        }
    }

    return { allowed: true, redirectTo: null };
}

function renderNotFound(appContainer) {
    updateRouteMeta({
        title: 'Página no encontrada | SHEKINAH Logistics',
        description: 'La ruta solicitada no existe en SHEKINAH Logistics.',
        robots: 'noindex, nofollow',
        pageClass: 'page-404',
    });

    appContainer.innerHTML = `
        <section class="shekinah-not-found" style="min-height:80vh;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:32px;gap:16px;">
            <span style="font-family:'JetBrains Mono',monospace;color:#38BDF8;font-size:0.875rem;letter-spacing:0.18em;text-transform:uppercase;">Error 404</span>
            <h1 style="font-family:'Hanken Grotesk',sans-serif;font-size:clamp(2rem,5vw,3.25rem);color:#F8FAFC;margin:0;">Ruta no encontrada</h1>
            <p style="color:#94A3B8;max-width:46ch;line-height:1.6;">La página que buscas no está disponible o fue movida.</p>
            <a href="/" data-link style="margin-top:8px;display:inline-flex;align-items:center;gap:8px;padding:12px 24px;border-radius:9999px;background:#38BDF8;color:#040B14;font-weight:600;text-decoration:none;">
                Volver al inicio
            </a>
        </section>
    `;
}

/**
 * Maneja la ruta actual con cleanup, code-splitting y validaciones
 */
async function handleRoute() {
    const myToken = ++navigationToken;
    const path = window.location.pathname;
    let session = getSession();

    // En rutas protegidas, verificar también que exista sesión válida en Firebase Auth
    if (isProtectedRoute(path) && session) {
        try {
            const fbUser = await ensureFirebaseAuthUser();
            if (myToken !== navigationToken) return;
            if (!fbUser) {
                localStorage.removeItem('shekinahSession');
                session = null;
                window.dispatchEvent(new CustomEvent('auth:logout'));
                document.dispatchEvent(new CustomEvent('auth:logout'));
            }
        } catch (err) {
            console.warn('⚠️ No se pudo verificar Firebase Auth:', err?.message);
        }
    }

    const validation = validateRouteAccess(path, session);

    if (!validation.allowed && validation.redirectTo) {
        if (validation.redirectTo === path) return;
        window.history.replaceState({}, '', validation.redirectTo);
        await handleRoute();
        return;
    }

    // Ejecutar cleanup de la vista anterior antes de desmontar
    if (typeof currentCleanup === 'function') {
        try {
            currentCleanup();
        } catch (err) {
            console.warn('⚠️ Error en cleanup de vista anterior:', err);
        }
        currentCleanup = null;
    }

    document.dispatchEvent(new CustomEvent('route:changing', { detail: { path } }));

    const appContainer = document.getElementById('app');
    const route = routes[path];

    if (!route) {
        if (appContainer) renderNotFound(appContainer);
        document.dispatchEvent(new CustomEvent('route:changed', { detail: { path } }));
        return;
    }

    updateRouteMeta(route.meta);

    try {
        const [html, controllerModule] = await Promise.all([
            fetchViewHtml(route.view),
            loadRouteController(path, route),
            path !== '/' ? ensureSwal().catch(() => null) : Promise.resolve(null),
        ]);

        // Si el usuario navegó a otra ruta mientras cargaba, abortar este render
        if (myToken !== navigationToken) return;

        if (appContainer) {
            appContainer.innerHTML = html;
        }

        window.scrollTo({ top: 0, behavior: 'instant' });
        document.dispatchEvent(new CustomEvent('route:changed', { detail: { path } }));

        // Ejecutar init sin bloquear futuras navegaciones
        if (controllerModule && typeof controllerModule.init === 'function') {
            if (typeof controllerModule.cleanup === 'function') {
                currentCleanup = controllerModule.cleanup;
            }
            Promise.resolve(controllerModule.init()).catch((err) => {
                console.error('❌ Error inicializando controlador:', err);
            });
        }
    } catch (error) {
        if (myToken !== navigationToken) return;
        console.error('❌ Error cargando ruta:', error);
        if (isChunkLoadError(error) && reloadOnceForNewBuild()) {
            return;
        }
        if (appContainer) {
            appContainer.innerHTML = `
                <section style="display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:80vh;padding:24px;text-align:center;gap:12px;">
                    <h1 style="font-family:'Hanken Grotesk',sans-serif;font-size:2rem;color:#38BDF8;margin:0;">Error al cargar la vista</h1>
                    <p style="color:#94A3B8;max-width:44ch;">${escapeHtml(error?.message || 'Error inesperado')}</p>
                    <div style="display:flex;gap:12px;flex-wrap:wrap;justify-content:center;margin-top:8px;">
                        <button type="button" onclick="window.location.reload()" style="background:#38BDF8;color:#040B14;padding:10px 24px;border-radius:9999px;border:none;font-weight:600;cursor:pointer;">
                            Recargar página
                        </button>
                        <a href="/" data-link style="background:transparent;color:#38BDF8;border:1px solid rgba(56,189,248,0.45);padding:10px 24px;border-radius:9999px;text-decoration:none;font-weight:600;">
                            Ir al inicio
                        </a>
                    </div>
                </section>
            `;
        }
        document.dispatchEvent(new CustomEvent('route:changed', { detail: { path } }));
    }
}

export function getCurrentUser() {
    return getSession();
}

export function isAuthenticated() {
    return !!getSession();
}

export function isAdmin() {
    const session = getSession();
    return Boolean(session && (session.role === 'admin' || session.role === 'super_admin'));
}

export function isCollaborator() {
    const session = getSession();
    return Boolean(session && session.role === 'collaborator');
}

export async function logout() {
    try {
        const [{ signOut }, { auth }] = await Promise.all([
            import('firebase/auth'),
            import('../config/firebaseConfig.js'),
        ]);
        await signOut(auth);
    } catch {
        // Continuar limpieza local
    }

    localStorage.removeItem('shekinahSession');
    const oldKeys = [
        'adminShekinah',
        'collaboratorShekinah',
        'shekinah-user-type',
        'shekinah-user-role',
        'shekinah-user-name',
        'admin-shekinah-session',
        'shekinah-auth-token',
    ];
    oldKeys.forEach((key) => {
        if (localStorage.getItem(key) !== null) {
            localStorage.removeItem(key);
        }
    });
    window.dispatchEvent(new CustomEvent('auth:logout'));
    document.dispatchEvent(new CustomEvent('auth:logout'));
    window.location.href = '/';
}
