/* ========================================================
   FILE: homeAdminController.js
   Dashboard de Administrador + Gestión Completa de Colaboradores
   ======================================================== */

import { AsistenciaService, ASISTENCIA_STATUS } from '../../../services/asistenciaService.js';
import { CollaboratorService } from '../../../services/collaboratorService.js';
import { confirmAction, showError, showSuccess, showToast } from '../../../utils/alerts.js';
import { escapeHtml, sanitizeImageUrl } from '../../../utils/sanitize.js';

let collaboratorsList = [];
let asistenciasList = [];

function getTodayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatTime(iso) {
    if (!iso) return '--:--';
    return new Date(iso).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
}

function loadUserData() {
    try {
        const session = JSON.parse(localStorage.getItem('shekinahSession') || '{}');
        const greetingName = document.getElementById('adminGreetingName');
        if (greetingName) {
            greetingName.textContent = session.firstName || session.fullName || 'Administrador';
        }
    } catch {
        // Ignorar
    }
}

function renderStats() {
    const todayKey = getTodayKey();
    const activeCollabs = collaboratorsList.filter((c) => c.isActive !== false);
    const todayRecords = asistenciasList.filter(
        (a) => (a.dateKey || (a.entryTime || a.createdAt || '').slice(0, 10)) === todayKey
    );
    const presentIds = new Set(todayRecords.map((a) => a.collaboratorId));
    const missingToday = activeCollabs.filter((c) => !presentIds.has(c.id)).length;
    const openToday = todayRecords.filter((a) => a.status === ASISTENCIA_STATUS.ABIERTA).length;

    const elTotal = document.getElementById('statTotalAsistencias');
    const elActivas = document.getElementById('statActivas');
    const elMissing = document.getElementById('statCerradas');
    const elCollab = document.getElementById('statColaboradores');

    if (elTotal) elTotal.textContent = String(asistenciasList.length);
    if (elActivas) elActivas.textContent = String(openToday);
    if (elMissing) elMissing.textContent = String(missingToday);
    if (elCollab) elCollab.textContent = String(collaboratorsList.length);
}

