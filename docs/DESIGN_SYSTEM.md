# Sistema de Diseño — SHEKINAH Logistics

> Objetivo estético: **Muy vistoso, muy llamativo y a la vez minimalista.**
> Referencia de personalidad: **Logística global de precisión, confianza aduanal y sofisticación tecnológica.**

---

## 1. Filosofía Visual: "Impacto con Silencio"

Para lograr que el sitio sea **llamativo sin ser recargado**, aplicamos tres reglas de oro:

1. **Un solo protagonista por pantalla:** En el Hero, el protagonista es la tipografía audaz + el globo terráqueo 3D atmosférico en el fondo (con iluminación sutil y movimiento sereno). Nada compite con ellos.
2. **Espacio negativo generoso:** Aumentar márgenes y paddings internos (mínimo `24px–32px` en tarjetas, `96px–140px` entre secciones). El aire hace que cada elemento se vea premium.
3. **Scroll natural fluido en lugar de slides rígidos:** Sustituir el encierro en `100vh` con `overflow: hidden` por una narrativa vertical limpia con secciones bien respiradas, transiciones sutiles al entrar en viewport (`IntersectionObserver`) y un fondo 3D persistente que reacciona suavemente al scroll.

---

## 2. Paleta de Colores Refinada

Manteniendo el ADN marino/aéreo de SHEKINAH, elevamos el contraste y eliminamos los tonos opacos o saturados en exceso:

| Token | Hex / Valor | Uso |
| :--- | :--- | :--- |
| `--bg-canvas` | `#040B14` | Fondo principal profundo (azul noche casi negro, ultra limpio). |
| `--bg-surface` | `rgba(10, 25, 41, 0.55)` | Superficies glassmorphism sutiles (`backdrop-filter: blur(16px)`). |
| `--bg-surface-elevated` | `#0B1A2B` | Tarjetas sólidas o modales de alta legibilidad. |
| `--text-primary` | `#F8FAFC` | Títulos y texto principal (contraste > 15:1 sobre `--bg-canvas`). |
| `--text-secondary` | `#94A3B8` | Párrafos y descripciones (contraste > 6:1, cumple WCAG AA). |
| `--accent-primary` | `#38BDF8` | Acento luminoso (azul cielo eléctrico) para CTAs, estados activos y detalles clave. |
| `--accent-secondary` | `#0EA5E9` | Hover y gradientes sutiles de botón principal. |
| `--accent-warm` | `#F59E0B` | Micro-acento dorado muy puntual (ej. indicador de cumplimiento / rutas destacadas, usar < 5% de la pantalla). |
| `--border-subtle` | `rgba(148, 163, 184, 0.14)` | Líneas divisorias ultrafinas de 1px (adiós bordes neón gruesos). |

---

## 3. Tipografía y Jerarquía

Reducir pesos cargados a solo los necesarios (`display=swap`):

- **Display / Títulos:** `Hanken Grotesk` (pesos `600`, `700`, `800`), `letter-spacing: -0.03em` en titulares grandes para un look editorial moderno.
- **Cuerpo / UI:** `Work Sans` (pesos `400`, `500`), `line-height: 1.65`, ancho máximo de lectura `62ch`.
- **Datos / Códigos / Pasos (`01`..`08`):** `JetBrains Mono` (peso `500`), ideal para numeración de procesos aduanales y métricas.

### Escala Fluida (`clamp`)
- **`h1` (Hero):** `clamp(2.5rem, 6vw, 4.75rem)` — Alto impacto inmediato.
- **`h2` (Sección):** `clamp(1.75rem, 3.5vw, 3rem)`.
- **`h3` (Tarjeta):** `clamp(1.125rem, 1.5vw, 1.35rem)`.
- **`body`:** `1rem` (`16px`), con subtítulos en `1.125rem`.

---

## 4. Componentes Clave (Minimalismo Llamativo)

### Navbar
- Altura compacta (`72px`), transparente en el tope y con glassmorphism sutil al hacer scroll.
- Enlaces sincronizados exactamente con las secciones reales: **Inicio · Servicios · Nosotros · Proceso Aéreo · Contacto**.
- Un único CTA claro a la derecha (**Cotizar**) + acceso discreto al portal interno (ícono de usuario con `aria-label="Acceso a plataforma"`).

### Hero (Above the Fold)
- **Sin splash screen bloqueante.** El contenido aparece en < 300ms con una entrada coreografiada limpia.
- `<h1>` contundente (ej. *"Logística de Comercio Exterior sin Fronteras"*), subtítulo conciso de 2 líneas, 2 botones: CTA primario brillante (*Solicitar Cotización*) y CTA secundario fantasma (*Explorar Servicios*).
- Planeta 3D a la derecha o centrado en profundidad con halo atmosférico fino, sin wireframe ruidoso ni exceso de estrellas.

### Servicios Aduanales (Bento Grid Minimalista)
- Reemplazar las 2 columnas apretadas de 11 filas repetitivas por un **Bento Grid limpio** agrupado en 4–6 bloques temáticos claros (Importación/Exportación, Regímenes Especiales e IMMEX, Cumplimiento VUCEM/COFEPRIS/PROFEPA, Logística Puerta a Puerta), con íconos finos y hover sutil de borde luminoso.

### Proceso de Importación Aérea (8 Pasos)
- Línea de tiempo horizontal/vertical minimalista con numeración monoespaciada (`01` a `08`), descripción breve y transición progresiva al hacer scroll.

### Contacto y Footer
- 3 tarjetas limpias (Gerencia General, Tráfico, Oficinas AICM) con acciones directas reales (`tel:`, `https://wa.me/52...`, `mailto:`).
- Footer minimalista de una sola franja con copyright dinámico (año actual) y enlace limpio.

---

## 5. Microinteracciones y Accesibilidad

- **Hover refinado:** Elevación sutil (`translateY(-4px)`) + cambio de opacidad de borde, duración `220ms cubic-bezier(0.22, 1, 0.36, 1)`.
- **Sin animaciones infinitas invasivas:** Eliminar `ctaPulse` + `ctaRing` perpetuos; usar un brillo sutil al hover.
- **Accesibilidad:**
  - Respetar `@media (prefers-reduced-motion: reduce)` desactivando animaciones y rotación 3D.
  - Todos los botones/controles interactivos deben ser `<button>` o `<a>` reales con `:focus-visible` claro.
