/* ========================================================
   ESCENA 1 — CONECTIVIDAD GLOBAL (Hero Aviation)
   Protagonista: Avión de carga 3D (cargo-plane.glb) + cielo volumétrico
   ======================================================== */

import * as THREE from 'three';
import { loadNormalizedGLB } from '../AssetLoader.js';

function createCloudTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 120);
    g.addColorStop(0, 'rgba(186, 230, 253, 0.24)');
    g.addColorStop(0.45, 'rgba(56, 189, 248, 0.08)');
    g.addColorStop(1, 'rgba(4, 11, 20, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
}

/**
 * Fallback 3D procedural si el GLB aún está cargando
 */
function createFallbackAircraft() {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.35, roughness: 0.35 });
    const wingMat = new THREE.MeshStandardMaterial({ color: 0x0e3b59, metalness: 0.45, roughness: 0.35 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.7, roughness: 0.25 });

    const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 4.2, 16), bodyMat);
    fuselage.rotation.x = Math.PI / 2;
    g.add(fuselage);

    const wing = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.06, 0.75), wingMat);
    wing.position.set(0, -0.04, 0.2);
    g.add(wing);

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.9, 0.65), goldMat);
    tail.position.set(0, 0.45, -1.75);
    g.add(tail);

    return g;
}

export function createHeroAviationScene({ isMobile = false } = {}) {
    const group = new THREE.Group();
    const aircraftPivot = new THREE.Group();
    aircraftPivot.position.set(isMobile ? 0.2 : 1.85, isMobile ? 0.55 : 0.15, 0);
    group.add(aircraftPivot);

    // Fallback instantáneo mientras se descarga el GLB de 221 KB
    let currentCraft = createFallbackAircraft();
    aircraftPivot.add(currentCraft);

    // Cargar modelo GLB real Airbus A350 (221 KB)
    loadNormalizedGLB('/assets/models/cargo-plane.glb', {
        targetSize: isMobile ? 3.5 : 5.2,
        tintColor: 0xe0f2fe,
    }).then((glbModel) => {
        if (!glbModel) return;
        aircraftPivot.remove(currentCraft);
        // Orientar el fuselaje en ángulo hero 3/4 cinematográfico
        glbModel.rotation.set(0.08, -Math.PI * 0.68, -0.14);
        aircraftPivot.add(glbModel);
        currentCraft = glbModel;
    });

    // Estelas sutiles de condensación detrás de turbinas
    const contrailMat = new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
    });
    const trailGeo = new THREE.CylinderGeometry(0.012, 0.09, 6.5, 8, 1, true);
    trailGeo.rotateX(Math.PI / 2);

    const trailL = new THREE.Mesh(trailGeo, contrailMat);
    trailL.position.set(-0.9, -0.15, -4.1);
    const trailR = new THREE.Mesh(trailGeo, contrailMat);
    trailR.position.set(0.9, -0.15, -4.1);
    aircraftPivot.add(trailL, trailR);

    // Capas volumétricas de nubes suaves con profundidad
    const cloudTex = createCloudTexture();
    const clouds = [];
    const cloudCount = isMobile ? 8 : 16;
    for (let i = 0; i < cloudCount; i++) {
        const spriteMat = new THREE.SpriteMaterial({
            map: cloudTex,
            transparent: true,
            opacity: 0.28 + (i % 3) * 0.12,
            depthWrite: false,
        });
        const sprite = new THREE.Sprite(spriteMat);
        sprite.position.set(
            (Math.random() - 0.5) * 18,
            (Math.random() - 0.5) * 6 - 1.2,
            -2 - Math.random() * 10
        );
        const s = 3.5 + Math.random() * 4.5;
        sprite.scale.set(s * 1.8, s * 0.75, 1);
        group.add(sprite);
        clouds.push({ sprite, speed: 0.004 + (i % 4) * 0.0015 });
    }

    return {
        group,
        cameraTarget: new THREE.Vector3(isMobile ? 0 : 0.75, 0.1, 0),
        cameraPos: new THREE.Vector3(0, 0.9, isMobile ? 7.8 : 6.4),
        update(progress, elapsed) {
            // Flotación suave aerodinámica + desplazamiento cinematográfico al hacer scroll
            const floatY = Math.sin(elapsed * 1.1) * 0.12;
            const bank = Math.cos(elapsed * 0.8) * 0.04;

            const baseX = isMobile ? 0.15 : 1.85;
            aircraftPivot.position.x = baseX - progress * (isMobile ? 0.8 : 1.9);
            aircraftPivot.position.y = (isMobile ? 0.45 : 0.15) + floatY - progress * 0.9;
            aircraftPivot.position.z = progress * 1.6;

            aircraftPivot.rotation.z = bank - progress * 0.22;
            aircraftPivot.rotation.y = progress * 0.35;
            aircraftPivot.rotation.x = progress * 0.14;

            clouds.forEach(({ sprite, speed }) => {
                sprite.position.x -= speed;
                if (sprite.position.x < -10) sprite.position.x = 10;
            });
        },
        dispose() {
            cloudTex.dispose();
            trailGeo.dispose();
            contrailMat.dispose();
        },
    };
}
