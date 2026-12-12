/* ========================================
   ASISTENCIA SERVICE — Lógica de Negocio LFT México
   - Entrada y Salida con Geolocalización + Biometría (WebAuthn)
   - Calendario por Quincena (1–15 / 16–fin de mes)
   - Conciliación de asistencias sin cierre
   - Justificación de inasistencias (Art. 42, 132 LFT)
   ======================================== */

import { Asistencia, ASISTENCIA_STATUS, JUSTIFICATION_TYPES_LFT, calculateLftWorkday } from '../classes/asistenciaModel.js';
import { AsistenciaRepository } from '../repositories/asistenciaRepository.js';
import { BiometricService } from './biometricService.js';

export { ASISTENCIA_STATUS, JUSTIFICATION_TYPES_LFT, calculateLftWorkday };

function formatLocalDateKey(dateInput) {
    const d = new Date(dateInput);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function isSameDay(date1, date2) {
    return formatLocalDateKey(date1) === formatLocalDateKey(date2);
}

const _asistCache = new Map();
const ASIST_CACHE_TTL_MS = 30000;

function getCachedAsist(key) {
    const entry = _asistCache.get(key);
    if (!entry) return null;
    if (Date.now() - entry.ts > ASIST_CACHE_TTL_MS) {
        _asistCache.delete(key);
        return null;
    }
    return entry.data;
}

function setCachedAsist(key, data) {
    _asistCache.set(key, { data, ts: Date.now() });
}

function clearAsistCache() {
    _asistCache.clear();
}

export const AsistenciaService = {
    // ========== QUINCENAS ==========

    /**
     * Retorna el rango de fechas de una quincena (quincena: 1 => días 1-15, 2 => días 16-fin de mes)
     */
    getQuincenaRange(year, monthIndex, quincena) {
        const startDay = quincena === 1 ? 1 : 16;
        const lastDayOfMonth = new Date(year, monthIndex + 1, 0).getDate();
        const endDay = quincena === 1 ? 15 : lastDayOfMonth;

        const startDate = new Date(year, monthIndex, startDay, 0, 0, 0, 0);
        const endDate = new Date(year, monthIndex, endDay, 23, 59, 59, 999);

        return {
            year,
            monthIndex,
            quincena,
            startDay,
            endDay,
            startDate,
            endDate,
            label: `${quincena === 1 ? '1ª' : '2ª'} Quincena · ${startDay} al ${endDay} de ${startDate.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' })}`,
        };
    },

    getCurrentQuincenaInfo() {
        const now = new Date();
        return {
            year: now.getFullYear(),
            monthIndex: now.getMonth(),
            quincena: now.getDate() <= 15 ? 1 : 2,
        };
    },

    // ========== GEOLOCALIZACIÓN ==========

    async getCurrentLocation() {
        return new Promise((resolve, reject) => {
            if (!navigator.geolocation) {
                reject(new Error('Tu navegador no soporta geolocalización.'));
                return;
            }

            navigator.geolocation.getCurrentPosition(
                (position) => {
                    resolve({
                        latitude: position.coords.latitude,
                        longitude: position.coords.longitude,
                        accuracy: Math.round(position.coords.accuracy || 0),
                        timestamp: position.timestamp,
                    });
                },
                (error) => {
                    let msg = 'No se pudo obtener tu ubicación.';
                    if (error.code === error.PERMISSION_DENIED) {
                        msg = 'Permiso de ubicación denegado. Actívalo en tu navegador para registrar tu asistencia.';
                    } else if (error.code === error.POSITION_UNAVAILABLE) {
                        msg = 'Ubicación no disponible. Verifica que tu GPS esté activo.';
                    } else if (error.code === error.TIMEOUT) {
                        msg = 'Tiempo de espera agotado al obtener ubicación. Intenta nuevamente.';
                    }
                    reject(new Error(msg));
                },
                { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
            );
        });
    },

    async getAddressFromCoords(latitude, longitude) {
        try {
            const response = await fetch(
                `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json&accept-language=es`
            );
            if (!response.ok) throw new Error('Geocodificación no disponible');
            const data = await response.json();
            return data?.display_name || `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
        } catch {
            return `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
        }
    },

    async captureLocationSafe(required = true) {
        try {
            const coords = await this.getCurrentLocation();
            const address = await this.getAddressFromCoords(coords.latitude, coords.longitude);
            return { ...coords, address };
        } catch (err) {
            if (required) throw err;
            return { latitude: null, longitude: null, accuracy: null, address: 'Ubicación no capturada' };
        }
    },

    // ========== TOMAR ASISTENCIA (ENTRADA) ==========

    async openAsistencia(collaboratorData, options = {}) {
        if (!collaboratorData || !collaboratorData.id) {
            throw new Error('Datos del colaborador son requeridos.');
        }

        if (!BiometricService.hasLftConsent(collaboratorData.id)) {
            throw new Error('Debes aceptar primero el aviso de consentimiento para geolocalización y biometría.');
        }

        // Verificar si ya existe registro de hoy
        const allMine = await this.getAsistenciasByCollaborator(collaboratorData.id, { limit: 60 });
        const todayKey = formatLocalDateKey(new Date());
        const existingToday = allMine.find((a) => (a.dateKey || formatLocalDateKey(a.entryTime || a.createdAt)) === todayKey);

        if (existingToday && existingToday.status !== ASISTENCIA_STATUS.RECHAZADA) {
            throw new Error('Ya cuentas con un registro de asistencia o justificación para el día de hoy.');
        }

        // Verificar biometría + geolocalización
        const biometricData = await BiometricService.verifyIdentity(collaboratorData);
        const locationData = await this.captureLocationSafe(options.requireLocation !== false);

        const asistencia = new Asistencia({
            collaboratorId: collaboratorData.id,
            collaboratorName:
                collaboratorData.fullName ||
                `${collaboratorData.firstName || ''} ${collaboratorData.lastName || ''}`.trim() ||
                collaboratorData.email,
            collaboratorEmail: collaboratorData.email || '',
            notes: options.notes || '',
        });

        asistencia.open(locationData, biometricData);
        const saved = await AsistenciaRepository.save(asistencia.toJSON());
        clearAsistCache();
        return new Asistencia(saved);
    },

    // ========== TERMINAR ASISTENCIA (SALIDA) ==========

    async closeAsistencia(collaboratorId, collaboratorData = null, options = {}) {
        const allMine = await this.getAsistenciasByCollaborator(collaboratorId, { limit: 60 });
        const todayKey = formatLocalDateKey(new Date());

        const activeToday = allMine.find(
            (a) =>
                a.status === ASISTENCIA_STATUS.ABIERTA &&
                (a.dateKey || formatLocalDateKey(a.entryTime || a.createdAt)) === todayKey
        );

        if (!activeToday) {
            throw new Error('No tienes una asistencia abierta del día de hoy para terminar.');
        }

        const biometricData = await BiometricService.verifyIdentity(
            collaboratorData || { id: collaboratorId, email: activeToday.collaboratorEmail }
        );
        const exitLocation = await this.captureLocationSafe(options.requireLocation !== false);

        activeToday.close(exitLocation, biometricData);

        await AsistenciaRepository.update(activeToday.id, {
            exitTime: activeToday.exitTime,
            exitLocation: activeToday.exitLocation,
            biometric: activeToday.biometric,
            status: activeToday.status,
            lftSummary: activeToday.lftSummary,
            updatedAt: activeToday.updatedAt,
        });
        clearAsistCache();

        return activeToday;
    },

    // ========== CONCILIACIÓN DE ASISTENCIAS NO CERRADAS ==========

    /**
     * Obtiene asistencias de días anteriores que quedaron ABIERTAS sin cierre
     */
    async getUnclosedPreviousAsistencias(collaboratorId) {
        const list = await this.getAsistenciasByCollaborator(collaboratorId, { limit: 90 });
        const todayKey = formatLocalDateKey(new Date());
        return list.filter((a) => {
            const key = a.dateKey || formatLocalDateKey(a.entryTime || a.createdAt);
            return a.status === ASISTENCIA_STATUS.ABIERTA && key < todayKey;
        });
    },

    async requestConciliation(asistenciaId, { proposedExitTime, reason }) {
        if (!asistenciaId || !proposedExitTime || !reason?.trim()) {
            throw new Error('Debes indicar la hora real de salida y el motivo de la conciliación.');
        }

        const existing = await this.getAsistenciaById(asistenciaId);
        if (!existing) throw new Error('Registro de asistencia no encontrado.');

        const datePrefix = existing.dateKey || formatLocalDateKey(existing.entryTime || existing.createdAt);
        const proposedIso = proposedExitTime.includes('T')
            ? proposedExitTime
            : new Date(`${datePrefix}T${proposedExitTime}:00`).toISOString();

        if (existing.entryTime && new Date(proposedIso) <= new Date(existing.entryTime)) {
            throw new Error('La hora de salida propuesta debe ser posterior a la hora de entrada.');
        }

        const now = new Date().toISOString();
        const conciliation = {
            requestedAt: now,
            proposedExitTime: proposedIso,
            reason: reason.trim(),
            status: 'pendiente',
            reviewedBy: null,
            reviewedAt: null,
            adminComment: '',
        };

        await AsistenciaRepository.update(asistenciaId, {
            status: ASISTENCIA_STATUS.PENDIENTE_CONCILIACION,
            conciliation,
            updatedAt: now,
        });
        clearAsistCache();

        return await this.getAsistenciaById(asistenciaId);
    },

    async resolveConciliation(asistenciaId, { approved, adminComment = '', reviewedBy = 'Administrador' }) {
        const existing = await this.getAsistenciaById(asistenciaId);
        if (!existing || !existing.conciliation) {
            throw new Error('No se encontró una solicitud de conciliación válida.');
        }

        const now = new Date().toISOString();
        const updatedConciliation = {
            ...existing.conciliation,
            status: approved ? 'aprobada' : 'rechazada',
            reviewedBy,
            reviewedAt: now,
            adminComment: adminComment.trim(),
        };

        const updatePayload = {
            conciliation: updatedConciliation,
            status: approved ? ASISTENCIA_STATUS.CONCILIADA : ASISTENCIA_STATUS.RECHAZADA,
            updatedAt: now,
        };

        if (approved) {
            updatePayload.exitTime = existing.conciliation.proposedExitTime;
            updatePayload.lftSummary = calculateLftWorkday(existing.entryTime, existing.conciliation.proposedExitTime);
        }

        await AsistenciaRepository.update(asistenciaId, updatePayload);
        clearAsistCache();
        return await this.getAsistenciaById(asistenciaId);
    },

    // ========== JUSTIFICACIÓN DE INASISTENCIAS ==========

    async requestJustification(collaboratorData, { dateKey, type, reason, folio = '' }) {
        if (!collaboratorData?.id || !dateKey || !type || !reason?.trim()) {
            throw new Error('Fecha, tipo de justificante y motivo son obligatorios.');
        }

        const allMine = await this.getAsistenciasByCollaborator(collaboratorData.id, { limit: 90 });
        const existingForDay = allMine.find(
            (a) => (a.dateKey || formatLocalDateKey(a.entryTime || a.createdAt)) === dateKey
        );

        const now = new Date().toISOString();
        const typeObj = JUSTIFICATION_TYPES_LFT.find((t) => t.value === type);
        const justification = {
            dateKey,
            type,
            typeLabel: typeObj ? typeObj.label : type,
            reason: reason.trim(),
            folio: folio.trim(),
            requestedAt: now,
            status: 'pendiente',
            reviewedBy: null,
            reviewedAt: null,
            adminComment: '',
        };

        if (existingForDay) {
            await AsistenciaRepository.update(existingForDay.id, {
                status: ASISTENCIA_STATUS.JUSTIFICACION_PENDIENTE,
                justification,
                updatedAt: now,
            });
            return await this.getAsistenciaById(existingForDay.id);
        }

        const newRecord = new Asistencia({
            collaboratorId: collaboratorData.id,
            collaboratorName:
                collaboratorData.fullName ||
                `${collaboratorData.firstName || ''} ${collaboratorData.lastName || ''}`.trim() ||
                collaboratorData.email,
            collaboratorEmail: collaboratorData.email || '',
            dateKey,
            status: ASISTENCIA_STATUS.JUSTIFICACION_PENDIENTE,
            justification,
            createdAt: new Date(`${dateKey}T09:00:00`).toISOString(),
            updatedAt: now,
        });

        const saved = await AsistenciaRepository.save(newRecord.toJSON());
        clearAsistCache();
        return new Asistencia(saved);
    },

    async resolveJustification(asistenciaId, { approved, adminComment = '', reviewedBy = 'Administrador' }) {
        const existing = await this.getAsistenciaById(asistenciaId);
        if (!existing || !existing.justification) {
            throw new Error('No se encontró una solicitud de justificación válida.');
        }

        const now = new Date().toISOString();
        const updatedJustification = {
            ...existing.justification,
            status: approved ? 'aprobada' : 'rechazada',
            reviewedBy,
            reviewedAt: now,
            adminComment: adminComment.trim(),
        };

        await AsistenciaRepository.update(asistenciaId, {
            justification: updatedJustification,
            status: approved ? ASISTENCIA_STATUS.JUSTIFICADA : ASISTENCIA_STATUS.RECHAZADA,
            updatedAt: now,
        });
        clearAsistCache();

        return await this.getAsistenciaById(asistenciaId);
    },

    // ========== CONSULTAS ==========

    async getActiveAsistencia(collaboratorId) {
        const list = await this.getAsistenciasByCollaborator(collaboratorId, { limit: 30 });
        const todayKey = formatLocalDateKey(new Date());
        return (
            list.find(
                (a) =>
                    a.status === ASISTENCIA_STATUS.ABIERTA &&
                    (a.dateKey || formatLocalDateKey(a.entryTime || a.createdAt)) === todayKey
            ) || null
        );
    },

    async getAsistenciaToday(collaboratorId) {
        const list = await this.getAsistenciasByCollaborator(collaboratorId, { limit: 30 });
        const todayKey = formatLocalDateKey(new Date());
        return list.find((a) => (a.dateKey || formatLocalDateKey(a.entryTime || a.createdAt)) === todayKey) || null;
    },

    async getAsistenciaById(asistenciaId) {
        const data = await AsistenciaRepository.getById(asistenciaId);
        return data ? new Asistencia(data) : null;
    },

    async getAsistenciasByCollaborator(collaboratorId, options = {}) {
        const cacheKey = `collab_${collaboratorId}_${JSON.stringify(options)}`;
        if (!options.forceRefresh) {
            const cached = getCachedAsist(cacheKey);
            if (cached) return cached;
        }
        const list = await AsistenciaRepository.getByCollaborator(collaboratorId, options);
        const mapped = list.map((item) => new Asistencia(item));
        setCachedAsist(cacheKey, mapped);
        return mapped;
    },

    async getAllAsistencias(options = {}) {
        const cacheKey = `all_${JSON.stringify(options)}`;
        if (!options.forceRefresh) {
            const cached = getCachedAsist(cacheKey);
            if (cached) return cached;
        }
        const list = await AsistenciaRepository.getAll(options);
        const mapped = list.map((item) => new Asistencia(item));
        setCachedAsist(cacheKey, mapped);
        return mapped;
    },

    invalidateCache() {
        clearAsistCache();
    },

    async getTodayAsistenciaStatus(collaboratorId) {
        const todayAsistencia = await this.getAsistenciaToday(collaboratorId);
        if (!todayAsistencia) {
            return {
                hasAsistencia: false,
                status: 'none',
                canOpen: true,
                canClose: false,
                asistencia: null,
            };
        }

        const isOpen = todayAsistencia.status === ASISTENCIA_STATUS.ABIERTA;
        return {
            hasAsistencia: true,
            status: todayAsistencia.status,
            canOpen: false,
            canClose: isOpen,
            asistencia: todayAsistencia,
        };
    },

    async deleteAsistencia(asistenciaId) {
        clearAsistCache();
        return await AsistenciaRepository.delete(asistenciaId);
    },
};
