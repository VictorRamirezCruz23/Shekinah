/* ========================================================
   GLOBE 3D - Planeta Tierra realista y minimalista (Three.js)
   - Continentes reales (equirectangular procedural 2048x1024)
   - Atmósfera azul con brillo Fresnel (sin anillos tipo átomo)
   - Luces nocturnas sutiles y nubes suaves
   - Code-splitting dinámico + limpieza completa WebGL
   ======================================================== */

/**
 * Convierte coordenadas geográficas (lon, lat) a píxeles (x, y) en mapa equirectangular
 */
function geoToXY(lon, lat, w, h) {
    const x = ((lon + 180) / 360) * w;
    const y = ((90 - lat) / 180) * h;
    return [x, y];
}

/**
 * Dibuja un polígono geográfico suavizado
 */
function drawContinent(ctx, coords, w, h) {
    if (!coords.length) return;
    ctx.beginPath();
    coords.forEach(([lon, lat], i) => {
        const [x, y] = geoToXY(lon, lat, w, h);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
}

/**
 * Genera textura realista del Planeta Tierra (océanos profundos + continentes + costas iluminadas)
 */
function createEarthTextures(THREE) {
    const w = 2048;
    const h = 1024;

    const colorCanvas = document.createElement('canvas');
    colorCanvas.width = w;
    colorCanvas.height = h;
    const ctx = colorCanvas.getContext('2d');

    // Océano profundo con gradiente latitudinal natural
    const oceanGrad = ctx.createLinearGradient(0, 0, 0, h);
    oceanGrad.addColorStop(0, '#071c30');
    oceanGrad.addColorStop(0.25, '#051629');
    oceanGrad.addColorStop(0.5, '#041222');
    oceanGrad.addColorStop(0.75, '#051629');
    oceanGrad.addColorStop(1, '#081f35');
    ctx.fillStyle = oceanGrad;
    ctx.fillRect(0, 0, w, h);

    // Sutil variación batimétrica en océanos
    for (let i = 0; i < 28; i++) {
        const rx = (i * 197) % w;
        const ry = 140 + ((i * 89) % (h - 280));
        const r = 90 + (i % 5) * 45;
        const g = ctx.createRadialGradient(rx, ry, 5, rx, ry, r);
        g.addColorStop(0, 'rgba(14, 74, 116, 0.16)');
        g.addColorStop(1, 'rgba(4, 18, 34, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(rx, ry, r, 0, Math.PI * 2);
        ctx.fill();
    }

    // Siluetas geográficas reales (lon, lat)
    const continents = [
        // Norteamérica + México + Centroamérica
        [
            [-168, 66], [-152, 71], [-130, 70], [-110, 68], [-94, 62], [-80, 62], [-64, 59],
            [-55, 52], [-66, 44], [-74, 40], [-81, 31], [-81, 25], [-83, 29], [-90, 29],
            [-97, 26], [-97, 21], [-90, 21], [-87, 21], [-88, 16], [-83, 10], [-78, 8],
            [-80, 7], [-85, 10], [-92, 15], [-105, 20], [-110, 24], [-114, 31], [-118, 34],
            [-124, 42], [-125, 49], [-138, 59], [-152, 60], [-164, 60]
        ],
        // Groenlandia
        [
            [-45, 60], [-36, 65], [-20, 74], [-28, 82], [-50, 82], [-68, 76], [-56, 68]
        ],
        // Sudamérica
        [
            [-78, 9], [-72, 11], [-62, 10], [-50, 2], [-35, -6], [-38, -14], [-41, -22],
            [-48, -28], [-55, -35], [-64, -42], [-68, -54], [-74, -52], [-73, -40],
            [-71, -28], [-71, -18], [-81, -5], [-80, 2]
        ],
        // Europa
        [
            [-9, 37], [-9, 43], [-2, 43], [-5, 48], [2, 51], [8, 54], [10, 58], [5, 61],
            [14, 68], [28, 71], [42, 67], [58, 68], [60, 54], [46, 47], [38, 45], [28, 41],
            [23, 37], [16, 40], [12, 44], [6, 43], [0, 39], [-5, 36]
        ],
        // Reino Unido / Irlanda
        [[-6, 50], [1, 51], [-2, 58], [-6, 57]],
        // África
        [
            [-17, 15], [-13, 28], [-6, 36], [10, 37], [25, 32], [33, 31], [43, 12],
            [51, 11], [42, -2], [40, -15], [33, -26], [28, -33], [18, -35], [14, -22],
            [12, -6], [8, 4], [-5, 5], [-14, 10]
        ],
        // Madagascar
        [[44, -25], [47, -25], [50, -14], [46, -15]],
        // Asia
        [
            [35, 36], [42, 41], [54, 42], [60, 54], [68, 68], [88, 74], [114, 73],
            [142, 72], [170, 66], [162, 58], [142, 54], [135, 44], [128, 35], [122, 31],
            [118, 24], [108, 21], [109, 12], [101, 13], [100, 5], [96, 16], [89, 22],
            [80, 13], [77, 8], [72, 20], [67, 25], [56, 26], [50, 29], [59, 22], [44, 13],
            [38, 21], [35, 30]
        ],
        // Japón
        [[130, 32], [136, 34], [141, 38], [145, 44], [140, 42], [135, 36]],
        // Indonesia / Filipinas (estilizado)
        [[96, 5], [105, -6], [116, -8], [114, -5], [102, 1]],
        [[110, 1], [118, 5], [116, -2], [111, -3]],
        // Australia
        [
            [114, -22], [122, -17], [131, -12], [142, -11], [150, -21], [153, -28],
            [149, -37], [140, -38], [131, -32], [115, -34], [113, -26]
        ],
        // Nueva Zelanda
        [[167, -46], [174, -41], [178, -37], [173, -36], [169, -43]],
    ];

    // Relleno de continentes con tono tierra-marino elegante y borde costero luminoso
    const landGrad = ctx.createLinearGradient(0, 0, 0, h);
    landGrad.addColorStop(0, '#1e425e');
    landGrad.addColorStop(0.5, '#163852');
    landGrad.addColorStop(1, '#1d405b');
    ctx.fillStyle = landGrad;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
    ctx.lineWidth = 2.4;
    ctx.lineJoin = 'round';

    continents.forEach((poly) => drawContinent(ctx, poly, w, h));

    // Luces nocturnas sutiles en puertos y ciudades globales (dorado cálido muy fino)
    const cities = [
        [-99.1, 19.4, 16, true],  // CDMX / AICM (hub principal)
        [-104.3, 19.0, 9, true],  // Manzanillo
        [-96.1, 19.2, 9, true],   // Veracruz
        [-99.5, 27.5, 9, true],   // Nuevo Laredo
        [-118.2, 34.0, 10, false], // Los Ángeles
        [-74.0, 40.7, 11, false],  // Nueva York
        [-80.2, 25.8, 8, false],   // Miami
        [-46.6, -23.5, 9, false],  // São Paulo
        [-0.1, 51.5, 10, false],   // Londres
        [4.5, 51.9, 9, false],     // Rotterdam
        [2.3, 48.8, 8, false],     // París
        [55.3, 25.2, 9, false],    // Dubái
        [121.5, 31.2, 11, false],  // Shanghái
        [114.1, 22.3, 9, false],   // Hong Kong
        [139.7, 35.7, 10, false],  // Tokio
        [103.8, 1.3, 9, false],    // Singapur
    ];

    cities.forEach(([lon, lat, radius, isMexico]) => {
        const [cx, cy] = geoToXY(lon, lat, w, h);
        const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, radius);
        if (isMexico) {
            glow.addColorStop(0, 'rgba(252, 231, 162, 0.98)');
            glow.addColorStop(0.4, 'rgba(212, 175, 55, 0.45)');
            glow.addColorStop(1, 'rgba(212, 175, 55, 0)');
        } else {
            glow.addColorStop(0, 'rgba(186, 230, 253, 0.9)');
            glow.addColorStop(0.4, 'rgba(56, 189, 248, 0.3)');
            glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
        }
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();
    });

    // Mapa de nubes suaves procedural
    const cloudCanvas = document.createElement('canvas');
    cloudCanvas.width = 1024;
    cloudCanvas.height = 512;
    const cctx = cloudCanvas.getContext('2d');
    cctx.clearRect(0, 0, 1024, 512);

    for (let i = 0; i < 65; i++) {
        const cx = (i * 173 + 47) % 1024;
        const cy = 48 + ((i * 71) % 416);
        const rx = 36 + (i % 6) * 20;
        const ry = 10 + (i % 4) * 6;
        const cg = cctx.createRadialGradient(cx, cy, 2, cx, cy, rx);
        cg.addColorStop(0, 'rgba(224, 242, 254, 0.2)');
        cg.addColorStop(1, 'rgba(224, 242, 254, 0)');
        cctx.fillStyle = cg;
        cctx.save();
        cctx.translate(cx, cy);
        cctx.scale(1, ry / rx);
        cctx.beginPath();
        cctx.arc(0, 0, rx, 0, Math.PI * 2);
        cctx.fill();
        cctx.restore();
    }

    const colorTex = new THREE.CanvasTexture(colorCanvas);
    colorTex.needsUpdate = true;

    const cloudTex = new THREE.CanvasTexture(cloudCanvas);
    cloudTex.needsUpdate = true;

    return { colorTex, cloudTex };
}

/**
 * Monta el Planeta Tierra 3D realista dentro de un contenedor DOM.
 * Retorna destroy() para liberar recursos WebGL.
 */
export async function mountGlobe3D(container, options = {}) {
    if (!container) return () => {};

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const saveData = Boolean(navigator.connection && navigator.connection.saveData);
    if (saveData) return () => {};

    let disposed = false;
    let animationFrameId = null;
    let renderer = null;
    let resizeHandler = null;
    let visibilityHandler = null;
    const disposables = [];

    try {
        const THREE = await import('three');
        if (disposed || !container.isConnected) return () => {};

        container.innerHTML = '';

        const scene = new THREE.Scene();
        const width = container.clientWidth || window.innerWidth;
        const height = container.clientHeight || window.innerHeight;

        const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
        camera.position.set(0, 0.15, options.cameraZ || 2.85);
        camera.lookAt(0, 0, 0);

        renderer = new THREE.WebGLRenderer({
            antialias: true,
            alpha: true,
            powerPreference: 'high-performance',
        });
        renderer.setSize(width, height);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
        renderer.setClearColor(0x000000, 0);
        container.appendChild(renderer.domElement);

        // Iluminación solar realista
        scene.add(new THREE.AmbientLight(0x3b6e94, 0.85));

        const sunLight = new THREE.DirectionalLight(0xe0f2fe, 1.45);
        sunLight.position.set(4, 2.2, 4.5);
        scene.add(sunLight);

        const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.75);
        rimLight.position.set(-4, -1.5, -3);
        scene.add(rimLight);

        const earthGroup = new THREE.Group();
        // Inclinar eje terrestre (23.4°) y girar para que América / México queden visibles al inicio
        earthGroup.rotation.z = 0.22;
        earthGroup.rotation.y = -0.35;
        scene.add(earthGroup);

        const { colorTex, cloudTex } = createEarthTextures(THREE);

        // Esfera terrestre
        const earthGeo = new THREE.SphereGeometry(1, 56, 56);
        const earthMat = new THREE.MeshPhongMaterial({
            map: colorTex,
            specular: new THREE.Color(0x1e4e6e),
            shininess: 18,
            emissive: new THREE.Color(0x06192c),
            emissiveIntensity: 0.35,
        });
        const earthMesh = new THREE.Mesh(earthGeo, earthMat);
        earthGroup.add(earthMesh);
        disposables.push(earthGeo, earthMat, colorTex);

        // Capa de nubes suave
        const cloudGeo = new THREE.SphereGeometry(1.015, 48, 48);
        const cloudMat = new THREE.MeshPhongMaterial({
            map: cloudTex,
            transparent: true,
            opacity: 0.5,
            depthWrite: false,
        });
        const cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
        earthGroup.add(cloudMesh);
        disposables.push(cloudGeo, cloudMat, cloudTex);

        // Halo atmosférico Fresnel realista (sin anillos tipo átomo)
        const atmoGeo = new THREE.SphereGeometry(1.08, 48, 48);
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
                    float intensity = pow(0.62 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 3.2);
                    gl_FragColor = vec4(0.22, 0.74, 0.97, 1.0) * intensity * 0.95;
                }
            `,
            blending: THREE.AdditiveBlending,
            side: THREE.BackSide,
            transparent: true,
            depthWrite: false,
        });
        const atmosphere = new THREE.Mesh(atmoGeo, atmoMat);
        scene.add(atmosphere);
        disposables.push(atmoGeo, atmoMat);

        // Estrellas lejanas discretas
        const starCount = 240;
        const positions = new Float32Array(starCount * 3);
        for (let i = 0; i < starCount; i++) {
            positions[i * 3] = (Math.random() - 0.5) * 22;
            positions[i * 3 + 1] = (Math.random() - 0.5) * 14;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 10 - 6;
        }
        const starGeo = new THREE.BufferGeometry();
        starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        const starMat = new THREE.PointsMaterial({
            color: 0xcbeafe,
            size: 0.028,
            transparent: true,
            opacity: 0.32,
        });
        const stars = new THREE.Points(starGeo, starMat);
        scene.add(stars);
        disposables.push(starGeo, starMat);

        resizeHandler = () => {
            if (!container || !renderer) return;
            const w = container.clientWidth || window.innerWidth;
            const h = container.clientHeight || window.innerHeight;
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
        };
        window.addEventListener('resize', resizeHandler, { passive: true });

        let isPaused = document.hidden;
        visibilityHandler = () => {
            isPaused = document.hidden;
        };
        document.addEventListener('visibilitychange', visibilityHandler);

        const rotationSpeed = prefersReducedMotion ? 0 : (options.rotationSpeed || 0.0012);

        const renderFrame = () => {
            if (disposed) return;
            animationFrameId = requestAnimationFrame(renderFrame);
            if (isPaused) return;

            earthGroup.rotation.y += rotationSpeed;
            cloudMesh.rotation.y += rotationSpeed * 0.25;
            renderer.render(scene, camera);
        };

        if (prefersReducedMotion) {
            renderer.render(scene, camera);
        } else {
            renderFrame();
        }
    } catch (err) {
        console.warn('⚠️ Globe3D fallback activo:', err.message);
    }

    return function destroy() {
        disposed = true;
        if (animationFrameId) cancelAnimationFrame(animationFrameId);
        if (resizeHandler) window.removeEventListener('resize', resizeHandler);
        if (visibilityHandler) document.removeEventListener('visibilitychange', visibilityHandler);
        disposables.forEach((item) => item && typeof item.dispose === 'function' && item.dispose());
        if (renderer) {
            renderer.dispose();
            if (renderer.domElement && renderer.domElement.parentNode) {
                renderer.domElement.parentNode.removeChild(renderer.domElement);
            }
            renderer = null;
        }
    };
}
