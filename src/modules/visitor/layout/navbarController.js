/* ========================================
   SHEKINAH NAVBAR CONTROLLER
   Controlador del navbar con step indicators y autenticación
   ======================================== */

let state = {
  isMenuOpen: false,
  isScrolled: false,
  isInitialized: false,
  currentSlide: 0,
  isAuthenticated: false,
  userRole: null,
  userData: null
};

let elements = {};

/* ========================================
   FUNCION PRINCIPAL - EXPORTADA
   ======================================== */
export function initShekinahNavbar() {
  waitForNavbar().then(() => {
    cacheElements();
    
    if (!elements.navbar) {
      return;
    }

    if (state.isInitialized) {
      return;
    }

    // Escuchar cambios de autenticación
    setupAuthListener();
    
    bindEvents();
    syncWithStepIndicators();
    handleScroll();
    checkAuthState();

    state.isInitialized = true;
  }).catch(error => {
    // Error silencioso
  });
}

/* ========================================
   ESPERA A QUE EL NAVBAR EXISTA EN EL DOM
   ======================================== */
function waitForNavbar(maxAttempts = 30, interval = 100) {
  return new Promise((resolve, reject) => {
    let attempts = 0;

    const checkNavbar = () => {
      const navbar = document.getElementById('shekinahNavbar');
      if (navbar) {
        resolve();
      } else {
        attempts++;
        if (attempts >= maxAttempts) {
          reject(new Error('Shekinah Navbar no encontrado'));
        } else {
          setTimeout(checkNavbar, interval);
        }
      }
    };

    checkNavbar();
  });
}

/* ========================================
   CACHEA ELEMENTOS DEL DOM
   ======================================== */
function cacheElements() {
  elements = {
    navbar: document.getElementById('shekinahNavbar'),
    menuToggle: document.getElementById('shekinahMenuToggle'),
    navMenu: document.getElementById('shekinahNavMenu'),
    mobileMenu: document.getElementById('shekinahMobileMenu'),
    navLinks: document.querySelectorAll('.shekinah-nav-link'),
    homeNavLinks: document.querySelectorAll('.shekinah-home-link'),
    avatar: document.getElementById('shekinahUserAvatar'),
    body: document.body,
    brandTitle: document.querySelector('.shekinah-brand-title'),
    stepDots: document.querySelectorAll('.step-dot'),
    authActions: document.getElementById('shekinahAuthActions'),
    mobileAuthActions: document.getElementById('shekinahMobileAuthActions')
  };
}

/* ========================================
   CONFIGURAR LISTENER DE AUTENTICACIÓN
   ======================================== */
function setupAuthListener() {
  const handleAuthState = (e) => {
    const userData = e.detail;
    if (userData) {
      state.isAuthenticated = true;
      state.userRole = userData.role || 'collaborator';
      state.userData = userData;
    } else {
      state.isAuthenticated = false;
      state.userRole = null;
      state.userData = null;
    }
    updateNavbarForAuth();
  };

  const handleLogout = () => {
    state.isAuthenticated = false;
    state.userRole = null;
    state.userData = null;
    updateNavbarForAuth();
  };

  window.addEventListener('auth:stateChanged', handleAuthState);
  document.addEventListener('auth:stateChanged', handleAuthState);
  window.addEventListener('auth:logout', handleLogout);
  document.addEventListener('auth:logout', handleLogout);
}

/* ========================================
   VERIFICAR ESTADO DE AUTENTICACIÓN AL INICIAR
   ======================================== */
async function checkAuthState() {
  try {
    const { AuthService } = await import('../../../services/authService.js');
    const user = AuthService.getCurrentUser();
    if (user) {
      state.isAuthenticated = true;
      state.userRole = user.role || 'collaborator';
      state.userData = user;
    }
    updateNavbarForAuth();
  } catch (error) {
    console.warn('⚠️ No se pudo verificar autenticación:', error);
  }
}

/* ========================================
   ACTUALIZAR NAVBAR SEGÚN AUTENTICACIÓN
   ======================================== */
