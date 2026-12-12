/* ========================================================
   ESCENA 3 — INFRAESTRUCTURA LOGÍSTICA (Puerto Internacional 3D)
   Grúas pórtico 3D, patios de contenedores y muelle corporativo
   ======================================================== */

import * as THREE from 'three';

function createPortCrane(craneMat, accentMat, goldMat) {
    const crane = new THREE.Group();

    // 4 patas estructurales
    const legGeo = new THREE.BoxGeometry(0.14, 2.8, 0.14);
    const legOffsets = [
        [-0.55, 1.4, -0.45],
        [0.55, 1.4, -0.45],
        [-0.55, 1.4, 0.45],
        [0.55, 1.4, 0.45],
    ];
    legOffsets.forEach(([x, y, z]) => {
        const leg = new THREE.Mesh(legGeo, craneMat);
        leg.position.set(x, y, z);
        crane.add(leg);
    });

    // Travesaño y torre superior
    const crossBar = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.16, 1.1), craneMat);
    crossBar.position.set(0, 2.65, 0);
    crane.add(crossBar);

    const topMast = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.15, 0.14), craneMat);
    topMast.position.set(-0.2, 3.3, 0);
    crane.add(topMast);

    // Pluma horizontal (boom) hacia el mar
    const boom = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.14, 0.36), accentMat);
    boom.position.set(0.75, 2.75, 0);
    crane.add(boom);

    // Tirantes dorados sutiles
    const cableGeo = new THREE.CylinderGeometry(0.015, 0.015, 2.2, 6);
    const cable = new THREE.Mesh(cableGeo, goldMat);
    cable.position.set(0.85, 3.35, 0);
    cable.rotation.z = 1.12;
    crane.add(cable);

    // Trolley móvil + contenedor suspendido
    const trolley = new THREE.Group();
    trolley.position.set(1.2, 2.6, 0);
    const spreader = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.32), goldMat);
    trolley.add(spreader);

    const hangingRope = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.1, 6), goldMat);
    hangingRope.position.y = -0.58;
    trolley.add(hangingRope);

    const carriedBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.78, 0.32, 0.38),
        new THREE.MeshStandardMaterial({ color: 0x0ea5e9, metalness: 0.35, roughness: 0.45 })
    );
    carriedBox.position.y = -1.2;
    trolley.add(carriedBox);

    crane.add(trolley);
    return { crane, trolley };
}

export function createPortInfraScene({ isMobile = false } = {}) {
    const group = new THREE.Group();

    // Plataforma del muelle
    const pierGeo = new THREE.BoxGeometry(16, 0.6, 8);
    const pierMat = new THREE.MeshStandardMaterial({
        color: 0x09192b,
        metalness: 0.25,
        roughness: 0.78,
    });
    const pier = new THREE.Mesh(pierGeo, pierMat);
    pier.position.set(0, -0.3, -0.8);
    group.add(pier);

    // Borde luminoso del muelle
    const edgeLine = new THREE.Mesh(
        new THREE.BoxGeometry(16, 0.05, 0.08),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    edgeLine.position.set(0, 0.02, 3.2);
    group.add(edgeLine);

    // Agua junto al muelle
    const water = new THREE.Mesh(
        new THREE.PlaneGeometry(26, 14),
        new THREE.MeshStandardMaterial({ color: 0x041322, metalness: 0.75, roughness: 0.25 })
    );
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, -0.32, 6.2);
    group.add(water);

    // Grúas pórtico
    const craneMat = new THREE.MeshStandardMaterial({ color: 0x163856, metalness: 0.55, roughness: 0.38 });
    const boomMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, metalness: 0.45, roughness: 0.35 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.75, roughness: 0.25 });

    const cranes = [];
    const cranePositions = isMobile ? [-1.6, 1.8] : [-3.4, 0, 3.4];
    cranePositions.forEach((xPos) => {
        const { crane, trolley } = createPortCrane(craneMat, boomMat, goldMat);
        crane.position.set(xPos, 0, 1.5);
        crane.rotation.y = Math.PI / 2;
        group.add(crane);
        cranes.push(trolley);
    });

    // Patio de contenedores apilados en profundidad (paleta rica corporativa)
    const boxGeo = new THREE.BoxGeometry(0.95, 0.36, 0.44);
    const palette = [0x0e4d78, 0x1f7a8c, 0x0284c7, 0xcbd5e1, 0xd4af37];
    let idx = 0;
    for (let x = -4.5; x <= 4.5; x += 1.25) {
        for (let z = -3.2; z <= -0.8; z += 0.75) {
            const levels = 1 + (idx % 3);
            for (let l = 0; l < levels; l++) {
                const col = idx % 11 === 0 ? 0xd4af37 : palette[idx % (palette.length - 1)];
                const mesh = new THREE.Mesh(
                    boxGeo,
                    new THREE.MeshStandardMaterial({ color: col, metalness: 0.35, roughness: 0.5 })
                );
                mesh.position.set(x, 0.18 + l * 0.38, z);
                group.add(mesh);
                idx++;
            }
        }
    }

    return {
        group,
        cameraTarget: new THREE.Vector3(0, 1.1, 0),
        cameraPos: new THREE.Vector3(-4.2, 3.2, isMobile ? 9.5 : 7.4),
        update(progress, elapsed) {
            // Movimiento sutil de trolleys en grúas + desplazamiento tipo drone
            cranes.forEach((trolley, i) => {
                trolley.position.x = 1.0 + Math.sin(elapsed * 0.65 + i * 1.4) * 0.65;
            });
            group.position.x = 1.6 - progress * 3.2;
            group.rotation.y = -0.18 + progress * 0.28;
        },
        dispose() {
            pierGeo.dispose();
            pierMat.dispose();
            boxGeo.dispose();
        },
    };
}
