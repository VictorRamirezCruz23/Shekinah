# Auditoría Técnica y de Diseño — SHEKINAH Logistics

Evaluación integral de todos los problemas encontrados en el proyecto, clasificados por área y severidad (`CRÍTICO`, `ALTO`, `MEDIO`, `BAJO`).

---

## 1. Compilación y Seguridad

| Sev. | Hallazgo | Ubicación | Impacto |
| :--- | :--- | :--- | :--- |
| **CRÍTICO** | **`npm run build` falla con 5 errores `UNRESOLVED_IMPORT`** porque `../../config/firebaseConfig.js` no existe (`/config` está en `.gitignore`). | `src/repositories/*.js`, `src/services/authService.js`, `.gitignore` | Imposible compilar o desplegar el proyecto en cualquier entorno limpio o CI/CD. |
| **CRÍTICO** | **Reglas de Firestore totalmente abiertas con fecha de expiración:** `allow read, write: if request.time < timestamp.date(2026, 7, 23);`. | `firestore.rules` | Cualquier persona puede leer, editar o borrar toda la base de datos antes de la fecha, y después la app deja de funcionar por completo. |
| **ALTO** | **Control de acceso basado solo en `localStorage` (`shekinahSession`).** | `src/router/router.js` | Cualquier usuario puede editar `localStorage` en DevTools y entrar a `/dashboard`, `/crearAdmin` o `/asistencias`. Debe respaldarse con Firebase Auth real + Firestore Rules. |
| **MEDIO** | **Firebase SDK importado por URL remota (`gstatic.com`)** en lugar de dependencia `npm`. | `src/repositories/*.js` | Impide tree-shaking de Vite, acopla el runtime a un CDN externo y complica pruebas/tipado. |

---

## 2. Optimización de Cargas y Performance (Core Web Vitals)

| Sev. | Hallazgo | Ubicación | Impacto |
| :--- | :--- | :--- | :--- |
| **CRÍTICO** | **Arranque bloqueado por `await loadExternalScripts()`** esperando AOS y Swiper desde `unpkg.com` (sin versión fija para Swiper y timeout de 3s) antes de pintar siquiera el navbar o la vista. | `src/main.js` | Destruye FCP y LCP; si `unpkg.com` tarda o falla, el sitio se congela 3 segundos en pantalla en blanco. |
| **CRÍTICO** | **Splash screen artificial de 3.5s a 8s** sobre la vista Home + SVG inline masivo (~48 KB / ~450 líneas) que infla `home.html` a **75 KB**. | `public/modules/visitor/home/home.html`, `src/modules/visitor/home/homeController.js` | Mata el LCP y dispara la tasa de rebote; además existen **dos `<div id="splashScreen">` anidados** (ID duplicado). |
| **CRÍTICO** | **Three.js `r125` bloqueante en `<head>`** en todas las páginas + escena pesada (`SphereGeometry(1, 128, 128)` × 3 mallas + 1800 estrellas a 60fps constantes) + **hotlinking** de texturas 2K desde `threejs.org`. | `index.html`, `src/modules/visitor/home/homeController.js`, `src/modules/visitor/login/loginController.js` | Bloquea el primer pintado, consume CPU/batería incluso en segundo plano y depende de servidores de terceros (`threejs.org`). |
| **ALTO** | **Cero code-splitting en el router:** `routes.js` importa estáticamente todos los controladores de Admin y Colaborador en el bundle inicial. | `src/router/routes.js` | Un visitante que solo ve la landing descarga toda la lógica de gestión interna y Firebase. |
| **ALTO** | **Imágenes sin optimizar ni formato moderno (WebP/AVIF):** `image.png` (1.30 MB), `avionrelleno.png` (695 KB), `logoShekinah.png` (502 KB), `logoApp.png` (412 KB, usado en el footer minúsculo). | `public/assets/img/`, `public/assets/icons/`, `footer.html` | Desperdicio masivo de ancho de banda en móvil y penalización en PageSpeed Insights. |
| **ALTO** | **Carga duplicada y redundante de fuentes/íconos:** `Material Symbols Outlined` se descarga **dos veces** en `index.html` + **Font Awesome 6.4.0** completo + sin `preconnect` a Google Fonts. | `index.html` | Múltiples round-trips bloqueantes antes del primer texto visible (FOIT/FOUT). |
| **MEDIO** | **CSS monolítico sin división por ruta:** `src/css/main.css` carga todos los estilos de Admin, Colaborador y Visitante siempre; además falta extensión `.css` en `@import url('./components/buttons');`. | `src/css/main.css` | CSS no utilizado en la landing y posible fallo/inconsistencia de resolución en bundlers. |
| **MEDIO** | **Fugas de memoria y WebGL leaks:** `homeController.js` y `loginController.js` nunca cancelan `requestAnimationFrame`, nunca llaman `renderer.dispose()` y nunca remueven listeners de `window`/`document`. | `homeController.js`, `loginController.js`, `router.js` | Degradación progresiva de FPS y crash del contexto WebGL al navegar entre vistas. |

