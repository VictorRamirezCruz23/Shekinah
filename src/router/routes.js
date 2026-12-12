/* ========================================
   ROUTES - Code-splitting dinámico + SEO por ruta
   ======================================== */

export const routes = {
    '/': {
        view: '/modules/visitor/home/home.html',
        loadController: () =>
            import('../modules/visitor/home/homeController.js').then((m) => ({
                init: m.homeController,
                cleanup: m.cleanupHome,
            })),
        meta: {
            title: 'SHEKINAH Logistics | Agencia Aduanal y Comercio Exterior en México',
            description:
                'Empresa 100% mexicana especializada en comercio exterior, despacho aduanal, importación y exportación aérea, marítima y terrestre, IMMEX y VUCEM en CDMX y todo México.',
            robots: 'index, follow',
            pageClass: 'page-home',
        },
    },

    '/iniciarSesion': {
        view: '/modules/visitor/login/login.html',
        loadController: () =>
            import('../modules/visitor/login/loginController.js').then((m) => ({
                init: m.initLoginController,
                cleanup: m.cleanupLogin,
            })),
        meta: {
            title: 'Iniciar Sesión | SHEKINAH Logistics',
            description: 'Acceso al portal interno de colaboradores y administradores de SHEKINAH Logistics.',
            robots: 'noindex, nofollow',
            pageClass: 'page-login',
        },
    },

    '/colaboradores': {
        view: '/modules/admin/collaborators/collaborators.html',
        loadController: () =>
            import('../modules/admin/collaborators/collaboratorsController.js').then((m) => ({
                init: m.collaboratorsController,
            })),
        meta: {
            title: 'Colaboradores | SHEKINAH Admin',
            description: 'Directorio y gestión interna de colaboradores.',
            robots: 'noindex, nofollow',
            pageClass: 'page-admin',
        },
    },

    '/crearColaborador': {
        view: '/modules/admin/createCollaborator/createCollaborator.html',
        loadController: () =>
            import('../modules/admin/createCollaborator/createCollaboratorController.js').then((m) => ({
                init: m.initCreateCollaborator,
            })),
        meta: {
            title: 'Crear Colaborador | SHEKINAH Admin',
            description: 'Gestión interna de colaboradores.',
            robots: 'noindex, nofollow',
            pageClass: 'page-admin',
        },
    },

    '/dashboard': {
        view: '/modules/admin/home/homeAdmin.html',
        loadController: () =>
            import('../modules/admin/home/homeAdminController.js').then((m) => ({
                init: m.homeAdminController,
            })),
        meta: {
            title: 'Dashboard | SHEKINAH Admin',
            description: 'Panel administrativo interno de SHEKINAH Logistics.',
            robots: 'noindex, nofollow',
            pageClass: 'page-admin',
        },
    },

    '/crearAdmin': {
        view: '/modules/admin/createAdmin/createAdmin.html',
        loadController: () =>
            import('../modules/admin/createAdmin/createAdminController.js').then((m) => ({
                init: m.initCreateAdmin,
            })),
        meta: {
            title: 'Crear Administrador | SHEKINAH Admin',
            description: 'Gestión interna de administradores.',
            robots: 'noindex, nofollow',
            pageClass: 'page-admin',
        },
    },

    '/asistencia': {
        view: '/modules/collaborator/asistencia/asistencia.html',
        loadController: () =>
            import('../modules/collaborator/asistencia/asistenciaController.js').then((m) => ({
                init: m.asistenciaController,
            })),
        meta: {
            title: 'Mi Asistencia | SHEKINAH Portal',
            description: 'Registro de asistencias de colaboradores.',
            robots: 'noindex, nofollow',
            pageClass: 'page-collaborator',
        },
    },

    '/asistencias': {
        view: '/modules/admin/adminAsistencias/adminAsistencias.html',
        loadController: () =>
            import('../modules/admin/adminAsistencias/adminAsistenciasController.js').then((m) => ({
                init: m.adminAsistenciasController,
            })),
        meta: {
            title: 'Control de Asistencias | SHEKINAH Admin',
            description: 'Administración de asistencias.',
            robots: 'noindex, nofollow',
            pageClass: 'page-admin',
        },
    },
};
