# PRD — Catálogo virtual de maquillaje

- **Autor:** Frank Steven Jaimes Pedrozo
- **Estado:** v2 (alcance de la versión 1 cerrado)
- **Stack:** Vue 3 + Vite · Google Sheets (datos) · Cloudinary (imágenes) · Cloudflare Pages (hosting + Functions)

> **v2.1 (tras revisar el último catálogo PDF):** el catálogo real tiene ~1.160 productos en
> 9 categorías y 43 subcategorías. Se reemplaza `tipo` por `categoria` + `subcategoria`, se agrega
> `presentacion`, se quita `linea`, la navegación principal pasa a ser por categorías con carga
> paginada, y se agrega la migración automática desde el PDF (§15). La web es solo de Beauty by
> Stefy (el PDF era compartido con Sara Cosmetics).
>
> Cambios respecto a la v1 del borrador: se incorporan las respuestas a las preguntas abiertas,
> `/subir` y el botón de WhatsApp pasan a la v1, se agrega la vista previa por producto en
> WhatsApp, el código del producto se declara inmutable y se elimina el `_redirects`.
>
> **v2.2 (tras el despliegue):** las fotos se muestran completas en un cuadrado (`c_pad`) y se
> agrega «Mi pedido» (RF-11): una lista de varios productos que se envía en un solo mensaje de
> WhatsApp. Sigue sin haber pagos, stock ni cuentas.

## 1. Contexto y problema

Dos vendedoras de maquillaje arman hoy su catálogo a mano en Canva (nombre, precio e imagen de
cada producto), lo exportan a PDF y lo envían a sus clientes. El último PDF tiene 477 páginas,
pesa 440 MB y contiene ~1.160 productos de maquillaje, skincare, cuidado capilar, corporal y
accesorios. El proceso es lento y se repite
constantemente, porque cambian de proveedor con frecuencia: actualizan precios, nombres, y
agregan o retiran productos.

No hay presupuesto para dominio, servidor ni base de datos: la solución funciona al 100 % sobre
capas gratuitas.

## 2. Objetivo

Reemplazar el PDF de Canva por un catálogo web siempre actualizado, que las vendedoras mantienen
editando una hoja de cálculo y subiendo fotos, sin depender del desarrollador para cada cambio y
con costo cero.

### Criterios de éxito

1. Una vendedora agrega un producto nuevo (con foto) en menos de 3 minutos desde el celular.
2. Un cambio de precio o de nombre en la hoja se ve en el catálogo sin redeploy.
3. El catálogo carga en menos de 3 segundos en un celular con datos móviles.
4. Un enlace a un producto enviado por WhatsApp muestra la foto y el nombre de ese producto.
5. Costo mensual de infraestructura: $0.

## 3. Usuarios

- **Administradoras (2 vendedoras).** Comparten un único catálogo e inventario conjunto. Editan
  la hoja de Google Sheets y suben fotos desde la página `/subir`. Nivel técnico básico,
  acostumbradas a Canva y al celular.
- **Clientes.** Cualquier persona con el enlace. Navegan, filtran, consultan precios (públicos) y
  piden por WhatsApp. No compran desde el sitio.

## 4. Alcance

### Incluido (v1)

- Catálogo público con tarjetas (imagen, nombre, marca, presentación, precio), navegable por
  categoría y subcategoría, con carga paginada (~1.160 productos).
- Detalle con descripción y tonos; los tonos agotados se muestran en gris.
- Búsqueda por nombre y marca; filtros por categoría, subcategoría, marca y rango de precio;
  ordenamiento.
- URLs compartibles (filtros y producto abierto en la URL).
- Botón **«Pedir por WhatsApp»** con mensaje prellenado, dirigido a una sola vendedora.
- Página **`/subir`** para subir fotos desde el celular con el nombre correcto.
- **Vista previa por producto** en WhatsApp (ruta `/p/:codigo`).
- Diseño mobile-first con la identidad de **Beauty by Stefy** (`docs/marca/identidad.md`). Solo
  esa marca: Sara Cosmetics no aparece en la web.
- **Migración inicial** de los productos del PDF a la hoja y de sus fotos a Cloudinary (§15).

### Fuera de alcance (v1)

Carrito de compra con pagos, gestión de pedidos (la lista de RF-11 solo arma el mensaje), cuentas de cliente, stock en tiempo real, panel admin propio (la hoja
cumple ese rol), estadísticas y caché offline (Service Worker).

## 5. Arquitectura

