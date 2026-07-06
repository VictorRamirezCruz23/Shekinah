/* FILE: asistenciaController.js */
/* SHEKINAH - Controlador para la página de Asistencia */
/* ESCUCHA EL HTML, MANEJA EVENTOS Y LLAMA AL SERVICE */

import { AsistenciaService } from '../../../services/asistenciaService.js';

let planetInitialized = false;
let isProcessing = false;
let activeAsistencia = null;
let currentUser = null;
let refreshInterval = null;

// ========================================================
// FUNCIÓN PRINCIPAL - EXPORTADA
// ========================================================

export async function asistenciaController() {
    console.log('🏠 Inicializando Asistencia Controller...');
    
    const session = localStorage.getItem('shekinahSession');
    if (!session) {
        window.location.href = '/iniciarSesion';
        return;
    }

    try {
        currentUser = JSON.parse(session);
        console.log('👤 Usuario:', currentUser);

        if (currentUser.role === 'admin' || currentUser.role === 'super_admin') {
            window.location.href = '/dashboard';
            return;
        }

        await new Promise(resolve => setTimeout(resolve, 100));

        initAsistenciaPlanet();
        loadUserData();
        await loadAsistenciaState();
        startAutoRefresh();
        initAsistenciaEvents();

        console.log('✅ Asistencia Controller inicializado correctamente');

    } catch (error) {
        console.error('❌ Error inicializando asistencia:', error);
        showToast('Error al cargar la página de asistencia');
    }
}

// ========================================================
// PLANETA 3D
// ========================================================

function initAsistenciaPlanet() {
    if (planetInitialized) return;
    planetInitialized = true;

    if (typeof THREE === 'undefined') {
        loadThreeJs();
        return;
    }

    createAsistenciaGlobe();
}

function loadThreeJs() {
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
    script.onload = () => {
        createAsistenciaGlobe();
    };
    script.onerror = () => {
        console.warn('⚠️ Three.js no pudo cargarse para asistencia');
    };
    document.head.appendChild(script);
}

