# Reporte de control de calidad — Beauty by Stefy (v1)

- **Fecha:** 2026-12-09
- **Entornos auditados:**
  - **Local:** build de producción (`npm run build && npm run preview` en `http://localhost:4173`, datos de ejemplo de `docs/datos-ejemplo/`, y `npx wrangler pages dev dist` para Functions).
  - **Producción:** `https://beauty-by-stefy.pages.dev` (rama `main`, 1.189 productos reales desde Google Sheets y fotos en Cloudinary).
- **Suite automatizada:** `npm run test` — **17 archivos / 105 pruebas en verde** tras las correcciones menores aplicadas en el working tree.

---

## 1. Requisitos funcionales (RF-00 a RF-10)

| Req. | Estado | Evidencia (local con datos de ejemplo y producción) |
|---|---|---|
| **RF-00** Navegación por categorías | **Cumple** | Local: barra superior con `Todo`, `Labios`, `Rostro`, `Ojos`, `Skincare` en orden de primera aparición de la hoja; al elegir categoría muestra subcategorías con conteo y título de sección. Producción: `Todo` + las 9 categorías reales (`Skincare` … `Accesorios`) con chips de subcategorías y conteos reales (ej. `Labios` → `Todas (170)`, `Hidratante de labios (35)`, `Lip oils y brillos (70)`, etc.). |
| **RF-01** Listado paginado | **Cumple** | Local: muestra 9 activos (`BAS-002` inactivo excluido), foto/placeholder (`SOM-001` usa `/placeholder.svg`), nombre, marca, presentación normalizada (`260 ml`, `8 ml`, `3.5 g`) y precio COP (`$ 25.000`, `RUB-001` → «Consultar precio»). Producción: carga inicial de **24 tarjetas** sobre `1189 productos`, scroll al final auto-carga `+24` (`48`) y «Ver más» carga `+24` (`72`). |
| **RF-02** Búsqueda | **Cumple** | Local: buscar `tonico` (sin tilde) actualiza la URL a `/?q=tonico` y devuelve `TON-001` (`Tónico de rosas`); buscar `Labial` devuelve 3 productos. |
| **RF-03** Filtros combinables | **Cumple** | Local: categoría + subcategoría + marca múltiple con buscador (`Vogue` → `LAB-001`, `LAB-003`; `Ésika` → `PES-001`, `POL-001`) + rango de precio (`min=20000`, `max=35000` → 5 productos, excluye `RUB-001` sin precio). |
| **RF-04** Ordenamiento | **Cumple** | Local: `destacados` (por defecto), `precio-asc` en `Labios` ordena `LAB-002` ($ 18.500) → `LAB-003` ($ 22.000) → `LAB-001` ($ 25.000); en `Todo` deja `RUB-001` («Consultar precio») al final; `precio-desc` y `nombre` verificados en pruebas y UI. |
| **RF-05** Detalle y tonos | **Cumple** | Local: clic en `LAB-001` abre modal con imagen grande, descripción, precio y selector de tonos; elegir `Nude rosado` cambia `data-codigo-imagen` a `LAB-001-02` y `alt` a `Labial mate larga duración — Nude rosado`; en `LAB-002`, `Fucsia` se ve en gris con `Agotado` y `aria-disabled="true"`; en `TON-001` no se renderiza bloque de descripción vacío (`descripcion-detalle` ausente). |
| **RF-06** URL compartible | **Cumple** | Local y producción: `?q=tonico`, `?min=20000&max=35000`, `?cat=labios&sub=labiales`, `?producto=LAB-001&tono=nude-rosado` sincronizan con el estado de la UI y se restauran al abrir el enlace directo. |
| **RF-07** Estados | **Cumple** | Carga con 8 esqueletos (`ProductoEsqueleto`), sin resultados al buscar `zzzzzz` con mensaje amable y botón «Limpiar filtros» que restaura los 9 productos, y aviso discreto con caché en fallo de red (verificado en `CatalogoView.test.js` y prueba de caché). |
| **RF-08** Pedir por WhatsApp | **Cumple** | Local (`LAB-001`, tono `Nude rosado`): `https://wa.me/573001234567?text=Hola%20Stefy...Labial%20mate...Tono%3A%20Nude%20rosado...Precio%3A%20%24%C2%A025.000...%2Fp%2FLAB-001`. Producción (`LAB-001`): `https://wa.me/573224854573?text=...Gloss%20luxury%20en%20barra%20Alissha%20(Alissha)...%24%C2%A020.000...https%3A%2F%2Fbeauty-by-stefy.pages.dev%2Fp%2FLAB-001`. |
| **RF-09** Subir fotos (`/subir`) | **Cumple** | Local y producción: `/subir` responde `200`, presenta el paso 1 con clave de acceso y agrega `<meta name="robots" content="noindex">` en `<head>`. Flujo completo con firma simulada cubierto en `SubirView.test.js` y `firma-subida.test.js` (sin subir fotos reales ni usar clave real). |
| **RF-10** Vista previa WhatsApp (`/p/:codigo`) | **Cumple** | Producción (`curl -s https://beauty-by-stefy.pages.dev/p/LAB-001`): devuelve `<title>Gloss luxury en barra Alissha — Alissha</title>`, `og:type="product"`, `og:title`, `og:description="$ 20.000"`, `og:url="https://beauty-by-stefy.pages.dev/p/LAB-001"`, `og:image="https://res.cloudinary.com/btcl0vqt/image/upload/w_1200,h_630,c_pad,b_white,f_jpg,q_auto,d_catalogo:placeholder.png/catalogo/LAB-001"`. Al abrirla en el navegador redirige a `/?producto=LAB-001` con el modal abierto. |

