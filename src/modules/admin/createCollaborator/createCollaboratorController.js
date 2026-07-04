/* FILE: createCollaboratorController.js */
/* SHEKINAH - Controlador para la creación de colaboradores */

import { CollaboratorService, ROLES } from '../../../services/collaboratorService.js';

// ========================================================
// PLANETA 3D - Función local
// ========================================================

let planetInitialized = false;

function initCreateCollaboratorPlanet() {
    if (planetInitialized) return;
    planetInitialized = true;

    if (typeof THREE === 'undefined') {
        loadThreeJs();
        return;
    }

    createCollaboratorGlobe();
}

function loadThreeJs() {
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
    script.onload = () => {
        createCollaboratorGlobe();
    };
    script.onerror = () => {
        console.warn('⚠️ Three.js no pudo cargarse para crear colaborador');
    };
    document.head.appendChild(script);
}

function createCollaboratorGlobe() {
    const container = document.getElementById('create-collaborator-three-canvas');
    if (!container) return;

    container.innerHTML = '';

    if (typeof THREE === 'undefined') {
        console.warn('⚠️ Three.js no disponible para crear colaborador');
        return;
    }

    // ========================================================
    // ESCENA
    // ========================================================
    const scene = new THREE.Scene();
    scene.background = null;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(0, 0.1, 2.8);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    // ========================================================
    // LUCES
    // ========================================================
    const ambient = new THREE.AmbientLight(0x1a4763, 0.4);
    scene.add(ambient);

    const mainLight = new THREE.DirectionalLight(0x7bc8e8, 1.0);
    mainLight.position.set(2, 3, 4);
    scene.add(mainLight);

    const fillLight = new THREE.PointLight(0x226688, 0.5);
    fillLight.position.set(-1, 1, 2);
    scene.add(fillLight);

    const backLight = new THREE.PointLight(0x3E92CC, 0.4);
    backLight.position.set(0, 1, -3);
    scene.add(backLight);

    // ========================================================
    // GRUPO DEL PLANETA
    // ========================================================
    const earthGroup = new THREE.Group();
    scene.add(earthGroup);

    const geo = new THREE.SphereGeometry(1, 128, 128);

    // Océano
    const oceanMat = new THREE.MeshStandardMaterial({
        color: 0x0a2a3a,
        emissive: 0x031a22,
        emissiveIntensity: 0.12,
        roughness: 0.6,
        metalness: 0.4,
    });
    const ocean = new THREE.Mesh(geo, oceanMat);
    earthGroup.add(ocean);

    // Tierra
    const loader = new THREE.TextureLoader();
    const landMap = loader.load('https://threejs.org/examples/textures/planets/earth_atmos_2048.jpg');
    const landMat = new THREE.MeshStandardMaterial({
        map: landMap,
        color: 0x6699cc,
        emissive: 0x0a2a44,
        emissiveIntensity: 0.06,
        roughness: 0.6,
        metalness: 0.15,
    });
    const land = new THREE.Mesh(geo, landMat);
    land.scale.set(1.002, 1.002, 1.002);
    earthGroup.add(land);

    // Wireframe sutil
    const wireMat = new THREE.MeshBasicMaterial({
        color: 0x2a6a8a,
        wireframe: true,
        transparent: true,
        opacity: 0.05,
    });
    const wire = new THREE.Mesh(geo, wireMat);
    wire.scale.set(1.008, 1.008, 1.008);
    earthGroup.add(wire);

    // Nubes
    const cloudTex = loader.load('https://threejs.org/examples/textures/planets/earth_clouds_1024.png');
    const cloudMat = new THREE.MeshPhongMaterial({
        map: cloudTex,
        transparent: true,
        opacity: 0.08,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
    });
    const clouds = new THREE.Mesh(new THREE.SphereGeometry(1.012, 96, 96), cloudMat);
    earthGroup.add(clouds);

    // Anillo decorativo
    const ringPts = [];
    for (let i = 0; i <= 360; i += 6) {
        const rad = i * Math.PI / 180;
        ringPts.push(new THREE.Vector3(Math.cos(rad) * 1.15, 0.02, Math.sin(rad) * 1.15));
    }
    const ringGeo = new THREE.BufferGeometry().setFromPoints(ringPts);
    const ringMat = new THREE.LineBasicMaterial({ color: 0x1a5a7a });
    const ring = new THREE.LineLoop(ringGeo, ringMat);
    earthGroup.add(ring);

    // Anillo 2
    const ring2Pts = [];
    for (let i = 0; i <= 360; i += 5) {
        const rad = i * Math.PI / 180;
        ring2Pts.push(new THREE.Vector3(Math.cos(rad) * 1.18, Math.sin(rad * 2) * 0.08, Math.sin(rad) * 1.18));
    }
    const ring2Geo = new THREE.BufferGeometry().setFromPoints(ring2Pts);
    const ring2Mat = new THREE.LineBasicMaterial({ color: 0x0f4a6a });
    const ring2 = new THREE.LineLoop(ring2Geo, ring2Mat);
    earthGroup.add(ring2);

    // ========================================================
    // ESTRELLAS
    // ========================================================
    const starGeo = new THREE.BufferGeometry();
    const starCount = 1800;
    const positions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
        positions[i * 3] = (Math.random() - 0.5) * 800;
        positions[i * 3 + 1] = (Math.random() - 0.5) * 500;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 150 - 50;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const starMat = new THREE.PointsMaterial({
        color: 0x4a7a9f,
        size: 0.12,
        transparent: true,
        opacity: 0.25,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // ========================================================
    // ANIMACIÓN
    // ========================================================
    let autoRotationSpeed = 0.0012;

    const resizeHandler = () => {
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
    };
    window.addEventListener('resize', resizeHandler);

    function animate() {
        requestAnimationFrame(animate);

        earthGroup.rotation.y += autoRotationSpeed;
        clouds.rotation.y = earthGroup.rotation.y * 1.02;
        stars.rotation.y += 0.0001;

        renderer.render(scene, camera);
    }

    animate();
    planetInitialized = true;
}

// ========================================================
// ESTADO
// ========================================================

const state = {
    isSubmitting: false,
    isSuccess: false,
    error: null,
    photoDataURL: null,
    photoFile: null
};

// ========================================================
// DOM REFS - CON VERIFICACIÓN
// ========================================================

function getDOMRefs() {
    return {
        form: document.getElementById('createCollaboratorForm'),
        firstName: document.getElementById('createCollaboratorFirstName'),
        lastName: document.getElementById('createCollaboratorLastName'),
        email: document.getElementById('createCollaboratorEmail'),
        password: document.getElementById('createCollaboratorPassword'),
        confirmPassword: document.getElementById('createCollaboratorConfirmPassword'),
        role: document.getElementById('createCollaboratorRole'),
        terms: document.getElementById('createCollaboratorTerms'),
        btn: document.getElementById('createCollaboratorBtn'),
        btnText: document.querySelector('#createCollaboratorBtn .create-collaborator-btn-text'),
        btnLoader: document.getElementById('createCollaboratorLoader'),
        error: document.getElementById('createCollaboratorError'),
        errorMessage: document.getElementById('createCollaboratorErrorMessage'),
        success: document.getElementById('createCollaboratorSuccess'),
        successMessage: document.getElementById('createCollaboratorSuccessMessage'),
        togglePassword: document.getElementById('createCollaboratorTogglePassword'),
        toggleConfirm: document.getElementById('createCollaboratorToggleConfirm'),
        loginBtn: document.getElementById('createCollaboratorLoginBtn'),
        
        // Avatar
        avatar: document.getElementById('createCollaboratorAvatar'),
        avatarPreview: document.getElementById('createCollaboratorAvatarPreview'),
        avatarPlaceholder: document.getElementById('createCollaboratorAvatarPlaceholder'),
        photoInput: document.getElementById('createCollaboratorPhotoInput'),
        avatarRemove: document.getElementById('createCollaboratorAvatarRemove'),
    };
}

// ========================================================
// VALIDACIONES
// ========================================================

const validations = {
    firstName(value) {
        const trimmed = value?.trim() || '';
        if (trimmed.length < 2) return { valid: false, message: 'El nombre debe tener al menos 2 caracteres' };
        if (trimmed.length > 50) return { valid: false, message: 'El nombre no puede tener más de 50 caracteres' };
        return { valid: true };
    },

    lastName(value) {
        const trimmed = value?.trim() || '';
        if (trimmed.length < 2) return { valid: false, message: 'El apellido debe tener al menos 2 caracteres' };
        if (trimmed.length > 50) return { valid: false, message: 'El apellido no puede tener más de 50 caracteres' };
        return { valid: true };
    },

    email(value) {
        const trimmed = value?.trim() || '';
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(trimmed)) return { valid: false, message: 'Correo electrónico inválido' };
        return { valid: true };
    },

    password(value) {
        if (!value || value.length < 6) {
            return { valid: false, message: 'La contraseña debe tener al menos 6 caracteres' };
        }
        return { valid: true };
    },

    confirmPassword(value, password) {
        if (value !== password) return { valid: false, message: 'Las contraseñas no coinciden' };
        return { valid: true };
    },

    terms(value) {
        if (!value) return { valid: false, message: 'Debes aceptar los términos y condiciones' };
        return { valid: true };
    },

    photo(file) {
        if (!file) return { valid: true };
        
        const validTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
        if (!validTypes.includes(file.type)) {
            return { valid: false, message: 'Formato de imagen no soportado. Usa JPG, PNG, GIF o WEBP' };
        }
        if (file.size > 5 * 1024 * 1024) {
            return { valid: false, message: 'La imagen no puede superar los 5MB' };
        }
        return { valid: true };
    }
};

// ========================================================
// FUNCIONES DE UI
// ========================================================

function showError(DOM, message) {
    if (!DOM.error) return;
    DOM.error.style.display = 'flex';
    DOM.errorMessage.textContent = message;
    if (DOM.success) DOM.success.style.display = 'none';
    DOM.error.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function showSuccess(DOM, message) {
    if (!DOM.success) return;
    DOM.success.style.display = 'flex';
    DOM.successMessage.textContent = message || '¡Colaborador registrado exitosamente!';
    if (DOM.error) DOM.error.style.display = 'none';
}

function hideMessages(DOM) {
    if (DOM.error) DOM.error.style.display = 'none';
    if (DOM.success) DOM.success.style.display = 'none';
}

function setLoading(DOM, isLoading) {
    state.isSubmitting = isLoading;
    
    if (!DOM.btn) return;
    
    if (isLoading) {
        DOM.btn.classList.add('loading');
        if (DOM.btnText) DOM.btnText.style.display = 'none';
        if (DOM.btnLoader) DOM.btnLoader.style.display = 'flex';
        DOM.btn.disabled = true;
    } else {
        DOM.btn.classList.remove('loading');
        if (DOM.btnText) DOM.btnText.style.display = 'inline';
        if (DOM.btnLoader) DOM.btnLoader.style.display = 'none';
        DOM.btn.disabled = false;
    }
}

function resetForm(DOM) {
    if (DOM.form) DOM.form.reset();
    hideMessages(DOM);
    state.isSuccess = false;
    state.error = null;
    state.photoDataURL = null;
    state.photoFile = null;
    if (DOM.avatarPreview) DOM.avatarPreview.src = '';
    if (DOM.avatarPreview) DOM.avatarPreview.style.display = 'none';
    if (DOM.avatarPlaceholder) DOM.avatarPlaceholder.style.display = 'flex';
    if (DOM.avatarRemove) DOM.avatarRemove.style.display = 'none';
}

// ========================================================
// MANEJO DE AVATAR
// ========================================================

function setupAvatar(DOM) {
    if (!DOM.photoInput) {
        console.warn('⚠️ photoInput no encontrado, omitiendo setupAvatar');
        return;
    }

    // Subir foto
    DOM.photoInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const validation = validations.photo(file);
        if (!validation.valid) {
            showError(DOM, validation.message);
            DOM.photoInput.value = '';
            return;
        }

        const reader = new FileReader();
        reader.onload = (event) => {
            state.photoDataURL = event.target.result;
            state.photoFile = file;
            
            if (DOM.avatarPreview) {
                DOM.avatarPreview.src = state.photoDataURL;
                DOM.avatarPreview.style.display = 'block';
            }
            if (DOM.avatarPlaceholder) DOM.avatarPlaceholder.style.display = 'none';
            if (DOM.avatarRemove) DOM.avatarRemove.style.display = 'flex';
            hideMessages(DOM);
        };
        reader.readAsDataURL(file);
    });

    // Eliminar foto
    if (DOM.avatarRemove) {
        DOM.avatarRemove.addEventListener('click', () => {
            state.photoDataURL = null;
            state.photoFile = null;
            if (DOM.photoInput) DOM.photoInput.value = '';
            if (DOM.avatarPreview) {
                DOM.avatarPreview.src = '';
                DOM.avatarPreview.style.display = 'none';
            }
            if (DOM.avatarPlaceholder) DOM.avatarPlaceholder.style.display = 'flex';
            if (DOM.avatarRemove) DOM.avatarRemove.style.display = 'none';
        });
    }
}

