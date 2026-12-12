/* ========================================================
   CINEMATIC STAGE — Escenario Visual Cinematográfico (5 Escenas)
   - Reemplaza geometrías primitivas por renders 3D fotorrealistas
   - Crossfade cinematográfico + movimiento de cámara (dolly, pan, parallax)
   - 60fps en GPU (solo transform y opacity), ligero en desktop y móvil
   - Respeta prefers-reduced-motion
   ======================================================== */

const SCENES = [
    {
        src: '/assets/scenes/scene-1-aviation.jpg',
        alt: 'Avión de carga en vuelo sobre nubes — Conectividad global',
        motion: { scaleFrom: 1.04, scaleTo: 1.15, xFrom: 0, xTo: -2.2, yFrom: 0, yTo: 2.0 },
    },
    {
        src: '/assets/scenes/scene-2-maritime.jpg',
        alt: 'Buque portacontenedores navegando en océano profundo',
        motion: { scaleFrom: 1.06, scaleTo: 1.16, xFrom: 1.8, xTo: -2.2, yFrom: 0.8, yTo: -1.0 },
    },
    {
        src: '/assets/scenes/scene-3-port.jpg',
        alt: 'Infraestructura portuaria internacional con grúas pórtico',
        motion: { scaleFrom: 1.08, scaleTo: 1.17, xFrom: -2.0, xTo: 2.0, yFrom: 1.2, yTo: -1.2 },
    },
    {
        src: '/assets/scenes/scene-4-customs.jpg',
        alt: 'Estación de inspección y escaneo aduanal de alta precisión',
        motion: { scaleFrom: 1.05, scaleTo: 1.16, xFrom: -1.5, xTo: 1.8, yFrom: 0, yTo: -1.2 },
    },
    {
        src: '/assets/scenes/scene-5-globe.jpg',
        alt: 'Planeta Tierra desde órbita con rutas comerciales internacionales',
        motion: { scaleFrom: 1.12, scaleTo: 1.03, xFrom: 1.4, xTo: 0, yFrom: 1.0, yTo: 0 },
    },
];

export class CinematicStage {
    constructor(container) {
        this.container = container;
        this.activeIndex = 0;
        this.prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        this.layers = [];
        this._buildDOM();
    }

    _buildDOM() {
        this.container.innerHTML = '';

        SCENES.forEach((scene, idx) => {
            const layer = document.createElement('div');
            layer.className = `cinematic-layer${idx === 0 ? ' is-active' : ''}`;
            layer.dataset.sceneIdx = String(idx);

            const img = document.createElement('img');
            img.src = scene.src;
            img.alt = '';
            img.decoding = 'async';
            img.loading = idx === 0 ? 'eager' : 'lazy';
            if (idx === 0) img.setAttribute('fetchpriority', 'high');
            img.className = 'cinematic-img';

            layer.appendChild(img);
            this.container.appendChild(layer);
            this.layers.push({ layer, img, motion: scene.motion });
        });

        this.setSceneState(0, 0);
    }

    /**
     * Activa la escena correspondiente y aplica movimiento de cámara cinematográfico según progreso (0..1)
     */
    setSceneState(index, progress = 0) {
        if (index < 0 || index >= this.layers.length) return;

        if (this.activeIndex !== index) {
            this.activeIndex = index;
            this.layers.forEach((item, i) => {
                item.layer.classList.toggle('is-active', i === index);
            });
        }

        if (this.prefersReducedMotion) return;

        const current = this.layers[index];
        const m = current.motion;
        const p = Math.min(Math.max(progress, 0), 1);

        const scale = m.scaleFrom + (m.scaleTo - m.scaleFrom) * p;
        const tx = m.xFrom + (m.xTo - m.xFrom) * p;
        const ty = m.yFrom + (m.yTo - m.yFrom) * p;

        current.img.style.transform = `translate3d(${tx.toFixed(2)}%, ${ty.toFixed(2)}%, 0) scale(${scale.toFixed(4)})`;
    }

    dispose() {
        this.layers = [];
        if (this.container) {
            this.container.innerHTML = '';
        }
    }
}