```
 Vendedoras                                   Clientes / WhatsApp
     │                                               │
     ├─ editan ──► Google Sheets (CSV publicado) ◄───┤ (el navegador lee el CSV)
     │                                               │
     └─ suben fotos ──► /subir ──► Cloudinary ◄──────┤ (CDN de imágenes)
                          │                          │
                          ▼                          ▼
              ┌───────────────────────────────────────────────┐
              │ Cloudflare Pages                              │
              │  • App Vue estática (SPA)                     │
              │  • Function /api/firma-subida (firma subidas) │
              │  • Function /p/:codigo (meta tags OG)         │
              └───────────────────────────────────────────────┘
```

- **Capa de la app (estática):** HTML/JS/CSS. Solo cambia cuando el desarrollador hace deploy.
- **Capa de datos (dinámica):** productos, precios, nombres, tonos y fotos viven en Sheets y
  Cloudinary. El navegador los descarga en cada visita: cambiarlos nunca requiere deploy.
- **Functions:** dos funciones pequeñas en Cloudflare Pages, dentro del plan gratuito de Workers
  (100.000 peticiones/día compartidas).

## 6. Modelo de datos (Google Sheets)

Un documento con tres hojas, cada una publicada por separado como CSV.

### Hoja `productos`

| Columna | Tipo | Ejemplo | Notas |
|---|---|---|---|
| codigo | texto | LAB-012 | **Único e inmutable.** Nombre de la imagen. Sin marca ni proveedor. |
| nombre | texto | Labial mate larga duración | Se puede cambiar libremente. |
| marca | lista | Vogue | Opcional. Alimenta el filtro de marca. |
| categoria | lista | Labios | Una de las 9 categorías (ver abajo). Su orden en la hoja es el orden en la web. |
| subcategoria | lista | Labiales | Dentro de la categoría (ver abajo). |
| presentacion | texto | 260 ml | Opcional: contenido o tamaño. |
| precio | número | 25000 | La app tolera `$ 25.000` y `25.000,00`, pero se pide escribirlo sin formato. |
| descripcion | texto | Acabado mate, 12 h… | |
| activo | SI / NO | SI | NO oculta el producto sin borrarlo. |
| destacado | SI / NO | NO | Opcional: lo muestra primero. |

### Hoja `tonos`

| Columna | Tipo | Ejemplo | Notas |
|---|---|---|---|
| codigo_producto | texto | LAB-012 | Relaciona con `productos.codigo`. |
| tono | texto | Rojo pasión | |
| color_hex | texto | #B3122E | Opcional: muestra un círculo de color. |
| codigo_imagen | texto | LAB-012-02 | Opcional: foto específica del tono. |
| disponible | SI / NO | SI | NO lo muestra **en gris** (no seleccionable para pedir). |

### Hoja `config`

| clave | valor | Notas |
|---|---|---|
| whatsapp | 573001234567 | Número con indicativo, sin `+` ni espacios. |
| nombre_vendedora | Stefy | Se usa en el texto del botón y del mensaje. |
| nombre_catalogo | Beauty by Stefy | Título del sitio. |

Cambiar de vendedora de contacto es editar una celda, sin deploy.

### Reglas de la hoja

- `marca`, `categoria`, `subcategoria`, `activo` y `disponible` usan validación de datos (listas
  desplegables). Las listas viven en una hoja `listas` **no publicada**.
- **No** se agregan columnas de costo, proveedor o margen en hojas publicadas: el CSV publicado es
  público.
- El **código no se cambia nunca.** Mismo producto con otro proveedor → se edita la fila. Producto
  distinto → código nuevo y el anterior pasa a `activo = NO`.

## 7. Imágenes (Cloudinary)

- Toda imagen queda con public ID `catalogo/<CODIGO>` (principal) o `catalogo/<CODIGO_IMAGEN>`
  (tono).
- Las vendedoras suben fotos **solo** desde `/subir`, que asigna el nombre correcto.
- Las subidas son **firmadas**: una Function de Cloudflare valida la clave de acceso y firma la
  petición con el API secret (que nunca llega al navegador). Esto permite sobrescribir una foto
  existente e invalidar la caché del CDN.

URL de entrega:

```
https://res.cloudinary.com/<cloud>/image/upload/w_<ancho>,h_<ancho>,c_pad,b_auto,f_auto,q_auto,d_catalogo:placeholder.png/catalogo/<codigo>
```

## 8. Flujos de las administradoras

- **Agregar un producto:** fila nueva en `productos` (código único, `activo = SI`) → `/subir` →
  elegir el código y tomar la foto → si tiene tonos, filas en `tonos`.