---

## 2. Datos sucios

### 2.1 Tabla de `docs/datos-ejemplo/README.md` (17/17 confirmados)

| Caso | Dónde | Resultado observado |
|---|---|---|
| Precio `"$ 18.500"` y `22.000` | `LAB-002`, `LAB-003` | Interpretados como `18500` y `22000` (`$ 18.500`, `$ 22.000`). ✔ |
| Precio con decimales `"29.900,00"` | `POL-001` | Interpretado como `29900` (`$ 29.900`, no `2.990.000`). ✔ |
| Precio vacío | `RUB-001` | Muestra «Consultar precio», queda último en `precio-asc` y fuera del rango min/max. ✔ |
| Marca `vogue ` | `LAB-003` | Agrupada con `Vogue` (2 productos en filtro). ✔ |
| Categoría/subcategoría `labios` / `labiales ` | `LAB-003` | Agrupadas en `Labios` / `Labiales`. ✔ |
| Presentación `260 Ml`, `8 Ml`, `30 ml` | `TON-001`, `LAB-003`, `BAS-001` | Normalizadas a `260 ml`, `8 ml`, `30 ml`. ✔ |
| Descripción vacía | `TON-001` | Sin bloque `[data-testid="descripcion-detalle"]` en el modal. ✔ |
| Orden de categorías | Todas | Respeta orden de primera aparición en hoja (`Labios`, `Rostro`, `Ojos`, `Skincare`). ✔ |
| Tilde distinta `Esika` / `Ésika` | `PES-001`, `POL-001` | Una sola opción `Ésika` (2 productos). ✔ |
| `activo` en minúsculas `si` | `LAB-003` | Cuenta como activo. ✔ |
| `destacado` vacío | `LAB-003` | Cuenta como `NO`. ✔ |
| `activo = NO` | `BAS-002` | Excluido del catálogo público (9 activos de 10); visible con insignia `Inactivo` en `/subir`. ✔ |
| Producto sin foto | `SOM-001` | Muestra `/placeholder.svg` (en producción usa `d_catalogo:placeholder.png` de Cloudinary). ✔ |
| Tono `disponible = no` | `LAB-002` Fucsia | En gris con `Agotado`, `aria-disabled="true"` y saltado con flechas. ✔ |
| `color_hex` sin `#` | `LAB-003` Cereza | Normalizado a `#B5313A`. ✔ |
| Tono huérfano `XXX-999` | `tonos.csv` | Ignorado sin error ni aviso. ✔ |
| Comillas tipográficas `«»` | `SOM-001` | Mostradas intactas (`Paleta de sombras «Atardecer»`). ✔ |

