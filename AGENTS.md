# AGENTS.md — SHEKINAH Logistics

Guía de contexto, arquitectura y reglas obligatorias para agentes de IA y desarrolladores que trabajen en este repositorio.

---

## 1. Descripción del Proyecto

**SHEKINAH Logistics** es una aplicación web SPA (Single Page Application) para una empresa 100% mexicana de **logística y comercio exterior / servicios aduanales** (operando en CDMX / AICM y cobertura nacional), que además incluye un portal interno de gestión de colaboradores, administradores y control de asistencias.

- **Stack actual:** Vite 8 (Vanilla JS ES Modules), HTML/CSS modular, Firebase (Auth + Firestore + Hosting, proyecto `shekinah-mx`), Three.js (planeta 3D), SweetAlert2.
- **Documentación detallada:** Ver [`docs/README.md`](docs/README.md).
  - [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — Mapa técnico actual.
  - [`docs/AUDIT.md`](docs/AUDIT.md) — Auditoría completa de problemas detectados.
  - [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md) — Dirección visual (vistosa, llamativa y minimalista).
  - [`docs/SEO_AND_PERFORMANCE.md`](docs/SEO_AND_PERFORMANCE.md) — Estándares de SEO (Google) y optimización de cargas.
  - [`docs/ROADMAP.md`](docs/ROADMAP.md) — Plan de ejecución por fases.

---

## 2. Principios Rectores (No Negociables)

### A. Estética: Vistosa, Llamativa y Minimalista
1. **Menos ruido, más impacto:** Espacios en blanco/oscuro generosos, jerarquía tipográfica marcada, máximo 1 punto focal por sección (ej. el globo 3D sutilmente iluminado o una tarjeta hero limpia).
2. **Eliminar sobrecarga visual:** No abusar de bordes neón, animaciones infinitas simultáneas, `!important`, ni splash screens que bloqueen al usuario varios segundos.
3. **Coherencia visual:** Usar exclusivamente tokens definidos en `src/css/base/variables.css`. Evitar estilos inline en HTML/JS.
4. **Respeto al usuario:** Soportar `prefers-reduced-motion: reduce`, contraste WCAG AA mínimo (4.5:1 en texto normal) y navegación intuitiva en desktop y móvil (scroll natural o transiciones fluidas sin secuestrar el scroll de otras páginas).

### B. Optimización de Cargas (Core Web Vitals)
1. **Presupuesto de carga:**
   - **LCP < 2.5s**, **INP < 200ms**, **CLS < 0.1**.
   - **Nunca** bloquear el render inicial con scripts externos en `<head>` ni con `await loadExternalScripts()` en `src/main.js`.
2. **Code-splitting obligatorio:** Las rutas en `src/router/routes.js` deben usar `import()` dinámico para no descargar módulos de `/dashboard`, `/asistencias` o Firebase Auth cuando un visitante solo entra al Home (`/`).
3. **Three.js bajo demanda y con limpieza:**
   - Cargar Three.js dinámicamente (solo cuando la vista lo requiere) y reducir geometría/texturas a un nivel ligero (texturas locales en WebP/AVIF, nunca hotlinking a `threejs.org`).
   - Pausar `requestAnimationFrame` cuando la pestaña esté oculta (`document.visibilityState`) y ejecutar `renderer.dispose()` al salir de la ruta.
   - Reutilizar un único componente/módulo de planeta 3D en lugar de duplicarlo entre vistas.
4. **Assets optimizados:**
   - Imágenes en **WebP/AVIF** con `width`, `height` y `loading="lazy"` (excepto LCP con `fetchpriority="high"`).
   - SVGs minificados con SVGO; **nunca** incrustar SVGs de decenas de KB en plantillas HTML.
   - Una sola librería de íconos (preferir Material Symbols con subsetting o SVGs inline ligeros; no cargar Font Awesome + 2 copias de Material Symbols).

### C. SEO e Indexación en Google
1. **HTML rastreable:** La página principal debe ofrecer contenido semántico (incluyendo un único `<h1>`, textos clave y estructura `<header>`, `<main>`, `<section>`, `<footer>`) sin depender de esperar 3–8 segundos de splash/scripts externos.
2. **Metadatos completos:** `<title>`, `<meta name="description">`, `<link rel="canonical">`, Open Graph (`og:*`), Twitter Cards (`twitter:*`) y `<meta name="robots">`. Actualizar título y descripción en cada cambio de ruta; marcar rutas privadas (`/dashboard`, `/asistencia`, `/asistencias`, `/crearAdmin`, `/crearColaborador`) con `noindex, nofollow`.
3. **Datos estructurados (JSON-LD):** Incluir `Organization` / `LocalBusiness` (logística/comercio exterior) y `WebSite` en `index.html`.
4. **Archivos de rastreo obligatorios en `public/`:** `robots.txt` y `sitemap.xml`, más `manifest.json` coherente con el giro (logística, no fitness) y favicons optimizados.

### D. Seguridad y Calidad de Código
1. **Firebase Config:** Migrar de `config/firebaseConfig.js` (ignorado en git y causante de fallo en `npm run build`) a variables de entorno Vite (`VITE_FIREBASE_*`) con un `.env.example` versionado.
2. **Firestore Rules:** **Nunca** dejar `allow read, write: if true` ni fechas de expiración abiertas. Implementar reglas basadas en `request.auth` y roles reales.
3. **Ciclo de vida del Router:** Toda vista/controlador que registre listeners en `window`/`document`, timers o instancias WebGL **debe** exportar una función `cleanup()` y el router debe invocarla antes de montar la siguiente vista.
4. **Eventos consistentes:** Usar un único bus de eventos (`window` o `document`, nunca mezclar ambos para el mismo evento como `auth:logout`).
5. **Firebase SDK:** Instalar `firebase` vía `npm` en lugar de importar URLs remotas `https://www.gstatic.com/firebasejs/...` en cada repositorio.

---

## 3. Comandos Útiles

```bash
npm install        # Instalar dependencias
npm run dev        # Servidor de desarrollo (Vite)
npm run build      # Compilación de producción (dist/)
npm run preview    # Previsualizar build de producción
```

> **Nota actual:** `npm run build` falla actualmente por imports sin resolver a `../../config/firebaseConfig.js`. Resolver este bloqueo es prioridad de la **Fase 0** (ver `docs/ROADMAP.md`).

---

## 4. Convenciones de Trabajo para Agentes

1. Antes de realizar cambios grandes, revisar [`docs/AUDIT.md`](docs/AUDIT.md) y [`docs/ROADMAP.md`](docs/ROADMAP.md) para respetar prioridades.
2. No duplicar código entre controladores (extraer utilidades compartidas a `src/utils/` o `src/components/`).
3. No escribir CSS global destructivo (como `body { overflow: hidden; }`) que afecte otras rutas; encapsular estilos de página con clases raíz (ej. `.page-home`).
4. Verificar siempre `npm run build` después de modificar código JS/CSS/HTML.
5. Mantener actualizada la documentación en `/docs` cada vez que cambie la arquitectura, rutas o sistema de diseño.
