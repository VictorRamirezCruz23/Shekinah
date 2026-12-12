/* ========================================================
   FILE: homeController.js
   Controlador de la Experiencia Corporativa 3D (5 Escenas)
   - Lazy loading del motor Three.js (SceneManager) y GSAP ScrollDirector
   - Navegación sincronizada con Navbar e indicador lateral
   - Limpieza completa (WebGL + ScrollTrigger) al cambiar de ruta
   ======================================================== */

let sceneManager = null;
let scrollDirector = null;
let navigateToSlideHandler = null;

function scrollToSection(index) {
    const target = document.querySelector(`.home-section[data-slide="${index}"]`);
    if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
}

const CHAPTER_TITLES = [
    'CONECTIVIDAD GLOBAL',
    'TRANSPORTE MARÍTIMO',
    'INFRAESTRUCTURA LOGÍSTICA',
    'OPERACIONES ADUANALES',
    'CONECTIVIDAD INTERNACIONAL',
];

function setActiveSection(index) {
    document.querySelectorAll('.rail-dot').forEach((dot, i) => {
        dot.classList.toggle('active', i === index);
    });

    const numEl = document.getElementById('chapterNum');
    const labelEl = document.getElementById('chapterLabel');
    if (numEl && labelEl && CHAPTER_TITLES[index]) {
        numEl.textContent = `0${index + 1} / 05`;
        labelEl.textContent = CHAPTER_TITLES[index];
    }

    document.dispatchEvent(
        new CustomEvent('slide:changed', {
            detail: { index },
        })
    );
}

function initControls() {
    document.querySelectorAll('.rail-dot').forEach((dot) => {
        dot.addEventListener('click', () => {
            const idx = parseInt(dot.dataset.step, 10);
            if (!isNaN(idx)) scrollToSection(idx);
        });
    });

    document.querySelectorAll('[data-scroll-target]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const idx = parseInt(btn.dataset.scrollTarget, 10);
            if (!isNaN(idx)) scrollToSection(idx);
        });
    });

    navigateToSlideHandler = (e) => {
        if (e.detail && e.detail.index !== undefined) {
            scrollToSection(e.detail.index);
        }
    };
    document.addEventListener('navigate:toSlide', navigateToSlideHandler);

    window.goToHomeSlide = scrollToSection;
}

export async function homeController() {
    cleanupHome();
    initControls();

    // Soportar navegación directa vía ?slide=N
    const urlParams = new URLSearchParams(window.location.search);
    const slideParam = urlParams.get('slide');
    if (slideParam !== null) {
        const idx = parseInt(slideParam, 10);
        if (!isNaN(idx) && idx >= 0 && idx <= 4) {
            requestAnimationFrame(() => scrollToSection(idx));
        }
        window.history.replaceState({}, '', '/');
    }

    const stageEl = document.getElementById('shekinah-3d-stage');

    // Cargar dinámicamente CinematicStage + GSAP ScrollDirector sin bloquear el primer pintado
    const bootExperience = async () => {
        try {
            const [{ createScrollDirector }, { CinematicStage }] = await Promise.all([
                import('../../../experience/ScrollDirector.js'),
                import('../../../experience/CinematicStage.js'),
            ]);

            if (!document.getElementById('homeRoot')) return;

            if (stageEl) {
                sceneManager = new CinematicStage(stageEl);
            }

            scrollDirector = createScrollDirector(sceneManager, {
                onSectionChange: (idx) => setActiveSection(idx),
            });
        } catch (err) {
            console.warn('⚠️ Escenario cinematográfico en modo fallback:', err.message);
        }
    };

    if ('requestIdleCallback' in window) {
        window.requestIdleCallback(() => bootExperience(), { timeout: 400 });
    } else {
        setTimeout(() => bootExperience(), 40);
    }
}

export function cleanupHome() {
    if (scrollDirector) {
        scrollDirector.destroy();
        scrollDirector = null;
    }
    if (sceneManager) {
        sceneManager.dispose();
        sceneManager = null;
    }
    if (navigateToSlideHandler) {
        document.removeEventListener('navigate:toSlide', navigateToSlideHandler);
        navigateToSlideHandler = null;
    }
}
