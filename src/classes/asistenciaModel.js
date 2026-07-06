/* ========================================
   ASISTENCIA MODEL - Shekinah Attendance Data Structure
   SOLO ATRIBUTOS Y MÉTODOS DEL OBJETO
   ======================================== */

export const ASISTENCIA_STATUS = {
    ABIERTA: 'abierta',
    CERRADA: 'cerrada',
};

export class Asistencia {
    constructor(data = {}) {
        // Identificación
        this.id = data.id || null;
        
        // Colaborador
        this.collaboratorId = data.collaboratorId || '';
        this.collaboratorName = data.collaboratorName || '';
        this.collaboratorEmail = data.collaboratorEmail || '';
        
        // Ubicación (geolocalización)
        this.location = data.location || {
            latitude: null,
            longitude: null,
            accuracy: null,
            address: null
        };
        
        // Fechas
        this.entryTime = data.entryTime || null;
        this.exitTime = data.exitTime || null;
        
        // ✅ Estado: por defecto 'cerrada' para nuevas instancias
        this.status = data.status || ASISTENCIA_STATUS.CERRADA;
        
        // Metadata
        this.createdAt = data.createdAt || new Date().toISOString();
        this.updatedAt = data.updatedAt || null;
        
        // Notas adicionales
        this.notes = data.notes || '';
        
        // Dispositivo/Información adicional
        this.deviceInfo = data.deviceInfo || {
            userAgent: navigator.userAgent || '',
            platform: navigator.platform || '',
        };
    }

    // ========== GETTERS ==========

    get isOpen() {
        return this.status === ASISTENCIA_STATUS.ABIERTA;
    }

    get isClosed() {
        return this.status === ASISTENCIA_STATUS.CERRADA;
    }

    get hasLocation() {
        return this.location.latitude !== null && this.location.longitude !== null;
    }

    get entryDateFormatted() {
        if (!this.entryTime) return 'No registrada';
        const date = new Date(this.entryTime);
        return date.toLocaleString('es-MX', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
        });
    }

    get exitDateFormatted() {
        if (!this.exitTime) return 'No registrada';
        const date = new Date(this.exitTime);
        return date.toLocaleString('es-MX', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
        });
    }

    get duration() {
        if (!this.entryTime || !this.exitTime) return null;
        const entry = new Date(this.entryTime);
        const exit = new Date(this.exitTime);
        const diffMs = exit - entry;
        const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
        const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
        return `${diffHours}h ${diffMinutes}m`;
    }

    get summary() {
        return {
            id: this.id,
            collaboratorId: this.collaboratorId,
            collaboratorName: this.collaboratorName,
            entryTime: this.entryTime,
            exitTime: this.exitTime,
            status: this.status,
            location: this.location,
            duration: this.duration
        };
    }

    // ========== MÉTODOS DEL OBJETO ==========

    /**
     * Abrir asistencia (hora de entrada)
     */
    open(locationData) {
        if (this.isOpen) {
            throw new Error('La asistencia ya está abierta');
        }
        
        this.status = ASISTENCIA_STATUS.ABIERTA;
        this.entryTime = new Date().toISOString();
        
        if (locationData) {
            this.location = {
                ...this.location,
                latitude: locationData.latitude || null,
                longitude: locationData.longitude || null,
                accuracy: locationData.accuracy || null,
                address: locationData.address || null,
            };
        }
        
        this.updatedAt = new Date().toISOString();
        return this;
    }

    /**
     * Cerrar asistencia (hora de salida)
     */
    close() {
        if (this.isClosed) {
            throw new Error('La asistencia ya está cerrada');
        }
        
        if (!this.entryTime) {
            throw new Error('No se puede cerrar una asistencia sin hora de entrada');
        }
        
        this.status = ASISTENCIA_STATUS.CERRADA;
        this.exitTime = new Date().toISOString();
        this.updatedAt = new Date().toISOString();
        return this;
    }

    /**
     * Actualizar ubicación
     */
    updateLocation(locationData) {
        this.location = {
            ...this.location,
            latitude: locationData.latitude || this.location.latitude,
            longitude: locationData.longitude || this.location.longitude,
            accuracy: locationData.accuracy || this.location.accuracy,
            address: locationData.address || this.location.address,
        };
        this.updatedAt = new Date().toISOString();
        return this;
    }

    /**
     * Agregar nota
     */
    addNote(note) {
        this.notes = note;
        this.updatedAt = new Date().toISOString();
        return this;
    }

    // ========== VALIDACIONES DEL OBJETO ==========

    validateForOpen() {
        const errors = [];

        if (!this.collaboratorId) {
            errors.push('El ID del colaborador es requerido');
        }

        if (!this.collaboratorName) {
            errors.push('El nombre del colaborador es requerido');
        }

        return {
            valid: errors.length === 0,
            errors
        };
    }

    validateForClose() {
        const errors = [];

        if (this.isClosed) {
            errors.push('La asistencia ya está cerrada');
        }

        if (!this.entryTime) {
            errors.push('No se puede cerrar una asistencia sin hora de entrada');
        }

        return {
            valid: errors.length === 0,
            errors
        };
    }

    // ========== CONVERTERS ==========

    /**
     * ✅ Convertir a objeto para Firestore (NO incluye el ID)
     */
    toFirestore() {
        return {
            collaboratorId: this.collaboratorId,
            collaboratorName: this.collaboratorName,
            collaboratorEmail: this.collaboratorEmail,
            location: this.location,
            entryTime: this.entryTime,
            exitTime: this.exitTime,
            status: this.status,
            createdAt: this.createdAt,
            updatedAt: this.updatedAt,
            notes: this.notes,
            deviceInfo: this.deviceInfo
        };
    }

    static fromFirestore(data) {
        return new Asistencia(data);
    }
}