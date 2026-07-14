/* FILE: createAdminController.js */
/* SHEKINAH - Controlador para la creación de administradores */

import { AdminService } from '../../../services/adminService.js';

// ========================================================
// PLANETA 3D - Función local
// ========================================================

let planetInitialized = false;

function initCreateAdminPlanet() {
    if (planetInitialized) return;
    planetInitialized = true;

    if (typeof THREE === 'undefined') {
        loadThreeJs();
        return;
    }

    createAdminGlobe();
}

function loadThreeJs() {
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
    script.onload = () => {
        createAdminGlobe();
    };
    script.onerror = () => {
        console.warn('Three.js no pudo cargarse para crear administrador');
    };
    document.head.appendChild(script);
}

function createAdminGlobe() {
    const container = document.getElementById('create-admin-three-canvas');
    if (!container) return;

    container.innerHTML = '';

    if (typeof THREE === 'undefined') {
        console.warn('Three.js no disponible para crear administrador');
        return;
    }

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

    const earthGroup = new THREE.Group();
    scene.add(earthGroup);

    const geo = new THREE.SphereGeometry(1, 128, 128);

    const oceanMat = new THREE.MeshStandardMaterial({
        color: 0x0a2a3a,
        emissive: 0x031a22,
        emissiveIntensity: 0.12,
        roughness: 0.6,
        metalness: 0.4,
    });
    const ocean = new THREE.Mesh(geo, oceanMat);
    earthGroup.add(ocean);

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

    const wireMat = new THREE.MeshBasicMaterial({
        color: 0x2a6a8a,
        wireframe: true,
        transparent: true,
        opacity: 0.05,
    });
    const wire = new THREE.Mesh(geo, wireMat);
    wire.scale.set(1.008, 1.008, 1.008);
    earthGroup.add(wire);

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

    const ringPts = [];
    for (let i = 0; i <= 360; i += 6) {
        const rad = i * Math.PI / 180;
        ringPts.push(new THREE.Vector3(Math.cos(rad) * 1.15, 0.02, Math.sin(rad) * 1.15));
    }
    const ringGeo = new THREE.BufferGeometry().setFromPoints(ringPts);
    const ringMat = new THREE.LineBasicMaterial({ color: 0x1a5a7a });
    const ring = new THREE.LineLoop(ringGeo, ringMat);
    earthGroup.add(ring);

    const ring2Pts = [];
    for (let i = 0; i <= 360; i += 5) {
        const rad = i * Math.PI / 180;
        ring2Pts.push(new THREE.Vector3(Math.cos(rad) * 1.18, Math.sin(rad * 2) * 0.08, Math.sin(rad) * 1.18));
    }
    const ring2Geo = new THREE.BufferGeometry().setFromPoints(ring2Pts);
    const ring2Mat = new THREE.LineBasicMaterial({ color: 0x0f4a6a });
    const ring2 = new THREE.LineLoop(ring2Geo, ring2Mat);
    earthGroup.add(ring2);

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
// DOM REFS
// ========================================================

function getDOMRefs() {
    return {
        form: document.getElementById('createAdminForm'),
        firstName: document.getElementById('createAdminFirstName'),
        lastName: document.getElementById('createAdminLastName'),
        email: document.getElementById('createAdminEmail'),
        phone: document.getElementById('createAdminPhone'),
        password: document.getElementById('createAdminPassword'),
        confirmPassword: document.getElementById('createAdminConfirmPassword'),
        terms: document.getElementById('createAdminTerms'),
        btn: document.getElementById('createAdminBtn'),
        btnText: document.querySelector('#createAdminBtn .create-admin-btn-text'),
        btnLoader: document.getElementById('createAdminLoader'),
        error: document.getElementById('createAdminError'),
        errorMessage: document.getElementById('createAdminErrorMessage'),
        success: document.getElementById('createAdminSuccess'),
        successMessage: document.getElementById('createAdminSuccessMessage'),
        togglePassword: document.getElementById('createAdminTogglePassword'),
        toggleConfirm: document.getElementById('createAdminToggleConfirm'),
        loginBtn: document.getElementById('createAdminLoginBtn'),
        
        avatar: document.getElementById('createAdminAvatar'),
        avatarPreview: document.getElementById('createAdminAvatarPreview'),
        avatarPlaceholder: document.getElementById('createAdminAvatarPlaceholder'),
        photoInput: document.getElementById('createAdminPhotoInput'),
        avatarRemove: document.getElementById('createAdminAvatarRemove'),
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
    DOM.successMessage.textContent = message || 'Administrador registrado exitosamente';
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
        console.warn('photoInput no encontrado, omitiendo setupAvatar');
        return;
    }

    DOM.photoInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const validation = validations.photo(file);
        if (!validation.valid) {
            showError(DOM, validation.message);
            if (typeof Swal !== 'undefined') {
                Swal.fire({
                    icon: 'warning',
                    title: 'Formato no soportado',
                    text: validation.message,
                    confirmButtonText: 'Entendido'
                });
            }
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
// REGISTRO DE ADMINISTRADOR - CON SWEETALERT
// ========================================================

function handleSubmit(DOM) {
    return async function(e) {
        e.preventDefault();
        
        if (state.isSubmitting) return;
        hideMessages(DOM);

        const formData = {
            firstName: DOM.firstName?.value?.trim() || '',
            lastName: DOM.lastName?.value?.trim() || '',
            email: DOM.email?.value?.trim() || '',
            phone: DOM.phone?.value?.trim() || '',
            password: DOM.password?.value || '',
            confirmPassword: DOM.confirmPassword?.value || '',
            terms: DOM.terms?.checked || false,
            photoFile: state.photoFile,
            photoDataURL: state.photoDataURL
        };

        // Validaciones
        const firstNameValidation = validations.firstName(formData.firstName);
        if (!firstNameValidation.valid) {
            showError(DOM, firstNameValidation.message);
            if (typeof Swal !== 'undefined') {
                Swal.fire({
                    icon: 'warning',
                    title: 'Nombre requerido',
                    text: firstNameValidation.message,
                    confirmButtonText: 'Entendido'
                });
            }
            if (DOM.firstName) DOM.firstName.focus();
            return;
        }

        const lastNameValidation = validations.lastName(formData.lastName);
        if (!lastNameValidation.valid) {
            showError(DOM, lastNameValidation.message);
            if (typeof Swal !== 'undefined') {
                Swal.fire({
                    icon: 'warning',
                    title: 'Apellido requerido',
                    text: lastNameValidation.message,
                    confirmButtonText: 'Entendido'
                });
            }
            if (DOM.lastName) DOM.lastName.focus();
            return;
        }

        const emailValidation = validations.email(formData.email);
        if (!emailValidation.valid) {
            showError(DOM, emailValidation.message);
            if (typeof Swal !== 'undefined') {
                Swal.fire({
                    icon: 'warning',
                    title: 'Correo inválido',
                    text: emailValidation.message,
                    confirmButtonText: 'Entendido'
                });
            }
            if (DOM.email) DOM.email.focus();
            return;
        }

        const passwordValidation = validations.password(formData.password);
        if (!passwordValidation.valid) {
            showError(DOM, passwordValidation.message);
            if (typeof Swal !== 'undefined') {
                Swal.fire({
                    icon: 'warning',
                    title: 'Contraseña muy corta',
                    text: passwordValidation.message,
                    confirmButtonText: 'Entendido'
                });
            }
            if (DOM.password) DOM.password.focus();
            return;
        }

        const confirmValidation = validations.confirmPassword(formData.confirmPassword, formData.password);
        if (!confirmValidation.valid) {
            showError(DOM, confirmValidation.message);
            if (typeof Swal !== 'undefined') {
                Swal.fire({
                    icon: 'warning',
                    title: 'Contraseñas no coinciden',
                    text: confirmValidation.message,
                    confirmButtonText: 'Entendido'
                });
            }
            if (DOM.confirmPassword) DOM.confirmPassword.focus();
            return;
        }

        const termsValidation = validations.terms(formData.terms);
        if (!termsValidation.valid) {
            showError(DOM, termsValidation.message);
            if (typeof Swal !== 'undefined') {
                Swal.fire({
                    icon: 'warning',
                    title: 'Términos requeridos',
                    text: termsValidation.message,
                    confirmButtonText: 'Entendido'
                });
            }
            if (DOM.terms) DOM.terms.focus();
            return;
        }

        setLoading(DOM, true);

        try {
            const adminData = {
                firstName: formData.firstName,
                lastName: formData.lastName,
                email: formData.email,
                photoURL: formData.photoDataURL || '',
                isActive: true,
                provider: 'email',
                phone: formData.phone
            };

            console.log('📝 Datos a enviar:', adminData);

            const result = await AdminService.register(adminData, formData.password);
            
            console.log('✅ Resultado del registro:', result);
            console.log('📦 Admin creado:', result.adminData);

            showSuccess(DOM, `Administrador ${formData.firstName} ${formData.lastName} registrado exitosamente`);
            state.isSuccess = true;

            if (typeof Swal !== 'undefined') {
                await Swal.fire({
                    icon: 'success',
                    title: 'Registro exitoso',
                    html: `
                        <div style="text-align:center; padding:4px 0;">
                            <span class="material-symbols-outlined" style="font-size:2.8rem; color:var(--shekinah-accent-light, #7AC6E6); margin-bottom:6px; display:block;">
                                admin_panel_settings
                            </span>
                            <p style="color:var(--shekinah-accent-light, #7AC6E6); font-weight:600; font-size:0.95rem; margin-bottom:4px;">
                                ${formData.firstName} ${formData.lastName}
                            </p>
                            <p style="color:rgba(255,255,255,0.5); font-size:0.75rem; margin-bottom:4px;">
                                <span style="display:inline-block; background:rgba(62,146,204,0.1); padding:2px 12px; border-radius:20px; border:1px solid rgba(62,146,204,0.1);">
                                    Administrador
                                </span>
                            </p>
                            <p style="color:rgba(255,255,255,0.3); font-size:0.65rem; margin-top:6px;">
                                ${formData.email}
                            </p>
                        </div>
                    `,
                    confirmButtonText: 'Ir al Dashboard',
                    timer: 4000,
                    timerProgressBar: true
                });
            }

            setTimeout(() => {
                resetForm(DOM);
                window.location.href = '/dashboard';
            }, 500);

        } catch (error) {
            console.error('❌ Error al registrar administrador:', error);
            console.error('📋 Stack trace:', error.stack);
            
            let errorMessage = error.message || 'Error al registrar el administrador';
            
            if (errorMessage.includes('email-already-in-use') || errorMessage.includes('ya existe')) {
                errorMessage = 'Este correo electrónico ya está registrado como administrador.';
            } else if (errorMessage.includes('weak-password')) {
                errorMessage = 'La contraseña es muy débil. Debe tener al menos 6 caracteres.';
            } else if (errorMessage.includes('invalid-email')) {
                errorMessage = 'El correo electrónico no es válido.';
            } else if (errorMessage.includes('network-request-failed')) {
                errorMessage = 'Error de conexión. Verifica tu internet.';
            }
            
            showError(DOM, errorMessage);
            
            if (typeof Swal !== 'undefined') {
                Swal.fire({
                    icon: 'error',
                    title: 'Error de registro',
                    text: errorMessage,
                    confirmButtonText: 'Intentar de nuevo'
                });
            }
            
        } finally {
            setLoading(DOM, false);
        }
    };
}

// ========================================================
// NAVEGACIÓN
// ========================================================

function setupNavigation(DOM) {
    const backLink = document.querySelector('.create-admin-back-link');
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

export function initCreateAdmin() {
    document.documentElement.style.overflow = 'auto';
    document.body.style.overflow = 'auto';
    
    const app = document.getElementById('app');
    if (app) {
        app.style.height = 'auto';
        app.style.overflow = 'visible';
        app.style.minHeight = '100vh';
    }
    
    const mainContent = document.querySelector('.main-content');
    if (mainContent) {
        mainContent.style.height = 'auto';
        mainContent.style.overflow = 'visible';
        mainContent.style.minHeight = 'calc(100vh - 80px)';
    }

    const DOM = getDOMRefs();
    
    if (!DOM.form) {
        console.warn('Formulario no encontrado, esperando DOM...');
        setTimeout(() => {
            const newDOM = getDOMRefs();
            if (newDOM.form) {
                initCreateAdmin();
            } else {
                console.error('Formulario no encontrado después de reintentar');
            }
        }, 100);
        return;
    }

    initCreateAdminPlanet();
    setupAvatar(DOM);
    setupPasswordToggles(DOM);
    setupNavigation(DOM);
    DOM.form.addEventListener('submit', handleSubmit(DOM));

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
}

// ========================================================
// AUTO-INICIALIZACIÓN
// ========================================================

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        if (document.getElementById('createAdminForm')) {
            initCreateAdmin();
        }
    });
} else {
    if (document.getElementById('createAdminForm')) {
        initCreateAdmin();
    }
}