function renderCollaboratorsTable() {
    const tbody = document.getElementById('collaboratorsTableBody');
    if (!tbody) return;

    const search = (document.getElementById('collabSearchInput')?.value || '').trim().toLowerCase();
    const filtered = collaboratorsList.filter((c) => {
        if (!search) return true;
        const text = `${c.firstName || ''} ${c.lastName || ''} ${c.email || ''}`.toLowerCase();
        return text.includes(search);
    });

    if (!filtered.length) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:28px;color:#94A3B8;">No hay colaboradores registrados aún.</td></tr>';
        return;
    }

    tbody.innerHTML = filtered
        .map((c) => {
            const fullName = `${c.firstName || ''} ${c.lastName || ''}`.trim() || 'Sin nombre';
            const safeFullName = escapeHtml(fullName);
            const safeEmail = escapeHtml(c.email || '--');
            const safeId = escapeHtml(c.id);
            const initials = escapeHtml(`${(c.firstName || 'C')[0]}${(c.lastName || '')[0] || ''}`.toUpperCase());
            const safePhoto = sanitizeImageUrl(c.photoURL);
            const avatarHtml = safePhoto
                ? `<img src="${safePhoto}" alt="${safeFullName}" style="width:36px;height:36px;border-radius:50%;object-fit:cover;border:1px solid rgba(212,175,55,0.45);">`
                : `<div style="width:36px;height:36px;border-radius:50%;background:rgba(56,189,248,0.16);color:#7DD3FC;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:0.8rem;">${initials}</div>`;
            const isActive = c.isActive !== false;
            const created = c.createdAt ? new Date(c.createdAt).toLocaleDateString('es-MX') : '--';

            return `
                <tr>
                    <td>
                        <div style="display:flex;align-items:center;gap:10px;">
                            ${avatarHtml}
                            <strong style="color:#F8FAFC;">${safeFullName}</strong>
                        </div>
                    </td>
                    <td style="color:#CBD5E1;">${safeEmail}</td>
                    <td>
                        <span class="q-badge ${isActive ? 'q-badge-ok' : 'q-badge-absent'}">
                            ${isActive ? 'Activo' : 'Inactivo'}
                        </span>
                    </td>
                    <td style="color:#94A3B8;">${escapeHtml(created)}</td>
                    <td>
                        <div style="display:flex;align-items:center;gap:6px;">
                            <button type="button" class="btn-edit-collab" data-id="${safeId}" title="Editar nombre" style="background:rgba(56,189,248,0.12);border:1px solid rgba(56,189,248,0.3);color:#7DD3FC;padding:6px 8px;border-radius:8px;cursor:pointer;">
                                <span class="material-symbols-outlined" style="font-size:17px;">edit</span>
                            </button>
                            <button type="button" class="btn-toggle-collab" data-id="${safeId}" data-active="${isActive}" title="${isActive ? 'Desactivar' : 'Activar'}" style="background:rgba(212,175,55,0.14);border:1px solid rgba(212,175,55,0.35);color:#FCE7A2;padding:6px 8px;border-radius:8px;cursor:pointer;">
                                <span class="material-symbols-outlined" style="font-size:17px;">${isActive ? 'person_off' : 'person_check'}</span>
                            </button>
                            <button type="button" class="btn-delete-collab" data-id="${safeId}" data-name="${safeFullName}" title="Eliminar" style="background:rgba(239,68,68,0.14);border:1px solid rgba(248,113,113,0.35);color:#FCA5A5;padding:6px 8px;border-radius:8px;cursor:pointer;">
                                <span class="material-symbols-outlined" style="font-size:17px;">delete</span>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        })
        .join('');

    tbody.querySelectorAll('.btn-edit-collab').forEach((btn) => {
        btn.addEventListener('click', () => handleEditCollaborator(btn.dataset.id));
    });
    tbody.querySelectorAll('.btn-toggle-collab').forEach((btn) => {
        btn.addEventListener('click', () => handleToggleCollaborator(btn.dataset.id, btn.dataset.active === 'true'));
    });
    tbody.querySelectorAll('.btn-delete-collab').forEach((btn) => {
        btn.addEventListener('click', () => handleDeleteCollaborator(btn.dataset.id, btn.dataset.name));
    });
}

async function handleEditCollaborator(id) {
    const collab = collaboratorsList.find((c) => c.id === id);
    if (!collab || !window.Swal) return;

    const res = await window.Swal.fire({
        title: 'Editar Colaborador',
        background: '#071526',
        color: '#F8FAFC',
        html: `
            <div style="text-align:left;display:flex;flex-direction:column;gap:10px;">
                <label style="font-size:0.8rem;color:#BAE6FD;">Nombre</label>
                <input id="editCollabFirst" value="${collab.firstName || ''}" style="padding:10px;border-radius:10px;border:1px solid rgba(56,189,248,0.3);background:#040B14;color:#F8FAFC;">
                <label style="font-size:0.8rem;color:#BAE6FD;">Apellido</label>
                <input id="editCollabLast" value="${collab.lastName || ''}" style="padding:10px;border-radius:10px;border:1px solid rgba(56,189,248,0.3);background:#040B14;color:#F8FAFC;">
            </div>
        `,
        showCancelButton: true,
        confirmButtonText: 'Guardar cambios',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: '#38BDF8',
        preConfirm: () => {
            const firstName = document.getElementById('editCollabFirst').value.trim();
            const lastName = document.getElementById('editCollabLast').value.trim();
            if (firstName.length < 2 || lastName.length < 2) {
                window.Swal.showValidationMessage('Nombre y apellido deben tener al menos 2 caracteres.');
                return false;
            }
            return { firstName, lastName };
        },
    });

    if (res.isConfirmed && res.value) {
        try {
            await CollaboratorService.updateCollaborator(id, res.value);
            await loadDashboardData();
            await showSuccess('Colaborador actualizado', 'Los cambios se guardaron correctamente.');
        } catch (err) {
            await showError('Error al actualizar', err.message);
        }
    }
}

async function handleToggleCollaborator(id, currentlyActive) {
    const actionLabel = currentlyActive ? 'desactivar' : 'activar';
    const confirmed = await confirmAction({
        title: `¿${currentlyActive ? 'Desactivar' : 'Activar'} colaborador?`,
        text: currentlyActive
            ? 'El colaborador no podrá iniciar sesión hasta volver a activarlo.'
            : 'El colaborador podrá acceder nuevamente al portal.',
        confirmText: currentlyActive ? 'Sí, desactivar' : 'Sí, activar',
        confirmColor: currentlyActive ? '#D97706' : '#38BDF8',
        icon: 'question',
    });
    if (!confirmed) return;

    try {
        await CollaboratorService.updateCollaborator(id, { isActive: !currentlyActive });
        await loadDashboardData();
        await showSuccess(
            currentlyActive ? 'Colaborador desactivado' : 'Colaborador activado',
            `Se logró ${actionLabel} la cuenta correctamente.`
        );
    } catch (err) {
        await showError('Error al cambiar estado', err.message);
    }
}

async function handleDeleteCollaborator(id, name) {
    const confirmed = await confirmAction({
        icon: 'warning',
        title: `¿Eliminar a ${name}?`,
        text: 'Se eliminará su perfil de la lista de colaboradores.',
        confirmText: 'Sí, eliminar',
        confirmColor: '#EF4444',
    });
    if (!confirmed) return;

    try {
        await CollaboratorService.deleteCollaborator(id);
        await loadDashboardData();
        await showSuccess('Colaborador eliminado', `${name} fue eliminado correctamente.`);
    } catch (err) {
        await showError('Error al eliminar', err.message);
    }
}

function renderRecentAsistencias() {
    const tbody = document.getElementById('adminRecentAsistenciasBody');
    if (!tbody) return;

    const recent = asistenciasList.slice(0, 8);
    if (!recent.length) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:24px;color:#94A3B8;">Sin asistencias registradas aún.</td></tr>';
        return;
    }

    tbody.innerHTML = recent
        .map(
            (r) => `
            <tr>
                <td style="font-weight:600;color:#F8FAFC;">${escapeHtml(r.collaboratorName || r.collaboratorEmail)}</td>
                <td>${escapeHtml(r.dateKey || '--')}</td>
                <td>${formatTime(r.entryTime)}</td>
                <td>${formatTime(r.exitTime)}</td>
                <td><span class="q-badge ${r.status === ASISTENCIA_STATUS.ABIERTA ? 'q-badge-open' : 'q-badge-ok'}">${escapeHtml((r.status || '').replace(/_/g, ' '))}</span></td>
            </tr>
        `
        )
        .join('');
}

async function loadDashboardData() {
    try {
        const [collabs, asistencias] = await Promise.all([
            CollaboratorService.getCollaborators({ limit: 200 }),
            AsistenciaService.getAllAsistencias({ limit: 200 }),
        ]);
        collaboratorsList = Array.isArray(collabs) ? collabs : [];
        asistenciasList = Array.isArray(asistencias) ? asistencias : [];

        renderStats();
        renderCollaboratorsTable();
        renderRecentAsistencias();
    } catch (err) {
        console.error('❌ Error cargando dashboard:', err);
    }
}

function bindEvents() {
    const nav = (path) => (typeof window.navigateTo === 'function' ? window.navigateTo(path) : (window.location.href = path));

    document.getElementById('adminActionAsistencias')?.addEventListener('click', () => nav('/asistencias'));
    document.getElementById('adminActionCrearColaborador')?.addEventListener('click', () => nav('/crearColaborador'));
    document.getElementById('btnNewCollaboratorTop')?.addEventListener('click', () => nav('/crearColaborador'));
    document.getElementById('adminActionCrearAdmin')?.addEventListener('click', () => nav('/crearAdmin'));
    document.getElementById('adminVerTodasAsistencias')?.addEventListener('click', () => nav('/asistencias'));
    document.getElementById('adminActionDashboard')?.addEventListener('click', async () => {
        AsistenciaService.invalidateCache();
        await loadDashboardData();
        showToast('Panel actualizado');
    });
    document.getElementById('collabSearchInput')?.addEventListener('input', renderCollaboratorsTable);
}

export async function homeAdminController() {
    loadUserData();
    bindEvents();
    await loadDashboardData();
}