### 2.2 Tres casos adicionales no contemplados

1. **Salto de línea dentro de `descripcion` (`"Primera línea\nSegunda línea\n\nTercera línea"`):** PapaParse interpreta correctamente la celda entrecomillada sin romper filas; `limpiarTexto()` colapsa los saltos de línea a un espacio (`"Primera línea Segunda línea Tercera línea"`). La app no se rompe; como detalle menor, no conserva párrafos separados.
2. **Precio negativo (`-15000` y `-$ 18.500`):** `parsearPrecio()` rechaza signos negativos (`-`/`−`) y valores `<= 0` devolviendo `null`. El producto se muestra limpiamente como «Consultar precio», queda al final al ordenar por precio y queda fuera del filtro de rango.
3. **Marca con emoji (`Vogue 💄` y marca solo emoji `💄`):**
   - `Vogue 💄` funciona en tarjetas y en el filtro de marcas (`marcaNorm = "vogue 💄"`), pero `aSlug()` elimina caracteres no ASCII y produce `vogue`: si coexisten `Vogue` y `Vogue 💄`, colisionan en `?marca=vogue` al recargar la URL.
   - Una marca compuesta **solo** por emoji (`💄`) funciona en memoria dentro de la sesión, pero produce `aSlug("💄") === ""` y no se persiste en el parámetro `?marca=` al compartir la URL (registrado como hallazgo menor `H-05`).

> **Nota sobre datos reales en producción (fuera de código):** durante la inspección en `https://beauty-by-stefy.pages.dev` se observaron un precio sospechoso (`$ 18` en `Kit de pestañas cluster lashes Engol`, probablemente `$ 18.000`) y erratas menores de captura en nombres (`Tonico de Niacnamida OG`, `Bruma facil Girly`). Conviene revisarlos en la hoja de Google Sheets (`H-06`).

---

## 3. Rendimiento (perfil móvil, 4G lenta simulada)

### 3.1 Puntuaciones Lighthouse móvil (local vs producción)

| Métrica / Categoría | Local `npm run preview` (post-fix) | Producción `/` (`beauty-by-stefy.pages.dev`) | Producción `/p/LAB-001` (→ `/?producto=LAB-001`) | Meta PRD / Tarea |
|---|---:|---:|---:|---|
| **Rendimiento** | **99** | **92** | **88** *(caché fría)* | ≥ 90 |
| **Accesibilidad** | **100** | **100** | **100** | ≥ 95 |
| **Buenas prácticas** | **100** | **100** | **100** | ≥ 90 |
| **SEO** | **100** | **100** | **100** | — |
| FCP | 0,8 s *(pre-fix 1,3 s)* | 1,5 s | 1,4 s | — |
| LCP | 2,0 s *(pre-fix 1,9 s)* | 3,2 s | 3,3 s | — |
| TBT | 20 ms | 30 ms | 90 ms | — |
| CLS | 0 | 0,051 | 0 | — |
| Speed Index | 1,6 s *(pre-fix)* | 2,6 s | 5,0 s | — |

**Análisis de `/p/LAB-001` en producción (`88`):** el desglose de Lighthouse muestra un `timeToFirstByte` de `2.198 ms` porque la petición cayó con caché fría en la Function `/p/[codigo].js` (descargando el CSV desde Google Sheets antes de responder, más la espera de `imagen-detalle` sin `fetchpriority="high"`). En peticiones dentro de la ventana de 5 min de la Cache API el TTFB baja drásticamente. Se agregó `fetchpriority="high"` en `ProductoDetalle.vue` (`H-02`) para acelerar el descubrimiento de la imagen principal del modal al abrir enlaces `/p/:codigo`.

### 3.2 Tamaños del build (`npm run build`)

