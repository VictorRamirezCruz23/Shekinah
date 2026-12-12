/* ========================================================
   FILE: asistenciaController.js
   Controlador de Asistencia del Colaborador (LFT México)
   - Entrada y Salida con GPS + Biometría (WebAuthn)
   - Calendario Quincenal interactivo (1–15 / 16–fin de mes)
   - Conciliación de asistencias sin cierre
   - Justificación de inasistencias
   ======================================================== */

import {
    AsistenciaService,
    ASISTENCIA_STATUS,
    JUSTIFICATION_TYPES_LFT,
} from '../../../services/asistenciaService.js';
import { BiometricService } from '../../../services/biometricService.js';
import { renderQuincenaCalendar } from '../../../components/QuincenaCalendar.js';

let currentUser = null;
let myRecords = [];
let quincenaState = AsistenciaService.getCurrentQuincenaInfo();

function getSessionUser() {
    try {
        const raw = localStorage.getItem('shekinahSession');
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

function formatTime(isoStr) {
    if (!isoStr) return '--:--';
    return new Date(isoStr).toLocaleTimeString('es-MX', {
        hour: '2-digit',
        minute: '2-digit',
    });
}

function showAlert(icon, title, text) {
    if (window.Swal) {
        return window.Swal.fire({
            icon,
            title,
            text,
            background: '#071526',
            color: '#F8FAFC',
            confirmButtonColor: '#38BDF8',
        });
    }
    alert(`${title}: ${text}`);
    return Promise.resolve();
}

function updateTodayCard(statusInfo) {
    const todayEl = document.getElementById('todayDateLabel');
    if (todayEl) {
        todayEl.textContent = new Date().toLocaleDateString('es-MX', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
        });
    }

    const badge = document.getElementById('asistenciaStatusBadge');
    const entryEl = document.getElementById('asistenciaEntryTime');
    const exitEl = document.getElementById('asistenciaExitTime');
    const durEl = document.getElementById('asistenciaDuration');
    const locBox = document.getElementById('asistenciaLocationInfo');
    const locText = document.getElementById('asistenciaLocationText');
    const bioText = document.getElementById('asistenciaBiometricText');
    const btnEntry = document.getElementById('asistenciaBtnEntry');
    const btnExit = document.getElementById('asistenciaBtnExit');

    const a = statusInfo?.asistencia;

    if (!a) {
        if (badge) {
            badge.className = 'asistencia-status-badge status-none';
            badge.innerHTML = '<span class="material-symbols-outlined">schedule</span> Sin registro hoy';
        }
        if (entryEl) entryEl.textContent = '--:--';
        if (exitEl) exitEl.textContent = '--:--';
        if (durEl) durEl.textContent = '--';
        if (locBox) locBox.style.display = 'none';
        if (btnEntry) btnEntry.style.display = 'inline-flex';
        if (btnExit) btnExit.style.display = 'none';
        return;
    }

    if (entryEl) entryEl.textContent = formatTime(a.entryTime);
    if (exitEl) exitEl.textContent = formatTime(a.exitTime);
    if (durEl) {
        const extra = a.lftSummary?.horasExtra > 0 ? ` (+${a.lftSummary.horasExtra}h extra)` : '';
        durEl.textContent = a.duration ? `${a.duration}${extra}` : a.isOpen ? 'En curso...' : '--';
    }

    if (locBox) {
        locBox.style.display = 'flex';
        if (locText) {
            const addr = a.location?.address || (a.location?.latitude ? `${a.location.latitude.toFixed(4)}, ${a.location.longitude.toFixed(4)}` : 'Sin ubicación');
            locText.textContent = `Entrada GPS: ${addr}`;
        }
        if (bioText) {
            bioText.textContent = a.biometric?.entryVerified
                ? `Identidad verificada (${a.biometric.entryMethod === 'webauthn-platform' ? 'Biometría del dispositivo' : 'Dispositivo confirmado'})`
                : 'Registro estándar';
        }
    }

    if (a.status === ASISTENCIA_STATUS.ABIERTA) {
        if (badge) {
            badge.className = 'asistencia-status-badge status-open';
            badge.innerHTML = '<span class="material-symbols-outlined">play_circle</span> Jornada en curso';
        }
        if (btnEntry) btnEntry.style.display = 'none';
        if (btnExit) btnExit.style.display = 'inline-flex';
    } else if (a.status === ASISTENCIA_STATUS.JUSTIFICACION_PENDIENTE || a.status === ASISTENCIA_STATUS.JUSTIFICADA) {
        if (badge) {
            badge.className = 'asistencia-status-badge status-info';
            badge.innerHTML = `<span class="material-symbols-outlined">assignment_turned_in</span> ${a.status === ASISTENCIA_STATUS.JUSTIFICADA ? 'Justificada' : 'Justificación pendiente'}`;
        }
        if (btnEntry) btnEntry.style.display = 'none';
        if (btnExit) btnExit.style.display = 'none';
    } else {
        if (badge) {
            badge.className = 'asistencia-status-badge status-closed';
            badge.innerHTML = '<span class="material-symbols-outlined">check_circle</span> Jornada terminada';
        }
        if (btnEntry) btnEntry.style.display = 'none';
        if (btnExit) btnExit.style.display = 'none';
    }
}

function renderUnclosedBanner(unclosedList) {
    const banner = document.getElementById('unclosedAlertBanner');
    const listEl = document.getElementById('unclosedList');
    if (!banner || !listEl) return;

    if (!unclosedList.length) {
        banner.style.display = 'none';
        listEl.innerHTML = '';
        return;
    }

    banner.style.display = 'block';
    listEl.innerHTML = unclosedList
        .map(
            (item) => `
            <div class="unclosed-item">
                <div>
                    <strong>${item.dateKey}</strong>
                    <span>Entrada: ${formatTime(item.entryTime)} · Sin hora de salida</span>
                </div>
                <button type="button" class="asist-gold-btn btn-conciliate" data-id="${item.id}" data-date="${item.dateKey}">
                    <span class="material-symbols-outlined">handshake</span>
                    Conciliar
                </button>
            </div>
        `
        )
        .join('');

    listEl.querySelectorAll('.btn-conciliate').forEach((btn) => {
        btn.addEventListener('click', () => openConciliationModal(btn.dataset.id, btn.dataset.date));
    });
}

async function openConciliationModal(asistenciaId, dateKey) {
    if (!window.Swal) return;

    const result = await window.Swal.fire({
        title: `Conciliar asistencia (${dateKey})`,
        background: '#071526',
        color: '#F8FAFC',
        html: `
            <div style="text-align:left;display:flex;flex-direction:column;gap:12px;">
                <p style="font-size:0.86rem;color:#94A3B8;margin:0;">Indica tu hora real de salida y el motivo por el cual no se registró el cierre.</p>
                <label style="font-size:0.82rem;color:#BAE6FD;">Hora real de salida</label>
                <input id="swalExitTime" type="time" value="18:00" style="padding:10px;border-radius:10px;border:1px solid rgba(56,189,248,0.3);background:#040B14;color:#F8FAFC;">
                <label style="font-size:0.82rem;color:#BAE6FD;">Motivo de la conciliación</label>
                <textarea id="swalConcilReason" rows="3" placeholder="Ej. Salida directa de operación en aduana AICM sin señal..." style="padding:10px;border-radius:10px;border:1px solid rgba(56,189,248,0.3);background:#040B14;color:#F8FAFC;"></textarea>
            </div>
        `,
        showCancelButton: true,
        confirmButtonText: 'Enviar a revisión',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: '#D4AF37',
        preConfirm: () => {
            const proposedExitTime = document.getElementById('swalExitTime').value;
            const reason = document.getElementById('swalConcilReason').value.trim();
            if (!proposedExitTime || !reason) {
                window.Swal.showValidationMessage('Completa la hora de salida y el motivo.');
                return false;
            }
            return { proposedExitTime, reason };
        },
    });

    if (result.isConfirmed && result.value) {
        try {
            await AsistenciaService.requestConciliation(asistenciaId, result.value);
            await showAlert('success', 'Conciliación enviada', 'Tu solicitud quedó registrada y está pendiente de aprobación por Administración.');
            await refreshAll();
        } catch (err) {
            await showAlert('error', 'No se pudo conciliar', err.message);
        }
    }
}

async function openJustificationModal(defaultDateKey = '') {
    if (!window.Swal || !currentUser) return;

    const todayKey = new Date().toISOString().slice(0, 10);
    const optionsHtml = JUSTIFICATION_TYPES_LFT.map(
        (t) => `<option value="${t.value}">${t.label}</option>`
    ).join('');

    const result = await window.Swal.fire({
        title: 'Justificar Inasistencia',
        background: '#071526',
        color: '#F8FAFC',
        html: `
            <div style="text-align:left;display:flex;flex-direction:column;gap:10px;">
                <label style="font-size:0.82rem;color:#BAE6FD;">Fecha de la inasistencia</label>
                <input id="swalJustDate" type="date" value="${defaultDateKey || todayKey}" style="padding:10px;border-radius:10px;border:1px solid rgba(56,189,248,0.3);background:#040B14;color:#F8FAFC;">
                <label style="font-size:0.82rem;color:#BAE6FD;">Tipo de justificante</label>
                <select id="swalJustType" style="padding:10px;border-radius:10px;border:1px solid rgba(56,189,248,0.3);background:#040B14;color:#F8FAFC;">
                    ${optionsHtml}
                </select>
                <label style="font-size:0.82rem;color:#BAE6FD;">Folio o referencia (opcional, ej. folio IMSS)</label>
                <input id="swalJustFolio" type="text" placeholder="Ej. IMSS-2026-00412" style="padding:10px;border-radius:10px;border:1px solid rgba(56,189,248,0.3);background:#040B14;color:#F8FAFC;">
                <label style="font-size:0.82rem;color:#BAE6FD;">Motivo / Explicación</label>
                <textarea id="swalJustReason" rows="3" placeholder="Describe brevemente el motivo de tu ausencia..." style="padding:10px;border-radius:10px;border:1px solid rgba(56,189,248,0.3);background:#040B14;color:#F8FAFC;"></textarea>
            </div>
        `,
        showCancelButton: true,
        confirmButtonText: 'Enviar justificante',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: '#38BDF8',
        preConfirm: () => {
            const dateKey = document.getElementById('swalJustDate').value;
            const type = document.getElementById('swalJustType').value;
            const folio = document.getElementById('swalJustFolio').value;
            const reason = document.getElementById('swalJustReason').value.trim();
            if (!dateKey || !reason) {
                window.Swal.showValidationMessage('Selecciona la fecha y escribe el motivo.');
                return false;
            }
            return { dateKey, type, folio, reason };
        },
    });

    if (result.isConfirmed && result.value) {
        try {
            await AsistenciaService.requestJustification(currentUser, result.value);
            await showAlert('success', 'Justificación enviada', 'Tu solicitud fue registrada y aparecerá en tu calendario quincenal.');
            await refreshAll();
        } catch (err) {
            await showAlert('error', 'Error al justificar', err.message);
        }
    }
}

function handleDayClick({ dateKey, record }) {
    const todayKey = new Date().toISOString().slice(0, 10);

    if (!record) {
        if (dateKey <= todayKey) {
            openJustificationModal(dateKey);
        }
        return;
    }

    if (record.status === ASISTENCIA_STATUS.ABIERTA && dateKey < todayKey) {
        openConciliationModal(record.id, dateKey);
        return;
    }

    const lines = [
        `<strong>Fecha:</strong> ${dateKey}`,
        `<strong>Estado:</strong> ${record.status.replace(/_/g, ' ')}`,
    ];
    if (record.entryTime) lines.push(`<strong>Entrada:</strong> ${formatTime(record.entryTime)}`);
    if (record.exitTime) lines.push(`<strong>Salida:</strong> ${formatTime(record.exitTime)}`);
    if (record.duration) lines.push(`<strong>Duración:</strong> ${record.duration}`);
    if (record.lftSummary?.horasExtra > 0) lines.push(`<strong>Horas extra:</strong> ${record.lftSummary.horasExtra}h`);
    if (record.location?.address) lines.push(`<strong>GPS Entrada:</strong> ${record.location.address}`);
    if (record.exitLocation?.address) lines.push(`<strong>GPS Salida:</strong> ${record.exitLocation.address}`);
    if (record.conciliation?.reason) lines.push(`<strong>Conciliación:</strong> ${record.conciliation.reason} (${record.conciliation.status})`);
    if (record.justification?.reason) lines.push(`<strong>Justificante:</strong> ${record.justification.typeLabel || record.justification.type} — ${record.justification.reason}`);

    if (window.Swal) {
        window.Swal.fire({
            title: `Detalle del ${dateKey}`,
            html: `<div style="text-align:left;font-size:0.88rem;line-height:1.65;color:#CBD5E1;">${lines.join('<br>')}</div>`,
            background: '#071526',
            color: '#F8FAFC',
            confirmButtonColor: '#38BDF8',
        });
    }
}

function drawCalendar() {
    const container = document.getElementById('collaboratorQuincenaCalendar');
    if (!container) return;

    renderQuincenaCalendar(container, {
        ...quincenaState,
        records: myRecords,
        onRangeChange: (next) => {
            quincenaState = next;
            drawCalendar();
        },
        onDayClick: handleDayClick,
    });
}

async function refreshAll() {
    if (!currentUser?.id) return;

    // Una sola consulta a Firestore en lugar de 3 redundantes
    const records = await AsistenciaService.getAsistenciasByCollaborator(currentUser.id, { limit: 120 });

    const now = new Date();
    const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    const todayAsistencia =
        records.find((a) => (a.dateKey || (a.entryTime || a.createdAt || '').slice(0, 10)) === todayKey) || null;

    const statusInfo = todayAsistencia
        ? {
              hasAsistencia: true,
              status: todayAsistencia.status,
              canOpen: false,
              canClose: todayAsistencia.status === ASISTENCIA_STATUS.ABIERTA,
              asistencia: todayAsistencia,
          }
        : {
              hasAsistencia: false,
              status: 'none',
              canOpen: true,
              canClose: false,
              asistencia: null,
          };

    const unclosed = records.filter((a) => {
        const key = a.dateKey || (a.entryTime || a.createdAt || '').slice(0, 10);
        return a.status === ASISTENCIA_STATUS.ABIERTA && key < todayKey;
    });

    myRecords = records;
    updateTodayCard(statusInfo);
    renderUnclosedBanner(unclosed);
    drawCalendar();
}

function updateConsentAndBiometricUI() {
    const consentBanner = document.getElementById('lftConsentBanner');
    const bioLabel = document.getElementById('biometricBtnLabel');

    const hasConsent = BiometricService.hasLftConsent(currentUser?.id);
    if (consentBanner) {
        consentBanner.style.display = hasConsent ? 'none' : 'flex';
    }

    if (bioLabel) {
        bioLabel.textContent = BiometricService.hasRegisteredBiometric(currentUser?.id)
            ? 'Biometría Activa'
            : 'Configurar Biometría';
    }
}

export async function asistenciaController() {
    currentUser = getSessionUser();
    if (!currentUser) return;

    const subtitle = document.getElementById('asistenciaUserSubtitle');
    if (subtitle && (currentUser.fullName || currentUser.firstName)) {
        subtitle.textContent = `Bienvenido, ${currentUser.fullName || currentUser.firstName}`;
    }

    updateConsentAndBiometricUI();

    document.getElementById('btnAcceptLftConsent')?.addEventListener('click', () => {
        BiometricService.saveLftConsent(currentUser.id);
        updateConsentAndBiometricUI();
        showAlert('success', 'Consentimiento registrado', 'Ya puedes registrar tus asistencias con geolocalización y verificación biométrica.');
    });

    document.getElementById('btnRegisterBiometric')?.addEventListener('click', async () => {
        try {
            await BiometricService.registerDeviceBiometric(currentUser);
            updateConsentAndBiometricUI();
            await showAlert('success', 'Biometría configurada', 'Tu dispositivo quedó vinculado con WebAuthn (Huella / FaceID / Windows Hello).');
        } catch (err) {
            await showAlert('info', 'Biometría del dispositivo', err.message);
        }
    });

    document.getElementById('btnJustificarFalta')?.addEventListener('click', () => openJustificationModal());

    document.getElementById('asistenciaBtnEntry')?.addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        btn.disabled = true;
        try {
            await AsistenciaService.openAsistencia(currentUser, { requireLocation: true });
            await showAlert('success', 'Asistencia registrada', 'Se registró tu entrada con geolocalización y verificación biométrica.');
            await refreshAll();
        } catch (err) {
            await showAlert('error', 'No se pudo registrar entrada', err.message);
        } finally {
            btn.disabled = false;
        }
    });

    document.getElementById('asistenciaBtnExit')?.addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        btn.disabled = true;
        try {
            const closed = await AsistenciaService.closeAsistencia(currentUser.id, currentUser, { requireLocation: true });
            const extraText =
                closed.lftSummary?.horasExtra > 0
                    ? ` (incluye ${closed.lftSummary.horasExtra}h de tiempo extra).`
                    : '.';
            await showAlert('success', 'Jornada terminada', `Duración registrada: ${closed.duration || '--'}${extraText}`);
            await refreshAll();
        } catch (err) {
            await showAlert('error', 'No se pudo terminar asistencia', err.message);
        } finally {
            btn.disabled = false;
        }
    });

    await refreshAll();
}