- **Cambiar precio o nombre:** editar la celda. Listo.
- **Cambiar una foto:** `/subir` con el mismo código; reemplaza la anterior.
- **Retirar un producto:** `activo = NO`.
- **Propagación:** Google tarda unos minutos en actualizar el CSV publicado.

## 9. Requisitos funcionales

- **RF-00 Navegación por categorías.** Barra de categorías (8) siempre visible; al elegir una se
  muestran sus subcategorías como chips y una portada breve con la cantidad de productos. «Todo»
  muestra el catálogo completo. El orden es el de la hoja (el del PDF).
- **RF-01 Listado.** Grilla paginada (24 por tanda, se cargan más al llegar al final) con
  productos `activo = SI`: imagen, nombre, marca, presentación y precio en COP
  (`Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 })`).
- **RF-02 Búsqueda.** Filtra por nombre y marca, sin distinguir mayúsculas ni tildes.
- **RF-03 Filtros.** Categoría y subcategoría (RF-00), marca (selección múltiple con buscador,
  porque hay decenas de marcas) y rango de precio. Opciones generadas de los datos. Se combinan.
- **RF-04 Orden.** Destacados primero (por defecto), precio ascendente/descendente, nombre A–Z.
- **RF-05 Detalle.** Modal con imagen grande, descripción, precio y tonos. Si un tono tiene
  `codigo_imagen`, al seleccionarlo cambia la imagen. Tonos no disponibles en gris.
- **RF-06 URL compartible.** Búsqueda, filtros, orden y producto abierto se reflejan en la URL.
- **RF-07 Estados.** Carga (esqueletos), sin resultados (mensaje amable + limpiar filtros) y error
  (la hoja no responde; si hay caché, se muestra la caché con un aviso discreto).
- **RF-08 Pedir por WhatsApp.** Botón en el detalle que abre `wa.me` con un mensaje prellenado:
  producto, tono elegido (si hay), precio y enlace `/p/<codigo>`.
- **RF-09 Subir fotos.** Ruta `/subir` protegida con una clave simple: elegir producto (buscador
  por código o nombre), opcionalmente el tono, tomar o elegir foto, subir. Muestra la foto
  resultante.
- **RF-10 Vista previa en WhatsApp.** `/p/:codigo` responde el HTML de la app con `og:title`,
  `og:description` y `og:image` del producto, y la app abre ese producto.
- **RF-11 Mi pedido.** La clienta agrega varios productos (con tono y cantidad) a una lista
  guardada en su navegador y la envía en un solo mensaje de WhatsApp con el total aproximado y
  los códigos. No es un carrito de compra: sin pagos, sin stock, sin cuentas.

## 10. Requisitos no funcionales

- **Rendimiento:** imágenes lazy con `srcset` vía Cloudinary; caché en `localStorage`
  (stale-while-revalidate); bundle JS inicial < 100 KB gzip.
- **Mobile-first:** la mayoría llega por WhatsApp desde el celular.
- **Accesibilidad:** `alt` con el nombre del producto, contraste AA, navegación con teclado en
  filtros y modal (foco atrapado, cierre con Esc).
- **Costo cero:** capas gratuitas de Google, Cloudinary y Cloudflare.
- **Mantenibilidad:** URLs de CSV, cuenta de Cloudinary y secretos en variables de entorno.
- **Identidad visual:** paleta 60/30/10 (`#E5CBF8` lila, `#8C6999` malva, `#542F60` ciruela),
  tipografía y reglas de contraste en `docs/marca/identidad.md`, implementadas como tokens.
  Las fotos de producto siempre sobre blanco para no alterar los tonos.

## 11. Stack técnico

| Pieza | Elección |
|---|---|
| Framework | Vue 3 (Composition API, `<script setup>`) + Vite, JavaScript |
| Ruteo | Vue Router (history mode) |
| Estilos | Tailwind CSS |
| Parseo CSV | PapaParse |
| Estado | Composables |
| Pruebas | Vitest (utilidades y composables) |
| Hosting | Cloudflare Pages + Pages Functions, conectado a GitHub |
| Imágenes | Cloudinary (plan gratuito) |
| Datos | Google Sheets publicado como CSV |

### Variables de entorno