function updateNavbarForAuth() {
  if (!elements.navbar) return;

  const isLoggedIn = state.isAuthenticated;
  const role = state.userRole;

  const homeLinks = elements.navbar.querySelectorAll('.shekinah-home-link');
  const mobileHomeLinks = elements.navbar.querySelectorAll('.shekinah-mobile-home-link');
  const navCta = elements.navbar.querySelector('.shekinah-nav-cta');
  const mobileCta = elements.navbar.querySelector('.shekinah-mobile-cta');

  const authButtons = elements.navbar.querySelectorAll('.shekinah-auth-btn');
  const userGreeting = elements.navbar.querySelector('.shekinah-user-greeting');
  const adminLinks = elements.navbar.querySelectorAll('.shekinah-admin-link');
  const collaboratorLinks = elements.navbar.querySelectorAll('.shekinah-collaborator-link');
  const logoutBtn = elements.navbar.querySelector('.shekinah-logout-btn');
  const avatar = elements.navbar.querySelector('.shekinah-avatar');
  const avatarIcon = elements.navbar.querySelector('.shekinah-avatar-icon');
  const avatarImg = elements.navbar.querySelector('.shekinah-avatar-img');

  if (isLoggedIn) {
    homeLinks.forEach(link => link.style.display = 'none');
    mobileHomeLinks.forEach(link => link.style.display = 'none');
    if (navCta) navCta.style.display = 'none';
    if (mobileCta) mobileCta.style.display = 'none';

    authButtons.forEach(btn => btn.style.display = 'none');

    if (userGreeting) {
      const name = state.userData?.firstName || state.userData?.fullName || 'Usuario';
      userGreeting.innerHTML = `
        <span class="material-symbols-outlined" style="font-size: 18px; margin-right: 6px;">account_circle</span>
        ${name}
      `;
      userGreeting.style.display = 'flex';
    }

    if (role === 'admin' || role === 'super_admin') {
      adminLinks.forEach(link => link.style.display = 'flex');
      collaboratorLinks.forEach(link => link.style.display = 'none');
    } else if (role === 'collaborator') {
      collaboratorLinks.forEach(link => link.style.display = 'flex');
      adminLinks.forEach(link => link.style.display = 'none');
    } else {
      adminLinks.forEach(link => link.style.display = 'none');
      collaboratorLinks.forEach(link => link.style.display = 'none');
    }

    if (logoutBtn) {
      logoutBtn.style.display = 'flex';
      logoutBtn.removeEventListener('click', handleLogout);
      logoutBtn.addEventListener('click', handleLogout);
    }

    if (avatar) {
      const initials = state.userData?.initials || 'U';
      const photoURL = state.userData?.photoURL;
      
      if (photoURL) {
        if (avatarImg) {
          avatarImg.src = photoURL;
          avatarImg.style.display = 'block';
        }
        if (avatarIcon) avatarIcon.style.display = 'none';
      } else {
        if (avatarIcon) {
          avatarIcon.textContent = initials;
          avatarIcon.style.display = 'flex';
          avatarIcon.style.fontSize = '16px';
          avatarIcon.style.fontWeight = '600';
          avatarIcon.style.color = '#7AC6E6';
        }
        if (avatarImg) avatarImg.style.display = 'none';
      }
    }

  } else {
    homeLinks.forEach(link => link.style.display = 'flex');
    mobileHomeLinks.forEach(link => link.style.display = 'flex');
    if (navCta) navCta.style.display = '';
    if (mobileCta) mobileCta.style.display = '';

    authButtons.forEach(btn => btn.style.display = 'none');
    
    if (userGreeting) userGreeting.style.display = 'none';
    
    adminLinks.forEach(link => link.style.display = 'none');
    collaboratorLinks.forEach(link => link.style.display = 'none');
    
    if (logoutBtn) logoutBtn.style.display = 'none';

    if (avatar) {
      if (avatarIcon) {
        avatarIcon.textContent = 'person';
        avatarIcon.style.display = 'flex';
        avatarIcon.style.fontSize = '24px';
        avatarIcon.style.fontWeight = '400';
        avatarIcon.style.color = 'white';
      }
      if (avatarImg) avatarImg.style.display = 'none';
    }
  }

  updateMobileMenu();
}

