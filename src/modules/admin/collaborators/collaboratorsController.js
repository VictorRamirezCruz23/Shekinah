/* ========================================================
   FILE: collaboratorsController.js
   Vista dedicada de Gestión de Colaboradores (/colaboradores)
   ======================================================== */

import { CollaboratorService } from '../../../services/collaboratorService.js';
import { confirmAction, showError, showSuccess, showToast } from '../../../utils/alerts.js';
import { escapeHtml, sanitizeImageUrl } from '../../../utils/sanitize.js';

let collaborators = [];

function updateStats() {
    const total = collaborators.length;
    const active = collaborators.filter((c) => c.isActive !== false).length;
    const inactive = total - active;

    const elTotal = document.getElementById('collabStatTotal');
    const elActive = document.getElementById('collabStatActive');
    const elInactive = document.getElementById('collabStatInactive');

    if (elTotal) elTotal.textContent = String(total);
    if (elActive) elActive.textContent = String(active);
    if (elInactive) elInactive.textContent = String(inactive);
}

function renderList() {
    const tbody = document.getElementById('collabListBody');
    const countEl = document.getElementById('collabTableCount');
    if (!tbody) return;

    const statusFilter = document.getElementById('collabFilterStatus')?.value || 'all';
    const search = (document.getElementById('collabFilterSearch')?.value || '').trim().toLowerCase();

    const filtered = collaborators.filter((c) => {
        const isActive = c.isActive !== false;
        if (statusFilter === 'active' && !isActive) return false;
        if (statusFilter === 'inactive' && isActive) return false;
        if (search) {
            const hay = `${c.firstName || ''} ${c.lastName || ''} ${c.email || ''}`.toLowerCase();
            if (!hay.includes(search)) return false;
        }
        return true;
    });

    if (countEl) countEl.textContent = `${filtered.length} colaborador${filtered.length === 1 ? '' : 'es'}`;

    if (!filtered.length) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:32px;color:#94A3B8;">No se encontraron colaboradores. Usa el botón "Crear Colaborador" para agregar uno.</td></tr>';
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
            const avatar = safePhoto
                ? `<img src="${safePhoto}" alt="${safeFullName}" style="width:40px;height:40px;border-radius:50%;object-fit:cover;border:1.5px solid rgba(212,175,55,0.5);">`
                : `<div style="width:40px;height:40px;border-radius:50%;background:rgba(56,189,248,0.16);color:#7DD3FC;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:0.85rem;">${initials}</div>`;
            const isActive = c.isActive !== false;
            const created = c.createdAt ? new Date(c.createdAt).toLocaleDateString('es-MX') : '--';

            return `
                <tr>
                    <td>
                        <div style="display:flex;align-items:center;gap:12px;">
                            ${avatar}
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
                            <button type="button" class="btn-edit-c" data-id="${safeId}" title="Editar" style="background:rgba(56,189,248,0.12);border:1px solid rgba(56,189,248,0.3);color:#7DD3FC;padding:6px 9px;border-radius:8px;cursor:pointer;">
                                <span class="material-symbols-outlined" style="font-size:17px;">edit</span>
                            </button>
                            <button type="button" class="btn-toggle-c" data-id="${safeId}" data-active="${isActive}" title="${isActive ? 'Desactivar' : 'Activar'}" style="background:rgba(212,175,55,0.14);border:1px solid rgba(212,175,55,0.35);color:#FCE7A2;padding:6px 9px;border-radius:8px;cursor:pointer;">
                                <span class="material-symbols-outlined" style="font-size:17px;">${isActive ? 'person_off' : 'person_check'}</span>
                            </button>
                            <button type="button" class="btn-delete-c" data-id="${safeId}" data-name="${safeFullName}" title="Eliminar" style="background:rgba(239,68,68,0.14);border:1px solid rgba(248,113,113,0.35);color:#FCA5A5;padding:6px 9px;border-radius:8px;cursor:pointer;">
                                <span class="material-symbols-outlined" style="font-size:17px;">delete</span>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        })
        .join('');

    tbody.querySelectorAll('.btn-edit-c').forEach((btn) => {
        btn.addEventListener('click', () => handleEdit(btn.dataset.id));
    });
    tbody.querySelectorAll('.btn-toggle-c').forEach((btn) => {
        btn.addEventListener('click', () => handleToggle(btn.dataset.id, btn.dataset.active === 'true'));
    });
    tbody.querySelectorAll('.btn-delete-c').forEach((btn) => {
        btn.addEventListener('click', () => handleDelete(btn.dataset.id, btn.dataset.name));
    });
}

async function handleEdit(id) {
    const collab = collaborators.find((c) => c.id === id);
    if (!collab || !window.Swal) return;

    const res = await window.Swal.fire({
        title: 'Editar Colaborador',
        background: '#071526',
        color: '#F8FAFC',
        html: `
            <div style="text-align:left;display:flex;flex-direction:column;gap:10px;">
                <label style="font-size:0.8rem;color:#BAE6FD;">Nombre</label>
                <input id="edFirst" value="${collab.firstName || ''}" style="padding:10px;border-radius:10px;border:1px solid rgba(56,189,248,0.3);background:#040B14;color:#F8FAFC;">
                <label style="font-size:0.8rem;color:#BAE6FD;">Apellido</label>
                <input id="edLast" value="${collab.lastName || ''}" style="padding:10px;border-radius:10px;border:1px solid rgba(56,189,248,0.3);background:#040B14;color:#F8FAFC;">
            </div>
        `,
        showCancelButton: true,
        confirmButtonText: 'Guardar',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: '#38BDF8',
        preConfirm: () => {
            const firstName = document.getElementById('edFirst').value.trim();
            const lastName = document.getElementById('edLast').value.trim();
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
            await loadCollaborators();
            await showSuccess('Colaborador actualizado', 'Los cambios se guardaron correctamente.');
        } catch (err) {
            await showError('Error al actualizar', err.message);
        }
    }
}

async function handleToggle(id, currentlyActive) {
    const confirmed = await confirmAction({
        title: `¿${currentlyActive ? 'Desactivar' : 'Activar'} colaborador?`,
        text: currentlyActive
            ? 'El colaborador no podrá iniciar sesión mientras esté inactivo.'
            : 'El colaborador recuperará el acceso al portal.',
        confirmText: currentlyActive ? 'Sí, desactivar' : 'Sí, activar',
        confirmColor: currentlyActive ? '#D97706' : '#38BDF8',
        icon: 'question',
    });
    if (!confirmed) return;

    try {
        await CollaboratorService.updateCollaborator(id, { isActive: !currentlyActive });
        await loadCollaborators();
        await showSuccess(
            currentlyActive ? 'Colaborador desactivado' : 'Colaborador activado',
            'El estado de la cuenta se actualizó correctamente.'
        );
    } catch (err) {
        await showError('Error al cambiar estado', err.message);
    }
}

async function handleDelete(id, name) {
    const confirmed = await confirmAction({
        icon: 'warning',
        title: `¿Eliminar a ${name}?`,
        text: 'Se eliminará su perfil de colaboradores.',
        confirmText: 'Sí, eliminar',
        confirmColor: '#EF4444',
    });
    if (!confirmed) return;

    try {
        await CollaboratorService.deleteCollaborator(id);
        await loadCollaborators();
        await showSuccess('Colaborador eliminado', `${name} fue eliminado correctamente.`);
    } catch (err) {
        await showError('Error al eliminar', err.message);
    }
}

async function loadCollaborators() {
    try {
        const list = await CollaboratorService.getCollaborators({ limit: 200 });
        collaborators = Array.isArray(list) ? list : [];
        updateStats();
        renderList();
    } catch (err) {
        console.error('❌ Error cargando colaboradores:', err);
    }
}

export async function collaboratorsController() {
    document.getElementById('btnGoCreateCollab')?.addEventListener('click', () => {
        if (typeof window.navigateTo === 'function') {
            window.navigateTo('/crearColaborador');
        } else {
            window.location.href = '/crearColaborador';
        }
    });
    document.getElementById('btnRefreshCollabs')?.addEventListener('click', async () => {
        await loadCollaborators();
        showToast('Directorio actualizado');
    });
    document.getElementById('collabFilterStatus')?.addEventListener('change', renderList);
    document.getElementById('collabFilterSearch')?.addEventListener('input', renderList);

    await loadCollaborators();
}