function createAsistenciaGlobe() {
    const container = document.getElementById('asistencia-three-canvas');
    if (!container) return;

    container.innerHTML = '';

    if (typeof THREE === 'undefined') {
        console.warn('⚠️ Three.js no disponible para asistencia');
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
// CARGAR DATOS DEL USUARIO
// ========================================================

function loadUserData() {
    const userNameEl = document.getElementById('asistenciaUserName');
    if (userNameEl && currentUser) {
        userNameEl.textContent = currentUser.fullName || currentUser.firstName || 'Colaborador';
    }
}

// ========================================================
// CARGAR ESTADO DE ASISTENCIA
// ========================================================

async function loadAsistenciaState() {
    if (!currentUser || !currentUser.id) return;

    try {
        console.log('🔍 Buscando asistencia activa para:', currentUser.id);
        
        const active = await AsistenciaService.getActiveAsistencia(currentUser.id);
        
        console.log('📋 Asistencia activa encontrada:', active);
        
        if (active) {
            activeAsistencia = active;
            updateUIWithActiveAsistencia(active);
            console.log('✅ UI actualizada con asistencia activa');
        } else {
            activeAsistencia = null;
            updateUIWithNoAsistencia();
            console.log('✅ UI actualizada sin asistencia');
        }

        await loadHistorial();

    } catch (error) {
        console.error('❌ Error cargando estado de asistencia:', error);
        showToast('Error al cargar el estado de asistencia');
    }
}

// ========================================================
// ACTUALIZAR UI
// ========================================================

function updateUIWithActiveAsistencia(asistencia) {
    const badge = document.getElementById('asistenciaStatusBadge');
    if (badge) {
        badge.className = 'asistencia-status-badge active';
        badge.innerHTML = `<span class="material-symbols-outlined">check_circle</span> Asistencia activa`;
    }

    const entryTime = document.getElementById('asistenciaEntryTime');
    if (entryTime && asistencia.entryTime) {
        const date = new Date(asistencia.entryTime);
        entryTime.textContent = date.toLocaleTimeString('es-MX', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        });
    }

    const exitTime = document.getElementById('asistenciaExitTime');
    if (exitTime) {
        exitTime.textContent = '--:--:--';
    }

    const locationInfo = document.getElementById('asistenciaLocationInfo');
    const locationText = document.getElementById('asistenciaLocationText');
    const accuracyText = document.getElementById('asistenciaAccuracyText');
    
    if (locationInfo && asistencia.hasLocation) {
        locationInfo.style.display = 'block';
        if (locationText) {
            locationText.textContent = asistencia.location.address || 
                `${asistencia.location.latitude}, ${asistencia.location.longitude}`;
        }
        if (accuracyText) {
            accuracyText.textContent = `Precisión: ±${Math.round(asistencia.location.accuracy || 0)}m`;
        }
    }

    const durationEl = document.getElementById('asistenciaDuration');
    if (durationEl) {
        if (asistencia.entryTime) {
            const entry = new Date(asistencia.entryTime);
            const now = new Date();
            const diffMs = now - entry;
            const hours = Math.floor(diffMs / (1000 * 60 * 60));
            const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
            durationEl.textContent = `${hours}h ${minutes}m (en curso)`;
        } else {
            durationEl.textContent = '--';
        }
    }

    const btnEntry = document.getElementById('asistenciaBtnEntry');
    const btnExit = document.getElementById('asistenciaBtnExit');
    
    if (btnEntry) btnEntry.style.display = 'none';
    if (btnExit) btnExit.style.display = 'flex';
}

function updateUIWithNoAsistencia() {
    const badge = document.getElementById('asistenciaStatusBadge');
    if (badge) {
        badge.className = 'asistencia-status-badge';
        badge.innerHTML = `<span class="material-symbols-outlined">schedule</span> Sin asistencia`;
    }

    document.getElementById('asistenciaEntryTime').textContent = '--:--:--';
    document.getElementById('asistenciaExitTime').textContent = '--:--:--';
    document.getElementById('asistenciaDuration').textContent = '--';
    document.getElementById('asistenciaLocationInfo').style.display = 'none';

    const btnEntry = document.getElementById('asistenciaBtnEntry');
    const btnExit = document.getElementById('asistenciaBtnExit');
    
    if (btnEntry) btnEntry.style.display = 'flex';
    if (btnExit) btnExit.style.display = 'none';
}

// ========================================================
// CARGAR HISTORIAL
// ========================================================

async function loadHistorial() {
    if (!currentUser || !currentUser.id) return;

    try {
        const historial = await AsistenciaService.getHistorial(currentUser.id, { limit: 10 });
        const list = document.getElementById('asistenciaHistorialList');
        const count = document.getElementById('asistenciaCount');

        if (!list) return;

        if (historial.length === 0) {
            list.innerHTML = '<p class="asistencia-empty">No hay registros de asistencia</p>';
            if (count) count.textContent = '0 registros';
            return;
        }

        if (count) count.textContent = `${historial.length} registros`;

        list.innerHTML = historial.map(item => {
            const entryDate = item.entryTime ? new Date(item.entryTime) : null;
            const exitDate = item.exitTime ? new Date(item.exitTime) : null;
            const dateStr = entryDate ? entryDate.toLocaleDateString('es-MX', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric'
            }) : '--';
            const entryStr = entryDate ? entryDate.toLocaleTimeString('es-MX', {
                hour: '2-digit',
                minute: '2-digit'
            }) : '--';
            const exitStr = exitDate ? exitDate.toLocaleTimeString('es-MX', {
                hour: '2-digit',
                minute: '2-digit'
            }) : '--';

            const statusClass = item.isOpen ? 'open' : 'closed';
            const statusText = item.isOpen ? 'Activa' : 'Cerrada';

            return `
                <div class="asistencia-historial-item">
                    <div class="asistencia-historial-info">
                        <span class="asistencia-historial-date">${dateStr}</span>
                        <span class="asistencia-historial-times">${entryStr} → ${exitStr}</span>
                    </div>
                    <span class="asistencia-historial-status ${statusClass}">${statusText}</span>
                </div>
            `;
        }).join('');

        updateResumen(historial);

    } catch (error) {
        console.error('❌ Error cargando historial:', error);
    }
}

// ========================================================
// ACTUALIZAR RESUMEN
// ========================================================

function updateResumen(historial) {
    const total = historial.length;
    const abiertas = historial.filter(a => a.isOpen).length;
    const cerradas = historial.filter(a => a.isClosed).length;

    document.getElementById('asistenciaTotal').textContent = total;
    document.getElementById('asistenciaAbiertas').textContent = abiertas;
    document.getElementById('asistenciaCerradas').textContent = cerradas;
}

