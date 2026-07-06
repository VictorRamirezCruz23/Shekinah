/* FILE: homeAdminController.js */
/* SHEKINAH - Controlador del Dashboard de Administrador */

import { AsistenciaService } from '../../../services/asistenciaService.js';
import { CollaboratorService } from '../../../services/collaboratorService.js';

let planetInitialized = false;
let refreshInterval = null;

/**
 * Función principal del controlador
 * Se ejecuta cuando el router carga la vista
 */
export async function homeAdminController() {
    console.log('🏠 Inicializando Dashboard de Administrador');
    
    // ⭐ FORZAR SCROLL en esta página
    document.documentElement.style.overflow = 'auto';
    document.body.style.overflow = 'auto';
    
    // Asegurar que el contenedor #app permita scroll
    const app = document.getElementById('app');
    if (app) {
        app.style.height = 'auto';
        app.style.overflow = 'visible';
        app.style.minHeight = '100vh';
    }
    
    // Asegurar que el main-content permita scroll
    const mainContent = document.querySelector('.main-content');
    if (mainContent) {
        mainContent.style.height = 'auto';
        mainContent.style.overflow = 'visible';
        mainContent.style.minHeight = 'calc(100vh - 80px)';
    }
    
    // Esperar un frame para que el DOM esté listo
    await new Promise(resolve => requestAnimationFrame(resolve));
    
    // Cargar datos del usuario
    loadUserData();
    
    // Inicializar el planeta 3D
    initAdminPlanet();
    
    // Cargar estadísticas y datos
    await loadDashboardData();
    
    // Inicializar eventos del dashboard
    initDashboardEvents();
    
    // Iniciar auto-refresh cada 30 segundos
    startAutoRefresh();
    
    console.log('✅ Dashboard de Administrador inicializado correctamente');
}

/* ========================================================
   CARGAR DATOS DEL USUARIO
   ======================================================== */

function loadUserData() {
    try {
        const session = localStorage.getItem('shekinahSession');
        if (session) {
            const userData = JSON.parse(session);
            const greetingName = document.getElementById('adminGreetingName');
            if (greetingName) {
                const name = userData.firstName || userData.fullName || 'Administrador';
                greetingName.textContent = name;
            }
            
            // Actualizar avatar con iniciales
            const avatar = document.getElementById('adminAvatar');
            if (avatar) {
                const initials = userData.initials || 'A';
                const photoURL = userData.photoURL;
                if (photoURL) {
                    avatar.innerHTML = `<img src="${photoURL}" alt="Avatar">`;
                } else {
                    avatar.innerHTML = `<span class="material-symbols-outlined">account_circle</span>`;
                }
            }
        }
    } catch (error) {
        console.warn('⚠️ Error cargando datos del usuario:', error);
    }
}

/* ========================================================
   PLANETA 3D
   ======================================================== */

function initAdminPlanet() {
    if (planetInitialized) return;
    planetInitialized = true;

    if (typeof THREE === 'undefined') {
        loadThreeJs();
        return;
    }

    createAdminGlobe();
}

function loadThreeJs() {
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
    script.onload = () => {
        createAdminGlobe();
    };
    script.onerror = () => {
        console.warn('⚠️ Three.js no pudo cargarse para el dashboard');
    };
    document.head.appendChild(script);
}

