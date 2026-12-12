/* ========================================
   ASISTENCIA MODEL — SHEKINAH Logistics
   Alineado con Ley Federal del Trabajo (LFT México: Arts. 58-69, 784, 804)
   Soporta: Entrada/Salida GPS, Biometría, Conciliación y Justificaciones
   ======================================== */

export const ASISTENCIA_STATUS = {
    ABIERTA: 'abierta',
    CERRADA: 'cerrada',
    PENDIENTE_CONCILIACION: 'pendiente_conciliacion',
    CONCILIADA: 'conciliada',
    JUSTIFICACION_PENDIENTE: 'justificacion_pendiente',
    JUSTIFICADA: 'justificada',
    RECHAZADA: 'rechazada',
};

export const JUSTIFICATION_TYPES_LFT = [
    { value: 'incapacidad_imss', label: 'Incapacidad médica IMSS' },
    { value: 'permiso_con_goce', label: 'Permiso con goce de sueldo' },
    { value: 'comision_aduana', label: 'Comisión laboral / Operación en aduana externa' },
    { value: 'permiso_sin_goce', label: 'Permiso sin goce de sueldo autorizado' },
    { value: 'fuerza_mayor', label: 'Causa de fuerza mayor / Caso fortuito' },
];

/**
 * Calcula clasificación de jornada y horas extra según Arts. 60, 61 y 66 LFT México
 */
export function calculateLftWorkday(entryTime, exitTime) {
    if (!entryTime || !exitTime) {
        return {
            jornadaTipo: 'diurna',
            maxHorasLegales: 8,
            horasTrabajadas: 0,
            horasExtra: 0,
        };
    }

    const start = new Date(entryTime);
    const end = new Date(exitTime);
    const diffHours = Math.max(0, (end - start) / (1000 * 60 * 60));

    const entryHour = start.getHours();
    let jornadaTipo = 'diurna';
    let maxHorasLegales = 8;

    // Art. 60-61 LFT: Diurna (6:00-20:00, máx 8h), Nocturna (20:00-6:00, máx 7h), Mixta (máx 7.5h)
    if (entryHour >= 20 || entryHour < 6) {
        jornadaTipo = 'nocturna';
        maxHorasLegales = 7;
    } else if (entryHour >= 14) {
        jornadaTipo = 'mixta';
        maxHorasLegales = 7.5;
    }

    const horasTrabajadas = Number(diffHours.toFixed(2));
    const horasExtra = Number(Math.max(0, horasTrabajadas - maxHorasLegales).toFixed(2));

    return {
        jornadaTipo,
        maxHorasLegales,
        horasTrabajadas,
        horasExtra,
    };
}

export class Asistencia {
    constructor(data = {}) {
        this.id = data.id || null;

        // Colaborador
        this.collaboratorId = data.collaboratorId || '';
        this.collaboratorName = data.collaboratorName || '';
        this.collaboratorEmail = data.collaboratorEmail || '';

        // Fecha clave YYYY-MM-DD para indexación en calendario quincenal
        const refDate = data.dateKey || (data.entryTime || data.createdAt || new Date().toISOString()).slice(0, 10);
        this.dateKey = refDate;

        // Ubicación de entrada (geolocalización LFT)
        this.location = data.location || {
            latitude: null,
            longitude: null,
            accuracy: null,
            address: null,
        };

        // Ubicación de salida (geolocalización al terminar asistencia)
        this.exitLocation = data.exitLocation || {
            latitude: null,
            longitude: null,
            accuracy: null,
            address: null,
        };

        // Verificación biométrica WebAuthn y consentimiento LFT
        this.biometric = data.biometric || {
            entryVerified: false,
            entryMethod: null,
            entryTimestamp: null,
            exitVerified: false,
            exitMethod: null,
            exitTimestamp: null,
            lftConsentAccepted: false,
        };

        // Horarios
        this.entryTime = data.entryTime || null;
        this.exitTime = data.exitTime || null;

        // Estado
        this.status = data.status || ASISTENCIA_STATUS.CERRADA;

        // Resumen LFT (horas trabajadas y extras)
        this.lftSummary = data.lftSummary || calculateLftWorkday(this.entryTime, this.exitTime);

        // Conciliación (cuando quedó abierta sin cierre)
        this.conciliation = data.conciliation || null;

        // Justificación de inasistencia
        this.justification = data.justification || null;

        // Metadata
        this.createdAt = data.createdAt || new Date().toISOString();
        this.updatedAt = data.updatedAt || null;
        this.notes = data.notes || '';
        this.deviceInfo = data.deviceInfo || {
            userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
            platform: typeof navigator !== 'undefined' ? navigator.platform : '',
        };
    }