---

## 3. SEO e Indexación en Google

| Sev. | Hallazgo | Ubicación | Impacto |
| :--- | :--- | :--- | :--- |
| **CRÍTICO** | **Ausencia total de metadatos SEO:** faltan `<meta name="description">`, `<link rel="canonical">`, Open Graph (`og:title`, `og:description`, `og:image`, `og:url`), Twitter Cards y `<meta name="robots">`. | `index.html` | Google genera snippets pobres/aleatorios y al compartir enlaces en WhatsApp/LinkedIn no aparece vista previa profesional. |
| **CRÍTICO** | **Sin `robots.txt` ni `sitemap.xml`** en `public/`. | `public/` | Googlebot no recibe directivas claras de qué indexar (`/`) y qué excluir (`/dashboard`, `/asistencias`, `/crearAdmin`, etc.). |
| **CRÍTICO** | **SPA vacía en `<main id="app"></main>` sin contenido inicial ni `<h1>`:** todo el contenido del Home se inyecta tras múltiples `fetch()` y waits; además `home.html` **no tiene ningún `<h1>`** (solo `<h2>`, `<h3>`, `<h4>`). | `index.html`, `public/modules/visitor/home/home.html` | Dificulta el rastreo/renderizado de Googlebot y rompe la jerarquía semántica principal de la página. |
| **ALTO** | **Sin Datos Estructurados (JSON-LD):** no existe marcado `Organization`, `LocalBusiness` (dirección AICM/Nezahualcóyotl, teléfonos, servicios aduanales) ni `WebSite`. | `index.html` | Pérdida de Rich Results y relevancia en búsquedas locales de comercio exterior / agencia aduanal en CDMX y México. |
| **ALTO** | **`manifest.json` incorrecto:** tiene `"categories": ["fitness", "health", "lifestyle"]` y apunta todos los íconos a `logoShekinah.png` (502 KB) en lugar de los tamaños 192/512 reales. | `public/manifest.json` | Señal contradictoria para buscadores y PWA audit fallido en Lighthouse. |
| **MEDIO** | **Títulos y meta descriptions estáticos:** todas las rutas muestran el mismo `<title>` y rutas internas no llevan `noindex`. | `src/router/router.js` | Riesgo de indexación accidental de vistas privadas o títulos duplicados. |
| **MEDIO** | **Falta de favicon (`icon`, `apple-touch-icon`)** en `index.html` y `public/404.html` sigue siendo la plantilla genérica en inglés de Firebase CLI. | `index.html`, `public/404.html` | Mermado en confianza de marca y resultados de búsqueda de Google (sin ícono de sitio). |

---

## 4. UI / UX y Diseño Visual