| Variable | Dónde | Uso |
|---|---|---|
| `VITE_CSV_PRODUCTOS` | Build | CSV publicado de `productos` |
| `VITE_CSV_TONOS` | Build | CSV publicado de `tonos` |
| `VITE_CSV_CONFIG` | Build | CSV publicado de `config` |
| `VITE_CLOUDINARY_CLOUD` | Build | Nombre de la cuenta |
| `CSV_PRODUCTOS` | Function | Mismo CSV, leído por `/p/:codigo`. Se elimina si las Functions pueden leer `VITE_CSV_PRODUCTOS` (lo confirma la tarea 08). |
| `CLOUDINARY_API_KEY` | Function (secreto) | Firmar subidas |
| `CLOUDINARY_API_SECRET` | Function (secreto) | Firmar subidas |
| `CLAVE_SUBIDA` | Function (secreto) | Clave de acceso a `/subir` |

## 12. Despliegue

1. Repo en GitHub conectado a Cloudflare Pages (build `npm run build`, salida `dist`).
2. Variables y secretos configurados en Cloudflare Pages.
3. **Sin `_redirects`:** Cloudflare Pages ya sirve `index.html` en rutas desconocidas si no hay un
   `404.html` en la raíz.
4. El sitio queda en `<nombre>.pages.dev`; un dominio propio se conecta después sin cambios.

## 13. Fases

- **Fase 1 — v1 (este alcance).** Hoja con estructura y validaciones, catálogo, búsqueda,
  filtros, detalle con tonos, URLs compartibles, WhatsApp, `/subir`, vista previa por producto y
  despliegue. Validar 2–3 semanas con las vendedoras y sus productos reales.
- **Fase 2 — Comodidad (si hace falta).** Formulario móvil «Nuevo producto / Editar precio» que
  escribe en la hoja con Google Apps Script; caché offline; contacto de ambas vendedoras.
- **Fase 3 — Opcional.** Estadísticas (Cloudflare Web Analytics) y, si crece, base de datos +
  panel admin (Supabase, Amplify Basic o Cloudflare D1) manteniendo el frontend.

## 14. Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| Errores de escritura rompen filtros | Listas desplegables; normalizar texto en la app. |
| Cambian el código de un producto | Regla documentada; código sin marca ni proveedor. |
| Precio escrito con formato (`$ 25.000`) | La app extrae solo los dígitos. |
| Foto con nombre incorrecto | Subidas solo por `/subir`; placeholder por defecto. |
| Retraso del CSV publicado | Comunicado a las vendedoras; caché local. |
| Datos sensibles en la hoja publicada | Prohibido publicar costo, proveedor o margen. |
| Abuso de `/subir` | Subida firmada en servidor tras validar la clave; solo imágenes, tamaño máximo. |
| Límites gratuitos | Muy por encima del volumen esperado. |

## 15. Migración inicial desde el PDF

El último catálogo PDF es la fuente de la carga inicial. Cargar ~1.160 productos a mano no es
viable, así que se extraen automáticamente:

- **Datos:** nombre, presentación y precio de cada producto; categoría y subcategoría según la
  página de sección donde aparece; marca inferida del nombre cuando se reconoce (si no, vacía).
- **Fotos:** la imagen de cada producto, recortada del PDF, nombrada con su código y subida a
  Cloudinary como `catalogo/<CODIGO>`.
- **Revisión:** una página de revisión (foto + datos) para que las vendedoras corrijan antes de
  publicar, más una lista de casos dudosos (páginas con descripciones largas, productos sin
  precio, tonos mezclados con nombres, referencias sin nombre).
- **Códigos:** prefijo de 3 letras por subcategoría + número (`TON-001`, `LAB-014`). Una vez
  importados, nunca cambian.
- Los scripts viven en `scripts/migracion/` y no forman parte de la app.

### Taxonomía inicial (del PDF)

| Categoría | Subcategorías |
|---|---|
| Skincare | Tónicos, Sueros, Crema facial, Contorno de ojos, Protector solar, Jabón facial, Desmaquillante, Mascarillas |
| Primer y fijadores | Primer facial, Fijadores |
| Rostro | Base, Polvos compactos y sueltos, Correctores, Rubor, Iluminadores, Contorno |
| Labios | Hidratante de labios, Lip oils y brillos, Tinta de labios, Labiales, Lápiz de labios |
| Ojos | Sombras y pigmentos, Encrespador, Lápiz de ojos, Delineador, Pestañina, Pestañas, Cejas |
| Brochas | Borlas y blender, Brochas y aplicadores |
| Corporal | Cuidado corporal, Mantequilla y crema, Splash y perfumes |
| Capilar | Accesorios de cabello, Cepillo capilar, Eléctricos, Perfume capilar, Tónicos y aceites, Shampoo, Acondicionador y mascarilla |
| Accesorios | Espejos y ventiladores, Cosmetiqueras, Bolsos |

