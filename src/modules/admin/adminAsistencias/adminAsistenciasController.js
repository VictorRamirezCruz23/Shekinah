/* ========================================================
   FILE: adminAsistenciasController.js
   Panel Admin:
   - Tabla Matricial por Colaborador x Días del Periodo (Q1, Q2, Mes, Semana)
   - Todo día hábil sin registro se marca automáticamente como FALTA (F)
   - Exportación CSV de nómina/asistencias
   - Aprobación de Conciliaciones y Justificaciones LFT
   ======================================================== */

import {
    AsistenciaService,
    ASISTENCIA_STATUS,
    JUSTIFICATION_TYPES_LFT,
} from '../../../services/asistenciaService.js';
import { CollaboratorService } from '../../../services/collaboratorService.js';
import { confirmAction, showError, showSuccess, showToast } from '../../../utils/alerts.js';
import { escapeHtml } from '../../../utils/sanitize.js';

const WEEKDAYS_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

let allRecords = [];
let allCollaborators = [];
let selectedDayKey = null;

const nowInit = new Date();
let periodState = {
    year: nowInit.getFullYear(),
    monthIndex: nowInit.getMonth(),
    type: nowInit.getDate() <= 15 ? 'q1' : 'q2', // q1 | q2 | month | week
};

function toDateKey(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getTodayKey() {
    return toDateKey(new Date());
}

function getAdminName() {
    try {
        const s = JSON.parse(localStorage.getItem('shekinahSession') || '{}');
        return s.fullName || s.firstName || s.email || 'Administrador';
    } catch {
        return 'Administrador';
    }
}

function formatTime(iso) {
    if (!iso) return '--:--';
    return new Date(iso).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
}

function getStatusBadgeHtml(status) {
    const map = {
        sin_asistencia: { text: 'Falta (Sin registro)', cls: 'q-badge-absent' },
        [ASISTENCIA_STATUS.ABIERTA]: { text: 'En jornada', cls: 'q-badge-open' },
        [ASISTENCIA_STATUS.CERRADA]: { text: 'Cerrada', cls: 'q-badge-ok' },
        [ASISTENCIA_STATUS.PENDIENTE_CONCILIACION]: { text: 'Concil. pend.', cls: 'q-badge-warning' },
        [ASISTENCIA_STATUS.CONCILIADA]: { text: 'Conciliada', cls: 'q-badge-ok' },
        [ASISTENCIA_STATUS.JUSTIFICACION_PENDIENTE]: { text: 'Justif. pend.', cls: 'q-badge-info' },
        [ASISTENCIA_STATUS.JUSTIFICADA]: { text: 'Justificada', cls: 'q-badge-info' },
        [ASISTENCIA_STATUS.RECHAZADA]: { text: 'Rechazada', cls: 'q-badge-absent' },
    };
    const meta = map[status] || { text: status, cls: 'q-badge-future' };
    return `<span class="q-badge ${meta.cls}">${meta.text}</span>`;
}

/**
 * Genera el arreglo de días del periodo seleccionado (1ª quincena, 2ª quincena, mes completo o últimos 7 días)
 */
function getPeriodDays() {
    const days = [];
    const { year, monthIndex, type } = periodState;

    if (type === 'week') {
        const end = new Date();
        for (let i = 6; i >= 0; i--) {
            const d = new Date(end.getFullYear(), end.getMonth(), end.getDate() - i);
            days.push({ dateObj: d, dateKey: toDateKey(d), dayNum: d.getDate(), weekday: WEEKDAYS_SHORT[d.getDay()] });
        }
        return {
            days,
            label: `Últimos 7 días (${days[0].dateKey} al ${days[days.length - 1].dateKey})`,
        };
    }

    const lastDay = new Date(year, monthIndex + 1, 0).getDate();
    const startDay = type === 'q2' ? 16 : 1;
    const endDay = type === 'q1' ? 15 : lastDay;
    const monthName = new Date(year, monthIndex, 1).toLocaleDateString('es-MX', { month: 'long', year: 'numeric' });

    for (let day = startDay; day <= endDay; day++) {
        const d = new Date(year, monthIndex, day);
        days.push({ dateObj: d, dateKey: toDateKey(d), dayNum: day, weekday: WEEKDAYS_SHORT[d.getDay()] });
    }

    const prefix = type === 'q1' ? '1ª Quincena (1–15)' : type === 'q2' ? `2ª Quincena (16–${lastDay})` : 'Mes completo';
    return {
        days,
        label: `${prefix} · ${monthName}`,
    };
}

/**
 * Clasifica la celda (colaborador, día): si no hay registro en día hábil pasado/hoy -> FALTA (F)
 */
function classifyCell(record, dateObj, dateKey, todayKey) {
    const isFuture = dateKey > todayKey;
    const isSunday = dateObj.getDay() === 0;

    if (!record) {
        if (isFuture) return { code: 'future', symbol: '·', cls: 'mcell-future', title: 'Día futuro' };
        if (isSunday) return { code: 'rest', symbol: 'D', cls: 'mcell-rest', title: 'Descanso dominical' };
        return { code: 'absent', symbol: 'F', cls: 'mcell-absent', title: 'Falta (sin registro) — clic para justificar' };
    }

    switch (record.status) {
        case ASISTENCIA_STATUS.CERRADA:
        case ASISTENCIA_STATUS.CONCILIADA:
            return {
                code: 'ok',
                symbol: '✓',
                cls: 'mcell-ok',
                title: `Asistencia: ${formatTime(record.entryTime)} – ${formatTime(record.exitTime)} (${record.lftSummary?.horasTrabajadas || 0}h)`,
            };
        case ASISTENCIA_STATUS.ABIERTA:
            return dateKey < todayKey
                ? { code: 'warn', symbol: '⚠', cls: 'mcell-warn', title: `Sin cerrar (entrada ${formatTime(record.entryTime)})` }
                : { code: 'open', symbol: '●', cls: 'mcell-open', title: `En jornada desde ${formatTime(record.entryTime)}` };
        case ASISTENCIA_STATUS.PENDIENTE_CONCILIACION:
            return { code: 'warn', symbol: '⚠', cls: 'mcell-warn', title: 'Conciliación pendiente de aprobación' };
        case ASISTENCIA_STATUS.JUSTIFICACION_PENDIENTE:
            return { code: 'just-pend', symbol: 'J?', cls: 'mcell-info', title: 'Justificación pendiente de aprobación' };
        case ASISTENCIA_STATUS.JUSTIFICADA:
            return { code: 'just', symbol: 'J', cls: 'mcell-info', title: `Justificada: ${record.justification?.typeLabel || ''}` };
        case ASISTENCIA_STATUS.RECHAZADA:
            return { code: 'absent', symbol: 'F', cls: 'mcell-absent', title: 'Solicitud rechazada (Falta)' };
        default:
            return { code: 'ok', symbol: '✓', cls: 'mcell-ok', title: record.status };
    }
}

function getMissingCollaboratorsForDate(dateKey) {
    const presentIds = new Set(
        allRecords
            .filter((r) => (r.dateKey || (r.entryTime || r.createdAt || '').slice(0, 10)) === dateKey)
            .map((r) => r.collaboratorId)
    );
    return allCollaborators.filter((c) => c.isActive !== false && !presentIds.has(c.id));
}

function updateStats() {
    const todayKey = getTodayKey();
    const totalEl = document.getElementById('statTotal');
    const openEl = document.getElementById('statAbiertas');
    const missingEl = document.getElementById('statSinAsistencia');
    const pendingEl = document.getElementById('statConciliaciones');

    const abiertas = allRecords.filter((r) => r.status === ASISTENCIA_STATUS.ABIERTA).length;
    const pendingCount = allRecords.filter(
        (r) =>
            r.status === ASISTENCIA_STATUS.PENDIENTE_CONCILIACION ||
            r.status === ASISTENCIA_STATUS.JUSTIFICACION_PENDIENTE
    ).length;
    const missingToday = getMissingCollaboratorsForDate(todayKey).length;

    if (totalEl) totalEl.textContent = String(allRecords.length);
    if (openEl) openEl.textContent = String(abiertas);
    if (missingEl) missingEl.textContent = String(missingToday);
    if (pendingEl) pendingEl.textContent = String(pendingCount);
}

/**
 * Renderiza la Tabla Matricial por Colaborador x Días del Periodo
 */
function renderCollaboratorMatrix() {
    const container = document.getElementById('adminMatrixContainer');
    const titleEl = document.getElementById('matrixPeriodTitle');
    if (!container) return;

    const { days, label } = getPeriodDays();
    if (titleEl) titleEl.textContent = label;

    const searchVal = (document.getElementById('filterSearch')?.value || '').trim().toLowerCase();
    const collabs = allCollaborators.filter((c) => {
        if (!searchVal) return true;
        return `${c.firstName || ''} ${c.lastName || ''} ${c.email || ''}`.toLowerCase().includes(searchVal);
    });

    if (!collabs.length) {
        container.innerHTML = '<p style="text-align:center;padding:28px;color:#94A3B8;">No hay colaboradores registrados para mostrar en el periodo.</p>';
        return;
    }

    // Mapa rápido: `${collaboratorId}__${dateKey}` => record
    const recordMap = new Map();
    allRecords.forEach((r) => {
        const key = r.dateKey || (r.entryTime || r.createdAt || '').slice(0, 10);
        if (r.collaboratorId && key) {
            recordMap.set(`${r.collaboratorId}__${key}`, r);
        }
    });

    const todayKey = getTodayKey();

    const headerCells = days
        .map(
            (d) => `
            <th class="matrix-day-th ${d.dateKey === todayKey ? 'is-today-col' : ''} ${d.dateObj.getDay() === 0 ? 'is-sunday-col' : ''}" data-col-date="${d.dateKey}" title="Clic para filtrar ${d.dateKey}">
                <span>${d.weekday}</span>
                <strong>${String(d.dayNum).padStart(2, '0')}</strong>
            </th>
        `
        )
        .join('');

    const bodyRows = collabs
        .map((c) => {
            const fullName = `${c.firstName || ''} ${c.lastName || ''}`.trim() || c.email;
            let countOk = 0;
            let countFaltas = 0;
            let countJust = 0;
            let totalHrs = 0;

            const dayTds = days
                .map((d) => {
                    const rec = recordMap.get(`${c.id}__${d.dateKey}`) || null;
                    const cell = classifyCell(rec, d.dateObj, d.dateKey, todayKey);

                    if (cell.code === 'ok' || cell.code === 'open') countOk++;
                    if (cell.code === 'absent') countFaltas++;
                    if (cell.code === 'just') countJust++;
                    if (rec?.lftSummary?.horasTrabajadas) totalHrs += rec.lftSummary.horasTrabajadas;

                    return `
                        <td class="matrix-cell-td ${d.dateKey === todayKey ? 'is-today-col' : ''}">
                            <button
                                type="button"
                                class="matrix-pill ${cell.cls}"
                                data-cid="${c.id}"
                                data-date="${d.dateKey}"
                                data-rid="${rec?.id || ''}"
                                data-code="${cell.code}"
                                title="${cell.title}"
                            >${cell.symbol}</button>
                        </td>
                    `;
                })
                .join('');

            return `
                <tr>
                    <td class="matrix-collab-col">
                        <div class="matrix-collab-name">${escapeHtml(fullName)}</div>
                        <div class="matrix-collab-email">${escapeHtml(c.email || '')}</div>
                    </td>
                    ${dayTds}
                    <td class="matrix-total-td total-ok">${countOk}</td>
                    <td class="matrix-total-td ${countFaltas > 0 ? 'total-absent' : ''}">${countFaltas}</td>
                    <td class="matrix-total-td total-just">${countJust}</td>
                    <td class="matrix-total-td">${totalHrs.toFixed(1)}h</td>
                </tr>
            `;
        })
        .join('');

    container.innerHTML = `
        <table class="admin-matrix-table">
            <thead>
                <tr>
                    <th class="matrix-collab-col">Colaborador</th>
                    ${headerCells}
                    <th class="matrix-total-th" title="Asistencias">Asist.</th>
                    <th class="matrix-total-th" title="Faltas">Faltas</th>
                    <th class="matrix-total-th" title="Justificadas">Just.</th>
                    <th class="matrix-total-th" title="Horas trabajadas">Horas</th>
                </tr>
            </thead>
            <tbody>
                ${bodyRows}
            </tbody>
        </table>
    `;

    // Clic en encabezado de día -> filtra ese día en el panel de faltas y tabla detallada
    container.querySelectorAll('.matrix-day-th').forEach((th) => {
        th.addEventListener('click', () => {
            const dk = th.dataset.colDate;
            selectedDayKey = dk;
            const fromEl = document.getElementById('filterDateFrom');
            const toEl = document.getElementById('filterDateTo');
            if (fromEl && toEl) {
                fromEl.value = dk;
                toEl.value = dk;
            }
            renderAbsentPanel();
            renderTable();
        });
    });

    // Clic en cada celda de la matriz
    container.querySelectorAll('.matrix-pill').forEach((btn) => {
        btn.addEventListener('click', () => {
            const { cid, date, rid, code } = btn.dataset;
            if (code === 'absent') {
                openAdminJustificationModal(cid, date);
                return;
            }
            if (rid) {
                const rec = allRecords.find((r) => r.id === rid);
                if (rec) showRecordDetailModal(rec);
            }
        });
    });
}

function showRecordDetailModal(rec) {
    if (!window.Swal) return;
    const lines = [
        `<strong>Colaborador:</strong> ${escapeHtml(rec.collaboratorName || rec.collaboratorEmail)}`,
        `<strong>Fecha:</strong> ${escapeHtml(rec.dateKey)}`,
        `<strong>Estado:</strong> ${escapeHtml((rec.status || '').replace(/_/g, ' '))}`,
    ];
    if (rec.entryTime) lines.push(`<strong>Entrada:</strong> ${escapeHtml(formatTime(rec.entryTime))}`);
    if (rec.exitTime) lines.push(`<strong>Salida:</strong> ${escapeHtml(formatTime(rec.exitTime))}`);
    if (rec.lftSummary?.horasTrabajadas) {
        lines.push(`<strong>Horas:</strong> ${escapeHtml(rec.lftSummary.horasTrabajadas)}h (Extra: ${escapeHtml(rec.lftSummary.horasExtra || 0)}h)`);
    }
    if (rec.location?.address) lines.push(`<strong>GPS Entrada:</strong> ${escapeHtml(rec.location.address)}`);
    if (rec.exitLocation?.address) lines.push(`<strong>GPS Salida:</strong> ${escapeHtml(rec.exitLocation.address)}`);
    if (rec.justification?.reason) {
        lines.push(`<strong>Justificante:</strong> ${escapeHtml(rec.justification.typeLabel || rec.justification.type)} — ${escapeHtml(rec.justification.reason)}`);
    }
    if (rec.conciliation?.reason) {
        lines.push(`<strong>Conciliación:</strong> ${escapeHtml(rec.conciliation.reason)} (${escapeHtml(rec.conciliation.status)})`);
    }

    window.Swal.fire({
        title: `Registro del ${rec.dateKey}`,
        html: `<div style="text-align:left;font-size:0.86rem;line-height:1.65;color:#CBD5E1;">${lines.join('<br>')}</div>`,
        background: '#071526',
        color: '#F8FAFC',
        confirmButtonColor: '#38BDF8',
    });
}

function exportMatrixCsv() {
    const { days, label } = getPeriodDays();
    const todayKey = getTodayKey();
    const recordMap = new Map();
    allRecords.forEach((r) => {
        const key = r.dateKey || (r.entryTime || r.createdAt || '').slice(0, 10);
        if (r.collaboratorId && key) recordMap.set(`${r.collaboratorId}__${key}`, r);
    });

    const headers = ['Colaborador', 'Email', ...days.map((d) => d.dateKey), 'Asistencias', 'Faltas', 'Justificadas', 'Horas'];
    const csvRows = [headers.join(',')];

    allCollaborators.forEach((c) => {
        const name = `"${(`${c.firstName || ''} ${c.lastName || ''}`.trim() || c.email).replace(/"/g, '""')}"`;
        let ok = 0;
        let faltas = 0;
        let just = 0;
        let hrs = 0;

        const cells = days.map((d) => {
            const rec = recordMap.get(`${c.id}__${d.dateKey}`) || null;
            const cell = classifyCell(rec, d.dateObj, d.dateKey, todayKey);
            if (cell.code === 'ok' || cell.code === 'open') ok++;
            if (cell.code === 'absent') faltas++;
            if (cell.code === 'just') just++;
            if (rec?.lftSummary?.horasTrabajadas) hrs += rec.lftSummary.horasTrabajadas;
            return cell.symbol === '✓' ? 'A' : cell.symbol;
        });

        csvRows.push([name, c.email || '', ...cells, ok, faltas, just, hrs.toFixed(1)].join(','));
    });

    const blob = new Blob([`\uFEFF${csvRows.join('\n')}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `shekinah-asistencias-${periodState.year}-${periodState.monthIndex + 1}-${periodState.type}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showSuccess('Reporte exportado', `Se descargó el archivo CSV del periodo: ${label}.`);
}

function renderAbsentPanel() {
    const panel = document.getElementById('adminAbsentPanel');
    const listEl = document.getElementById('adminAbsentList');
    const dateTitle = document.getElementById('absentDateTitle');
    const countBadge = document.getElementById('absentCountBadge');
    if (!panel || !listEl) return;

    const targetDate = selectedDayKey || getTodayKey();
    const missing = getMissingCollaboratorsForDate(targetDate);

    if (dateTitle) dateTitle.textContent = targetDate === getTodayKey() ? `Hoy (${targetDate})` : targetDate;
    if (countBadge) countBadge.textContent = `${missing.length} sin asistencia`;

    if (!missing.length) {
        panel.style.display = 'none';
        return;
    }

    panel.style.display = 'block';
    listEl.innerHTML = missing
        .map((c) => {
            const fullName = `${c.firstName || ''} ${c.lastName || ''}`.trim() || c.email;
            return `
                <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px;border-radius:12px;background:rgba(4,11,20,0.65);border:1px solid rgba(248,113,113,0.25);">
                    <div style="min-width:0;">
                        <div style="font-weight:600;color:#F8FAFC;font-size:0.88rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(fullName)}</div>
                        <div style="font-size:0.74rem;color:#94A3B8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(c.email || '')}</div>
                    </div>
                    <button type="button" class="asist-gold-btn btn-admin-justify" data-cid="${escapeHtml(c.id)}" data-date="${escapeHtml(targetDate)}" style="padding:6px 12px;font-size:0.75rem;flex-shrink:0;">
                        Justificar
                    </button>
                </div>
            `;
        })
        .join('');

    listEl.querySelectorAll('.btn-admin-justify').forEach((btn) => {
        btn.addEventListener('click', () => openAdminJustificationModal(btn.dataset.cid, btn.dataset.date));
    });
}

async function openAdminJustificationModal(collaboratorId, dateKey) {
    const collab = allCollaborators.find((c) => c.id === collaboratorId);
    if (!collab || !window.Swal) return;

    const optionsHtml = JUSTIFICATION_TYPES_LFT.map(
        (t) => `<option value="${t.value}">${t.label}</option>`
    ).join('');

    const res = await window.Swal.fire({
        title: `Justificar falta (${dateKey})`,
        background: '#071526',
        color: '#F8FAFC',
        html: `
            <div style="text-align:left;display:flex;flex-direction:column;gap:10px;">
                <p style="margin:0;font-size:0.84rem;color:#94A3B8;">Colaborador: <strong style="color:#F8FAFC;">${collab.firstName || ''} ${collab.lastName || ''}</strong></p>
                <select id="admJustType" style="padding:10px;border-radius:10px;border:1px solid rgba(56,189,248,0.3);background:#040B14;color:#F8FAFC;">${optionsHtml}</select>
                <input id="admJustFolio" type="text" placeholder="Folio o referencia (opcional)" style="padding:10px;border-radius:10px;border:1px solid rgba(56,189,248,0.3);background:#040B14;color:#F8FAFC;">
                <textarea id="admJustReason" rows="2" placeholder="Motivo autorizado..." style="padding:10px;border-radius:10px;border:1px solid rgba(56,189,248,0.3);background:#040B14;color:#F8FAFC;"></textarea>
            </div>
        `,
        showCancelButton: true,
        confirmButtonText: 'Registrar y Aprobar',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: '#38BDF8',
        preConfirm: () => {
            const type = document.getElementById('admJustType').value;
            const folio = document.getElementById('admJustFolio').value;
            const reason = document.getElementById('admJustReason').value.trim();
            if (!reason) {
                window.Swal.showValidationMessage('Escribe el motivo de la justificación.');
                return false;
            }
            return { type, folio, reason };
        },
    });

    if (res.isConfirmed && res.value) {
        try {
            const created = await AsistenciaService.requestJustification(collab, {
                dateKey,
                ...res.value,
            });
            await AsistenciaService.resolveJustification(created.id, {
                approved: true,
                adminComment: 'Registrado directamente por Administración',
                reviewedBy: getAdminName(),
            });
            await loadData();
            await showSuccess('Falta justificada', `Se registró y aprobó la justificación del ${dateKey}.`);
        } catch (err) {
            await showError('Error al justificar', err.message);
        }
    }
}

function renderPendingApprovals() {
    const panel = document.getElementById('adminPendingPanel');
    const listEl = document.getElementById('adminPendingList');
    const badge = document.getElementById('pendingCountBadge');
    if (!panel || !listEl) return;

    const pending = allRecords.filter(
        (r) =>
            r.status === ASISTENCIA_STATUS.PENDIENTE_CONCILIACION ||
            r.status === ASISTENCIA_STATUS.JUSTIFICACION_PENDIENTE
    );

    if (!pending.length) {
        panel.style.display = 'none';
        return;
    }

    panel.style.display = 'block';
    if (badge) badge.textContent = `${pending.length} pendiente${pending.length > 1 ? 's' : ''}`;

    listEl.innerHTML = pending
        .map((rec) => {
            const isConcil = rec.status === ASISTENCIA_STATUS.PENDIENTE_CONCILIACION;
            const detail = isConcil
                ? `Salida propuesta: <strong>${escapeHtml(formatTime(rec.conciliation?.proposedExitTime))}</strong> · Motivo: ${escapeHtml(rec.conciliation?.reason || '')}`
                : `Tipo: <strong>${escapeHtml(rec.justification?.typeLabel || rec.justification?.type)}</strong>${rec.justification?.folio ? ` · Folio: ${escapeHtml(rec.justification.folio)}` : ''} · Motivo: ${escapeHtml(rec.justification?.reason || '')}`;

            return `
                <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;padding:14px 16px;border-radius:14px;background:rgba(4,11,20,0.62);border:1px solid rgba(212,175,55,0.28);">
                    <div style="display:flex;flex-direction:column;gap:4px;max-width:700px;">
                        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                            <strong style="color:#F8FAFC;">${escapeHtml(rec.collaboratorName || rec.collaboratorEmail)}</strong>
                            <span style="color:#94A3B8;font-size:0.8rem;">${escapeHtml(rec.dateKey)}</span>
                            ${getStatusBadgeHtml(rec.status)}
                        </div>
                        <p style="margin:0;font-size:0.84rem;color:#CBD5E1;">${detail}</p>
                    </div>
                    <div style="display:flex;gap:8px;">
                        <button type="button" class="asist-primary-btn btn-resolve" data-id="${escapeHtml(rec.id)}" data-kind="${isConcil ? 'concil' : 'just'}" data-approve="true" style="padding:8px 14px;font-size:0.8rem;">
                            <span class="material-symbols-outlined" style="font-size:16px;">check</span> Aprobar
                        </button>
                        <button type="button" class="asist-danger-btn btn-resolve" data-id="${escapeHtml(rec.id)}" data-kind="${isConcil ? 'concil' : 'just'}" data-approve="false" style="padding:8px 14px;font-size:0.8rem;">
                            <span class="material-symbols-outlined" style="font-size:16px;">close</span> Rechazar
                        </button>
                    </div>
                </div>
            `;
        })
        .join('');

    listEl.querySelectorAll('.btn-resolve').forEach((btn) => {
        btn.addEventListener('click', () =>
            handleResolveRequest(btn.dataset.id, btn.dataset.kind, btn.dataset.approve === 'true')
        );
    });
}

async function handleResolveRequest(id, kind, approved) {
    let adminComment = '';
    if (window.Swal) {
        const res = await window.Swal.fire({
            title: `${approved ? 'Aprobar' : 'Rechazar'} ${kind === 'concil' ? 'conciliación' : 'justificación'}`,
            input: 'text',
            inputPlaceholder: 'Comentario de auditoría (opcional)...',
            showCancelButton: true,
            confirmButtonText: approved ? 'Confirmar aprobación' : 'Confirmar rechazo',
            cancelButtonText: 'Cancelar',
            background: '#071526',
            color: '#F8FAFC',
            confirmButtonColor: approved ? '#38BDF8' : '#EF4444',
        });
        if (!res.isConfirmed) return;
        adminComment = res.value || '';
    }

    try {
        const payload = { approved, adminComment, reviewedBy: getAdminName() };
        if (kind === 'concil') {
            await AsistenciaService.resolveConciliation(id, payload);
        } else {
            await AsistenciaService.resolveJustification(id, payload);
        }
        await loadData();
        await showSuccess(
            approved ? 'Solicitud aprobada' : 'Solicitud rechazada',
            `La ${kind === 'concil' ? 'conciliación' : 'justificación'} fue ${approved ? 'aprobada' : 'rechazada'} correctamente.`
        );
    } catch (err) {
        await showError('Error al resolver solicitud', err.message);
    }
}

function getCombinedRows() {
    const statusVal = document.getElementById('filterStatus')?.value || 'all';
    const searchVal = (document.getElementById('filterSearch')?.value || '').trim().toLowerCase();
    const fromVal = document.getElementById('filterDateFrom')?.value || '';
    const toVal = document.getElementById('filterDateTo')?.value || '';

    const targetDateForMissing = selectedDayKey || (fromVal && fromVal === toVal ? fromVal : getTodayKey());
    const missingRows = getMissingCollaboratorsForDate(targetDateForMissing).map((c) => ({
        id: null,
        isSyntheticMissing: true,
        collaboratorId: c.id,
        collaboratorName: `${c.firstName || ''} ${c.lastName || ''}`.trim() || 'Sin nombre',
        collaboratorEmail: c.email || '',
        dateKey: targetDateForMissing,
        entryTime: null,
        exitTime: null,
        status: 'sin_asistencia',
        location: null,
        biometric: null,
        lftSummary: null,
    }));

    const combined = [...allRecords, ...missingRows];

    return combined.filter((rec) => {
        if (statusVal !== 'all' && rec.status !== statusVal) return false;
        if (searchVal) {
            const hay = `${rec.collaboratorName} ${rec.collaboratorEmail}`.toLowerCase();
            if (!hay.includes(searchVal)) return false;
        }
        const key = rec.dateKey || (rec.entryTime || rec.createdAt || '').slice(0, 10);
        if (fromVal && key < fromVal) return false;
        if (toVal && key > toVal) return false;
        return true;
    });
}

function renderTable() {
    const tbody = document.getElementById('asistenciasTableBody');
    const countEl = document.getElementById('tableCount');
    if (!tbody) return;

    const rows = getCombinedRows();
    if (countEl) countEl.textContent = `${rows.length} registros`;

    if (!rows.length) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;padding:32px;color:#94A3B8;">No hay registros con los filtros seleccionados.</td></tr>';
        return;
    }

    tbody.innerHTML = rows
        .map((r) => {
            const hasGps = Boolean(r.location?.latitude);
            const hasBio = Boolean(r.biometric?.entryVerified);
            const hrs = r.lftSummary?.horasTrabajadas
                ? `${r.lftSummary.horasTrabajadas.toFixed(1)}h${r.lftSummary.horasExtra > 0 ? ` (+${r.lftSummary.horasExtra}h)` : ''}`
                : r.duration || '--';

            const actionHtml = r.isSyntheticMissing
                ? `<button type="button" class="asist-gold-btn btn-row-justify" data-cid="${escapeHtml(r.collaboratorId)}" data-date="${escapeHtml(r.dateKey)}" style="padding:5px 10px;font-size:0.74rem;">Justificar</button>`
                : `<button type="button" class="btn-delete-row" data-id="${escapeHtml(r.id)}" title="Eliminar registro" style="background:transparent;border:none;color:#F87171;cursor:pointer;"><span class="material-symbols-outlined" style="font-size:18px;">delete</span></button>`;

            return `
                <tr>
                    <td>
                        <div style="font-weight:600;color:#F8FAFC;">${escapeHtml(r.collaboratorName || 'Sin nombre')}</div>
                        <div style="font-size:0.76rem;color:#94A3B8;">${escapeHtml(r.collaboratorEmail || '')}</div>
                    </td>
                    <td>${escapeHtml(r.dateKey || '--')}</td>
                    <td>${escapeHtml(formatTime(r.entryTime))}</td>
                    <td>${escapeHtml(formatTime(r.exitTime))}</td>
                    <td>${escapeHtml(hrs)}</td>
                    <td>
                        <span title="${escapeHtml(r.location?.address || 'Sin GPS')}" style="color:${hasGps ? '#38BDF8' : '#475569'};">GPS</span> ·
                        <span style="color:${hasBio ? '#FCE7A2' : '#475569'};">BIO</span>
                    </td>
                    <td>${getStatusBadgeHtml(r.status)}</td>
                    <td>${actionHtml}</td>
                </tr>
            `;
        })
        .join('');

    tbody.querySelectorAll('.btn-row-justify').forEach((btn) => {
        btn.addEventListener('click', () => openAdminJustificationModal(btn.dataset.cid, btn.dataset.date));
    });

    tbody.querySelectorAll('.btn-delete-row').forEach((btn) => {
        btn.addEventListener('click', async () => {
            const confirmed = await confirmAction({
                icon: 'warning',
                title: '¿Eliminar registro?',
                text: 'Esta acción eliminará el registro de asistencia de forma permanente.',
                confirmText: 'Sí, eliminar',
                confirmColor: '#EF4444',
            });
            if (!confirmed) return;

            try {
                await AsistenciaService.deleteAsistencia(btn.dataset.id);
                await loadData();
                await showSuccess('Registro eliminado', 'El registro de asistencia fue eliminado.');
            } catch (err) {
                await showError('Error al eliminar', err.message);
            }
        });
    });
}

async function loadData() {
    try {
        const [records, collabs] = await Promise.all([
            AsistenciaService.getAllAsistencias({ limit: 500 }),
            CollaboratorService.getCollaborators({ limit: 200 }),
        ]);
        allRecords = Array.isArray(records) ? records : [];
        allCollaborators = Array.isArray(collabs) ? collabs : [];

        updateStats();
        renderCollaboratorMatrix();
        renderAbsentPanel();
        renderPendingApprovals();
        renderTable();
    } catch (err) {
        console.error('❌ Error cargando asistencias admin:', err);
    }
}

export async function adminAsistenciasController() {
    selectedDayKey = null;

    const monthPicker = document.getElementById('matrixMonthPicker');
    const periodSelect = document.getElementById('matrixPeriodType');

    if (monthPicker) {
        monthPicker.value = `${periodState.year}-${String(periodState.monthIndex + 1).padStart(2, '0')}`;
        monthPicker.addEventListener('change', () => {
            const [y, m] = monthPicker.value.split('-').map(Number);
            if (y && m) {
                periodState.year = y;
                periodState.monthIndex = m - 1;
                renderCollaboratorMatrix();
            }
        });
    }

    if (periodSelect) {
        periodSelect.value = periodState.type;
        periodSelect.addEventListener('change', () => {
            periodState.type = periodSelect.value;
            renderCollaboratorMatrix();
        });
    }

    document.getElementById('btnExportCsv')?.addEventListener('click', exportMatrixCsv);
    document.getElementById('refreshBtn')?.addEventListener('click', async () => {
        AsistenciaService.invalidateCache();
        await loadData();
        showToast('Asistencias actualizadas');
    });

    ['filterStatus', 'filterSearch', 'filterDateFrom', 'filterDateTo'].forEach((id) => {
        document.getElementById(id)?.addEventListener('input', () => {
            renderCollaboratorMatrix();
            renderTable();
        });
        document.getElementById(id)?.addEventListener('change', () => {
            const fromVal = document.getElementById('filterDateFrom')?.value || '';
            const toVal = document.getElementById('filterDateTo')?.value || '';
            if (fromVal && fromVal === toVal) selectedDayKey = fromVal;
            renderCollaboratorMatrix();
            renderAbsentPanel();
            renderTable();
        });
    });

    await loadData();
}
