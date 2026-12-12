/* ========================================================
   ESCENA 2 — TRANSPORTE MARÍTIMO
   Protagonista: Buque portacontenedores 3D PBR + Océano animado
   ======================================================== */

import * as THREE from 'three';
import { loadNormalizedGLB } from '../AssetLoader.js';

/**
 * Construye un buque portacontenedores 3D PBR detallado respetando la paleta SHEKINAH
 */
function buildContainerShip3D() {
    const ship = new THREE.Group();

    const hullMat = new THREE.MeshStandardMaterial({
        color: 0x0a2239,
        metalness: 0.45,
        roughness: 0.42,
    });
    const deckMat = new THREE.MeshStandardMaterial({
        color: 0x0e2f4d,
        metalness: 0.35,
        roughness: 0.55,
    });
    const goldAccentMat = new THREE.MeshStandardMaterial({
        color: 0xd4af37,
        metalness: 0.72,
        roughness: 0.28,
    });
    const bridgeMat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        metalness: 0.2,
        roughness: 0.4,
    });
    const windowMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.85,
        roughness: 0.2,
    });

    // Casco principal + proa estilizada
    const hullMain = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.78, 1.5), hullMat);
    hullMain.position.set(0, 0.26, 0);
    ship.add(hullMain);

    const bowGeo = new THREE.ConeGeometry(0.76, 1.35, 4);
    bowGeo.rotateZ(-Math.PI / 2);
    bowGeo.rotateY(Math.PI / 4);
    const bow = new THREE.Mesh(bowGeo, hullMat);
    bow.scale.set(1, 0.73, 1.06);
    bow.position.set(3.45, 0.26, 0);
    ship.add(bow);

    // Línea de flotación dorada fina (detallito corporativo)
    const waterline = new THREE.Mesh(new THREE.BoxGeometry(5.66, 0.055, 1.54), goldAccentMat);
    waterline.position.set(0, 0.02, 0);
    ship.add(waterline);

    // Cubierta superior
    const deck = new THREE.Mesh(new THREE.BoxGeometry(5.45, 0.08, 1.42), deckMat);
    deck.position.set(0, 0.68, 0);
    ship.add(deck);

    // Superestructura / Torre de mando en popa
    const bridgeBase = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.15, 1.24), bridgeMat);
    bridgeBase.position.set(-2.05, 1.28, 0);
    ship.add(bridgeBase);

    const bridgeTop = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.42, 1.44), bridgeMat);
    bridgeTop.position.set(-2.0, 2.02, 0);
    ship.add(bridgeTop);

    const bridgeWin = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 1.36), windowMat);
    bridgeWin.position.set(-1.98, 2.04, 0);
    ship.add(bridgeWin);

    // Chimenea con franja dorada
    const funnel = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.68, 0.42), hullMat);
    funnel.position.set(-2.45, 1.58, 0);
    ship.add(funnel);
    const funnelStripe = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.09, 0.44), goldAccentMat);
    funnelStripe.position.set(-2.45, 1.76, 0);
    ship.add(funnelStripe);

    // Contenedores 3D apilados con colores ricos de logística marítima corporativa
    const containerPalette = [0x0e4d78, 0x1f7a8c, 0x0284c7, 0xcbd5e1, 0x1e3a5f, 0xd4af37];
    const boxGeo = new THREE.BoxGeometry(0.68, 0.28, 0.36);

    const cols = 5;
    const rows = 3;
    let idx = 0;
    for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
            const stackHeight = c === 4 ? 2 : 3;
            for (let level = 0; level < stackHeight; level++) {
                // Dorado solo en pocos contenedores puntuales
                const colorHex = idx % 13 === 0 ? 0xd4af37 : containerPalette[idx % (containerPalette.length - 1)];
                const cMat = new THREE.MeshStandardMaterial({
                    color: colorHex,
                    metalness: colorHex === 0xd4af37 ? 0.65 : 0.32,
                    roughness: 0.48,
                });
                const container = new THREE.Mesh(boxGeo, cMat);
                container.position.set(
                    -1.05 + c * 0.76,
                    0.86 + level * 0.3,
                    -0.42 + r * 0.42
                );
                ship.add(container);
                idx++;
            }
        }
    }

    return ship;
}

export function createMaritimeScene({ isMobile = false } = {}) {
    const group = new THREE.Group();

    // Océano 3D con oleaje animado
    const segs = isMobile ? 28 : 54;
    const oceanGeo = new THREE.PlaneGeometry(42, 30, segs, segs);
    oceanGeo.rotateX(-Math.PI / 2);
    const baseY = new Float32Array(oceanGeo.attributes.position.count);
    for (let i = 0; i < oceanGeo.attributes.position.count; i++) {
        baseY[i] = oceanGeo.attributes.position.getY(i);
    }

    const oceanMat = new THREE.MeshStandardMaterial({
        color: 0x0a2e4d,
        emissive: 0x061b30,
        emissiveIntensity: 0.45,
        metalness: 0.78,
        roughness: 0.18,
        flatShading: false,
    });
    const ocean = new THREE.Mesh(oceanGeo, oceanMat);
    ocean.position.set(0, -0.15, 0);
    group.add(ocean);

    // Pivote del buque
    const shipPivot = new THREE.Group();
    shipPivot.position.set(isMobile ? 0 : 1.4, -0.05, 0);
    shipPivot.rotation.y = -0.45;
    group.add(shipPivot);

    let activeShip = buildContainerShip3D();
    shipPivot.add(activeShip);

    // Si el usuario añade un GLB propio en /assets/models/container-ship.glb, se carga automáticamente
    loadNormalizedGLB('/assets/models/container-ship.glb', { targetSize: 6.2 }).then((glb) => {
        if (!glb) return;
        shipPivot.remove(activeShip);
        shipPivot.add(glb);
        activeShip = glb;
    });

    return {
        group,
        cameraTarget: new THREE.Vector3(isMobile ? 0 : 1.0, 0.55, 0),
        cameraPos: new THREE.Vector3(-1.4, 2.15, isMobile ? 8.6 : 6.6),
        update(progress, elapsed) {
            // Oleaje sutil en vértices
            const pos = oceanGeo.attributes.position;
            for (let i = 0; i < pos.count; i++) {
                const vx = pos.getX(i);
                const vz = pos.getZ(i);
                const wave = Math.sin(vx * 0.45 + elapsed * 1.1) * 0.08 + Math.cos(vz * 0.5 + elapsed * 0.9) * 0.06;
                pos.setY(i, baseY[i] + wave);
            }
            pos.needsUpdate = true;

            // Navegación del buque sincronizada con el scroll + balanceo marítimo
            const baseX = isMobile ? 0 : 1.35;
            shipPivot.position.x = baseX - 1.2 + progress * 2.1;
            shipPivot.position.y = -0.05 + Math.sin(elapsed * 1.2) * 0.06;
            shipPivot.rotation.z = Math.cos(elapsed * 1.05) * 0.025;
            shipPivot.rotation.y = -0.58 + progress * 0.36;
        },
        dispose() {
            oceanGeo.dispose();
            oceanMat.dispose();
        },
    };
}
