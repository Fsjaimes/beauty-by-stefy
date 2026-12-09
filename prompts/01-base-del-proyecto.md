# Tarea 01 — Base del proyecto

Lee `CLAUDE.md` y `docs/PRD.md` (§11 y §12) antes de empezar.

## Objetivo

Dejar el proyecto Vue listo para desarrollar: dependencias, estructura de carpetas, Tailwind con
los tokens de la marca Beauty by Stefy, router, variables de entorno y datos de ejemplo servidos en local.

## Qué hacer

1. Crear el proyecto Vite + Vue 3 (JavaScript) **en la raíz de este repo**, sin borrar `docs/`,
   `prompts/` ni `CLAUDE.md`.
2. Instalar: `vue-router`, `papaparse`, `tailwindcss` (con su integración oficial para Vite en la
   versión actual), `vitest` y `@vue/test-utils` + `jsdom` como dev.
3. Scripts en `package.json`: `dev`, `build`, `preview`, `test` (`vitest run`).
4. Crear la estructura de carpetas de `CLAUDE.md` con archivos vacíos o mínimos donde aplique.
   No implementes lógica de otras tareas.
5. Tailwind: tokens de tema según `docs/marca/identidad.md`, sin colores sueltos:
   - `lila` `#E5CBF8`, `malva` `#8C6999`, `ciruela` `#542F60`, `superficie` `#FFFFFF`,
     `crema` `#FDF4DC`. Si necesitas variantes (hover, deshabilitado), derívalas de estos
     colores como tokens con nombre (p. ej. `lila-oscuro`), no con hex nuevos inventados.
   - Gris neutro para tonos agotados y estados deshabilitados, con contraste verificado.
   - Fuente de títulos: Fredoka auto-alojada con Fontsource (solo los pesos usados;
     `font-display: swap`). Texto general: `system-ui`. Fredoka es la única dependencia de fuente
     autorizada.
   - Fondo del `body`: `lila`. Texto por defecto: `ciruela`. Anillo de foco: `ciruela`.
6. `src/router.js` con history mode y rutas:
   - `/` → `CatalogoView` (placeholder con el título).
   - `/subir` → `SubirView` (placeholder, carga diferida con import dinámico).
   - `/p/:codigo` → redirige a `/?producto=:codigo` (la Function de la tarea 09 añade los meta
     tags; en el cliente basta con redirigir).
   - Cualquier otra ruta → `/`.
7. Datos de ejemplo: copiar `docs/datos-ejemplo/*.csv` a `public/mock/`.
8. Variables de entorno:
   - `.env.example` con todas las variables de `docs/PRD.md` §11 y un comentario por línea.
   - `.env.development` con `VITE_CSV_PRODUCTOS=/mock/productos.csv`,
     `VITE_CSV_TONOS=/mock/tonos.csv`, `VITE_CSV_CONFIG=/mock/config.csv`,
     `VITE_CLOUDINARY_CLOUD=` (vacío).
   - `.gitignore` que excluya `.env`, `.env.local`, `.dev.vars`, `node_modules`, `dist`,
     `.wrangler`.
9. `index.html`: `lang="es"`, viewport, `theme-color` `#E5CBF8`, título «Beauty by Stefy», meta
   description y meta `og:*` genéricos con el logo como `og:image` (la tarea 09 los reemplaza
   por producto). Copia `docs/marca/logo-original.png` a `public/logo.png` y genera desde él un
   favicon provisional (PNG 32 y 180 px para `apple-touch-icon`); si no tienes herramienta para
   recortarlo, usa el logo completo y anótalo en el reporte.
10. `README.md` del repo: qué es, cómo correrlo, enlace a `docs/`.

## No hacer

- Lógica de datos, componentes de catálogo ni Functions (son tareas posteriores).
- `_redirects` ni `404.html` en la raíz de `public/` (romperían el fallback SPA de Cloudflare).
- TypeScript, Pinia, ESLint con reglas propias o librerías UI.

## Criterios de aceptación

- [ ] `npm run dev` levanta la app y `/`, `/subir` y una ruta inventada funcionan.
- [ ] `/p/LAB-001` termina en `/?producto=LAB-001`.
- [ ] `http://localhost:5173/mock/productos.csv` devuelve el CSV.
- [ ] Clases como `bg-lila`, `text-ciruela` y `border-malva` funcionan; no hay hex en componentes.
- [ ] La página placeholder se ve con fondo lila, texto ciruela y el título en Fredoka.
- [ ] `npm run build` y `npm run test` (aunque sin pruebas aún, o con una de humo) pasan.
- [ ] `.env.example` lista todas las variables del PRD.

## Reporte

Versiones instaladas, árbol de carpetas resultante y cualquier decisión que tomaste.
