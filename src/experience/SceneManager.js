/* ========================================================
   SCENE MANAGER — Motor 3D Corporativo con Iluminación PBR de Estudio
   - PMREMGenerator + RoomEnvironment para reflejos metálicos realistas
   - Iluminación dinámica sincronizada por escena (paleta SHEKINAH)
   - Un único WebGLRenderer optimizado para Desktop y Móvil
   ======================================================== */

import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createHeroAviationScene } from './scenes/HeroAviationScene.js';
import { createMaritimeScene } from './scenes/MaritimeScene.js';
import { createPortInfraScene } from './scenes/PortInfraScene.js';
import { createCustomsControlScene } from './scenes/CustomsControlScene.js';
import { createGlobalNetworkScene } from './scenes/GlobalNetworkScene.js';

const SCENE_LIGHTING = [
    // Escena 1: Cielo estratosférico luminoso
    { fog: 0x061829, key: 0xfff8eb, keyInt: 2.4, rim: 0x38bdf8, rimInt: 1.65, goldInt: 0.7 },
    // Escena 2: Horizonte marítimo azul profundo + turquesa
    { fog: 0x051a2e, key: 0xe0f2fe, keyInt: 2.2, rim: 0x1f7a8c, rimInt: 1.8, goldInt: 0.9 },
    // Escena 3: Puerto crepuscular con torres de luz cálidas
    { fog: 0x07192b, key: 0xfef3c7, keyInt: 2.1, rim: 0x0ea5e9, rimInt: 1.6, goldInt: 1.25 },
    // Escena 4: Precisión aduanal tecnológica
    { fog: 0x041424, key: 0xe0f2fe, keyInt: 2.3, rim: 0x38bdf8, rimInt: 2.0, goldInt: 0.85 },
    // Escena 5: Órbita global limpia
    { fog: 0x040f1d, key: 0xffffff, keyInt: 2.4, rim: 0x38bdf8, rimInt: 1.5, goldInt: 0.75 },
];

export class SceneManager {
    constructor(container) {
        this.container = container;
        this.disposed = false;
        this.rafId = null;
        this.isPaused = document.hidden;
        this.prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        this.isMobile = window.innerWidth < 900;

        this.activeSceneIndex = 0;
        this.sceneProgress = [0, 0, 0, 0, 0];
        this.currentCamPos = new THREE.Vector3(0, 0.9, this.isMobile ? 7.8 : 6.4);
        this.currentLookAt = new THREE.Vector3(this.isMobile ? 0 : 0.75, 0.1, 0);
        this.clock = new THREE.Clock();

        this._targetFogColor = new THREE.Color(SCENE_LIGHTING[0].fog);
        this._targetKeyColor = new THREE.Color(SCENE_LIGHTING[0].key);
        this._targetRimColor = new THREE.Color(SCENE_LIGHTING[0].rim);

        this._initRenderer();
        this._initLights();
        this._initScenes();
        this._bindEvents();
        this._startLoop();
    }

    _initRenderer() {
        this.scene = new THREE.Scene();
        this.scene.fog = new THREE.FogExp2(SCENE_LIGHTING[0].fog, 0.032);

        const w = this.container.clientWidth || window.innerWidth;
        const h = this.container.clientHeight || window.innerHeight;

        this.camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100);
        this.camera.position.copy(this.currentCamPos);
        this.camera.lookAt(this.currentLookAt);