// ========================================================
// TOGGLE PASSWORD
// ========================================================

function setupPasswordToggles(DOM) {
    if (DOM.togglePassword && DOM.password) {
        DOM.togglePassword.addEventListener('click', () => {
            const type = DOM.password.type === 'password' ? 'text' : 'password';
            DOM.password.type = type;
            const icon = DOM.togglePassword.querySelector('.material-symbols-outlined');
            if (icon) icon.textContent = type === 'password' ? 'visibility' : 'visibility_off';
        });
    }

    if (DOM.toggleConfirm && DOM.confirmPassword) {
        DOM.toggleConfirm.addEventListener('click', () => {
            const type = DOM.confirmPassword.type === 'password' ? 'text' : 'password';
            DOM.confirmPassword.type = type;
            const icon = DOM.toggleConfirm.querySelector('.material-symbols-outlined');
            if (icon) icon.textContent = type === 'password' ? 'visibility' : 'visibility_off';
        });
    }
}

// ========================================================
// REGISTRO DE COLABORADOR
// ========================================================

function handleSubmit(DOM) {
    return async function(e) {
        e.preventDefault();
        
        if (state.isSubmitting) return;
        hideMessages(DOM);

        // ========================================================
        // 1. RECOLECTAR DATOS
        // ========================================================
        const formData = {
            firstName: DOM.firstName?.value?.trim() || '',
            lastName: DOM.lastName?.value?.trim() || '',
            email: DOM.email?.value?.trim() || '',
            role: DOM.role?.value || 'collaborator', // ✅ CAMBIADO de 'user' a 'collaborator'
            password: DOM.password?.value || '',
            confirmPassword: DOM.confirmPassword?.value || '',
            terms: DOM.terms?.checked || false,
            photoFile: state.photoFile,
            photoDataURL: state.photoDataURL
        };

        console.log('📝 Registrando colaborador con rol:', formData.role); // Debug

        // ========================================================
        // 2. VALIDAR CAMPOS
        // ========================================================
        
        const firstNameValidation = validations.firstName(formData.firstName);
        if (!firstNameValidation.valid) {
            showError(DOM, firstNameValidation.message);
            if (DOM.firstName) DOM.firstName.focus();
            return;
        }

        const lastNameValidation = validations.lastName(formData.lastName);
        if (!lastNameValidation.valid) {
            showError(DOM, lastNameValidation.message);
            if (DOM.lastName) DOM.lastName.focus();
            return;
        }

        const emailValidation = validations.email(formData.email);
        if (!emailValidation.valid) {
            showError(DOM, emailValidation.message);
            if (DOM.email) DOM.email.focus();
            return;
        }

        const passwordValidation = validations.password(formData.password);
        if (!passwordValidation.valid) {
            showError(DOM, passwordValidation.message);
            if (DOM.password) DOM.password.focus();
            return;
        }

        const confirmValidation = validations.confirmPassword(formData.confirmPassword, formData.password);
        if (!confirmValidation.valid) {
            showError(DOM, confirmValidation.message);
            if (DOM.confirmPassword) DOM.confirmPassword.focus();
            return;
        }

        const termsValidation = validations.terms(formData.terms);
        if (!termsValidation.valid) {
            showError(DOM, termsValidation.message);
            if (DOM.terms) DOM.terms.focus();
            return;
        }

        // ========================================================
        // 3. ENVIAR REGISTRO
        // ========================================================
        
        setLoading(DOM, true);

        try {
            const collaboratorData = {
                firstName: formData.firstName,
                lastName: formData.lastName,
                email: formData.email,
                photoURL: formData.photoDataURL || '',
                role: formData.role, // ✅ Ahora envía 'collaborator'
                isActive: true,
                provider: 'email'
            };

            console.log('📦 Enviando datos del colaborador:', collaboratorData); // Debug

            const result = await CollaboratorService.register(collaboratorData, formData.password);
            
            console.log('✅ Colaborador registrado exitosamente:', result);
            console.log('👤 Rol asignado:', result.collaboratorData?.role || result.userData?.role); // Debug

            showSuccess(DOM, `¡Colaborador ${formData.firstName} ${formData.lastName} registrado exitosamente!`);
            state.isSuccess = true;

            setTimeout(() => {
                resetForm(DOM);
            }, 3000);

        } catch (error) {
            console.error('❌ Error al registrar colaborador:', error);
            
            let errorMessage = error.message || 'Error al registrar el colaborador';
            
            if (errorMessage.includes('email-already-in-use') || errorMessage.includes('ya existe un usuario')) {
                errorMessage = 'Este correo electrónico ya está registrado.';
            } else if (errorMessage.includes('weak-password')) {
                errorMessage = 'La contraseña es muy débil. Debe tener al menos 6 caracteres.';
            } else if (errorMessage.includes('invalid-email')) {
                errorMessage = 'El correo electrónico no es válido.';
            }
            
            showError(DOM, errorMessage);
        } finally {
            setLoading(DOM, false);
        }
    };
}

