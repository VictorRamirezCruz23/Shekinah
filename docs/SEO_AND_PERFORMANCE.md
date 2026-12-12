# Plan de Optimización de Cargas y SEO (Indexación en Google)

Guía técnica detallada para llevar **SHEKINAH Logistics** a puntuaciones objetivo de **90–100 en Lighthouse** (Performance, SEO, Accessibility, Best Practices) y asegurar una indexación impecable en Google.

---

## 1. Optimización de Cargas (Performance)

### 1.1 Eliminar Bloqueos en el Camino Crítico
1. **Eliminar `loadExternalScripts()` bloqueante en `src/main.js`:**
   - No cargar AOS ni Swiper globalmente (ni siquiera se necesitan si usamos CSS transitions + `IntersectionObserver` nativo, ahorrando ~150 KB de JS/CSS y 2 conexiones a `unpkg.com`).
2. **Quitar Three.js síncrono del `<head>` de `index.html`:**
   - Instalar `three` vía `npm` (o cargarlo con `import()` dinámico) **solo** cuando el usuario está en la ruta `/` y tras el primer pintado (`requestIdleCallback` o `IntersectionObserver`).
   - En dispositivos con `prefers-reduced-motion` o conexiones lentas (`navigator.connection?.saveData`), mostrar un fallback ligero (gradiente/SVG atmosférico) en lugar de WebGL.
3. **Optimizar la escena 3D (`src/components/Globe3D.js` único y reutilizable):**
   - Reducir `SphereGeometry(1, 128, 128)` a `SphereGeometry(1, 48, 48)` (reduce ~85% los vértices sin pérdida visual notable).
   - Alojar texturas optimizadas en `public/assets/textures/` en formato **WebP** (~40–80 KB máximo) en lugar de hotlinking a `threejs.org`.
   - Pausar el loop `requestAnimationFrame` cuando `document.hidden === true` y destruir geometrías/materiales/renderer en `cleanup()`.
4. **Eliminar el Splash Screen bloqueante (3.5s–8s) y el SVG inline de 48 KB:**
   - El contenido Hero debe ser visible de inmediato para que el **LCP < 1.8s**.
   - Optimizar `logoShekinah.svg` con SVGO (objetivo < 8 KB).

### 1.2 Fuentes e Íconos
- Agregar en `<head>`:
  ```html
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  ```
- Eliminar la **segunda carga duplicada** de `Material Symbols Outlined` y eliminar **Font Awesome 6.4.0** (usar solo SVGs inline ligeros o un subset mínimo de Material Symbols).
- Cargar únicamente los pesos tipográficos usados en Google Fonts.

### 1.3 Optimización de Imágenes y Assets
| Asset actual | Peso actual | Acción recomendada |
| :--- | :--- | :--- |
| `public/assets/img/image.png` | 1.30 MB | Convertir a WebP/AVIF (< 120 KB) o eliminar si no se usa. |
| `public/assets/img/avionrelleno.png` | 695 KB | Convertir a WebP (< 60 KB) o eliminar si ya no se usa tras quitar el splash. |
| `public/assets/icons/logoShekinah.png` | 502 KB | Comprimir y usar solo en los tamaños requeridos (`192x192`, `512x512`). |
| `public/assets/icons/logoApp.png` | 412 KB | Reemplazar en el footer por SVG optimizado o WebP de ~8 KB. |

### 1.4 Code-Splitting y Caché HTTP
- Convertir `src/router/routes.js` a imports dinámicos:
  ```js
  "/dashboard": {
    view: "/modules/admin/home/homeAdmin.html",
    loadController: () => import("../modules/admin/home/homeAdminController.js").then(m => m.homeAdminController)
  }
  ```
- Configurar headers `Cache-Control` inmutables en `firebase.json` para `/assets/**` (`max-age=31536000, immutable`) y `no-cache` para `index.html`.

---

## 2. Indexación en Google (SEO Técnico)

### 2.1 Metadatos Completos en `index.html`
Incluir:
- `<title>` descriptivo y con palabra clave principal:
  `SHEKINAH Logistics | Agencia Aduanal y Logística de Comercio Exterior en México`
- `<meta name="description" content="Empresa 100% mexicana especializada en comercio exterior, despacho aduanal, importación y exportación aérea, marítima y terrestre, IMMEX y VUCEM en CDMX y todo México.">`
- `<link rel="canonical" href="https://<DOMINIO_FINAL>/">`
- `<meta name="robots" content="index, follow">`
- **Open Graph:** `og:type`, `og:locale` (`es_MX`), `og:site_name`, `og:title`, `og:description`, `og:url`, `og:image` (1200×630 WebP/JPG optimizada).
- **Twitter Cards:** `twitter:card` (`summary_large_image`), `twitter:title`, `twitter:description`, `twitter:image`.
- **Favicons:** `<link rel="icon" type="image/svg+xml" href="/assets/img/logoShekinah.svg">` + fallback PNG + `apple-touch-icon`.

### 2.2 Contenido Inicial Semántico (Rastreabilidad SPA)
- Aunque la app sea una SPA, el **HTML inicial de `index.html`** (o mediante pre-render en build) debe incluir la estructura semántica del Home con:
  - Un único `<h1>` claro con palabras clave de negocio.
  - Jerarquía ordenada (`h1` → `h2` → `h3`).
  - Etiquetas semánticas `<header>`, `<nav>`, `<main>`, `<section>`, `<footer>`.
- Actualizar dinámicamente `document.title`, `meta[name="description"]` y `meta[name="robots"]` en `router.js`:
  - `/` → `index, follow`
  - `/iniciarSesion`, `/dashboard`, `/asistencia`, `/asistencias`, `/crearAdmin`, `/crearColaborador` → `noindex, nofollow`.

### 2.3 Datos Estructurados (JSON-LD)
Añadir `<script type="application/ld+json">` en `index.html` con:
- `@type: "Organization"` / `"LogisticsService"` / `"LocalBusiness"`
  - Nombre: `SHEKINAH Logistics`
  - Dirección: `Calle 3 194, Colonia el Sol, Nezahualcóyotl, Estado de México, México` (zona AICM / CDMX)
  - Teléfonos en formato E.164 (`+525563532420`, `+525534644503`, `+525563581172`)
  - Área de servicio: `MX` (República Mexicana y comercio internacional)
  - Servicios ofrecidos: Despacho aduanal, importación/exportación definitiva/temporal/virtual, IMMEX, VUCEM, logística internacional.

### 2.4 Archivos de Rastreo y PWA
1. **`public/robots.txt`:**
   ```txt
   User-agent: *
   Allow: /
   Disallow: /dashboard
   Disallow: /asistencia
   Disallow: /asistencias
   Disallow: /crearAdmin
   Disallow: /crearColaborador
   Disallow: /iniciarSesion

   Sitemap: https://<DOMINIO_FINAL>/sitemap.xml
   ```
2. **`public/sitemap.xml`:** Incluir la URL canónica `/` con `<lastmod>` y `<changefreq>`.
3. **`public/manifest.json`:** Corregir `"categories": ["business", "logistics"]`, descripción corporativa real e íconos apuntando a `logoApp-192.png` y `logoApp-512.png`.
4. **Google Search Console:** Una vez desplegado con dominio final, verificar propiedad, enviar `sitemap.xml` y validar con *Inspección de URL* y *Rich Results Test*.
