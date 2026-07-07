/* FILE: adminAsistenciasController.js */
/* SHEKINAH - Controlador para el panel de administración de asistencias */

import { AsistenciaService } from '../../../services/asistenciaService.js';
import { CollaboratorService } from '../../../services/collaboratorService.js';

let planetInitialized = false;
let asistenciasData = [];
let filteredData = [];
let currentPage = 1;
const ITEMS_PER_PAGE = 10;

// ========================================================
// FUNCIÓN PRINCIPAL - EXPORTADA
// ========================================================

export async function adminAsistenciasController() {
    // Forzar scroll en esta página
    document.documentElement.style.overflow = 'auto';
    document.body.style.overflow = 'auto';
    
    const app = document.getElementById('app');
    if (app) {
        app.style.height = 'auto';
        app.style.overflow = 'visible';
        app.style.minHeight = '100vh';
    }
    
    const mainContent = document.querySelector('.main-content');
    if (mainContent) {
        mainContent.style.height = 'auto';
        mainContent.style.overflow = 'visible';
        mainContent.style.minHeight = 'calc(100vh - 80px)';
    }
    
    const session = localStorage.getItem('shekinahSession');
    if (!session) {
        window.location.href = '/iniciarSesion';
        return;
    }

    try {
        const userData = JSON.parse(session);

        if (userData.role !== 'admin' && userData.role !== 'super_admin') {
            window.location.href = '/asistencia';
            return;
        }

        await new Promise(resolve => setTimeout(resolve, 100));

        initAdminAsistenciasPlanet();
        await loadAsistencias();
        initAdminAsistenciasEvents();

    } catch (error) {
        console.error('Error inicializando panel:', error);
        showToast('Error al cargar el panel de asistencias');
    }
}

// ========================================================
// PLANETA 3D
// ========================================================

function initAdminAsistenciasPlanet() {
    if (planetInitialized) return;
    planetInitialized = true;

    if (typeof THREE === 'undefined') {
        loadThreeJs();
        return;
    }

    createAdminAsistenciasGlobe();
}

function loadThreeJs() {
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
    script.onload = () => {
        createAdminAsistenciasGlobe();
    };
    script.onerror = () => {
        console.warn('Three.js no pudo cargarse para admin asistencias');
    };
    document.head.appendChild(script);
}