```text
dist/index.html                                        1.27 kB │ gzip:  0.55 kB
dist/assets/fredoka-latin-700-normal-BOIZVyIN.woff2   15.90 kB
dist/assets/fredoka-latin-600-normal-C4zohCW5.woff2   16.46 kB
dist/assets/index-BCAhMoM6.css                        31.19 kB │ gzip:  6.22 kB
dist/assets/SubirView-DbyK-fl3.js                     18.38 kB │ gzip:  5.96 kB   ← chunk separado (lazy)
dist/assets/index-BfL3PPw_.js                        175.18 kB │ gzip: 62.87 kB   ← < 100 KB gzip ✔
```

### 3.3 Caché stale-while-revalidate en `localStorage` (`catalogo:v2`)

- **Local (`http://localhost:4173`):** tras la primera carga (`catalogo:v2` presente), se recargó la página reteniendo las respuestas CSV durante `1.500 ms` vía CDP `Fetch`. A los **`411 ms`** ya estaban renderizadas las **9 tarjetas** desde caché mientras la descarga de red terminó a los **`1.540 ms`**.
- **Producción (`https://beauty-by-stefy.pages.dev`):** `localStorage['catalogo:v2']` almacena los 1.189 productos en **`439.992 bytes` (~430 KB)**, muy por debajo del límite de ~5 MB.

---

## 4. Accesibilidad

- **Recorrido completo solo con teclado (1280×800):**
  - Foco al buscador → escribir `Labial` (3 productos) → limpiar → tabular 10 veces hasta `LAB-001` → `Enter` abre el modal.
  - Foco automático al botón «Cerrar detalle»; `Tab` recorre las 6 paradas internas (`Labios` → `Labiales` → radio `Rojo pasión` → `Pedir a Stefy por WhatsApp` → `Compartir` → vuelve a `Cerrar detalle`) sin escapar jamás al fondo (`0` fugas).
  - En `SelectorTonos`, `ArrowRight` pasa de `Rojo pasión` a `Nude rosado` y al siguiente `ArrowRight` vuelve a `Rojo pasión`, **saltando `Vino` (agotado)**.
  - `Escape` cierra el modal y devuelve el foco exactamente a `[data-codigo="LAB-001"]`.
- **Lector de pantalla (semántica / árbol de accesibilidad para VoiceOver):**
  - Tarjeta (`ProductoCard.vue`): `aria-label` anuncia `<nombre>, <marca>, <precio>` (ej. `Labial mate larga duración, Vogue, $ 25.000`).
  - Modal (`ProductoDetalle.vue`): `role="dialog"`, `aria-modal="true"`, `aria-labelledby="titulo-detalle-producto"` vinculado al `<h2>` del producto.
  - Tonos agotados (`SelectorTonos.vue`): `role="radio"`, `aria-disabled="true"` y texto visible `Agotado` junto al nombre del tono.
  - *Nota de auditoría:* la verificación se realizó inspeccionando atributos ARIA y el árbol de accesibilidad en Chromium + Lighthouse (100/100); una pasada auditiva con VoiceOver real en iOS/macOS queda como comprobación manual recomendada. Lighthouse señaló el aviso de peso 0 `label-content-name-mismatch` en `ProductoCard` por diseño deliberado del `aria-label` conciso (`H-03`).
- **Contraste (WCAG 2.1 contra `docs/marca/identidad.md`):**
  - `grep -rn "text-malva" src/`: **18 ocurrencias**, **100 % sobre `bg-superficie` (blanco, ratio `4,57` AA)**; **0 ocurrencias** de `malva` como texto pequeño sobre `lila` o `crema`.
  - Tonos agotados: `#595959` sobre `#E5E5E5` = **`5,56` (AA)** y sobre blanco = **`7,00` (AAA)**, gris neutro desaturado sin usar `malva`.
  - Lighthouse `color-contrast`: puntuación `1` (**0 elementos fallidos** en local y producción).