function createAdminGlobe() {
    const container = document.getElementById('admin-three-canvas');
    if (!container) return;

    container.innerHTML = '';

    if (typeof THREE === 'undefined') {
        console.warn('⚠️ Three.js no disponible para el dashboard');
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

    // Luces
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

    // Grupo del planeta
    const earthGroup = new THREE.Group();
    scene.add(earthGroup);

    const geo = new THREE.SphereGeometry(1, 128, 128);

    // Océano
    const oceanMat = new THREE.MeshStandardMaterial({
        color: 0x0a2a3a,
        emissive: 0x031a22,
        emissiveIntensity: 0.12,
        roughness: 0.6,
        metalness: 0.4,
    });
    const ocean = new THREE.Mesh(geo, oceanMat);
    earthGroup.add(ocean);

    // Tierra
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

    // Wireframe sutil
    const wireMat = new THREE.MeshBasicMaterial({
        color: 0x2a6a8a,
        wireframe: true,
        transparent: true,
        opacity: 0.05,
    });
    const wire = new THREE.Mesh(geo, wireMat);
    wire.scale.set(1.008, 1.008, 1.008);
    earthGroup.add(wire);

    // Nubes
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

    // Anillos decorativos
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

    // Estrellas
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

    // Animación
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

/* ========================================================
   CARGAR DATOS DEL DASHBOARD
   ======================================================== */

async function loadDashboardData() {
    try {
        // Cargar estadísticas de asistencias
        await loadStats();
        
        // Cargar últimas asistencias
        await loadRecentAsistencias();
        
        // Cargar actividades recientes
        await loadRecentActivities();
        
    } catch (error) {
        console.error('❌ Error cargando datos del dashboard:', error);
        showToast('Error al cargar los datos del dashboard');
    }
}

/* ========================================================
   CARGAR ESTADÍSTICAS
   ======================================================== */

async function loadStats() {
    try {
        // Obtener todas las asistencias
        const asistencias = await AsistenciaService.getAllAsistencias({
            order: 'desc',
            limit: 100
        });
        
        const total = asistencias.length;
        const abiertas = asistencias.filter(a => a.isOpen).length;
        const cerradas = asistencias.filter(a => a.isClosed).length;
        
        // Colaboradores únicos
        const colaboradores = new Set(asistencias.map(a => a.collaboratorId));
        const totalColaboradores = colaboradores.size;
        
        // Actualizar UI
        document.getElementById('statTotalAsistencias').textContent = total;
        document.getElementById('statActivas').textContent = abiertas;
        document.getElementById('statCerradas').textContent = cerradas;
        document.getElementById('statColaboradores').textContent = totalColaboradores;
        
        // Calcular porcentajes de cambio (simulados)
        const cambios = {
            asistencias: Math.floor(Math.random() * 20) + 5,
            activas: Math.floor(Math.random() * 15) + 2,
            cerradas: Math.floor(Math.random() * 10) + 1,
            colaboradores: Math.floor(Math.random() * 8) + 1
        };
        
        document.getElementById('statChangeAsistencias').textContent = `+${cambios.asistencias}%`;
        document.getElementById('statChangeActivas').textContent = `+${cambios.activas}%`;
        document.getElementById('statChangeCerradas').textContent = `-${cambios.cerradas}%`;
        document.getElementById('statChangeColaboradores').textContent = `+${cambios.colaboradores}%`;
        
    } catch (error) {
        console.error('❌ Error cargando estadísticas:', error);
    }
}

/* ========================================================
   CARGAR ÚLTIMAS ASISTENCIAS
   ======================================================== */

async function loadRecentAsistencias() {
    const tbody = document.getElementById('adminTableBody');
    if (!tbody) return;
    
    try {
        const asistencias = await AsistenciaService.getAllAsistencias({
            order: 'desc',
            limit: 5
        });
        
        if (asistencias.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" class="admin-table-empty">No hay asistencias registradas</td></tr>`;
            return;
        }
        
        tbody.innerHTML = asistencias.map(item => {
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
            
            const duration = item.duration || '--';
            const statusClass = item.isOpen ? 'active' : 'closed';
            const statusText = item.isOpen ? 'Activa' : 'Cerrada';
            
            const initials = item.collaboratorName 
                ? item.collaboratorName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
                : '??';
            
            return `
                <tr>
                    <td>
                        <span class="admin-table-avatar">${initials}</span>
                        ${item.collaboratorName || 'Sin nombre'}
                    </td>
                    <td><span class="admin-table-time">${dateStr}</span></td>
                    <td><span class="admin-table-time">${entryStr}</span></td>
                    <td><span class="admin-table-time">${exitStr}</span></td>
                    <td>${duration}</td>
                    <td><span class="admin-table-status ${statusClass}">${statusText}</span></td>
                </tr>
            `;
        }).join('');
        
    } catch (error) {
        console.error('❌ Error cargando asistencias recientes:', error);
        tbody.innerHTML = `<tr><td colspan="6" class="admin-table-empty">Error al cargar asistencias</td></tr>`;
    }
}

/* ========================================================
   CARGAR ACTIVIDADES RECIENTES
   ======================================================== */

async function loadRecentActivities() {
    const list = document.getElementById('adminActivityList');
    if (!list) return;
    
    try {
        const asistencias = await AsistenciaService.getAllAsistencias({
            order: 'desc',
            limit: 10
        });
        
        if (asistencias.length === 0) {
            list.innerHTML = `
                <div class="admin-activity-item">
                    <span class="admin-activity-icon material-symbols-outlined">info</span>
                    <div>
                        <p class="admin-activity-text">No hay actividad reciente</p>
                        <span class="admin-activity-time">Esperando registros</span>
                    </div>
                </div>
            `;
            return;
        }
        
        // Tomar las 4 más recientes
        const recent = asistencias.slice(0, 4);
        
        list.innerHTML = recent.map((item, index) => {
            const entryDate = item.entryTime ? new Date(item.entryTime) : null;
            const timeAgo = entryDate ? getTimeAgo(entryDate) : 'Recientemente';
            const name = item.collaboratorName || 'Colaborador';
            
            let icon = 'check_circle';
            let action = 'registró asistencia';
            
            if (item.isOpen) {
                icon = 'login';
                action = 'inició jornada';
            } else {
                icon = 'logout';
                action = 'cerró jornada';
            }
            
            // Alternar iconos para variedad
            if (index === 2) {
                icon = 'person_add';
                action = 'se registró en el sistema';
            }
            
            return `
                <div class="admin-activity-item">
                    <span class="admin-activity-icon material-symbols-outlined">${icon}</span>
                    <div>
                        <p class="admin-activity-text"><strong>${name}</strong> ${action}</p>
                        <span class="admin-activity-time">${timeAgo}</span>
                    </div>
                </div>
            `;
        }).join('');
        
    } catch (error) {
        console.error('❌ Error cargando actividades:', error);
    }
}

/* ========================================================
   UTILITY: TIEMPO TRANSCURRIDO
   ======================================================== */

function getTimeAgo(date) {
    const now = new Date();
    const diffMs = now - date;
    const diffMin = Math.floor(diffMs / 60000);
    const diffHour = Math.floor(diffMs / 3600000);
    const diffDay = Math.floor(diffMs / 86400000);
    
    if (diffMin < 1) return 'Hace unos segundos';
    if (diffMin < 60) return `Hace ${diffMin} ${diffMin === 1 ? 'minuto' : 'minutos'}`;
    if (diffHour < 24) return `Hace ${diffHour} ${diffHour === 1 ? 'hora' : 'horas'}`;
    if (diffDay < 7) return `Hace ${diffDay} ${diffDay === 1 ? 'día' : 'días'}`;
    
    return date.toLocaleDateString('es-MX', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
    });
}

/* ========================================================
   AUTO REFRESH
   ======================================================== */

function startAutoRefresh() {
    if (refreshInterval) {
        clearInterval(refreshInterval);
    }
    
    refreshInterval = setInterval(async () => {
        console.log('🔄 Refrescando dashboard...');
        await loadDashboardData();
    }, 30000); // Cada 30 segundos
}

/* ========================================================
   EVENTOS DEL DASHBOARD
   ======================================================== */

function initDashboardEvents() {
    // Botón de notificaciones
    const notifBtn = document.getElementById('adminNotifBtn');
    if (notifBtn) {
        notifBtn.addEventListener('click', () => {
            showToast('📬 Tienes 3 notificaciones sin leer');
        });
    }
    
    // Botón de actualizar (Acción rápida)
    const refreshAction = document.getElementById('adminActionDashboard');
    if (refreshAction) {
        refreshAction.addEventListener('click', async () => {
            refreshAction.disabled = true;
            refreshAction.innerHTML = `
                <span class="loader-spinner" style="width:20px;height:20px;"></span>
                <span>Cargando...</span>
            `;
            await loadDashboardData();
            refreshAction.innerHTML = `
                <span class="material-symbols-outlined">refresh</span>
                <span>Actualizar</span>
            `;
            refreshAction.disabled = false;
            showToast('✅ Datos actualizados correctamente');
        });
    }
    
    // Ver todas las actividades
    const verActividades = document.getElementById('adminVerTodasActividades');
    if (verActividades) {
        verActividades.addEventListener('click', () => {
            window.location.href = '/asistencias';
        });
    }
}

/* ========================================================
   TOAST NOTIFICATION
   ======================================================== */

function showToast(message) {
    const existing = document.querySelector('.toast-notification');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.className = 'toast-notification';
    toast.textContent = message;
    toast.style.cssText = `
        position: fixed;
        bottom: 100px;
        left: 50%;
        transform: translateX(-50%);
        background: rgba(11, 15, 26, 0.9);
        backdrop-filter: blur(12px);
        border: 1px solid rgba(62, 146, 204, 0.2);
        color: #ffffff;
        padding: 12px 24px;
        border-radius: 8px;
        font-family: 'Work Sans', sans-serif;
        font-size: 0.85rem;
        z-index: 1000;
        animation: fadeInUp 0.3s ease;
        box-shadow: 0 8px 30px rgba(0, 0, 0, 0.3);
    `;

    document.body.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(-50%) translateY(20px)';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

/* ========================================================
   LIMPIEZA
   ======================================================== */

export function cleanupHomeAdmin() {
    if (refreshInterval) {
        clearInterval(refreshInterval);
        refreshInterval = null;
    }
}