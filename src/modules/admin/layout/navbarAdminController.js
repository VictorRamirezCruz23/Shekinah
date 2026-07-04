/* ========================================
   SHEKINAH ADMIN NAVBAR CONTROLLER
   Controlador del navbar para admin
   ======================================== */

import { AdminService } from '../../../services/adminService.js';

let state = {
  isMenuOpen: false,
  isScrolled: false,
  isInitialized: false,
  currentRoute: 'dashboard'
};

let elements = {};

/* ========================================
   FUNCIÓN PRINCIPAL - EXPORTADA
   ======================================== */

export function initShekinahAdminNavbar() {
  waitForNavbar().then(() => {
    cacheElements();
    
    if (!elements.navbar) {
      console.warn('⚠️ Admin Navbar no encontrado');
      return;
    }

    if (state.isInitialized) {
      return;
    }

    // Cargar datos del usuario
    loadUserData();

    // Vincular eventos
    bindEvents();
    
    // Manejar scroll
    handleScroll();

    // Sincronizar con la ruta actual
    syncWithRoute();

    state.isInitialized = true;
    console.log('✅ Admin Navbar inicializado');
  }).catch(error => {
    console.warn('⚠️ Admin Navbar no encontrado:', error);
  });
}

/* ========================================
   ESPERA A QUE EL NAVBAR EXISTA EN EL DOM
   ======================================== */

function waitForNavbar(maxAttempts = 30, interval = 100) {
  return new Promise((resolve, reject) => {
    let attempts = 0;

    const checkNavbar = () => {
      const navbar = document.getElementById('shekinahAdminNavbar');
      if (navbar) {
        resolve();
      } else {
        attempts++;
        if (attempts >= maxAttempts) {
          reject(new Error('Shekinah Admin Navbar no encontrado'));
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
    navbar: document.getElementById('shekinahAdminNavbar'),
    menuToggle: document.getElementById('shekinahAdminMenuToggle'),
    navMenu: document.getElementById('shekinahAdminNavMenu'),
    mobileMenu: document.getElementById('shekinahAdminMobileMenu'),
    navLinks: document.querySelectorAll('.shekinah-admin-nav-link'),
    avatar: document.getElementById('shekinahAdminAvatar'),
    userName: document.getElementById('adminUserName'),
    logoutBtn: document.getElementById('shekinahAdminLogout'),
    mobileLogoutBtn: document.getElementById('shekinahAdminMobileLogout'),
    body: document.body
  };
}

/* ========================================
   CARGAR DATOS DEL USUARIO
   ======================================== */

function loadUserData() {
  // Obtener sesión del admin
  const session = AdminService.getSession();
  
  if (session) {
    const userName = session.fullName || session.firstName || 'Administrador';
    if (elements.userName) {
      elements.userName.textContent = userName;
    }
    
    // Si tiene foto, mostrarla
    if (session.photoURL && elements.avatar) {
      elements.avatar.innerHTML = `<img src="${session.photoURL}" alt="Avatar">`;
    }
  }
}

/* ========================================
   VINCULA EVENTOS
   ======================================== */

function bindEvents() {
  // Menu móvil
  if (elements.menuToggle && elements.mobileMenu) {
    const newToggle = elements.menuToggle.cloneNode(true);
    if (elements.menuToggle.parentNode) {
      elements.menuToggle.parentNode.replaceChild(newToggle, elements.menuToggle);
      elements.menuToggle = newToggle;
    }
    elements.menuToggle.addEventListener('click', toggleMobileMenu);
  }

  // Scroll - animación de cambio de color
  window.addEventListener('scroll', handleScroll, { passive: true });

  // Cerrar menú al hacer clic en enlaces
  if (elements.navLinks) {
    elements.navLinks.forEach(link => {
      link.removeEventListener('click', handleNavClick);
      link.addEventListener('click', handleNavClick);
    });
  }

  // Click en el logo para ir al inicio
  const logo = document.querySelector('.shekinah-admin-logo-container');
  if (logo) {
    logo.addEventListener('click', () => {
      window.location.href = '/dashboard';
    });
  }

  // Click fuera del menú
  document.addEventListener('click', handleClickOutside);

  // Evento resize
  window.addEventListener('resize', handleResize);

  // Cerrar sesión
  if (elements.logoutBtn) {
    elements.logoutBtn.addEventListener('click', handleLogout);
  }

  if (elements.mobileLogoutBtn) {
    elements.mobileLogoutBtn.addEventListener('click', handleLogout);
  }

  // Escuchar cambios de ruta
  document.addEventListener('route:changed', (e) => {
    if (e.detail && e.detail.path) {
      updateActiveRoute(e.detail.path);
    }
  });

  // Escuchar cambios de autenticación
  document.addEventListener('auth:stateChanged', (e) => {
    if (e.detail) {
      loadUserData();
    }
  });
}

/* ========================================
   SINCORNIZAR CON RUTA ACTUAL
   ======================================== */

function syncWithRoute() {
  const currentPath = window.location.pathname;
  updateActiveRoute(currentPath);
}

/* ========================================
   ACTUALIZAR RUTA ACTIVA
   ======================================== */

function updateActiveRoute(path) {
  if (!elements.navLinks || elements.navLinks.length === 0) return;

  // Mapear rutas a data-route
  const routeMap = {
    '/dashboard': 'dashboard',
    '/admin/asistencias': 'asistencias',
    '/admin/colaboradores': 'colaboradores'
  };

  const route = routeMap[path] || 'dashboard';

  elements.navLinks.forEach(link => {
    const linkRoute = link.dataset.route;
    link.classList.toggle('active', linkRoute === route);
  });

  state.currentRoute = route;
}

/* ========================================
   MANEJA CLICK EN ENLACES DEL NAV
   ======================================== */

function handleNavClick(e) {
  e.preventDefault();
  
  const link = e.currentTarget;
  const href = link.getAttribute('href');
  
  if (href) {
    // Cerrar menú móvil
    closeMobileMenu();
    
    // Navegar usando el router
    if (window.navigateTo) {
      window.navigateTo(href);
    } else {
      window.location.href = href;
    }
  }
}

/* ========================================
   MENÚ MÓVIL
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
  
  const overlay = document.querySelector('.shekinah-admin-menu-overlay');
  if (overlay) {
    overlay.classList.remove('open');
    setTimeout(() => overlay.remove(), 300);
  }
}

function createOverlay() {
  let overlay = document.querySelector('.shekinah-admin-menu-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.className = 'shekinah-admin-menu-overlay';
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
   MANEJA CLICK FUERA DEL MENÚ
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
   CERRAR SESIÓN
   ======================================== */

async function handleLogout() {
  try {
    // Cerrar sesión
    await AdminService.logout();
    
    // Limpiar localStorage
    localStorage.removeItem('adminShekinah');
    
    // Redirigir al login
    window.location.href = '/iniciarSesion';
  } catch (error) {
    console.error('❌ Error al cerrar sesión:', error);
  }
}

/* ========================================
   REINICIALIZAR
   ======================================== */

export function reinitializeShekinahAdminNavbar() {
  cacheElements();
  if (!elements.navbar) return;
  bindEvents();
  syncWithRoute();
  handleScroll();
  loadUserData();
}

/* ========================================
   OBTENER ESTADO
   ======================================== */

export function getShekinahAdminNavbarState() {
  return { ...state };
}