// ========================================================
// AUTO REFRESH
// ========================================================

function startAutoRefresh() {
    if (refreshInterval) clearInterval(refreshInterval);
    
    refreshInterval = setInterval(async () => {
        if (activeAsistencia) {
            await loadAsistenciaState();
        }
    }, 30000);
}

// ========================================================
// INICIALIZAR EVENTOS
// ========================================================

function initAsistenciaEvents() {
    const btnEntry = document.getElementById('asistenciaBtnEntry');
    if (btnEntry) {
        btnEntry.addEventListener('click', handleOpenAsistencia);
    }

    const btnExit = document.getElementById('asistenciaBtnExit');
    if (btnExit) {
        btnExit.addEventListener('click', handleCloseAsistencia);
    }
}

// ========================================================
// MANEJAR APERTURA DE ASISTENCIA
// ========================================================

async function handleOpenAsistencia() {
    if (isProcessing) return;
    isProcessing = true;

    const btn = document.getElementById('asistenciaBtnEntry');
    const originalText = btn.innerHTML;

    try {
        btn.innerHTML = `<span class="loader-spinner"></span> Obteniendo ubicación...`;
        btn.disabled = true;

        console.log('🔍 Verificando asistencia activa antes de abrir...');
        const existingActive = await AsistenciaService.getActiveAsistencia(currentUser.id);
        console.log('📋 Asistencia activa existente:', existingActive);
        
        if (existingActive) {
            console.log('⚠️ Ya existe una asistencia activa, actualizando UI...');
            activeAsistencia = existingActive;
            updateUIWithActiveAsistencia(existingActive);
            showToast('⚠️ Ya tienes una asistencia activa');
            return;
        }

        console.log('🚀 Intentando abrir nueva asistencia...');
        const result = await AsistenciaService.openAsistencia(currentUser, {
            requireLocation: true
        });

        console.log('✅ Asistencia abierta:', result);
        activeAsistencia = result;

        updateUIWithActiveAsistencia(result);
        await loadHistorial();

        showToast('✅ Asistencia registrada exitosamente');

    } catch (error) {
        console.error('❌ Error al abrir asistencia:', error);
        
        if (error.message && error.message.includes('ya está abierta')) {
            console.log('🔄 Refrescando estado de asistencia...');
            await loadAsistenciaState();
            showToast('⚠️ Ya tenías una asistencia activa. Se ha actualizado la pantalla.');
        } else {
            showToast(`❌ ${error.message || 'Error al registrar asistencia'}`);
        }
    } finally {
        btn.innerHTML = originalText;
        btn.disabled = false;
        isProcessing = false;
    }
}

// ========================================================
// MANEJAR CIERRE DE ASISTENCIA
// ========================================================

async function handleCloseAsistencia() {
    if (isProcessing) return;
    isProcessing = true;

    const btn = document.getElementById('asistenciaBtnExit');
    const originalText = btn.innerHTML;

    try {
        btn.innerHTML = `<span class="loader-spinner"></span> Cerrando...`;
        btn.disabled = true;

        const result = await AsistenciaService.closeAsistencia(currentUser.id);

        console.log('✅ Asistencia cerrada:', result);
        activeAsistencia = null;

        updateUIWithNoAsistencia();
        await loadHistorial();

        showToast('✅ Asistencia cerrada exitosamente');

    } catch (error) {
        console.error('❌ Error al cerrar asistencia:', error);
        showToast(`❌ ${error.message || 'Error al cerrar asistencia'}`);
    } finally {
        btn.innerHTML = originalText;
        btn.disabled = false;
        isProcessing = false;
    }
}

// ========================================================
// TOAST NOTIFICACIÓN
// ========================================================

function showToast(message) {
    const existing = document.querySelector('.toast-notification');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.className = 'toast-notification';
    toast.textContent = message;
    document.body.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(-50%) translateY(20px)';
        toast.style.transition = 'all 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}

// ========================================================
// LIMPIEZA
// ========================================================

export function cleanupAsistencia() {
    if (refreshInterval) {
        clearInterval(refreshInterval);
        refreshInterval = null;
    }
}