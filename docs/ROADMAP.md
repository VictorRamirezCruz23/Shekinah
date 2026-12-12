# Roadmap de Mejora — SHEKINAH Logistics

Plan de ejecución ordenado por impacto y dependencias para transformar el proyecto.

---

## Fase 0 — Estabilización, Build y Seguridad (Prioridad Máxima)
- [x] **Desbloquear `npm run build`:** Migrar `config/firebaseConfig.js` a `src/config/firebaseConfig.js` usando variables de entorno `import.meta.env.VITE_FIREBASE_*` + crear `.env.example`.
- [x] **Instalar `firebase` vía `npm`** y reemplazar los imports remotos `https://www.gstatic.com/firebasejs/...` en `src/repositories/`.
- [x] **Asegurar `firestore.rules`:** Reemplazar la regla abierta con fecha de expiración por reglas basadas en `request.auth` y roles (`admin`, `super_admin`, `collaborator`).
- [x] **Corregir bugs base:**
  - Unificar `window` vs `document` para eventos de autenticación (`auth:stateChanged`, `auth:logout`).
  - Implementar soporte de `cleanup()` en `src/router/router.js` y agregar vista `/404` real.
  - Corregir imports CSS (`buttons.css`).

## Fase 1 — Optimización de Cargas y SEO para Google
- [x] **Limpiar `index.html`:** Agregar `preconnect`, eliminar duplicado de Material Symbols, eliminar Font Awesome y Three.js bloqueante en `<head>`.
- [x] **Eliminar `loadExternalScripts()` en `src/main.js`** (quitar AOS y Swiper de `unpkg.com`).
- [x] **Code-splitting en `src/router/routes.js`** con `import()` dinámico por ruta.
- [x] **Metadatos SEO completos:** `<meta name="description">`, `canonical`, Open Graph, Twitter Cards, favicons, JSON-LD (`LocalBusiness` / `Organization`), títulos dinámicos y `noindex` en rutas privadas.
- [x] **Crear `public/robots.txt` y `public/sitemap.xml`** + corregir `public/manifest.json` (quitar categorías de fitness y usar íconos 192/512 reales).
- [x] **Configurar `Cache-Control` en `firebase.json`** y reemplazar imágenes pesadas en el footer/navbar por SVG.
- [x] **Optimizar assets heredados no usados en Home:** Limpiados `image.png` (1.27 MB), `avionrelleno.png` (679 KB) y `logoApp.png` (402 KB) e íconos 192/512 conectados en `manifest.json`.

## Fase 2 — Rediseño Visual (Vistoso, Llamativo y Minimalista)
- [x] **Aplicar tokens de `docs/DESIGN_SYSTEM.md`** en `src/css/base/variables.css`.
- [x] **Eliminar el splash screen bloqueante (3.5s–8s)** y el SVG inline duplicado de 48 KB en `home.html`.
- [x] **Rediseñar la Landing Page (`/`):**
  - Reemplazar el scroll-hijacking destructivo por scroll vertical fluido con secciones limpias y un único `<h1>`.
  - Sincronizar los enlaces del Navbar con las secciones reales (*Inicio, Servicios, Nosotros, Proceso Aéreo, Contacto*).
  - Extraer un único componente `src/components/Globe3D.js` ligero (geometría optimizada, textura procedural sin hotlinking, pausa en tab oculto, `dispose()` en `cleanup()`).
  - Rediseñar Servicios en formato Bento Grid y Proceso Aéreo en grid numerado minimalista.
  - Corregir botones de contacto (quitar doble acción en `.btn-cta`, usar enlaces reales `wa.me`/`mailto:`, actualizar año del footer y accesibilidad ARIA).

## Fase 3 — Refactorización de Módulos Internos y Verificación
- [x] Limpiar código muerto (`admin/layout/navbarAdmin.*` eliminado, `console.log` de depuración retirados, alertas SweetAlert2 centralizadas en `src/utils/alerts.js` y `vite.config.js` con code-splitting).
- [x] Validar rutas protegidas contra estado real de Firebase Auth (`onAuthStateChanged`) e índices compuestos declarados en `firestore.indexes.json`.
- [ ] Auditoría final con **Lighthouse** (Desktop y Mobile) en producción (`shekinah-mx.web.app`) buscando > 90 en Performance, SEO, Accessibility y Best Practices.
