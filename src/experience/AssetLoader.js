/* ========================================================
   ASSET LOADER — Carga optimizada de modelos GLB/GLTF
   - Usa GLTFLoader de Three.js
   - Normaliza pivote y escala objetivo
   - Cachea modelos y soporta fallback silencioso si un GLB opcional no existe
   ======================================================== */

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
const modelCache = new Map();

/**
 * Carga un archivo GLB desde /assets/models/, lo centra y normaliza a `targetSize`.
 * Retorna un THREE.Group listo para insertar, o null si no se pudo cargar.
 */
export async function loadNormalizedGLB(url, { targetSize = 4, tintColor = null } = {}) {
    if (modelCache.has(url)) {
        return modelCache.get(url).clone(true);
    }

    try {
        const gltf = await loader.loadAsync(url);
        const root = gltf.scene || gltf.scenes?.[0];
        if (!root) return null;

        // Centrar y normalizar escala
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const scale = targetSize / maxDim;

        const wrapper = new THREE.Group();
        root.position.sub(center);
        root.scale.setScalar(scale);

        // Armonizar materiales PBR con la iluminación corporativa SHEKINAH
        root.traverse((child) => {
            if (child.isMesh && child.material) {
                const mats = Array.isArray(child.material) ? child.material : [child.material];
                mats.forEach((mat) => {
                    if (mat.isMeshStandardMaterial || mat.isMeshPhysicalMaterial) {
                        mat.envMapIntensity = 0.9;
                        if (tintColor && !mat.map) {
                            mat.color.lerp(new THREE.Color(tintColor), 0.18);
                        }
                    }
                });
            }
        });

        wrapper.add(root);
        modelCache.set(url, wrapper);
        return wrapper.clone(true);
    } catch {
        return null;
    }
}

export function clearAssetCache() {
    modelCache.clear();
}