function createAdminAsistenciasGlobe() {
    const container = document.getElementById('admin-asistencias-three-canvas');
    if (!container) return;

    container.innerHTML = '';

    if (typeof THREE === 'undefined') {
        console.warn('Three.js no disponible para admin asistencias');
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
// CARGAR ASISTENCIAS
// ========================================================

async function loadAsistencias() {
    const tbody = document.getElementById('asistenciasTableBody');
    if (tbody) {
        tbody.innerHTML = `<tr><td colspan="8" class="admin-asistencias-loading">Cargando asistencias...</td></tr>`;
    }

    try {
        const asistencias = await AsistenciaService.getAllAsistencias({
            order: 'desc',
            limit: 100
        });

        asistenciasData = asistencias;
        filteredData = [...asistenciasData];

        updateStats(asistenciasData);
        applyFilters();

    } catch (error) {
        console.error('Error cargando asistencias:', error);
        if (tbody) {
            tbody.innerHTML = `<tr><td colspan="8" class="admin-asistencias-empty">Error al cargar las asistencias</td></tr>`;
        }
        showToast('Error al cargar las asistencias');
    }
}

// ========================================================
// ACTUALIZAR ESTADÍSTICAS
// ========================================================

function updateStats(data) {
    const total = data.length;
    const abiertas = data.filter(a => a.isOpen).length;
    const cerradas = data.filter(a => a.isClosed).length;
    
    const colaboradores = new Set(data.map(a => a.collaboratorId));
    const totalColaboradores = colaboradores.size;

    document.getElementById('statTotal').textContent = total;
    document.getElementById('statAbiertas').textContent = abiertas;
    document.getElementById('statCerradas').textContent = cerradas;
    document.getElementById('statColaboradores').textContent = totalColaboradores;
}

// ========================================================
// FILTROS
// ========================================================

function applyFilters() {
    const statusFilter = document.getElementById('filterStatus')?.value || 'all';
    const searchFilter = document.getElementById('filterSearch')?.value?.toLowerCase() || '';
    const dateFrom = document.getElementById('filterDateFrom')?.value;
    const dateTo = document.getElementById('filterDateTo')?.value;

    filteredData = asistenciasData.filter(item => {
        if (statusFilter !== 'all' && item.status !== statusFilter) {
            return false;
        }

        if (searchFilter) {
            const name = (item.collaboratorName || '').toLowerCase();
            const email = (item.collaboratorEmail || '').toLowerCase();
            if (!name.includes(searchFilter) && !email.includes(searchFilter)) {
                return false;
            }
        }

        if (dateFrom) {
            const itemDate = item.createdAt ? new Date(item.createdAt).toISOString().split('T')[0] : '';
            if (itemDate < dateFrom) {
                return false;
            }
        }

        if (dateTo) {
            const itemDate = item.createdAt ? new Date(item.createdAt).toISOString().split('T')[0] : '';
            if (itemDate > dateTo) {
                return false;
            }
        }

        return true;
    });

    document.getElementById('tableCount').textContent = `${filteredData.length} registros`;

    currentPage = 1;
    renderTable();
}

// ========================================================
// RENDERIZAR TABLA
// ========================================================

function renderTable() {
    const tbody = document.getElementById('asistenciasTableBody');
    if (!tbody) return;

    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    const endIndex = startIndex + ITEMS_PER_PAGE;
    const pageData = filteredData.slice(startIndex, endIndex);

    if (pageData.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8" class="admin-asistencias-empty">No hay registros de asistencia</td></tr>`;
        updatePagination();
        return;
    }

    tbody.innerHTML = pageData.map(item => {
        const entryDate = item.entryTime ? new Date(item.entryTime) : null;
        const exitDate = item.exitTime ? new Date(item.exitTime) : null;
        
        const dateStr = entryDate ? entryDate.toLocaleDateString('es-MX', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        }) : '--';
        
        const entryStr = entryDate ? entryDate.toLocaleTimeString('es-MX', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        }) : '--';
        
        const exitStr = exitDate ? exitDate.toLocaleTimeString('es-MX', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        }) : '--';

        const duration = item.duration || '--';
        const statusClass = item.isOpen ? 'open' : 'closed';
        const statusText = item.isOpen ? 'Activa' : 'Cerrada';

        const initials = item.collaboratorName 
            ? item.collaboratorName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
            : '??';

        const locationText = item.location?.address 
            ? item.location.address.substring(0, 40) + (item.location.address.length > 40 ? '...' : '')
            : (item.location?.latitude ? `${item.location.latitude}, ${item.location.longitude}` : '--');

        return `
            <tr>
                <td>
                    <div class="admin-asistencias-colaborador">
                        <div class="admin-asistencias-avatar">${initials}</div>
                        <div>
                            <div class="admin-asistencias-colaborador-name">${item.collaboratorName || 'Sin nombre'}</div>
                            <span class="admin-asistencias-colaborador-email">${item.collaboratorEmail || ''}</span>
                        </div>
                    </div>
                </td>
                <td><span class="admin-asistencias-time">${dateStr}</span></td>
                <td><span class="admin-asistencias-time">${entryStr}</span></td>
                <td><span class="admin-asistencias-time">${exitStr}</span></td>
                <td><span class="admin-asistencias-duration">${duration}</span></td>
                <td><span class="admin-asistencias-location" title="${item.location?.address || ''}">${locationText}</span></td>
                <td><span class="admin-asistencias-status ${statusClass}">${statusText}</span></td>
                <td>
                    <div class="admin-asistencias-actions-cell">
                        <button class="admin-asistencias-action-btn" onclick="window.viewAsistenciaDetail('${item.id}')" title="Ver detalle">
                            <span class="material-symbols-outlined">visibility</span>
                        </button>
                        ${item.isOpen ? `
                            <button class="admin-asistencias-action-btn" onclick="window.closeAsistenciaAdmin('${item.id}')" title="Cerrar asistencia">
                                <span class="material-symbols-outlined">logout</span>
                            </button>
                        ` : ''}
                        <button class="admin-asistencias-action-btn danger" onclick="window.deleteAsistenciaAdmin('${item.id}')" title="Eliminar">
                            <span class="material-symbols-outlined">delete</span>
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');

    updatePagination();
}

// ========================================================
// PAGINACIÓN
// ========================================================

function updatePagination() {
    const totalPages = Math.ceil(filteredData.length / ITEMS_PER_PAGE);
    const prevBtn = document.getElementById('prevPage');
    const nextBtn = document.getElementById('nextPage');
    const info = document.getElementById('paginationInfo');

    if (prevBtn) prevBtn.disabled = currentPage <= 1;
    if (nextBtn) nextBtn.disabled = currentPage >= totalPages || totalPages === 0;
    if (info) info.textContent = `Página ${currentPage} de ${totalPages || 1}`;
}

// ========================================================
// ACCIONES - CON SWEETALERT
// ========================================================

window.viewAsistenciaDetail = function(id) {
    const item = asistenciasData.find(a => a.id === id);
    if (!item) {
        showToast('Asistencia no encontrada');
        return;
    }

    const entryDate = item.entryTime ? new Date(item.entryTime).toLocaleString('es-MX') : '--';
    const exitDate = item.exitTime ? new Date(item.exitTime).toLocaleString('es-MX') : '--';
    const location = item.location?.address || `${item.location?.latitude || '--'}, ${item.location?.longitude || '--'}`;

    Swal.fire({
        icon: 'info',
        title: 'Detalle de Asistencia',
        html: `
            <div style="text-align:left; font-size:0.85rem; line-height:1.8;">
                <p><strong>Colaborador:</strong> ${item.collaboratorName || 'Sin nombre'}</p>
                <p><strong>Email:</strong> ${item.collaboratorEmail || '--'}</p>
                <p><strong>Fecha entrada:</strong> ${entryDate}</p>
                <p><strong>Fecha salida:</strong> ${exitDate}</p>
                <p><strong>Duración:</strong> ${item.duration || '--'}</p>
                <p><strong>Ubicación:</strong> ${location}</p>
                <p><strong>Estado:</strong> ${item.isOpen ? 'Activa' : 'Cerrada'}</p>
            </div>
        `,
        confirmButtonText: 'Cerrar',
        customClass: {
            popup: 'swal2-popup'
        }
    });
};

window.closeAsistenciaAdmin = async function(id) {
    const result = await Swal.fire({
        icon: 'question',
        title: 'Cerrar asistencia',
        text: '¿Estás seguro de que deseas cerrar esta asistencia?',
        showCancelButton: true,
        confirmButtonText: 'Sí, cerrar',
        cancelButtonText: 'Cancelar',
        reverseButtons: true,
        customClass: {
            popup: 'swal2-popup'
        }
    });

    if (!result.isConfirmed) return;

    try {
        const collaboratorId = asistenciasData.find(a => a.id === id)?.collaboratorId;
        const closeResult = await AsistenciaService.closeAsistencia(collaboratorId);
        
        if (closeResult) {
            await Swal.fire({
                icon: 'success',
                title: 'Asistencia cerrada',
                text: 'La asistencia ha sido cerrada exitosamente',
                timer: 2000,
                timerProgressBar: true,
                showConfirmButton: false,
                customClass: {
                    popup: 'swal2-popup'
                }
            });
            await loadAsistencias();
        }
    } catch (error) {
        console.error('Error cerrando asistencia:', error);
        Swal.fire({
            icon: 'error',
            title: 'Error',
            text: error.message || 'Error al cerrar asistencia',
            confirmButtonText: 'Intentar de nuevo',
            customClass: {
                popup: 'swal2-popup'
            }
        });
    }
};

window.deleteAsistenciaAdmin = async function(id) {
    const result = await Swal.fire({
        icon: 'warning',
        title: 'Eliminar asistencia',
        text: '¿Estás seguro de que deseas eliminar esta asistencia? Esta acción no se puede deshacer.',
        showCancelButton: true,
        confirmButtonText: 'Sí, eliminar',
        cancelButtonText: 'Cancelar',
        reverseButtons: true,
        customClass: {
            popup: 'swal2-popup'
        }
    });

    if (!result.isConfirmed) return;

    try {
        Swal.fire({
            icon: 'info',
            title: 'Función en desarrollo',
            text: 'La función de eliminación estará disponible próximamente',
            confirmButtonText: 'Entendido',
            customClass: {
                popup: 'swal2-popup'
            }
        });
    } catch (error) {
        console.error('Error eliminando asistencia:', error);
        Swal.fire({
            icon: 'error',
            title: 'Error',
            text: error.message || 'Error al eliminar asistencia',
            confirmButtonText: 'Intentar de nuevo',
            customClass: {
                popup: 'swal2-popup'
            }
        });
    }
};

// ========================================================
// INICIALIZAR EVENTOS
// ========================================================

function initAdminAsistenciasEvents() {
    const refreshBtn = document.getElementById('refreshBtn');
    if (refreshBtn) {
        refreshBtn.addEventListener('click', async () => {
            refreshBtn.disabled = true;
            refreshBtn.innerHTML = '<span class="loader-spinner" style="width:18px;height:18px;"></span> Cargando...';
            await loadAsistencias();
            refreshBtn.innerHTML = '<span class="material-symbols-outlined">refresh</span> Actualizar';
            refreshBtn.disabled = false;
        });
    }

    const filterStatus = document.getElementById('filterStatus');
    const filterSearch = document.getElementById('filterSearch');
    const filterDateFrom = document.getElementById('filterDateFrom');
    const filterDateTo = document.getElementById('filterDateTo');

    const filterInputs = [filterStatus, filterSearch, filterDateFrom, filterDateTo];
    filterInputs.forEach(input => {
        if (input) {
            input.addEventListener('change', applyFilters);
            if (input.type === 'text' || input.type === 'search') {
                input.addEventListener('input', applyFilters);
            }
        }
    });

    const prevBtn = document.getElementById('prevPage');
    const nextBtn = document.getElementById('nextPage');

    if (prevBtn) {
        prevBtn.addEventListener('click', () => {
            if (currentPage > 1) {
                currentPage--;
                renderTable();
            }
        });
    }

    if (nextBtn) {
        nextBtn.addEventListener('click', () => {
            const totalPages = Math.ceil(filteredData.length / ITEMS_PER_PAGE);
            if (currentPage < totalPages) {
                currentPage++;
                renderTable();
            }
        });
    }

    if (filterSearch) {
        filterSearch.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                filterSearch.value = '';
                applyFilters();
            }
        });
    }
}

// ========================================================
// TOAST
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