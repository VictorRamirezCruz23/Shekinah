/* FILE: loginController.js */
/* SHEKINAH - Login para Administradores y Colaboradores */

// ========================================================
// LOGIN - DUAL (ADMIN Y COLABORADOR)
// ========================================================

function setupLoginForm() {
    console.log('Configurando formulario de login...');

    const form = document.getElementById('loginForm');
    const emailInput = document.getElementById('loginUser');
    const passwordInput = document.getElementById('loginPassword');
    const btn = document.getElementById('loginBtn');
    const btnText = document.querySelector('#loginBtn .login-btn-text');
    const btnLoader = document.getElementById('loginLoader');
    const error = document.getElementById('loginError');
    const errorMessage = document.getElementById('loginErrorMessage');
    const togglePassword = document.getElementById('togglePassword');

    if (!form) {
        console.error('Formulario de login NO encontrado');
        return;
    }

    console.log('Formulario de login encontrado');

    if (togglePassword && passwordInput) {
        togglePassword.addEventListener('click', () => {
            const type = passwordInput.type === 'password' ? 'text' : 'password';
            passwordInput.type = type;
            const icon = togglePassword.querySelector('.material-symbols-outlined');
            if (icon) icon.textContent = type === 'password' ? 'visibility' : 'visibility_off';
        });
    }

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        console.log('Formulario enviado');

        error.style.display = 'none';
        error.classList.remove('show');

        const email = emailInput?.value?.trim() || '';
        const password = passwordInput?.value || '';

        console.log('Email:', email);

        if (!email) {
            showError(error, errorMessage, 'Por favor ingresa tu correo electrónico');
            Swal.fire({
                icon: 'warning',
                title: 'Correo requerido',
                text: 'Por favor ingresa tu correo electrónico',
                confirmButtonText: 'Entendido',
                customClass: {
                    popup: 'swal2-popup'
                }
            });
            emailInput?.focus();
            return;
        }

        if (!email.includes('@') || !email.includes('.')) {
            showError(error, errorMessage, 'Por favor ingresa un correo electrónico válido');
            Swal.fire({
                icon: 'warning',
                title: 'Correo inválido',
                text: 'Por favor ingresa un correo electrónico válido (ejemplo: usuario@dominio.com)',
                confirmButtonText: 'Entendido',
                customClass: {
                    popup: 'swal2-popup'
                }
            });
            emailInput?.focus();
            return;
        }

        if (!password || password.length < 6) {
            showError(error, errorMessage, 'La contraseña debe tener al menos 6 caracteres');
            Swal.fire({
                icon: 'warning',
                title: 'Contraseña muy corta',
                text: 'La contraseña debe tener al menos 6 caracteres',
                confirmButtonText: 'Entendido',
                customClass: {
                    popup: 'swal2-popup'
                }
            });
            passwordInput?.focus();
            return;
        }

        btn.classList.add('loading');
        if (btnText) btnText.style.display = 'none';
        if (btnLoader) btnLoader.style.display = 'flex';
        btn.disabled = true;

        try {
            const { AdminService } = await import('../../../services/adminService.js');
            const { CollaboratorService } = await import('../../../services/collaboratorService.js');
            
            console.log('Intentando login...');
            
            let userData = null;
            let role = null;
            let loginSuccess = false;

            try {
                console.log('Intentando como Administrador...');
                const adminResult = await AdminService.login(email, password);
                userData = adminResult.adminData;
                role = userData.role || 'admin';
                loginSuccess = true;
                console.log('Login exitoso como Administrador:', role);
            } catch (adminError) {
                console.warn('No ingresó como Administrador:', adminError?.message || adminError);
                
                try {
                    const collaboratorResult = await CollaboratorService.login(email, password);
                    userData = collaboratorResult.collaboratorData;
                    role = userData.role || 'collaborator';
                    loginSuccess = true;
                    console.log('Login exitoso como Colaborador');
                } catch (collabError) {
                    console.error('Error en login de Colaborador:', collabError);
                    throw new Error('Credenciales incorrectas o usuario no registrado');
                }
            }

            if (!loginSuccess || !userData) {
                throw new Error('No se pudo obtener la información del usuario');
            }

            const sessionData = {
                id: userData.id,
                firstName: userData.firstName || '',
                lastName: userData.lastName || '',
                email: userData.email || '',
                photoURL: userData.photoURL || '',
                role: role,
                isActive: userData.isActive !== undefined ? userData.isActive : true,
                provider: userData.provider || 'email',
                emailVerified: userData.emailVerified || false,
                fullName: `${userData.firstName || ''} ${userData.lastName || ''}`.trim() || 'Usuario',
                initials: ((userData.firstName || '')[0] + (userData.lastName || '')[0]).toUpperCase() || 'U'
            };

            localStorage.setItem('shekinahSession', JSON.stringify(sessionData));
            console.log('Sesión guardada:', sessionData);

            const oldKeys = [
                'adminShekinah', 
                'collaboratorShekinah',
                'shekinah-user-type',
                'shekinah-user-role',
                'shekinah-user-name',
                'admin-shekinah-session',
                'shekinah-auth-token'
            ];
            oldKeys.forEach(key => {
                if (localStorage.getItem(key) !== null) {
                    localStorage.removeItem(key);
                    console.log(`Key eliminada: ${key}`);
                }
            });

            window.dispatchEvent(new CustomEvent('auth:stateChanged', { detail: sessionData }));

            const roleName = role === 'admin' || role === 'super_admin' ? 'Administrador' : 'Colaborador';
            await Swal.fire({
                icon: 'success',
                title: 'Bienvenido',
                html: `
                    <div style="text-align:center; padding:4px 0;">
                        <span class="material-symbols-outlined" style="font-size:2.8rem; color:var(--shekinah-accent-light, #7AC6E6); margin-bottom:6px; display:block;">
                            verified
                        </span>
                        <p style="color:var(--shekinah-accent-light, #7AC6E6); font-weight:600; font-size:0.95rem; margin-bottom:4px;">
                            ${sessionData.fullName}
                        </p>
                        <p style="color:rgba(255,255,255,0.5); font-size:0.75rem; margin-bottom:4px;">
                            <span style="display:inline-block; background:rgba(62,146,204,0.1); padding:2px 12px; border-radius:20px; border:1px solid rgba(62,146,204,0.1);">
                                ${roleName}
                            </span>
                        </p>
                        <p style="color:rgba(255,255,255,0.3); font-size:0.65rem; margin-top:6px;">
                            ${userData.email || ''}
                        </p>
                    </div>
                `,
                confirmButtonText: 'Continuar',
                timer: 3000,
                timerProgressBar: true,
                customClass: {
                    popup: 'swal2-popup'
                }
            });

            const targetRoute =
                role === 'admin' || role === 'super_admin'
                    ? '/dashboard'
                    : role === 'collaborator'
                      ? '/asistencia'
                      : '/';

            if (typeof window.navigateTo === 'function') {
                await window.navigateTo(targetRoute);
            } else {
                window.location.href = targetRoute;
            }

        } catch (err) {
            console.error('Error en el login:', err);
            
            let errorMsg = err.message || 'Error al iniciar sesión';
            
            if (err.code === 'auth/user-not-found') {
                errorMsg = 'No existe un usuario con este correo electrónico';
            } else if (err.code === 'auth/wrong-password') {
                errorMsg = 'Contraseña incorrecta. Por favor intenta nuevamente';
            } else if (err.code === 'auth/invalid-email') {
                errorMsg = 'Correo electrónico inválido';
            } else if (err.code === 'auth/too-many-requests') {
                errorMsg = 'Demasiados intentos. Intenta más tarde';
            } else if (err.code === 'auth/network-request-failed') {
                errorMsg = 'Error de conexión. Verifica tu internet';
            } else if (err.message) {
                errorMsg = err.message;
            }
            
            showError(error, errorMessage, errorMsg);

            Swal.fire({
                icon: 'error',
                title: 'Error de inicio de sesión',
                text: errorMsg,
                confirmButtonText: 'Intentar de nuevo',
                customClass: {
                    popup: 'swal2-popup'
                }
            });

        } finally {
            btn.classList.remove('loading');
            if (btnText) btnText.style.display = 'inline';
            if (btnLoader) btnLoader.style.display = 'none';
            btn.disabled = false;
        }
    });

    console.log('Login configurado correctamente');
}

function showError(error, errorMessage, message) {
    if (error) {
        error.style.display = 'flex';
        error.classList.add('show');
    }
    if (errorMessage) {
        errorMessage.textContent = message;
    }
}

// ========================================================
// EXPORTACIÓN ÚNICA
// ========================================================

export function initLoginController() {
    setupLoginForm();
}

export function cleanupLogin() {}