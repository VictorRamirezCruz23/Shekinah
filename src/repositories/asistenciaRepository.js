/* ========================================
   ASISTENCIA REPOSITORY - Firebase CRUD operations
   SOLO COMUNICACIÓN CON LA BASE DE DATOS
   ======================================== */

import { db } from '../../config/firebaseConfig.js';
import { 
    collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc,
    query, where, orderBy, limit, getCountFromServer,
    addDoc
} from 'https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js';

const ASISTENCIAS_COLLECTION = 'asistencias';

export const AsistenciaRepository = {
    // ========== CREATE ==========

    /**
     * Guardar una asistencia nueva en Firestore
     * Usa addDoc para generar ID automáticamente
     */
    async save(asistenciaData) {
        // Eliminar el id si existe para que Firestore lo genere
        const { id, ...dataWithoutId } = asistenciaData;
        
        const docRef = await addDoc(collection(db, ASISTENCIAS_COLLECTION), dataWithoutId);
        const docSnap = await getDoc(docRef);
        
        return { id: docSnap.id, ...docSnap.data() };
    },

    // ========== READ ==========

    /**
     * Obtener asistencia por ID
     */
    async getById(asistenciaId) {
        if (!asistenciaId) return null;
        const asistenciaRef = doc(db, ASISTENCIAS_COLLECTION, asistenciaId);
        const docSnap = await getDoc(asistenciaRef);
        return docSnap.exists() ? { id: docSnap.id, ...docSnap.data() } : null;
    },

    /**
     * Obtener asistencia activa (abierta) de un colaborador
     */
    async getActiveAsistenciaByCollaborator(collaboratorId) {
        if (!collaboratorId) return null;
        
        const q = query(
            collection(db, ASISTENCIAS_COLLECTION),
            where('collaboratorId', '==', collaboratorId),
            where('status', '==', 'abierta'),
            orderBy('createdAt', 'desc'),
            limit(1)
        );
        
        const querySnapshot = await getDocs(q);
        return querySnapshot.empty ? null : { id: querySnapshot.docs[0].id, ...querySnapshot.docs[0].data() };
    },

    /**
     * Obtener todas las asistencias de un colaborador
     */
    async getByCollaborator(collaboratorId, options = {}) {
        if (!collaboratorId) return [];
        
        let constraints = [
            where('collaboratorId', '==', collaboratorId)
        ];
        
        // Filtro por estado
        if (options.status) {
            constraints.push(where('status', '==', options.status));
        }
        
        // Filtro por fecha (rango)
        if (options.startDate) {
            constraints.push(where('createdAt', '>=', options.startDate));
        }
        if (options.endDate) {
            constraints.push(where('createdAt', '<=', options.endDate));
        }
        
        // Ordenar
        constraints.push(orderBy('createdAt', options.order || 'desc'));
        
        // Límite
        if (options.limit) {
            constraints.push(limit(options.limit));
        }
        
        const q = query(collection(db, ASISTENCIAS_COLLECTION), ...constraints);
        const querySnapshot = await getDocs(q);
        
        const asistencias = [];
        querySnapshot.forEach((doc) => {
            asistencias.push({ id: doc.id, ...doc.data() });
        });
        return asistencias;
    },

    /**
     * Obtener todas las asistencias (para admin)
     */
    async getAll(options = {}) {
        let constraints = [];
        
        // Filtro por estado
        if (options.status) {
            constraints.push(where('status', '==', options.status));
        }
        
        // Filtro por colaborador
        if (options.collaboratorId) {
            constraints.push(where('collaboratorId', '==', options.collaboratorId));
        }
        
        // Filtro por fecha (rango)
        if (options.startDate) {
            constraints.push(where('createdAt', '>=', options.startDate));
        }
        if (options.endDate) {
            constraints.push(where('createdAt', '<=', options.endDate));
        }
        
        // Ordenar
        constraints.push(orderBy('createdAt', options.order || 'desc'));
        
        // Límite
        if (options.limit) {
            constraints.push(limit(options.limit));
        }
        
        const q = query(collection(db, ASISTENCIAS_COLLECTION), ...constraints);
        const querySnapshot = await getDocs(q);
        
        const asistencias = [];
        querySnapshot.forEach((doc) => {
            asistencias.push({ id: doc.id, ...doc.data() });
        });
        return asistencias;
    },

    /**
     * Obtener conteo de asistencias
     */
    async getCount(filters = {}) {
        let constraints = [];
        
        if (filters.collaboratorId) {
            constraints.push(where('collaboratorId', '==', filters.collaboratorId));
        }
        if (filters.status) {
            constraints.push(where('status', '==', filters.status));
        }
        
        const q = query(collection(db, ASISTENCIAS_COLLECTION), ...constraints);
        const snapshot = await getCountFromServer(q);
        return snapshot.data().count;
    },

    /**
     * Verificar si existe una asistencia activa
     */
    async hasActiveAsistencia(collaboratorId) {
        const active = await this.getActiveAsistenciaByCollaborator(collaboratorId);
        return !!active;
    },

    // ✅ NUEVO: Verificar si un colaborador ya tiene asistencia registrada en el día actual
    /**
     * Verificar si un colaborador ya tiene asistencia registrada en el día actual
     * @param {string} collaboratorId - ID del colaborador
     * @param {string} date - Fecha en formato ISO (YYYY-MM-DD) o null para usar hoy
     * @returns {Promise<boolean>} - true si ya tiene asistencia en ese día
     */
    async hasAsistenciaToday(collaboratorId, date = null) {
        if (!collaboratorId) return false;
        
        // Si no se especifica fecha, usar hoy
        const today = date || new Date().toISOString().split('T')[0];
        
        // Crear rangos de fecha para el día completo (00:00:00 - 23:59:59)
        const startDate = `${today}T00:00:00.000Z`;
        const endDate = `${today}T23:59:59.999Z`;
        
        const q = query(
            collection(db, ASISTENCIAS_COLLECTION),
            where('collaboratorId', '==', collaboratorId),
            where('createdAt', '>=', startDate),
            where('createdAt', '<=', endDate),
            limit(1)
        );
        
        const querySnapshot = await getDocs(q);
        return !querySnapshot.empty;
    },

    /**
     * Obtener la asistencia del día actual de un colaborador (si existe)
     */
    async getAsistenciaToday(collaboratorId, date = null) {
        if (!collaboratorId) return null;
        
        const today = date || new Date().toISOString().split('T')[0];
        const startDate = `${today}T00:00:00.000Z`;
        const endDate = `${today}T23:59:59.999Z`;
        
        const q = query(
            collection(db, ASISTENCIAS_COLLECTION),
            where('collaboratorId', '==', collaboratorId),
            where('createdAt', '>=', startDate),
            where('createdAt', '<=', endDate),
            orderBy('createdAt', 'desc'),
            limit(1)
        );
        
        const querySnapshot = await getDocs(q);
        return querySnapshot.empty ? null : { id: querySnapshot.docs[0].id, ...querySnapshot.docs[0].data() };
    },

    // ========== UPDATE ==========

    /**
     * Actualizar asistencia
     */
    async update(asistenciaId, updateData) {
        if (!asistenciaId) throw new Error('Asistencia ID es requerido');
        
        const asistenciaRef = doc(db, ASISTENCIAS_COLLECTION, asistenciaId);
        await updateDoc(asistenciaRef, { 
            ...updateData, 
            updatedAt: new Date().toISOString() 
        });
        return await this.getById(asistenciaId);
    },

    /**
     * Cerrar asistencia (hora de salida)
     */
    async closeAsistencia(asistenciaId, exitTime) {
        return await this.update(asistenciaId, {
            status: 'cerrada',
            exitTime: exitTime || new Date().toISOString()
        });
    },

    /**
     * Actualizar ubicación de una asistencia
     */
    async updateLocation(asistenciaId, locationData) {
        return await this.update(asistenciaId, {
            location: locationData
        });
    },

    // ========== DELETE ==========

    /**
     * Eliminar asistencia
     */
    async delete(asistenciaId) {
        if (!asistenciaId) throw new Error('Asistencia ID es requerido');
        const asistenciaRef = doc(db, ASISTENCIAS_COLLECTION, asistenciaId);
        await deleteDoc(asistenciaRef);
        return true;
    },

    /**
     * Eliminar múltiples asistencias (batch)
     */
    async deleteMany(asistenciaIds) {
        if (!asistenciaIds || asistenciaIds.length === 0) return true;
        
        const batch = db.batch();
        for (const asistenciaId of asistenciaIds) {
            const asistenciaRef = doc(db, ASISTENCIAS_COLLECTION, asistenciaId);
            batch.delete(asistenciaRef);
        }
        await batch.commit();
        return true;
    }
};