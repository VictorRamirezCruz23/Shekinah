# Arquitectura Actual — SHEKINAH Logistics

> Estado documentado tras la auditoría inicial del repositorio.

---

## 1. Stack Tecnológico

- **Bundler / Dev Server:** Vite `^8.0.12` (`type: "module"`).
- **Frontend:** Vanilla JavaScript (ES Modules), HTML parciales servidos desde `public/modules/`, CSS modular importado desde `src/css/main.css`.
- **Backend / Infraestructura:** Firebase (`shekinah-mx`)
  - **Firebase Hosting:** Configurado en `firebase.json` sirviendo `dist/` con `cleanUrls: true` y rewrite `** -> /index.html`.
  - **Firebase Firestore:** Base de datos documental (reglas en `firestore.rules`, índices en `firestore.indexes.json`).
  - **Firebase Auth:** Proveedor `emailPassword`.
  - **SDK:** Actualmente cargado vía URLs remotas de `gstatic.com/firebasejs/11.0.1/` en lugar de dependencia `npm`.
- **Librerías Externas vía CDN:**
  - Three.js (`r125` en `index.html`, fallback `r128` en controladores).
  - SweetAlert2 v11 (`cdn.jsdelivr.net`).
  - AOS 2.3.1 y Swiper (inyectados dinámicamente desde `unpkg.com` en `src/main.js`).
  - Google Fonts (`Hanken Grotesk`, `Work Sans`, `JetBrains Mono`, `Material Symbols Outlined` duplicado) y Font Awesome 6.4.0.

---

## 2. Estructura de Carpetas

```text
Shekinah/
├── index.html                  # Punto de entrada SPA
├── package.json                # Scripts Vite (dev, build, preview)
├── firebase.json               # Hosting (dist/), Firestore y Auth
├── firestore.rules             # Reglas de seguridad Firestore
├── .firebaserc                 # Proyecto Firebase: shekinah-mx
├── AGENTS.md                   # Reglas para agentes y equipo
├── docs/                       # Documentación del proyecto
├── public/
│   ├── 404.html                # Plantilla default de Firebase CLI
│   ├── manifest.json           # Web App Manifest (PWA)
│   ├── assets/
│   │   ├── icons/              # Logos PNG (192, 512, logoApp, logoShekinah)
│   │   └── img/                # Imágenes y SVGs (image.png, avionrelleno.png, logoShekinah.svg, mundo.svg)
│   └── modules/                # Plantillas HTML cargadas por fetch()
│       ├── visitor/            # home, login, layout (navbar, footer)
│       ├── admin/              # homeAdmin, adminAsistencias, createAdmin, createCollaborator, layout (navbarAdmin)
│       └── collaborator/       # asistencia
└── src/
    ├── main.js                 # Bootstrap: scripts externos -> layout -> navbar -> footer -> router
    ├── router/
    │   ├── router.js           # SPA router con History API y guards por localStorage
    │   └── routes.js           # Mapa de rutas -> vista HTML + controlador JS
    ├── classes/                # Modelos de dominio (adminModel, collaboratorModel, asistenciaModel)
    ├── repositories/           # Acceso a Firestore/Auth (admin, collaborator, asistencia)
    ├── services/               # Lógica de negocio y caché IndexedDB (auth, admin, collaborator, asistencia, cache)
    ├── modules/                # Controladores JS por vista
    └── css/
        ├── main.css            # Entrypoint CSS que importa todas las hojas
        ├── base/               # variables.css, reset.css
        ├── components/         # buttons, cards, sweetAlerts, visitor/*, admin/*
        └── pages/              # Estilos por página (visitor, admin, collaborator)
```

---

## 3. Mapa de Rutas

| Ruta | Tipo | Roles Permitidos | Vista HTML (`public/`) | Controlador (`src/`) |
| :--- | :--- | :--- | :--- | :--- |
| `/` | Pública | Todos | `modules/visitor/home/home.html` | `modules/visitor/home/homeController.js` |
| `/iniciarSesion` | Pública (redirige si hay sesión) | Visitante | `modules/visitor/login/login.html` | `modules/visitor/login/loginController.js` |
| `/dashboard` | Protegida | `admin`, `super_admin` | `modules/admin/home/homeAdmin.html` | `modules/admin/home/homeAdminController.js` |
| `/crearAdmin` | Protegida | `admin`, `super_admin` | `modules/admin/createAdmin/createAdmin.html` | `modules/admin/createAdmin/createAdminController.js` |
| `/crearColaborador` | Protegida | `admin`, `super_admin` | `modules/admin/createCollaborator/createCollaborator.html` | `modules/admin/createCollaborator/createCollaboratorController.js` |
| `/asistencias` | Protegida | `admin`, `super_admin` | `modules/admin/adminAsistencias/adminAsistencias.html` | `modules/admin/adminAsistencias/adminAsistenciasController.js` |
| `/asistencia` | Protegida | `collaborator` | `modules/collaborator/asistencia/asistencia.html` | `modules/collaborator/asistencia/asistenciaController.js` |
| `/404` | Referenciada en router | Todos | **No definida en `routes.js`** | — |

---

## 4. Flujo de Arranque Actual (y sus Cuellos de Botella)

1. `index.html` bloquea el render descargando 5 hojas de fuentes/íconos + `three.min.js` en `<head>`.
2. `src/main.js` ejecuta `await loadExternalScripts()`, bloqueando el inicio hasta que carguen AOS y Swiper desde `unpkg.com` (o timeout de 3000ms).
3. `loadLayout()` hace `fetch('/modules/visitor/layout/navbar.html')`.
4. `initShekinahNavbar()` hace polling cada 100ms hasta detectar `#shekinahNavbar`.
5. `footerController()` hace `fetch('/modules/visitor/layout/footer.html')`.
6. `initRouter()` hace `fetch(route.view)` (para `/`, descarga `home.html` de **75 KB**), inyecta el HTML en `#app` y ejecuta el controlador.
7. `homeController()` espera 100ms, muestra un **splash screen bloqueante (3.5s–8s)** e inicializa una escena WebGL pesada con texturas externas de `threejs.org`.

---

## 5. Capas de Datos

- **Modelos (`src/classes/`):** `adminModel.js`, `collaboratorModel.js`, `asistenciaModel.js`.
- **Repositorios (`src/repositories/`):** Comunicación con Firebase Firestore y Auth. Dependen de `../../config/firebaseConfig.js` (actualmente ausente por `.gitignore`).
- **Servicios (`src/services/`):** Orquestación de autenticación (`authService.js`), caché en IndexedDB (`cacheService.js`, DB `Shekinah_Cache` con stores `users`, `admins`, `asistencias`) y reglas de negocio.
