# Tarea 04 — Listado del catálogo

Lee `CLAUDE.md` y `docs/PRD.md` (RF-00, RF-01, RF-07, §10, §15). El catálogo real tiene
~1.160 productos: la paginación y la navegación por categorías no son opcionales. Usa `useCatalogo` (tarea 03) y las
utilidades de la tarea 02.

## Objetivo

La pantalla principal: encabezado, grilla de productos y los tres estados (carga, vacío, error).

## Componentes

### `CatalogoView.vue`
- Sigue `docs/marca/identidad.md`: fondo `lila`, tarjetas `superficie`, precio y acentos
  `ciruela`, marca del producto en `malva` (sobre blanco).
- Portada breve arriba de la grilla: `public/logo.png` (≈ 140 px de alto en móvil, con su fondo
  crema recortado en un círculo o tarjeta `crema`) y una línea de bienvenida. Debe ocupar poco
  para que los productos se vean sin hacer scroll largo.
- Encabezado fijo compacto que aparece al hacer scroll, con el `nombreCatalogo` de la config (o
  «Beauty by Stefy») en Fredoka.
- **Barra de categorías** (RF-00) bajo la portada, fija al hacer scroll: «Todo» + las categorías
  de `useCatalogo().categorias` en su orden, con desplazamiento horizontal en móvil. Al elegir una,
  aparecen sus subcategorías como chips (con cantidad) y la grilla se limita a ellas. La
  categoría y subcategoría van en la URL (`cat`, `sub`) con `router.replace`; la tarea 05 integra
  esto con el resto de filtros sin cambiar los nombres de los params.
- Contador «N productos».
- Espacio reservado para la barra de búsqueda y filtros (tarea 05): deja un `<slot>` o un
  componente vacío, sin lógica.
- Grilla: 2 columnas en móvil, 3 en tablet, 4 en escritorio; separación cómoda para el pulgar.
- Orden provisional: el de la hoja, con destacados primero (la tarea 05 lo vuelve configurable).
- **Paginación:** se muestran 24 productos y se agregan 24 más cuando el final de la grilla entra
  en pantalla (`IntersectionObserver`), con un botón «Ver más» como respaldo accesible. Cambiar
  de categoría vuelve a 24 y sube al inicio de la grilla.

### `ProductoCard.vue`
- Props: `producto`.
- Imagen cuadrada con `src` = `imgUrl(codigo, 400)`, `srcset` = `imgSrcset(codigo)`,
  `sizes` acorde a la grilla, `loading="lazy"`, `decoding="async"`, `width`/`height` para evitar
  saltos de layout, `alt` = nombre del producto.
  Las primeras 4 tarjetas usan `loading="eager"` y `fetchpriority="high"` solo la primera.
- Debajo: marca (pequeña, si hay), nombre (máx. 2 líneas con elipsis), presentación (si hay) y
  precio formateado.
- Insignia «Destacado» si aplica.
- Si tiene tonos, muestra hasta 5 círculos de color (`colorHex`) y «+N» si hay más.
- Toda la tarjeta es un `<button>` (o enlace) accesible que emite `abrir` con el código
  (la tarea 06 abre el detalle).

### Estados
- **Cargando** (sin caché): 8 tarjetas esqueleto con animación suave
  (respeta `prefers-reduced-motion`).
- **Error sin caché:** mensaje amable («No pudimos cargar el catálogo. Revisa tu conexión.») y
  botón «Reintentar» que llama `recargar()`.
- **Error con caché:** aviso discreto arriba («Mostrando la última versión guardada»).
- **Sin resultados:** componente `SinResultados.vue` listo para la tarea 05 (mensaje + botón
  «Limpiar filtros» que emite un evento).

## No hacer

- Búsqueda, filtros, orden configurable, modal de detalle ni WhatsApp.

## Criterios de aceptación

- [ ] Con los datos de ejemplo se ven 9 productos en «Todo»; BAS-002 no aparece.
- [ ] Elegir «Rostro» muestra 3 productos y los chips Base, Polvos compactos y sueltos, Rubor;
      `/?cat=rostro&sub=base` abre directo en Base.
- [ ] Con un CSV sintético de 1.200 productos (genéralo en `public/mock/grande/`, no lo dejes como
      fuente por defecto) la primera pintura solo crea 24 tarjetas y el scroll carga más sin
      saltos; reporta el número de nodos del DOM tras 3 tandas.
- [ ] SOM-001 muestra el placeholder; RUB-001 dice «Consultar precio».
- [ ] LAB-003 se ve con marca «Vogue».
- [ ] Simulando red caída (DevTools → Offline) sin caché: mensaje de error y «Reintentar» funciona
      al volver la red.
- [ ] A 360 px no hay scroll horizontal y los textos no se cortan mal.
- [ ] Navegando con Tab se recorren las tarjetas con foco visible.
- [ ] Captura de pantalla a 360 px y a escritorio en el reporte.
