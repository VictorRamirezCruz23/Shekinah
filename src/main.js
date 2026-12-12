import { loadLayout } from './modules/visitor/layout/loadLayout.js';
import { initShekinahNavbar } from './modules/visitor/layout/navbarController.js';
import { footerController } from './modules/visitor/layout/footerController.js';
import { initRouter } from './router/router.js';

/**
 * Inicializa la aplicación sin scripts externos bloqueantes
 */
async function initApp() {
    try {
        // Arrancar layout y router en paralelo para reducir el tiempo de carga inicial
        const layoutPromise = loadLayout().then(() => {
            initShekinahNavbar();
            footerController();
        });
        initRouter();
        await layoutPromise;
    } catch (error) {
        console.error('❌ Error inicializando aplicación:', error);
    }
}

initApp();