| Sev. | Hallazgo | Ubicación | Impacto |
| :--- | :--- | :--- | :--- |
| **ALTO** | **Desincronización grave entre Navbar y Slides del Home:** el menú dice **"Cobertura"** (slide 2) y **"Testimonios"** (slide 3), pero los slides reales son **"Nosotros / Misión y Visión"** e **"Importación Aérea (8 pasos)"**. | `public/modules/visitor/layout/navbar.html`, `home.html` | Confusión inmediata para el visitante; pérdida de credibilidad profesional. |
| **ALTO** | **Scroll secuestrado (scroll-hijacking) global y destructivo:** `home.css` aplica `body { overflow: hidden; }` globalmente y `homeController.js` bloquea `wheel` en `document` sin limpiarlo al cambiar de ruta. | `home.css`, `homeController.js` | Rompe el scroll nativo en otras páginas y genera fricción en trackpads y móviles; además los slides con mucho contenido (11 servicios, 8 tarjetas de importación) se cortan en pantallas pequeñas. |
| **ALTO** | **Saturación visual vs. minimalismo:** abuso de `!important`, bordes brillantes, múltiples sombras/glows simultáneos, texto decorativo lateral (`PRECISION LOGISTICS`), botón CTA con animación infinita de anillo + pulso, y tarjetas densas en un viewport fijo de `100vh`. | `home.css`, `homeAnimation.css`, `cards.css` | Se siente recargado en lugar de elegante, moderno y minimalista. |
| **MEDIO** | **Accesibilidad deficiente:** `step-dot` son `<div>` sin `role`/`aria-label`/`tabindex`, enlaces de WhatsApp usan `href="#"`, botón hamburguesa es un `<span>` en lugar de `<button>`, sin soporte para `prefers-reduced-motion`. | `home.html`, `navbar.html` | Mala puntuación de Accesibilidad en Lighthouse e inaccesible por teclado/lectores de pantalla. |
| **MEDIO** | **Detalles de marca descuidados:** footer dice `© 2024`, logo del footer enlaza a `rsienterprise.web.app` con `alt="SHEKINAH"`, y los correos de contacto son personales (`@hotmail.com`, `@gmail.com`). | `footer.html`, `home.html` | Resta autoridad corporativa frente a clientes B2B de comercio exterior. |

---

## 5. Bugs de Arquitectura y Código

| Sev. | Hallazgo | Ubicación | Impacto |
| :--- | :--- | :--- | :--- |
| **ALTO** | **Desajuste de EventTarget (`window` vs `document`):** `router.js` y `authService.js` disparan `auth:logout` en `window`, pero `navbarController.js` lo escucha en `document`. | `router.js`, `authService.js`, `navbarController.js` | El navbar no reacciona correctamente al evento `auth:logout` sin recarga completa. |
| **ALTO** | **`cleanupHome()` existe pero nunca se invoca** en `router.js`; `threeInitialized` nunca se reinicia. | `homeController.js`, `router.js` | Al navegar `/` -> `/iniciarSesion` -> `/`, el planeta 3D deja de aparecer y los listeners se acumulan. |
| **MEDIO** | **Doble acción en el botón CTA `.btn-cta`:** abre WhatsApp y simultáneamente dispara el listener de `[data-action="cotizar"]` mostrando un toast engañoso (`"Solicitud de cotizacion enviada"`). | `homeController.js` | Comportamiento confuso para el usuario. |
| **MEDIO** | **Código duplicado y archivos huérfanos:** el planeta 3D está copiado íntegramente entre `homeController.js` y `loginController.js`; existen archivos con typo (`nabvar.css`) y layouts sin usar (`admin/layout/navbarAdmin.*`). | `src/modules/`, `src/css/` | Dificulta el mantenimiento y multiplica bugs. |
| **BAJO** | **Footer referencia un ID inexistente (`#mainFooter`)** en `homeController.js` (el ID real es `#footer` / `#shekinahFooter`), y `handleRouteFooter` incluye `'/'` forzando el footer en todo el home aunque la intención comentada era mostrarlo solo en el slide 4. | `homeController.js`, `footerController.js` | Lógica contradictoria y código muerto. |