- **Proporción 60/30/10 visual:** verificada en capturas reales de `https://beauty-by-stefy.pages.dev` a `360×800` (móvil) y `1280×800` (escritorio): ~60 % fondo/encabezado `lila`, tarjetas y fotos sobre blanco (`superficie`) con bordes/etiquetas en `malva` (~30 %) y acentos `ciruela` (~10 %) en títulos, precios, chip activo y botón «Escríbenos».

---

## 5. Dispositivos (`360 px`, `390 px`, `768 px`, `1280 px`)

- **Scroll horizontal:** `0 px` de desbordamiento (`scrollWidth === innerWidth`) en los 4 anchos, tanto en local como en producción (`https://beauty-by-stefy.pages.dev`), en portada, con categoría/subcategoría seleccionada, en el modal de detalle, en el panel de filtros móvil y en `/subir`.
- **Datos reales en producción (`1.189 productos`):**
  - Nombres largos (hasta 67 caracteres, p. ej. `Set de Colección Lattafa Yara (6 x 30 ml).`) hacen salto de línea limpio con `line-clamp-2` en tarjeta y completo en el detalle, sin textos cortados fuera de caja.
  - Imágenes: `0` imágenes rotas (`imgsBroken: []`); productos sin foto resuelven con `d_catalogo:placeholder.png` de Cloudinary sin íconos rotos.
  - **Consola del navegador en producción:** **0 errores**, **0 avisos (`console.warn` / `Log.entryAdded`)**, **0 excepciones** y **0 peticiones fallidas (`status >= 400`)**.
- **Botones ≥ 44×44 px:**
  - En la auditoría inicial sobre producción se detectaron controles por debajo de `44×44 px` (chips de categoría `40 px`, subcategorías `36 px`, chips de filtros activos `32 px`, botón cerrar filtros móvil `40×40 px`, botón borrar búsqueda `28×28 px`, botones de migas de pan en el modal `16 px`, tonos `40 px`, botones de texto «Ver todas» / «Limpiar» `16 px` y enlaces de cabecera en `/subir` `40 px`).
  - **Corregido en el working tree (`H-01`)** y re-verificado vía CDP en local sobre las **17 combinaciones** (`360×800`, `390×844`, `768×1024`, `1280×800` × portada, categoría+subcategoría, modal, `/subir`, más el panel móvil de filtros): **`0` botones o enlaces `< 44×44 px`** y `0` desbordamiento horizontal. También se acortó el placeholder del buscador a `Buscar producto o marca…` para evitar el recorte de la elipsis a `360 px` (`H-04`).

---

## 6. Seguridad básica (local y producción)

1. **Secretos en `dist/` y `v-html` en `src/`:**
   - `grep -rnE "API_SECRET|CLAVE_SUBIDA|CLOUDINARY_API|v-html" dist/ src/` → **0 coincidencias**.
   - Verificación directa de los valores no-`VITE_` de `.dev.vars` (`CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CLAVE_SUBIDA`) contra todos los archivos de `dist/` → **0 coincidencias**.
2. **Endpoints y cabeceras en producción (`https://beauty-by-stefy.pages.dev`):**
   - `GET /api/firma-subida` → **`HTTP/2 405`**, `allow: POST`, `cache-control: no-store`, `{"error":"Método no permitido"}`.
   - `POST /api/firma-subida` sin clave → **`HTTP/2 401`**, `cache-control: no-store`, `{"error":"Clave incorrecta."}`.
   - `curl -sI /assets/index-eAnBitht.js` y `/assets/index-yLQmwVbg.css` → `cache-control: public, max-age=31536000, immutable`, `etag`, `x-content-type-options: nosniff`, `referrer-policy: strict-origin-when-cross-origin`.
   - `curl -sI /logo.png` → `cache-control: public, max-age=0, must-revalidate`, `etag`, `x-content-type-options: nosniff`, `referrer-policy: strict-origin-when-cross-origin`.
   - `curl -sI /subir` → `HTTP/2 200`, `cache-control: public, max-age=0, must-revalidate` (fallback SPA estático sin pasar por `_middleware.js`).
   - `curl -sI /` y `/p/LAB-001` → `HTTP/2 200`, `cache-control: no-cache`, sin `etag` (procesados dinámicamente por Functions con `og:image` y `og:url` absolutos).
   - Esto confirma en producción el enrutamiento de `public/_routes.json` (`include: ["/", "/p/*", "/api/*"]`): los estáticos (`/assets/*`, `/logo.png`) y `/subir` no invocan Functions y reciben las cabeceras desde `public/_headers`.
