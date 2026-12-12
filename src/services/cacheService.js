/* ========================================
   CACHE SERVICE - IndexedDB cache management
   Shekinah Project - Supports multiple stores
   ======================================== */

const DB_NAME = 'Shekinah_Cache';
const DB_VERSION = 1;

export const STORES = {
    USERS: 'users',
    ADMINS: 'admins',
    ASISTENCIAS: 'asistencias', // ✅ AGREGADO
};

let db = null;

/**
 * Initialize IndexedDB
 */
async function initDB() {
    return new Promise((resolve, reject) => {
        if (db) {
            resolve(db);
            return;
        }

        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onerror = () => {
            console.error('❌ Error opening IndexedDB:', request.error);
            reject(request.error);
        };

        request.onsuccess = () => {
            db = request.result;
            console.log('✅ IndexedDB initialized for Shekinah');
            resolve(db);
        };

        request.onupgradeneeded = (event) => {
            const database = event.target.result;

            if (!database.objectStoreNames.contains(STORES.USERS)) {
                database.createObjectStore(STORES.USERS, { keyPath: 'id' });
                console.log('📦 Store created:', STORES.USERS);
            }

            if (!database.objectStoreNames.contains(STORES.ADMINS)) {
                database.createObjectStore(STORES.ADMINS, { keyPath: 'id' });
                console.log('📦 Store created:', STORES.ADMINS);
            }

            // ✅ AGREGADO: Store para asistencias
            if (!database.objectStoreNames.contains(STORES.ASISTENCIAS)) {
                database.createObjectStore(STORES.ASISTENCIAS, { keyPath: 'id' });
                console.log('📦 Store created:', STORES.ASISTENCIAS);
            }
        };
    });
}

// ========== FUNCIONES DE CACHE ==========

export async function setCache(storeName, id, data, ttl = 3600000) {
    try {
        const database = await initDB();

        if (!database.objectStoreNames.contains(storeName)) {
            console.warn(`⚠️ Store "${storeName}" does not exist`);
            return false;
        }

        const transaction = database.transaction([storeName], 'readwrite');
        const store = transaction.objectStore(storeName);

        const cacheItem = {
            id: id,
            data: data,
            timestamp: Date.now(),
            ttl: ttl
        };

        return new Promise((resolve, reject) => {
            const request = store.put(cacheItem);
            request.onsuccess = () => resolve(true);
            request.onerror = () => reject(request.error);
        });
    } catch (error) {
        console.error('❌ Error saving to cache:', error);
        return false;
    }
}

export async function getCache(storeName, id) {
    try {
        const database = await initDB();

        if (!database.objectStoreNames.contains(storeName)) {
            console.warn(`⚠️ Store "${storeName}" does not exist`);
            return null;
        }

        const transaction = database.transaction([storeName], 'readonly');
        const store = transaction.objectStore(storeName);

        return new Promise((resolve, reject) => {
            const request = store.get(id);
            request.onsuccess = () => {
                const result = request.result;
                if (result && (Date.now() - result.timestamp) < result.ttl) {
                    resolve(result.data);
                } else {
                    if (result) {
                        // Eliminar en una transacción readwrite separada sin bloquear ni fallar en readonly
                        deleteCacheItem(storeName, id).catch(() => {});
                    }
                    resolve(null);
                }
            };
            request.onerror = () => reject(request.error);
        });
    } catch (error) {
        console.error('❌ Error getting from cache:', error);
        return null;
    }
}

export async function clearCache(storeName) {
    try {
        const database = await initDB();

        if (!database.objectStoreNames.contains(storeName)) {
            console.warn(`⚠️ Store "${storeName}" does not exist, cannot clear`);
            return false;
        }

        const transaction = database.transaction([storeName], 'readwrite');
        const store = transaction.objectStore(storeName);

        return new Promise((resolve, reject) => {
            const request = store.clear();
            request.onsuccess = () => {
                console.log(`🗑️ Store cleared: ${storeName}`);
                resolve(true);
            };
            request.onerror = () => reject(request.error);
        });
    } catch (error) {
        console.error('❌ Error clearing cache:', error);
        return false;
    }
}

export async function clearAllCache() {
    try {
        const database = await initDB();

        for (const storeName of Object.values(STORES)) {
            if (database.objectStoreNames.contains(storeName)) {
                const transaction = database.transaction([storeName], 'readwrite');
                const store = transaction.objectStore(storeName);
                await new Promise((resolve, reject) => {
                    const request = store.clear();
                    request.onsuccess = () => resolve(true);
                    request.onerror = () => reject(request.error);
                });
                console.log(`🗑️ Store cleared: ${storeName}`);
            }
        }

        console.log('✅ Cache completely cleared');
        return true;
    } catch (error) {
        console.error('❌ Error clearing all cache:', error);
        return false;
    }
}

export async function clearUserCache() {
    return await clearCache(STORES.USERS);
}

export async function clearAdminCache() {
    return await clearCache(STORES.ADMINS);
}

export async function clearAsistenciaCache() { // ✅ AGREGADO
    return await clearCache(STORES.ASISTENCIAS);
}

export async function getCacheSize(storeName) {
    try {
        const database = await initDB();

        if (!database.objectStoreNames.contains(storeName)) {
            return 0;
        }

        const transaction = database.transaction([storeName], 'readonly');
        const store = transaction.objectStore(storeName);

        return new Promise((resolve, reject) => {
            const request = store.count();
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    } catch (error) {
        console.error('❌ Error getting cache size:', error);
        return 0;
    }
}

export async function deleteCacheItem(storeName, id) {
    try {
        const database = await initDB();

        if (!database.objectStoreNames.contains(storeName)) {
            return false;
        }

        const transaction = database.transaction([storeName], 'readwrite');
        const store = transaction.objectStore(storeName);

        return new Promise((resolve, reject) => {
            const request = store.delete(id);
            request.onsuccess = () => resolve(true);
            request.onerror = () => reject(request.error);
        });
    } catch (error) {
        console.error('❌ Error deleting cache item:', error);
        return false;
    }
}

export async function hasCache(storeName, id) {
    try {
        const item = await getCache(storeName, id);
        return item !== null;
    } catch {
        return false;
    }
}

// ========== EXPORTS ==========

export const CacheService = {
    setCache,
    getCache,
    clearCache,
    clearAllCache,
    clearUserCache,
    clearAdminCache,
    clearAsistenciaCache, // ✅ AGREGADO
    getCacheSize,
    deleteCacheItem,
    hasCache,
    STORES
};