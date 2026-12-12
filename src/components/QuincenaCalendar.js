/* ========================================================
   QUINCENA CALENDAR — Componente de Calendario Quincenal Bonito
   1ª Quincena (1–15) y 2ª Quincena (16–fin de mes)
   Alineado con LFT México (descanso dominical Art. 69, horas extra Art. 66)
   ======================================================== */

import { ASISTENCIA_STATUS, AsistenciaService } from '../services/asistenciaService.js';

const WEEKDAYS_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

function formatDateKey(year, monthIndex, day) {
    return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function getTimeLabel(isoStr) {
    if (!isoStr) return '--:--';
    return new Date(isoStr).toLocaleTimeString('es-MX', {
        hour: '2-digit',
        minute: '2-digit',
    });
}

function getStatusMeta(record, dateObj, todayKey, dateKey) {
    const isFuture = dateKey > todayKey;
    const isSunday = dateObj.getDay() === 0;

    if (!record) {
        if (isFuture) return { code: 'future', label: 'Próximo', badgeClass: 'q-badge-future' };
        if (isSunday) return { code: 'rest', label: 'Descanso', badgeClass: 'q-badge-rest' };
        if (dateKey === todayKey) return { code: 'today', label: 'Pendiente hoy', badgeClass: 'q-badge-today' };
        return { code: 'absent', label: 'Inasistencia', badgeClass: 'q-badge-absent' };
    }

    switch (record.status) {
        case ASISTENCIA_STATUS.ABIERTA:
            return dateKey < todayKey
                ? { code: 'unclosed', label: 'Sin cerrar', badgeClass: 'q-badge-warning' }
                : { code: 'open', label: 'En jornada', badgeClass: 'q-badge-open' };
        case ASISTENCIA_STATUS.CERRADA:
            return { code: 'closed', label: 'Asistencia', badgeClass: 'q-badge-ok' };
        case ASISTENCIA_STATUS.PENDIENTE_CONCILIACION:
            return { code: 'concil-pending', label: 'Conciliación pend.', badgeClass: 'q-badge-warning' };
        case ASISTENCIA_STATUS.CONCILIADA:
            return { code: 'concil-ok', label: 'Conciliada', badgeClass: 'q-badge-ok' };
        case ASISTENCIA_STATUS.JUSTIFICACION_PENDIENTE:
            return { code: 'just-pending', label: 'Justif. pendiente', badgeClass: 'q-badge-info' };
        case ASISTENCIA_STATUS.JUSTIFICADA:
            return { code: 'just-ok', label: 'Justificada', badgeClass: 'q-badge-info' };
        case ASISTENCIA_STATUS.RECHAZADA:
            return { code: 'rejected', label: 'Rechazada', badgeClass: 'q-badge-absent' };
        default:
            return { code: 'closed', label: record.status, badgeClass: 'q-badge-ok' };
    }
}

/**
 * Renderiza el calendario quincenal dentro de `container`
 * @param {HTMLElement} container
 * @param {Object} opts
 *  - year, monthIndex, quincena (1 o 2)
 *  - records: Array<Asistencia>
 *  - onDayClick?: (payload) => void
 *  - onRangeChange?: ({ year, monthIndex, quincena }) => void
 *  - isAdminView?: boolean
 */
export function renderQuincenaCalendar(container, opts) {
    if (!container) return;

    const { year, monthIndex, quincena, records = [], onDayClick, onRangeChange, isAdminView = false } = opts;
    const range = AsistenciaService.getQuincenaRange(year, monthIndex, quincena);

    const now = new Date();
    const todayKey = formatDateKey(now.getFullYear(), now.getMonth(), now.getDate());

    // Indexar registros por fecha (en vista admin puede haber varios por día)
    const byDate = new Map();
    records.forEach((rec) => {
        const key = rec.dateKey || (rec.entryTime || rec.createdAt || '').slice(0, 10);
        if (!key) return;
        if (!byDate.has(key)) byDate.set(key, []);
        byDate.get(key).push(rec);
    });

    // Resumen de la quincena
    let daysWorked = 0;
    let totalHours = 0;
    let totalExtra = 0;
    let pendingActions = 0;
    let justifiedCount = 0;

    const cellsHtml = [];
    for (let day = range.startDay; day <= range.endDay; day++) {
        const dateObj = new Date(year, monthIndex, day);
        const dateKey = formatDateKey(year, monthIndex, day);
        const weekday = WEEKDAYS_SHORT[dateObj.getDay()];
        const dayRecords = byDate.get(dateKey) || [];
        const primary = dayRecords[0] || null;
        const isToday = dateKey === todayKey;

        if (isAdminView) {
            const count = dayRecords.length;
            const pendingCount = dayRecords.filter(
                (r) =>
                    r.status === ASISTENCIA_STATUS.PENDIENTE_CONCILIACION ||
                    r.status === ASISTENCIA_STATUS.JUSTIFICACION_PENDIENTE ||
                    (r.status === ASISTENCIA_STATUS.ABIERTA && dateKey < todayKey)
            ).length;
            pendingActions += pendingCount;
            daysWorked += count;

            cellsHtml.push(`
                <button type="button" class="q-day-card ${isToday ? 'q-day-today' : ''} ${pendingCount > 0 ? 'q-day-alert' : ''}" data-date="${dateKey}">
                    <div class="q-day-top">
                        <span class="q-weekday">${weekday}</span>
                        <span class="q-day-num">${String(day).padStart(2, '0')}</span>
                    </div>
                    <div class="q-day-body">
                        <span class="q-badge ${count > 0 ? 'q-badge-ok' : dateObj.getDay() === 0 ? 'q-badge-rest' : 'q-badge-future'}">
                            ${count > 0 ? `${count} reg.` : dateObj.getDay() === 0 ? 'Descanso' : 'Sin reg.'}
                        </span>
                        ${pendingCount > 0 ? `<span class="q-mini-alert">${pendingCount} por revisar</span>` : ''}
                    </div>
                </button>
            `);
        } else {
            const meta = getStatusMeta(primary, dateObj, todayKey, dateKey);

            if (primary) {
                if (primary.status === ASISTENCIA_STATUS.CERRADA || primary.status === ASISTENCIA_STATUS.CONCILIADA) {
                    daysWorked++;
                    totalHours += primary.lftSummary?.horasTrabajadas || 0;
                    totalExtra += primary.lftSummary?.horasExtra || 0;
                }
                if (primary.status === ASISTENCIA_STATUS.JUSTIFICADA) justifiedCount++;
                if (
                    meta.code === 'unclosed' ||
                    meta.code === 'concil-pending' ||
                    meta.code === 'just-pending'
                ) {
                    pendingActions++;
                }
            }

            const hasGps = Boolean(primary?.location?.latitude);
            const hasBio = Boolean(primary?.biometric?.entryVerified);
            const hrsText = primary?.lftSummary?.horasTrabajadas
                ? `${primary.lftSummary.horasTrabajadas.toFixed(1)}h`
                : primary?.entryTime
                  ? `${getTimeLabel(primary.entryTime)}`
                  : '';

            cellsHtml.push(`
                <button type="button" class="q-day-card q-state-${meta.code} ${isToday ? 'q-day-today' : ''}" data-date="${dateKey}">
                    <div class="q-day-top">
                        <span class="q-weekday">${weekday}</span>
                        <span class="q-day-num">${String(day).padStart(2, '0')}</span>
                    </div>
                    <div class="q-day-body">
                        <span class="q-badge ${meta.badgeClass}">${meta.label}</span>
                        ${hrsText ? `<span class="q-hours">${hrsText}</span>` : ''}
                    </div>
                    <div class="q-day-icons">
                        ${hasGps ? '<span class="material-symbols-outlined q-tiny-icon" title="Geolocalización verificada">location_on</span>' : ''}
                        ${hasBio ? '<span class="material-symbols-outlined q-tiny-icon q-tiny-gold" title="Biometría verificada">fingerprint</span>' : ''}
                    </div>
                </button>
            `);
        }
    }

    const monthInputVal = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;

    container.innerHTML = `
        <div class="quincena-shell">
            <div class="quincena-toolbar">
                <div class="quincena-title-block">
                    <span class="quincena-eyebrow">Calendario Quincenal</span>
                    <h3 class="quincena-heading">${range.label}</h3>
                </div>
                <div class="quincena-controls">
                    <input type="month" class="q-month-picker" value="${monthInputVal}" aria-label="Seleccionar mes">
                    <div class="q-toggle-group" role="group" aria-label="Seleccionar quincena">
                        <button type="button" class="q-toggle-btn ${quincena === 1 ? 'active' : ''}" data-q="1">1ª (1–15)</button>
                        <button type="button" class="q-toggle-btn ${quincena === 2 ? 'active' : ''}" data-q="2">2ª (16–Fin)</button>
                    </div>
                </div>
            </div>

            ${
                !isAdminView
                    ? `
            <div class="quincena-kpis">
                <div class="q-kpi"><span>Días laborados</span><strong>${daysWorked}</strong></div>
                <div class="q-kpi"><span>Horas quincena</span><strong>${totalHours.toFixed(1)}h</strong></div>
                <div class="q-kpi"><span>Horas extra</span><strong class="q-gold">${totalExtra.toFixed(1)}h</strong></div>
                <div class="q-kpi"><span>Justificadas</span><strong>${justifiedCount}</strong></div>
                <div class="q-kpi"><span>Pendientes</span><strong class="${pendingActions > 0 ? 'q-warn' : ''}">${pendingActions}</strong></div>
            </div>`
                    : ''
            }

            <div class="quincena-grid">
                ${cellsHtml.join('')}
            </div>

            <div class="quincena-legend">
                <span><i class="dot-ok"></i> Completa / Conciliada</span>
                <span><i class="dot-open"></i> En jornada</span>
                <span><i class="dot-warn"></i> Sin cerrar / Conciliación</span>
                <span><i class="dot-info"></i> Justificada</span>
                <span><i class="dot-absent"></i> Inasistencia</span>
                <span><i class="dot-rest"></i> Descanso</span>
            </div>
        </div>
    `;

    // Bind controles de mes y quincena
    const monthPicker = container.querySelector('.q-month-picker');
    if (monthPicker && onRangeChange) {
        monthPicker.addEventListener('change', () => {
            const [y, m] = monthPicker.value.split('-').map(Number);
            if (y && m) onRangeChange({ year: y, monthIndex: m - 1, quincena });
        });
    }

    container.querySelectorAll('.q-toggle-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            const q = Number(btn.dataset.q);
            if (q && onRangeChange) onRangeChange({ year, monthIndex, quincena: q });
        });
    });

    // Bind click en cada día
    if (onDayClick) {
        container.querySelectorAll('.q-day-card').forEach((card) => {
            card.addEventListener('click', () => {
                const dateKey = card.dataset.date;
                const dayRecords = byDate.get(dateKey) || [];
                onDayClick({ dateKey, record: dayRecords[0] || null, records: dayRecords });
            });
        });
    }
}