3. **Inyección `<script>` en nombre y descripción (CSV de prueba local):**
   - Producto `XSS-001` con nombre `<script>window.__xss=1</script>Labial` y descripción `<img src=x onerror=window.__xss=2>`:
     - En **`/p/XSS-001`** (vía `wrangler pages dev dist`): `<title>&lt;script&gt;window.__xss=1&lt;/script&gt;Labial — Vogue</title>`, `og:title`, `og:description` y `twitter:title` completamente escapados; **`0` etiquetas `<script>` sin escapar en `<head>`**.
     - En **la app Vue** (Chromium real): `window.__xss === null`, `scriptTagsInMain === 0`, el texto se renderiza de forma literal e inerte tanto en la tarjeta como en el modal.

---

## 7. Criterios de éxito del PRD (§2)

| # | Criterio del PRD | ¿Verificable ya? | Cómo se verificó / Qué falta |
|---|---|---|---|
| 1 | Una vendedora agrega un producto nuevo (con foto) en menos de 3 minutos desde el celular. | **Parcial (requiere prueba humana)** | El flujo técnico (`/subir` + hoja + guía en `docs/guia-vendedoras.md`) está listo y probado en local; **falta cronometrar la prueba real con Stefy o su socia** desde su celular usando la hoja y Cloudinary reales. |
| 2 | Un cambio de precio o de nombre en la hoja se ve en el catálogo sin redeploy. | **Sí (arquitectura y producción)** | Producción lee los CSV publicados en vivo (`1.189 productos`) y `localStorage` revalida en segundo plano en cada visita; falta solo hacer una edición de prueba en vivo con las vendedoras y confirmar el tiempo de propagación de Google (~2–5 min). |
| 3 | El catálogo carga en menos de 3 segundos en un celular con datos móviles. | **Sí (medido)** | Lighthouse móvil (4G lenta simulada): FCP `1,5 s`, Speed Index `2,6 s` en primera visita a producción (`LCP 3,2 s` en frío por la descarga inicial de Sheets; en visitas repetidas con `catalogo:v2` el contenido aparece en `< 0,5 s`). Conviene validar una vez en un celular real con datos móviles. |
| 4 | Un enlace a un producto enviado por WhatsApp muestra la foto y el nombre de ese producto. | **Casi completo (meta tags verificados)** | `curl -s https://beauty-by-stefy.pages.dev/p/LAB-001` entrega `og:title`, `og:description`, `og:url` y `og:image` `1200×630 f_jpg` válidos de Cloudinary; **falta pegar el enlace en un chat real de WhatsApp** para confirmar la tarjeta renderizada por el bot de Meta. |
| 5 | Costo mensual de infraestructura: $0. | **Sí (verificado)** | 100 % sobre capas gratuitas (Google Sheets, Cloudinary gratis, Cloudflare Pages) con `public/_routes.json` evitando invocaciones de Functions en activos estáticos y caché de 5 min en `/p/:codigo`. |

---

## Tabla de hallazgos

