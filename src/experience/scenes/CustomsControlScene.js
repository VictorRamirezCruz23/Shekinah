/* ========================================================
   ESCENA 4 — OPERACIONES ADUANALES (Inspección y Trazabilidad 3D)
   Contenedor 3D bajo arco escáner volumétrico + nodos digitales
   ======================================================== */

import * as THREE from 'three';
import { loadNormalizedGLB } from '../AssetLoader.js';

function createDetailedContainer3D() {
    const container = new THREE.Group();

    const bodyMat = new THREE.MeshStandardMaterial({
        color: 0x0e3b59,
        metalness: 0.48,
        roughness: 0.36,
    });
    const ribMat = new THREE.MeshStandardMaterial({
        color: 0x164e63,
        metalness: 0.52,
        roughness: 0.34,
    });
    const goldMat = new THREE.MeshStandardMaterial({
        color: 0xd4af37,
        metalness: 0.78,
        roughness: 0.22,
    });

    const core = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.38, 1.38), bodyMat);
    core.position.y = 0.72;
    container.add(core);

    // Costillas metálicas laterales para realismo industrial
    const ribGeo = new THREE.BoxGeometry(0.06, 1.3, 1.42);
    for (let x = -1.6; x <= 1.6; x += 0.22) {
        const rib = new THREE.Mesh(ribGeo, ribMat);
        rib.position.set(x, 0.72, 0);
        container.add(rib);
    }

    // Marcos de esquina en dorado sutil (precisión y sello aduanal)
    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(3.66, 0.05, 1.44), goldMat);
    frameTop.position.y = 1.42;
    container.add(frameTop);

    return container;
}

export function createCustomsControlScene({ isMobile = false } = {}) {
    const group = new THREE.Group();
    const rig = new THREE.Group();
    rig.position.set(isMobile ? 0 : -1.25, -0.35, 0);
    group.add(rig);

    // Plataforma industrial con cuadrícula fina de precisión
    const grid = new THREE.GridHelper(10, 20, 0x38bdf8, 0x0e2a47);
    grid.position.y = 0;
    rig.add(grid);

    // Contenedor protagonista
    const containerPivot = new THREE.Group();
    rig.add(containerPivot);
    let containerMesh = createDetailedContainer3D();
    containerPivot.add(containerMesh);

    loadNormalizedGLB('/assets/models/container.glb', { targetSize: 3.6 }).then((glb) => {
        if (!glb) return;
        containerPivot.remove(containerMesh);
        glb.position.y = 0.72;
        containerPivot.add(glb);
        containerMesh = glb;
    });

    // Arco escáner aduanal 3D que recorre el contenedor
    const scannerArch = new THREE.Group();
    const archMat = new THREE.MeshStandardMaterial({
        color: 0x0b1e33,
        metalness: 0.65,
        roughness: 0.3,
    });
    const postGeo = new THREE.BoxGeometry(0.18, 2.2, 0.18);
    const leftPost = new THREE.Mesh(postGeo, archMat);
    leftPost.position.set(0, 1.1, -1.05);
    const rightPost = new THREE.Mesh(postGeo, archMat);
    rightPost.position.set(0, 1.1, 1.05);
    const topBeam = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 2.3), archMat);
    topBeam.position.set(0, 2.2, 0);
    scannerArch.add(leftPost, rightPost, topBeam);

    // Haz volumétrico de escaneo azul cielo
    const beamMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
    });
    const scanPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.05), beamMat);
    scanPlane.rotation.y = Math.PI / 2;
    scanPlane.position.set(0, 1.05, 0);
    scannerArch.add(scanPlane);

    // Borde láser superior brillante
    const laserBar = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 0.05, 2.05),
        new THREE.MeshBasicMaterial({ color: 0xf3d58d })
    );
    laserBar.position.set(0, 2.08, 0);
    scannerArch.add(laserBar);

    rig.add(scannerArch);

    // Nodos digitales de trazabilidad orbitando suavemente
    const nodeGeo = new THREE.SphereGeometry(0.055, 12, 12);
    const nodeMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const goldNodeMat = new THREE.MeshBasicMaterial({ color: 0xf3d58d });
    const dataNodes = new THREE.Group();
    const nodeCoords = [
        [-1.8, 1.9, 0.9],
        [-0.6, 2.35, -0.8],
        [0.7, 2.1, 1.1],
        [1.9, 1.75, -0.7],
        [0.0, 2.6, 0.2],
    ];
    nodeCoords.forEach(([x, y, z], i) => {
        const n = new THREE.Mesh(nodeGeo, i % 2 === 0 ? goldNodeMat : nodeMat);
        n.position.set(x, y, z);
        dataNodes.add(n);
    });
    // Líneas conectando nodos de trazabilidad
    const linePts = nodeCoords.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    const traceLine = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(linePts),
        new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45 })
    );
    dataNodes.add(traceLine);
    rig.add(dataNodes);

    return {
        group,
        cameraTarget: new THREE.Vector3(isMobile ? 0 : -1.0, 0.9, 0),
        cameraPos: new THREE.Vector3(1.8, 2.3, isMobile ? 7.4 : 5.8),
        update(progress, elapsed) {
            // El escáner recorre el contenedor de extremo a extremo con el progreso del scroll
            scannerArch.position.x = -1.75 + progress * 3.5;
            beamMat.opacity = 0.22 + Math.sin(elapsed * 4) * 0.08;
            // Rotación orbital sutil de la estación
            rig.rotation.y = -0.32 + progress * 0.72;
            dataNodes.position.y = Math.sin(elapsed * 1.4) * 0.08;
        },
        dispose() {
            beamMat.dispose();
            nodeGeo.dispose();
            nodeMat.dispose();
            goldNodeMat.dispose();
        },
    };
}
