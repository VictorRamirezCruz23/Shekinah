/* ========================================
   ASISTENCIA SERVICE - Business Logic & Validations
   Todas las reglas de negocio y validaciones
   ======================================== */

import { Asistencia, ASISTENCIA_STATUS } from '../classes/asistenciaModel.js';
import { AsistenciaRepository } from '../repositories/asistenciaRepository.js';

export { ASISTENCIA_STATUS };

export const AsistenciaService = {
    // ========== GEOLOCALIZACIÓN ==========

    /**
     * Obtener ubicación actual del usuario usando la API de Geolocalización
     * @returns {Promise<Object>} - { latitude, longitude, accuracy }
     */
    async getCurrentLocation() {
        return new Promise((resolve, reject) => {
            if (!navigator.geolocation) {
                reject(new Error('Tu navegador no soporta geolocalización'));
                return;
            }

            navigator.geolocation.getCurrentPosition(
                (position) => {
                    resolve({
                        latitude: position.coords.latitude,
                        longitude: position.coords.longitude,
                        accuracy: position.coords.accuracy,
                        timestamp: position.timestamp
                    });
                },
                (error) => {
                    let errorMsg = 'Error al obtener tu ubicación';
                    
                    switch(error.code) {
                        case error.PERMISSION_DENIED:
                            errorMsg = 'Permiso de ubicación denegado. Por favor, actívalo en la configuración de tu navegador.';
                            break;
                        case error.POSITION_UNAVAILABLE:
                            errorMsg = 'No se pudo obtener tu ubicación. Verifica que el GPS esté activo.';
                            break;
                        case error.TIMEOUT:
                            errorMsg = 'Tiempo de espera agotado. Intenta nuevamente.';
                            break;
                        default:
                            errorMsg = error.message || 'Error al obtener ubicación';
                    }
                    
                    reject(new Error(errorMsg));
                },
                {
                    enableHighAccuracy: true,
                    timeout: 15000,
                    maximumAge: 0
                }
            );
        });
    },

    /**
     * Obtener dirección aproximada desde coordenadas (usando API de geocodificación inversa)
     * @param {number} latitude - Latitud
     * @param {number} longitude - Longitud
     * @returns {Promise<string>} - Dirección aproximada
     */
    async getAddressFromCoords(latitude, longitude) {
        try {
            // Usamos Nominatim (OpenStreetMap) - gratuito, sin API key
            const response = await fetch(
                `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json&lang=es`,
                {
                    headers: {
                        'User-Agent': 'Shekinah-Logistics/1.0'
                    }
                }
            );
            
            if (!response.ok) {
                throw new Error('Error al obtener dirección');
            }
            
            const data = await response.json();
            
            if (data && data.display_name) {
                return data.display_name;
            }
            
            return `${latitude}, ${longitude}`;
        } catch (error) {
            console.error('❌ Error obteniendo dirección:', error);
            return `${latitude}, ${longitude}`;
        }
    },

    // ========== OPEN ASISTENCIA ==========

    /**
     * Abrir una nueva asistencia (hora de entrada)
     */
    async openAsistencia(collaboratorData, options = {}) {
        // ========== VALIDACIONES ==========
        if (!collaboratorData || !collaboratorData.id) {
            throw new Error('Datos del colaborador son requeridos');
        }

        // Verificar si ya tiene una asistencia activa
        const activeAsistencia = await AsistenciaRepository.getActiveAsistenciaByCollaborator(
            collaboratorData.id
        );
        
        if (activeAsistencia) {
            throw new Error('Ya tienes una asistencia activa. Debes cerrarla antes de abrir una nueva.');
        }

        // ========== OBTENER UBICACIÓN ==========
        let locationData = {
            latitude: null,
            longitude: null,
            accuracy: null,
            address: null
        };

        if (options.getLocation !== false) {
            try {
                const coords = await this.getCurrentLocation();
                locationData.latitude = coords.latitude;
                locationData.longitude = coords.longitude;
                locationData.accuracy = coords.accuracy;
                
                // Obtener dirección (opcional, puede fallar silenciosamente)
                try {
                    const address = await this.getAddressFromCoords(coords.latitude, coords.longitude);
                    locationData.address = address;
                } catch (addrError) {
                    console.warn('⚠️ No se pudo obtener la dirección:', addrError);
                }
            } catch (locationError) {
                if (options.requireLocation) {
                    throw locationError;
                }
                console.warn('⚠️ No se pudo obtener ubicación:', locationError);
            }
        }

        // ========== CREAR ASISTENCIA ==========
        const asistencia = new Asistencia({
            collaboratorId: collaboratorData.id,
            collaboratorName: collaboratorData.fullName || `${collaboratorData.firstName} ${collaboratorData.lastName}`.trim(),
            collaboratorEmail: collaboratorData.email,
            location: locationData,
            deviceInfo: {
                userAgent: navigator.userAgent || '',
                platform: navigator.platform || '',
            }
        });

        // Validar antes de abrir
        const validation = asistencia.validateForOpen();
        if (!validation.valid) {
            throw new Error(validation.errors.join(', '));
        }

        // Abrir (marcar entrada)
        asistencia.open(locationData);

        // Guardar en Firestore
        const result = await AsistenciaRepository.save(asistencia.toFirestore());

        return {
            id: result.id,
            ...asistencia
        };
    },

    // ========== CLOSE ASISTENCIA ==========

    /**
     * Cerrar asistencia activa (hora de salida)
     */
    async closeAsistencia(collaboratorId) {
        // ========== VALIDACIONES ==========
        if (!collaboratorId) {
            throw new Error('ID del colaborador es requerido');
        }

        // Buscar asistencia activa
        const activeAsistenciaData = await AsistenciaRepository.getActiveAsistenciaByCollaborator(
            collaboratorId
        );
        
        if (!activeAsistenciaData) {
            throw new Error('No tienes ninguna asistencia activa para cerrar');
        }

        // ========== CREAR INSTANCIA Y CERRAR ==========
        const asistencia = new Asistencia(activeAsistenciaData);
        
        // Validar antes de cerrar
        const validation = asistencia.validateForClose();
        if (!validation.valid) {
            throw new Error(validation.errors.join(', '));
        }

        // Cerrar (marcar salida)
        asistencia.close();

        // Actualizar en Firestore
        const result = await AsistenciaRepository.update(
            asistencia.id,
            {
                status: asistencia.status,
                exitTime: asistencia.exitTime,
                updatedAt: asistencia.updatedAt
            }
        );

        return {
            id: result.id,
            ...asistencia
        };
    },

    // ========== GET ASISTENCIAS ==========

    /**
     * Obtener asistencia activa de un colaborador
     */
    async getActiveAsistencia(collaboratorId) {
        if (!collaboratorId) return null;
        
        const data = await AsistenciaRepository.getActiveAsistenciaByCollaborator(collaboratorId);
        return data ? new Asistencia(data) : null;
    },

    /**
     * Obtener historial de asistencias de un colaborador
     */
    async getHistorial(collaboratorId, options = {}) {
        if (!collaboratorId) return [];
        
        const data = await AsistenciaRepository.getByCollaborator(collaboratorId, options);
        return data.map(item => new Asistencia(item));
    },

    /**
     * Obtener todas las asistencias (para admin)
     */
    async getAllAsistencias(options = {}) {
        const data = await AsistenciaRepository.getAll(options);
        return data.map(item => new Asistencia(item));
    },

    /**
     * Verificar si tiene asistencia activa
     */
    async hasActiveAsistencia(collaboratorId) {
        return await AsistenciaRepository.hasActiveAsistencia(collaboratorId);
    },

    // ========== UPDATE ==========

    /**
     * Actualizar ubicación de una asistencia
     */
    async updateLocation(asistenciaId) {
        if (!asistenciaId) {
            throw new Error('ID de asistencia es requerido');
        }

        // Obtener ubicación actual
        const coords = await this.getCurrentLocation();
        const address = await this.getAddressFromCoords(coords.latitude, coords.longitude);

        const locationData = {
            latitude: coords.latitude,
            longitude: coords.longitude,
            accuracy: coords.accuracy,
            address: address
        };

        const result = await AsistenciaRepository.updateLocation(asistenciaId, locationData);
        return new Asistencia(result);
    },

    /**
     * Agregar nota a una asistencia
     */
    async addNote(asistenciaId, note) {
        if (!asistenciaId) {
            throw new Error('ID de asistencia es requerido');
        }
        
        if (!note || note.trim().length === 0) {
            throw new Error('La nota no puede estar vacía');
        }

        const result = await AsistenciaRepository.update(asistenciaId, { notes: note.trim() });
        return new Asistencia(result);
    },

    // ========== ADMIN OPERATIONS ==========

    /**
     * Obtener todas las asistencias (admin)
     */
    async getAdminAsistencias(filters = {}) {
        const data = await AsistenciaRepository.getAll(filters);
        return data.map(item => new Asistencia(item));
    },

    /**
     * Obtener resumen de asistencias por colaborador
     */
    async getResumenColaborador(collaboratorId, period = 'month') {
        const now = new Date();
        let startDate;
        
        switch(period) {
            case 'day':
                startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
                break;
            case 'week':
                const day = now.getDay();
                startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - day).toISOString();
                break;
            case 'month':
            default:
                startDate = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
                break;
        }

        const asistencias = await this.getHistorial(collaboratorId, {
            startDate: startDate,
            order: 'asc'
        });

        const total = asistencias.length;
        const abiertas = asistencias.filter(a => a.isOpen).length;
        const cerradas = asistencias.filter(a => a.isClosed).length;

        return {
            total,
            abiertas,
            cerradas,
            asistencias,
            periodo: period,
            desde: startDate
        };
    }
};