| ID | Severidad | Descripción | Evidencia | Corregido |
|---|---|---|---|---|
| **H-01** | **Importante** | Varios botones y controles interactivos medían menos de `44×44 px` en producción y local (chips de categoría `40 px`, subcategorías `36 px`, chips activos `32 px`, cerrar filtros móvil `40×40 px`, borrar búsqueda `28×28 px`, tonos `40 px`, migas del modal `16 px`, enlaces de `/subir` `40 px`, botones de texto «Ver todas» / «Limpiar» `16 px`). | Medición de `getBoundingClientRect()` en los 4 anchos sobre `beauty-by-stefy.pages.dev`. | **Sí** (en `CatalogoView.vue`, `FiltrosPanel.vue`, `FiltrosControles.vue`, `SelectorTonos.vue`, `ProductoDetalle.vue` y `SubirView.vue`; re-verificado a `0` elementos `< 44 px` en las 17 combinaciones). |
| **H-02** | **Menor** | En `/p/LAB-001` en producción, Lighthouse móvil marcó `88` en rendimiento (LCP `3,3 s`, TTFB `2,2 s` en caché fría) y señaló que la imagen principal del modal no tenía `fetchpriority="high"`. | `lcp-discovery-insight` de Lighthouse sobre `https://beauty-by-stefy.pages.dev/p/LAB-001`. | **Parcial / Sí (frontend)** — se agregó `fetchpriority="high"` en `ProductoDetalle.vue` (el TTFB en caché fría depende del tiempo de respuesta de Google Sheets y queda mitigado por la caché de 5 min). |
| **H-03** | **Menor** | Lighthouse reporta `label-content-name-mismatch` (peso 0; accesibilidad sigue en `100`) en `ProductoCard.vue` porque el `aria-label` conciso (`"<nombre>, <marca>, <precio>"`) omite la insignia «Destacado» y la presentación visibles dentro del `<button>`. | Auditoría Lighthouse en local y producción; comportamiento pedido y cubierto por `ProductoCard.test.js`. | **No** (diseño intencional para lecturas breves en lector de pantalla; sin impacto en puntaje ni usabilidad). |
| **H-04** | **Menor** | A `360 px` de ancho el placeholder `"Buscar por nombre o marca…"` recortaba los puntos suspensivos y el pie fijo del modal tocaba el borde inferior del último tono antes de hacer scroll. | Capturas y revisión visual a `360×800` en producción y local. | **Sí** (placeholder ajustado a `"Buscar producto o marca…"` en `FiltrosPanel.vue` y `pb-8` en el contenido del modal en `ProductoDetalle.vue`). |
| **H-05** | **Menor** | Una marca compuesta solo por emojis (`💄`) o que difiere solo por un emoji (`Vogue 💄` frente a `Vogue`) no se serializa de forma única en `?marca=` porque `aSlug()` conserva solo `[a-z0-9]`. | Prueba sintética de datos sucios sobre `src/utils/formato.js` y `useFiltros.js`. | **No** (caso extremo improbable en marcas reales; fuera de alcance v1). |
| **H-06** | **Menor (datos)** | En la hoja de producción aparece un producto con precio `$ 18` (`Kit de pestañas cluster lashes Engol`, probablemente `$ 18.000`) y erratas menores de ortografía (`Tonico de Niacnamida OG`, `Bruma facil Girly`). | Inspección visual de `https://beauty-by-stefy.pages.dev` (`Mínimo` en filtros muestra `$ 18`). | **No** (vive en Google Sheets; corresponde a Frank/vendedoras corregirlo en la hoja). |
| **H-07** | **Menor** | Los campos de precio mínimo y máximo aplican el filtro al pulsar Enter o salir del campo (`blur`), no mientras se escribe; borrar el texto sin hacer blur no limpia `?min`/`?max` hasta salir del input. | Prueba funcional en `http://localhost:4173/`. | **No** (comportamiento esperado para evitar formatear `$ COP` a mitad de escritura). |

---

## Recomendación final

**Lista para probar con las vendedoras** (con **0 bloqueantes**).

Antes de iniciar la prueba piloto con Stefy y su socia conviene únicamente:
1. Hacer commit y desplegar a `main` los ajustes menores del working tree (áreas táctiles ≥ `44×44 px`, `fetchpriority="high"` en el detalle y placeholder a `360 px`).
2. Corregir en Google Sheets el precio `$ 18` de `Kit de pestañas cluster lashes Engol` (`H-06`).
3. Enviar un enlace `/p/LAB-001` en un chat real de WhatsApp y cronometrar con una vendedora el alta de un producto + foto desde `/subir` para cerrar los criterios de éxito 1 y 4 del PRD.