    get isOpen() {
        return this.status === ASISTENCIA_STATUS.ABIERTA;
    }

    get isClosed() {
        return this.status === ASISTENCIA_STATUS.CERRADA || this.status === ASISTENCIA_STATUS.CONCILIADA;
    }

    get hasLocation() {
        return this.location && this.location.latitude !== null && this.location.longitude !== null;
    }

    get entryDateFormatted() {
        if (!this.entryTime) return 'No registrada';
        return new Date(this.entryTime).toLocaleString('es-MX', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    }

    get exitDateFormatted() {
        if (!this.exitTime) return 'No registrada';
        return new Date(this.exitTime).toLocaleString('es-MX', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    }

    get duration() {
        if (!this.entryTime || !this.exitTime) return null;
        const diffMs = Math.max(0, new Date(this.exitTime) - new Date(this.entryTime));
        const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
        const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
        return `${diffHours}h ${diffMinutes}m`;
    }

    open(locationData, biometricData = null) {
        const now = new Date();
        this.status = ASISTENCIA_STATUS.ABIERTA;
        this.entryTime = now.toISOString();
        this.dateKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

        if (locationData) {
            this.location = {
                latitude: locationData.latitude ?? null,
                longitude: locationData.longitude ?? null,
                accuracy: locationData.accuracy ?? null,
                address: locationData.address ?? null,
            };
        }

        if (biometricData) {
            this.biometric = {
                ...this.biometric,
                entryVerified: Boolean(biometricData.verified),
                entryMethod: biometricData.method || null,
                entryTimestamp: biometricData.timestamp || now.toISOString(),
                lftConsentAccepted: true,
            };
        }

        this.updatedAt = now.toISOString();
        return this;
    }

    close(exitLocationData = null, biometricData = null) {
        const now = new Date().toISOString();
        this.status = ASISTENCIA_STATUS.CERRADA;
        this.exitTime = now;

        if (exitLocationData) {
            this.exitLocation = {
                latitude: exitLocationData.latitude ?? null,
                longitude: exitLocationData.longitude ?? null,
                accuracy: exitLocationData.accuracy ?? null,
                address: exitLocationData.address ?? null,
            };
        }

        if (biometricData) {
            this.biometric = {
                ...this.biometric,
                exitVerified: Boolean(biometricData.verified),
                exitMethod: biometricData.method || null,
                exitTimestamp: biometricData.timestamp || now,
            };
        }

        this.lftSummary = calculateLftWorkday(this.entryTime, this.exitTime);
        this.updatedAt = now;
        return this;
    }

    toJSON() {
        return {
            collaboratorId: this.collaboratorId,
            collaboratorName: this.collaboratorName,
            collaboratorEmail: this.collaboratorEmail,
            dateKey: this.dateKey,
            location: this.location,
            exitLocation: this.exitLocation,
            biometric: this.biometric,
            entryTime: this.entryTime,
            exitTime: this.exitTime,
            status: this.status,
            lftSummary: this.lftSummary,
            conciliation: this.conciliation,
            justification: this.justification,
            createdAt: this.createdAt,
            updatedAt: this.updatedAt,
            notes: this.notes,
            deviceInfo: this.deviceInfo,
        };
    }

    static fromFirestore(docSnap) {
        if (!docSnap || !docSnap.exists()) return null;
        return new Asistencia({ id: docSnap.id, ...docSnap.data() });
    }
}
