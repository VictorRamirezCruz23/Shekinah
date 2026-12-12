/* ========================================================
   ESCENA 5 — CONECTIVIDAD INTERNACIONAL (Globo Terráqueo + Rutas 3D)
   Planeta Tierra realista + arcos 3D luminosos saliendo desde México
   ======================================================== */

import * as THREE from 'three';

function geoToXY(lon, lat, w, h) {
    return [((lon + 180) / 360) * w, ((90 - lat) / 180) * h];
}

function latLonToVec3(lat, lon, radius) {
    const phi = (90 - lat) * (Math.PI / 180);
    const theta = (lon + 180) * (Math.PI / 180);
    return new THREE.Vector3(
        -radius * Math.sin(phi) * Math.cos(theta),
        radius * Math.cos(phi),
        radius * Math.sin(phi) * Math.sin(theta)
    );
}

function createEarthTexture() {
    const w = 1024;
    const h = 512;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    const ocean = ctx.createLinearGradient(0, 0, 0, h);
    ocean.addColorStop(0, '#071c30');
    ocean.addColorStop(0.5, '#041222');
    ocean.addColorStop(1, '#071c30');
    ctx.fillStyle = ocean;
    ctx.fillRect(0, 0, w, h);

    const continents = [
        [[-168, 66], [-130, 70], [-94, 62], [-64, 59], [-55, 52], [-74, 40], [-81, 25], [-97, 26], [-90, 21], [-83, 10], [-92, 15], [-105, 20], [-118, 34], [-125, 49], [-152, 60]],
        [[-45, 60], [-20, 74], [-28, 82], [-68, 76]],
        [[-78, 9], [-62, 10], [-35, -6], [-41, -22], [-55, -35], [-68, -54], [-73, -40], [-71, -18], [-81, -5]],
        [[-9, 37], [-5, 48], [8, 54], [28, 71], [58, 68], [46, 47], [28, 41], [12, 44], [-5, 36]],
        [[-17, 15], [-6, 36], [33, 31], [51, 11], [40, -15], [28, -33], [18, -35], [12, -6], [-5, 5]],
        [[35, 36], [68, 68], [142, 72], [170, 66], [142, 54], [122, 31], [108, 21], [100, 5], [80, 13], [67, 25], [44, 13]],
        [[114, -22], [142, -11], [153, -28], [140, -38], [115, -34]],
    ];

    ctx.fillStyle = '#1f5a7a';
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.65)';
    ctx.lineWidth = 2.0;
    continents.forEach((poly) => {
        ctx.beginPath();
        poly.forEach(([lon, lat], i) => {
            const [x, y] = geoToXY(lon, lat, w, h);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        });
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    });

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
}

export function createGlobalNetworkScene({ isMobile = false } = {}) {
    const group = new THREE.Group();
    const earthGroup = new THREE.Group();
    earthGroup.position.set(isMobile ? 0 : 1.75, 0, 0);
    earthGroup.rotation.z = 0.2;
    earthGroup.rotation.y = -0.5;
    group.add(earthGroup);

    const radius = isMobile ? 1.55 : 2.05;
    const earthTex = createEarthTexture();
    const earthGeo = new THREE.SphereGeometry(radius, 52, 52);
    const earthMat = new THREE.MeshPhongMaterial({
        map: earthTex,
        specular: new THREE.Color(0x1e4e6e),
        shininess: 18,
        emissive: new THREE.Color(0x06192c),
        emissiveIntensity: 0.35,
    });
    earthGroup.add(new THREE.Mesh(earthGeo, earthMat));

    // Halo atmosférico Fresnel
    const atmoGeo = new THREE.SphereGeometry(radius * 1.075, 44, 44);
    const atmoMat = new THREE.ShaderMaterial({
        vertexShader: `
            varying vec3 vNormal;
            void main() {
                vNormal = normalize(normalMatrix * normal);
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            varying vec3 vNormal;
            void main() {
                float intensity = pow(0.62 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 3.0);
                gl_FragColor = vec4(0.22, 0.74, 0.97, 1.0) * intensity * 0.9;
            }
        `,
        blending: THREE.AdditiveBlending,
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
    });
    earthGroup.add(new THREE.Mesh(atmoGeo, atmoMat));

    // Rutas comerciales 3D desde CDMX (19.4, -99.1) hacia hubs globales
    const origin = latLonToVec3(19.4, -99.1, radius);
    const destinations = [
        { lat: 40.7, lon: -74.0, color: 0x38bdf8 },   // Nueva York
        { lat: 51.9, lon: 4.5, color: 0xd4af37 },     // Rotterdam (dorado sutil)
        { lat: 31.2, lon: 121.5, color: 0x38bdf8 },   // Shanghái
        { lat: -23.5, lon: -46.6, color: 0x7dd3fc },  // São Paulo
        { lat: 35.7, lon: 139.7, color: 0xd4af37 },   // Tokio
    ];

    const animatedTravelers = [];
    const markerGeo = new THREE.SphereGeometry(0.045, 10, 10);

    destinations.forEach((dest, i) => {
        const end = latLonToVec3(dest.lat, dest.lon, radius);
        const mid = origin.clone().add(end).multiplyScalar(0.5).normalize().multiplyScalar(radius * 1.32);
        const curve = new THREE.QuadraticBezierCurve3(origin, mid, end);
        const pts = curve.getPoints(48);
        const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
        const lineMat = new THREE.LineBasicMaterial({
            color: dest.color,
            transparent: true,
            opacity: 0.65,
        });
        earthGroup.add(new THREE.Line(lineGeo, lineMat));

        // Punto luminoso viajando por cada ruta aérea/marítima
        const traveler = new THREE.Mesh(
            markerGeo,
            new THREE.MeshBasicMaterial({ color: dest.color === 0xd4af37 ? 0xfce7a2 : 0xe0f2fe })
        );
        earthGroup.add(traveler);
        animatedTravelers.push({ curve, traveler, offset: i * 0.2 });
    });

    return {
        group,
        cameraTarget: new THREE.Vector3(isMobile ? 0 : 0.75, 0, 0),
        cameraPos: new THREE.Vector3(0, 0.4, isMobile ? 6.8 : 6.2),
        update(progress, elapsed) {
            earthGroup.rotation.y = -0.5 + elapsed * 0.09 + progress * 0.65;
            animatedTravelers.forEach(({ curve, traveler, offset }) => {
                const t = (elapsed * 0.18 + offset) % 1;
                traveler.position.copy(curve.getPointAt(t));
            });
        },
        dispose() {
            earthTex.dispose();
            earthGeo.dispose();
            earthMat.dispose();
            atmoGeo.dispose();
            atmoMat.dispose();
            markerGeo.dispose();
        },
    };
}