// ========================================================
// NAVEGACIÓN
// ========================================================

function setupNavigation(DOM) {
    const backLink = document.querySelector('.create-collaborator-back-link');
    if (backLink) {
        backLink.addEventListener('click', (e) => {
            e.preventDefault();
            window.history.back();
        });
    }

    if (DOM.loginBtn) {
        DOM.loginBtn.addEventListener('click', () => {
            window.location.href = '/iniciarSesion';
        });
    }
}

// ========================================================
// INICIALIZACIÓN - EXPORTADA
// ========================================================

export function initCreateCollaborator() {
    // Esperar a que el DOM esté listo
    const DOM = getDOMRefs();
    
    // Verificar que los elementos esenciales existen
    if (!DOM.form) {
        console.warn('⚠️ Formulario no encontrado, esperando DOM...');
        // Intentar de nuevo después de un breve retraso
        setTimeout(() => {
            const newDOM = getDOMRefs();
            if (newDOM.form) {
                initCreateCollaborator();
            } else {
                console.error('❌ Formulario no encontrado después de reintentar');
            }
        }, 100);
        return;
    }

    // Inicializar planeta 3D
    initCreateCollaboratorPlanet();

    // Configurar avatar
    setupAvatar(DOM);

    // Configurar toggles de contraseña
    setupPasswordToggles(DOM);

    // Configurar navegación
    setupNavigation(DOM);

    // Configurar evento del formulario
    DOM.form.addEventListener('submit', handleSubmit(DOM));

    // Validaciones en tiempo real
    if (DOM.firstName) {
        DOM.firstName.addEventListener('blur', () => {
            const validation = validations.firstName(DOM.firstName.value);
            DOM.firstName.style.borderColor = (!validation.valid && DOM.firstName.value) ? '#ff6b6b' : '';
        });
    }

    if (DOM.email) {
        DOM.email.addEventListener('blur', () => {
            const validation = validations.email(DOM.email.value);
            DOM.email.style.borderColor = (!validation.valid && DOM.email.value) ? '#ff6b6b' : '';
        });
    }

    console.log('✅ CreateCollaborator inicializado');
}

// ========================================================
// AUTO-INICIALIZACIÓN
// ========================================================

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        if (document.getElementById('createCollaboratorForm')) {
            initCreateCollaborator();
        }
    });
} else {
    if (document.getElementById('createCollaboratorForm')) {
        initCreateCollaborator();
    }
}