        this.renderer = new THREE.WebGLRenderer({
            antialias: !this.isMobile,
            alpha: true,
            powerPreference: 'high-performance',
        });
        this.renderer.setSize(w, h);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.isMobile ? 1.25 : 1.75));
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.28;
        this.renderer.setClearColor(0x040b14, 0);

        // Environment Map PBR de estudio para reflejos reales en metales, avión, buque y contenedores
        this._pmremGenerator = new THREE.PMREMGenerator(this.renderer);
        this._envRT = this._pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
        this.scene.environment = this._envRT.texture;

        this.container.innerHTML = '';
        this.container.appendChild(this.renderer.domElement);
    }

    _initLights() {
        this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x071b2e, 1.15);
        this.scene.add(this.hemiLight);

        this.keyLight = new THREE.DirectionalLight(SCENE_LIGHTING[0].key, SCENE_LIGHTING[0].keyInt);
        this.keyLight.position.set(7, 9, 8);
        this.scene.add(this.keyLight);

        this.rimLight = new THREE.DirectionalLight(SCENE_LIGHTING[0].rim, SCENE_LIGHTING[0].rimInt);
        this.rimLight.position.set(-8, 4, -5);
        this.scene.add(this.rimLight);

        // Luz cálida dorada sutil para reflejos corporativos
        this.goldLight = new THREE.PointLight(0xf3d58d, SCENE_LIGHTING[0].goldInt, 28);
        this.goldLight.position.set(3.5, 1.2, 5.5);
        this.scene.add(this.goldLight);
    }

    _initScenes() {
        const opts = { isMobile: this.isMobile };
        this.scenes = [
            createHeroAviationScene(opts),
            createMaritimeScene(opts),
            createPortInfraScene(opts),
            createCustomsControlScene(opts),
            createGlobalNetworkScene(opts),
        ];

        this.scenes.forEach((sc, idx) => {
            sc.group.visible = idx === 0;
            this.scene.add(sc.group);
        });
    }

    setSceneState(index, progress) {
        if (index < 0 || index >= this.scenes.length) return;
        this.sceneProgress[index] = progress;
        if (this.activeSceneIndex !== index) {
            this.activeSceneIndex = index;
            this.scenes.forEach((sc, i) => {
                sc.group.visible = i === index;
            });

            const preset = SCENE_LIGHTING[index] || SCENE_LIGHTING[0];
            this._targetFogColor.setHex(preset.fog);
            this._targetKeyColor.setHex(preset.key);
            this._targetRimColor.setHex(preset.rim);
        }
    }

    _bindEvents() {
        this._onResize = () => {
            if (!this.container || !this.renderer) return;
            const w = this.container.clientWidth || window.innerWidth;
            const h = this.container.clientHeight || window.innerHeight;
            this.camera.aspect = w / h;
            this.camera.updateProjectionMatrix();
            this.renderer.setSize(w, h);
        };
        window.addEventListener('resize', this._onResize, { passive: true });

        this._onVisibility = () => {
            this.isPaused = document.hidden;
        };
        document.addEventListener('visibilitychange', this._onVisibility);
    }

    _startLoop() {
        const animate = () => {
            if (this.disposed) return;
            this.rafId = requestAnimationFrame(animate);
            if (this.isPaused) return;

            const elapsed = this.prefersReducedMotion ? 0 : this.clock.getElapsedTime();
            const active = this.scenes[this.activeSceneIndex];
            const progress = this.sceneProgress[this.activeSceneIndex] || 0;
            const preset = SCENE_LIGHTING[this.activeSceneIndex] || SCENE_LIGHTING[0];

            // Transición suave de color e iluminación por escena
            this.scene.fog.color.lerp(this._targetFogColor, 0.05);
            this.keyLight.color.lerp(this._targetKeyColor, 0.05);
            this.rimLight.color.lerp(this._targetRimColor, 0.05);
            this.keyLight.intensity += (preset.keyInt - this.keyLight.intensity) * 0.05;
            this.rimLight.intensity += (preset.rimInt - this.rimLight.intensity) * 0.05;
            this.goldLight.intensity += (preset.goldInt - this.goldLight.intensity) * 0.05;

            if (active) {
                active.update(progress, elapsed);
                const lerpFactor = this.prefersReducedMotion ? 1 : 0.065;
                this.currentCamPos.lerp(active.cameraPos, lerpFactor);
                this.currentLookAt.lerp(active.cameraTarget, lerpFactor);
                this.camera.position.copy(this.currentCamPos);
                this.camera.lookAt(this.currentLookAt);
            }

            this.renderer.render(this.scene, this.camera);
        };

        animate();
    }

    dispose() {
        this.disposed = true;
        if (this.rafId) {
            cancelAnimationFrame(this.rafId);
            this.rafId = null;
        }
        window.removeEventListener('resize', this._onResize);
        document.removeEventListener('visibilitychange', this._onVisibility);

        this.scenes.forEach((sc) => {
            if (typeof sc.dispose === 'function') sc.dispose();
            this.scene.remove(sc.group);
        });
        this.scenes = [];

        if (this._envRT) this._envRT.dispose();
        if (this._pmremGenerator) this._pmremGenerator.dispose();

        if (this.renderer) {
            this.renderer.dispose();
            if (this.renderer.domElement && this.renderer.domElement.parentNode) {
                this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
            }
            this.renderer = null;
        }
    }
}