/* ========================================
   ACTUALIZAR MENÚ MÓVIL
   ======================================== */
function updateMobileMenu() {
  if (!elements.mobileMenu) return;

  const isLoggedIn = state.isAuthenticated;
  const role = state.userRole;

  const mobileHomeLinks = elements.mobileMenu.querySelectorAll('.shekinah-mobile-home-link');
  const mobileAuthButtons = elements.mobileMenu.querySelectorAll('.shekinah-mobile-auth-btn');
  const mobileUserGreeting = elements.mobileMenu.querySelector('.shekinah-mobile-user-greeting');
  const mobileAdminLinks = elements.mobileMenu.querySelectorAll('.shekinah-mobile-admin-link');
  const mobileCollabLinks = elements.mobileMenu.querySelectorAll('.shekinah-mobile-collaborator-link');
  const mobileLogoutBtn = elements.mobileMenu.querySelector('.shekinah-mobile-logout-btn');

  if (isLoggedIn) {
    mobileHomeLinks.forEach(link => link.style.display = 'none');

    mobileAuthButtons.forEach(btn => btn.style.display = 'none');
    
    if (mobileUserGreeting) {
      const name = state.userData?.firstName || state.userData?.fullName || 'Usuario';
      mobileUserGreeting.innerHTML = `
        <span class="material-symbols-outlined" style="font-size: 20px; margin-right: 8px;">account_circle</span>
        ${name}
      `;
      mobileUserGreeting.style.display = 'flex';
    }

    if (role === 'admin' || role === 'super_admin') {
      mobileAdminLinks.forEach(link => link.style.display = 'flex');
      mobileCollabLinks.forEach(link => link.style.display = 'none');
    } else if (role === 'collaborator') {
      mobileCollabLinks.forEach(link => link.style.display = 'flex');
      mobileAdminLinks.forEach(link => link.style.display = 'none');
    } else {
      mobileAdminLinks.forEach(link => link.style.display = 'none');
      mobileCollabLinks.forEach(link => link.style.display = 'none');
    }

    if (mobileLogoutBtn) {
      mobileLogoutBtn.style.display = 'flex';
      mobileLogoutBtn.removeEventListener('click', handleLogout);
      mobileLogoutBtn.addEventListener('click', handleLogout);
    }

  } else {
    mobileHomeLinks.forEach(link => link.style.display = 'flex');

    mobileAuthButtons.forEach(btn => btn.style.display = 'none');
    
    if (mobileUserGreeting) mobileUserGreeting.style.display = 'none';
    mobileAdminLinks.forEach(link => link.style.display = 'none');
    mobileCollabLinks.forEach(link => link.style.display = 'none');
    if (mobileLogoutBtn) mobileLogoutBtn.style.display = 'none';
  }
}

/* ========================================
   MANEJAR LOGOUT
   ======================================== */
async function handleLogout(e) {
  e.preventDefault();
  
  try {
    const { confirmAction, showSuccess, showError } = await import('../../../utils/alerts.js');
    const confirmed = await confirmAction({
      title: '¿Cerrar sesión?',
      text: 'Se cerrará tu sesión actual en el portal de SHEKINAH Logistics.',
      confirmText: 'Sí, cerrar sesión',
      cancelText: 'Cancelar',
      confirmColor: '#EF4444',
      icon: 'warning',
    });
    if (!confirmed) return;

    const { AuthService } = await import('../../../services/authService.js');
    await AuthService.logout();
    
    state.isAuthenticated = false;
    state.userRole = null;
    state.userData = null;
    
    window.dispatchEvent(new CustomEvent('auth:logout'));
    document.dispatchEvent(new CustomEvent('auth:logout'));

    await showSuccess('Sesión cerrada', 'Has salido del portal correctamente.', 1400);
    window.location.href = '/';
  } catch (error) {
    console.error('❌ Error al cerrar sesión:', error);
    const { showError } = await import('../../../utils/alerts.js');
    await showError('Error al cerrar sesión', error.message || 'Intenta nuevamente.');
  }
}

