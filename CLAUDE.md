# Beauty by Stefy (catálogo de maquillaje) — guía para el agente desarrollador

Catálogo web público para dos vendedoras de maquillaje (~1.190 productos en 9 categorías). Los datos viven en Google Sheets
(publicado como CSV) y las imágenes en Cloudinary. La app es una SPA estática en Cloudflare
Pages con dos Pages Functions. Lee `docs/PRD.md` antes de cualquier tarea: es la fuente de
verdad del alcance.

## Cómo se trabaja en este repo

- El trabajo llega en tareas numeradas en `prompts/`. Haz **solo** lo que pide la tarea en curso;
  si ves algo fuera de alcance, anótalo en tu reporte final en vez de hacerlo.
- **No hagas commit ni push.** Deja los cambios en el working tree y reporta.
- Si algo de la tarea contradice el PRD o este archivo, detente y repórtalo en vez de elegir.
- Antes de usar una API de una librería (Vue Router, Tailwind, PapaParse, Cloudinary, Cloudflare
  Pages Functions), consulta su documentación actual; no confíes en la memoria.

## Stack

- Vue 3 con Composition API y `<script setup>`, **JavaScript** (sin TypeScript).
- Vite, Vue Router (history mode), Tailwind CSS, PapaParse, Vitest.
- Cloudflare Pages Functions en `functions/` (runtime Workers: `fetch`, Web Crypto, sin Node APIs).
- Sin Pinia, sin librerías de componentes UI, sin axios. Pide autorización en el reporte antes de
  añadir cualquier dependencia que no esté en esta lista.

## Estructura

```
functions/
├── api/firma-subida.js     # firma subidas a Cloudinary (tarea 08)
└── p/[codigo].js           # meta tags OG por producto (tarea 09)
public/
└── mock/                   # CSV de ejemplo para desarrollo local
src/
├── composables/
│   ├── useCatalogo.js      # fetch + parseo + caché + unión productos/tonos/config
│   └── useFiltros.js       # búsqueda, filtros, orden, sincronización con la URL
├── components/             # ProductoCard, ProductoDetalle, FiltrosPanel, SelectorTonos, ...
├── utils/
│   ├── cloudinary.js       # imgUrl(), imgSrcset()
│   ├── formato.js          # precio COP, normalizar texto, parsear precio, SI/NO
│   └── whatsapp.js         # armar enlace wa.me
├── views/
│   ├── CatalogoView.vue
│   └── SubirView.vue
├── router.js
└── main.js
tests/                      # Vitest, espejo de src/
scripts/migracion/          # extracción única desde el PDF (tarea 12), fuera de la app
```

## Convenciones

- Nombres de archivos, variables, funciones y textos de UI **en español**
  (`useCatalogo`, `precioFormateado`), salvo APIs de librerías.
- Componentes en PascalCase; composables `useX`; utilidades como funciones puras exportadas por
  nombre.
- Todo texto de la hoja pasa por las utilidades de `formato.js` antes de usarse: nunca compares
  marcas, categorías, subcategorías o `SI/NO` sin normalizar.
- Identidad **Beauty by Stefy**: sigue `docs/marca/identidad.md` (paleta 60/30/10, tabla de
  contraste, tipografía). Colores, tipografía y radios solo como tokens de tema de Tailwind
  (`lila`, `malva`, `ciruela`, `superficie`, `crema`); nada de hex sueltos en componentes.
- Texto de lectura en `ciruela`. `malva` nunca como texto pequeño sobre `lila` (contraste 3,1).
- Fotos de producto siempre sobre `superficie` (blanco), nunca sobre lila.
- Mobile-first: diseña a 360 px de ancho y luego amplía.
- Accesibilidad: `alt` en imágenes, foco visible, controles operables con teclado, contraste AA.
- Sin secretos en el código ni en variables `VITE_*` (todo lo `VITE_*` llega al navegador).

## Contrato de datos

Columnas exactas en `docs/PRD.md` §6. Ejemplos con casos sucios a propósito en
`docs/datos-ejemplo/` (precio con formato, espacios, tildes, mayúsculas, filas inactivas, tonos
agotados, producto sin foto). La app debe tolerarlos todos.

## Comandos

```bash
npm run dev       # servidor local con datos de public/mock
npm run build     # build de producción
npm run test      # Vitest
npx wrangler pages dev dist   # probar Functions localmente (tareas 08 y 09)
```

## Definición de terminado (toda tarea)

1. Criterios de aceptación de la tarea cumplidos uno por uno.
2. `npm run build` y `npm run test` sin errores ni warnings nuevos.
3. Probado en el navegador a 360 px y a escritorio cuando la tarea tiene UI.
4. Reporte final con: qué se hizo, archivos tocados, cómo se verificó, qué quedó pendiente o
   dudoso. Sin commit.
