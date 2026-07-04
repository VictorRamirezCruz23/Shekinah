/* FILE: loginController.js */
/* SHEKINAH - Login SOLO Administradores */

// ========================================================
// PLANETA 3D
// ========================================================

let planetInitialized = false;

function initLoginPlanet() {
    if (planetInitialized) return;
    planetInitialized = true;

    if (typeof THREE === 'undefined') {
        loadThreeJs();
        return;
    }

    createLoginGlobe();
}

function loadThreeJs() {
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
    script.onload = () => {
        createLoginGlobe();
    };
    script.onerror = () => {
        console.warn('⚠️ Three.js no pudo cargarse para el login');
    };
    document.head.appendChild(script);
}

function createLoginGlobe() {
    const container = document.getElementById('login-three-canvas');
    if (!container) return;

    container.innerHTML = '';

    if (typeof THREE === 'undefined') {
        console.warn('⚠️ Three.js no disponible para el login');
        return;
    }

    const scene = new THREE.Scene();
    scene.background = null;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(0, 0.1, 2.8);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    const ambient = new THREE.AmbientLight(0x1a4763, 0.4);
    scene.add(ambient);

    const mainLight = new THREE.DirectionalLight(0x7bc8e8, 1.0);
    mainLight.position.set(2, 3, 4);
    scene.add(mainLight);

    const fillLight = new THREE.PointLight(0x226688, 0.5);
    fillLight.position.set(-1, 1, 2);
    scene.add(fillLight);

    const backLight = new THREE.PointLight(0x3E92CC, 0.4);
    backLight.position.set(0, 1, -3);
    scene.add(backLight);

    const earthGroup = new THREE.Group();
    scene.add(earthGroup);

    const geo = new THREE.SphereGeometry(1, 128, 128);

    const oceanMat = new THREE.MeshStandardMaterial({
        color: 0x0a2a3a,
        emissive: 0x031a22,
        emissiveIntensity: 0.12,
        roughness: 0.6,
        metalness: 0.4,
    });
    const ocean = new THREE.Mesh(geo, oceanMat);
    earthGroup.add(ocean);

    const loader = new THREE.TextureLoader();
    const landMap = loader.load('https://threejs.org/examples/textures/planets/earth_atmos_2048.jpg');
    const landMat = new THREE.MeshStandardMaterial({
        map: landMap,
        color: 0x6699cc,
        emissive: 0x0a2a44,
        emissiveIntensity: 0.06,
        roughness: 0.6,
        metalness: 0.15,
    });
    const land = new THREE.Mesh(geo, landMat);
    land.scale.set(1.002, 1.002, 1.002);
    earthGroup.add(land);

    const wireMat = new THREE.MeshBasicMaterial({
        color: 0x2a6a8a,
        wireframe: true,
        transparent: true,
        opacity: 0.05,
    });
    const wire = new THREE.Mesh(geo, wireMat);
    wire.scale.set(1.008, 1.008, 1.008);
    earthGroup.add(wire);

    const cloudTex = loader.load('https://threejs.org/examples/textures/planets/earth_clouds_1024.png');
    const cloudMat = new THREE.MeshPhongMaterial({
        map: cloudTex,
        transparent: true,
        opacity: 0.08,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
    });
    const clouds = new THREE.Mesh(new THREE.SphereGeometry(1.012, 96, 96), cloudMat);
    earthGroup.add(clouds);

    const ringPts = [];
    for (let i = 0; i <= 360; i += 6) {
        const rad = i * Math.PI / 180;
        ringPts.push(new THREE.Vector3(Math.cos(rad) * 1.15, 0.02, Math.sin(rad) * 1.15));
    }
    const ringGeo = new THREE.BufferGeometry().setFromPoints(ringPts);
    const ringMat = new THREE.LineBasicMaterial({ color: 0x1a5a7a });
    const ring = new THREE.LineLoop(ringGeo, ringMat);
    earthGroup.add(ring);

    const ring2Pts = [];
    for (let i = 0; i <= 360; i += 5) {
        const rad = i * Math.PI / 180;
        ring2Pts.push(new THREE.Vector3(Math.cos(rad) * 1.18, Math.sin(rad * 2) * 0.08, Math.sin(rad) * 1.18));
    }
    const ring2Geo = new THREE.BufferGeometry().setFromPoints(ring2Pts);
    const ring2Mat = new THREE.LineBasicMaterial({ color: 0x0f4a6a });
    const ring2 = new THREE.LineLoop(ring2Geo, ring2Mat);
    earthGroup.add(ring2);

    const starGeo = new THREE.BufferGeometry();
    const starCount = 1800;
    const positions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
        positions[i * 3] = (Math.random() - 0.5) * 800;
        positions[i * 3 + 1] = (Math.random() - 0.5) * 500;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 150 - 50;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const starMat = new THREE.PointsMaterial({
        color: 0x4a7a9f,
        size: 0.12,
        transparent: true,
        opacity: 0.25,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    let autoRotationSpeed = 0.0012;

    const resizeHandler = () => {
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
    };
    window.addEventListener('resize', resizeHandler);

    function animate() {
        requestAnimationFrame(animate);

        earthGroup.rotation.y += autoRotationSpeed;
        clouds.rotation.y = earthGroup.rotation.y * 1.02;
        stars.rotation.y += 0.0001;

        renderer.render(scene, camera);
    }

    animate();
    planetInitialized = true;
}

// ========================================================
// LOGIN - SOLO INICIA Y REDIRIGE
// ========================================================

function setupLoginForm() {
    console.log('🔧 Configurando formulario de login...');

    const form = document.getElementById('loginForm');
    const emailInput = document.getElementById('loginUser');
    const passwordInput = document.getElementById('loginPassword');
    const btn = document.getElementById('loginBtn');
    const btnText = document.querySelector('#loginBtn .login-btn-text');
    const btnLoader = document.getElementById('loginLoader');
    const error = document.getElementById('loginError');
    const errorMessage = document.getElementById('loginErrorMessage');
    const togglePassword = document.getElementById('togglePassword');

    if (!form) {
        console.error('❌ Formulario de login NO encontrado');
        return;
    }

    console.log('✅ Formulario de login encontrado');

    if (togglePassword && passwordInput) {
        togglePassword.addEventListener('click', () => {
            const type = passwordInput.type === 'password' ? 'text' : 'password';
            passwordInput.type = type;
            const icon = togglePassword.querySelector('.material-symbols-outlined');
            if (icon) icon.textContent = type === 'password' ? 'visibility' : 'visibility_off';
        });
    }

    // ========================================
    // HANDLE LOGIN - SOLO INICIA Y REDIRIGE
    // ========================================

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        console.log('📤 Formulario enviado');

        error.style.display = 'none';
        error.classList.remove('show');

        const email = emailInput?.value?.trim() || '';
        const password = passwordInput?.value || '';

        console.log('📧 Email:', email);

        if (!email) {
            showError(error, errorMessage, 'Por favor ingresa tu correo electrónico');
            emailInput?.focus();
            return;
        }

        if (!email.includes('@') || !email.includes('.')) {
            showError(error, errorMessage, 'Por favor ingresa un correo electrónico válido');
            emailInput?.focus();
            return;
        }

        if (!password || password.length < 6) {
            showError(error, errorMessage, 'La contraseña debe tener al menos 6 caracteres');
            passwordInput?.focus();
            return;
        }

        btn.classList.add('loading');
        if (btnText) btnText.style.display = 'none';
        if (btnLoader) btnLoader.style.display = 'flex';
        btn.disabled = true;

        try {
            // 1. IMPORTAR AdminService
            const { AdminService } = await import('../../../services/adminService.js');
            
            console.log('🔍 Intentando login como Administrador...');
            
            // 2. EL SERVICE VALIDA Y GUARDA LA SESIÓN
            const result = await AdminService.login(email, password);
            
            console.log('✅ Login exitoso');
            console.log('👤 Administrador:', result.adminData);
            console.log('💾 Sesión guardada en localStorage');
            
            // 3. REDIRIGIR AL DASHBOARD
            window.location.href = '/dashboard';

        } catch (err) {
            console.error('❌ Error en el login:', err);
            
            let errorMsg = err.message || 'Error al iniciar sesión';
            
            if (err.code === 'auth/user-not-found') {
                errorMsg = 'No existe un administrador con este correo electrónico';
            } else if (err.code === 'auth/wrong-password') {
                errorMsg = 'Contraseña incorrecta. Por favor intenta nuevamente';
            } else if (err.code === 'auth/invalid-email') {
                errorMsg = 'Correo electrónico inválido';
            } else if (err.code === 'auth/too-many-requests') {
                errorMsg = 'Demasiados intentos. Intenta más tarde';
            } else if (err.code === 'auth/network-request-failed') {
                errorMsg = 'Error de conexión. Verifica tu internet';
            }
            
            showError(error, errorMessage, errorMsg);
        } finally {
            btn.classList.remove('loading');
            if (btnText) btnText.style.display = 'inline';
            if (btnLoader) btnLoader.style.display = 'none';
            btn.disabled = false;
        }
    });

    console.log('✅ Login configurado correctamente');
}

function showError(error, errorMessage, message) {
    if (error) {
        error.style.display = 'flex';
        error.classList.add('show');
    }
    if (errorMessage) {
        errorMessage.textContent = message;
    }
}

// ========================================================
// EXPORTACIÓN ÚNICA
// ========================================================

export function initLoginController() {
    console.log('🚀 Inicializando Login Controller...');
    
    setupLoginForm();
    initLoginPlanet();
    
    console.log('✅ Login Controller inicializado correctamente');
}