/* ========================================
   VINCULA EVENTOS - SIMPLIFICADO
   ======================================== */
function bindEvents() {
  // Menu movil
  if (elements.menuToggle && elements.mobileMenu) {
    const newToggle = elements.menuToggle.cloneNode(true);
    if (elements.menuToggle.parentNode) {
      elements.menuToggle.parentNode.replaceChild(newToggle, elements.menuToggle);
      elements.menuToggle = newToggle;
    }
    elements.menuToggle.addEventListener('click', toggleMobileMenu);
  }

  // Avatar click
  if (elements.avatar) {
    elements.avatar.removeEventListener('click', handleAvatarClick);
    elements.avatar.addEventListener('click', handleAvatarClick);
  }

  // Scroll
  window.addEventListener('scroll', handleScroll, { passive: true });

  // Sincronizar con step indicators
  let rafId = null;
  const syncHandler = () => {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(() => {
      syncWithStepIndicators();
      rafId = null;
    });
  };
  
  const container = document.getElementById('scrollContainer');
  if (container) {
    container.addEventListener('scroll', syncHandler, { passive: true });
  }

  // ✅ MANEJAR CLICKS EN ENLACES DEL NAV - CORREGIDO
  if (elements.navLinks) {
    elements.navLinks.forEach(link => {
      link.removeEventListener('click', handleNavClick);
      link.addEventListener('click', handleNavClick);
    });
  }

  // Click en el logo
  if (elements.brandTitle) {
    elements.brandTitle.addEventListener('click', () => {
      goToSlide(0);
    });
  }

  // Click fuera del menu
  document.addEventListener('click', handleClickOutside);

  // Evento resize
  window.addEventListener('resize', handleResize);

  // Escuchar cambios de slide
  document.addEventListener('slide:changed', (e) => {
    if (e.detail && e.detail.index !== undefined) {
      state.currentSlide = e.detail.index;
      updateActiveNavLink(state.currentSlide);
      updateStepDots(state.currentSlide);
    }
  });
}

/* ========================================
   MANEJAR CLICK EN ENLACES DEL NAV - CORREGIDO
   ======================================== */
function handleNavClick(e) {
  const link = e.currentTarget;
  
  // Si tiene href y no es un botón de slide
  const href = link.getAttribute('href');
  if (href && href !== '#' && href !== '') {
    e.preventDefault();
    e.stopPropagation();
    closeMobileMenu();
    if (typeof window.navigateTo === 'function') {
      window.navigateTo(href);
    } else {
      window.location.href = href;
    }
    return;
  }
  
  // Si tiene data-nav (slides del home)
  const slideIndex = parseInt(link.dataset.nav);
  if (!isNaN(slideIndex)) {
    e.preventDefault();
    closeMobileMenu();
    
    if (window.location.pathname === '/' && typeof window.goToHomeSlide === 'function') {
      window.goToHomeSlide(slideIndex);
    } else if (typeof window.navigateTo === 'function') {
      window.navigateTo(`/?slide=${slideIndex}`);
    } else {
      window.location.href = `/?slide=${slideIndex}`;
    }
  }
}

/* ========================================
   MANEJAR CLICK EN AVATAR
   ======================================== */
function handleAvatarClick(e) {
  e.preventDefault();
  
  let targetPath = '/iniciarSesion';
  if (state.isAuthenticated) {
    if (state.userRole === 'admin' || state.userRole === 'super_admin') {
      targetPath = '/dashboard';
    } else if (state.userRole === 'collaborator') {
      targetPath = '/asistencia';
    } else {
      targetPath = '/';
    }
  }

  if (typeof window.navigateTo === 'function') {
    window.navigateTo(targetPath);
  } else {
    window.location.href = targetPath;
  }
}

/* ========================================
   SINCRONIZAR CON STEP INDICATORS
   ======================================== */
function syncWithStepIndicators() {
  // Usamos el evento slide:changed para mantener sincronizado
}

/* ========================================
   ACTUALIZAR STEP DOTS
   ======================================== */
function updateStepDots(index) {
  if (!elements.stepDots || elements.stepDots.length === 0) return;
  
  elements.stepDots.forEach((dot, i) => {
    dot.classList.toggle('active', i === index);
  });
}

/* ========================================
   NAVEGACIÓN A SLIDE
   ======================================== */
function goToSlide(index) {
  const totalSlides = elements.stepDots.length || 5;
  if (index < 0 || index >= totalSlides) return;

  const event = new CustomEvent('navigate:toSlide', { 
    detail: { index: index } 
  });
  document.dispatchEvent(event);

  state.currentSlide = index;
  updateActiveNavLink(index);
  updateStepDots(index);
  closeMobileMenu();
}

/* ========================================
   ACTUALIZA ENLACE ACTIVO DEL NAV
   ======================================== */
function updateActiveNavLink(index) {
  if (!elements.navLinks || elements.navLinks.length === 0) return;

  elements.navLinks.forEach(link => {
    const linkIndex = parseInt(link.dataset.nav);
    link.classList.toggle('active', linkIndex === index);
  });
}

/* ========================================
   MENU MOVIL
   ======================================== */
function toggleMobileMenu() {
  if (!elements.mobileMenu || !elements.menuToggle) return;

  const isOpen = elements.mobileMenu.classList.contains('open');
  
  if (isOpen) {
    closeMobileMenu();
  } else {
    openMobileMenu();
  }
}

function openMobileMenu() {
  elements.mobileMenu.classList.add('open');
  elements.menuToggle.textContent = 'close';
  state.isMenuOpen = true;
  elements.body.style.overflow = 'hidden';
  createOverlay();
}

function closeMobileMenu() {
  elements.mobileMenu.classList.remove('open');
  elements.menuToggle.textContent = 'menu';
  state.isMenuOpen = false;
  elements.body.style.overflow = '';
  
  const overlay = document.querySelector('.shekinah-menu-overlay');
  if (overlay) {
    overlay.classList.remove('open');
    setTimeout(() => overlay.remove(), 300);
  }
}

function createOverlay() {
  let overlay = document.querySelector('.shekinah-menu-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.className = 'shekinah-menu-overlay';
    document.body.appendChild(overlay);
    overlay.addEventListener('click', closeMobileMenu);
  }
  overlay.classList.add('open');
}

/* ========================================
   MANEJA EVENTO SCROLL
   ======================================== */
function handleScroll() {
  if (!elements.navbar) return;

  const scrolled = window.scrollY > 30;

  if (scrolled !== state.isScrolled) {
    state.isScrolled = scrolled;
    elements.navbar.classList.toggle('scrolled', scrolled);
  }
}

/* ========================================
   MANEJA CLICK FUERA DEL MENU
   ======================================== */
function handleClickOutside(event) {
  if (!state.isMenuOpen) return;

  const isClickInsideMenu = elements.mobileMenu?.contains(event.target);
  const isClickOnToggle = elements.menuToggle?.contains(event.target);

  if (!isClickInsideMenu && !isClickOnToggle) {
    closeMobileMenu();
  }
}

/* ========================================
   MANEJA RESIZE
   ======================================== */
function handleResize() {
  if (window.innerWidth > 850 && state.isMenuOpen) {
    closeMobileMenu();
  }
}

/* ========================================
   REINICIALIZAR
   ======================================== */
export function reinitializeShekinahNavbar() {
  cacheElements();
  if (!elements.navbar) return;
  bindEvents();
  syncWithStepIndicators();
  handleScroll();
  checkAuthState();
}

/* ========================================
   OBTENER ESTADO
   ======================================== */
export function getShekinahNavbarState() {
  return { ...state };
}