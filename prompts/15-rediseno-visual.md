# Tarea 15 — Rediseño visual «dulce y redondo»

Lee `CLAUDE.md`, `docs/marca/identidad.md` (actualizada para esta tarea) y
`docs/marca/maquetas/README.md`. Abre cada maqueta de `docs/marca/maquetas/` en el navegador:
son la referencia exacta de tamaños, radios, sombras y espaciados (en los `style="…"`). En cada
archivo usa **solo la opción elegida** que indica el README.

Esta tarea cambia **el aspecto**, no el comportamiento. Lo que ya funciona (filtros, URL,
paginación, tonos, Mi pedido, `/subir`, WhatsApp, accesibilidad) debe seguir igual y sus pruebas
deben seguir pasando. Ajusta una prueba solo si verificaba una clase o un texto que esta tarea
cambia a propósito, y dilo en el reporte.

## Qué hacer

### 1. Tipografía y tokens (`src/estilos.css`, `src/main.js`)
- Agrega `@fontsource/nunito` (autorizado para esta tarea; pesos 400, 600, 700 y 800, solo
  `latin`). Fredoka sigue para títulos (600).
- `--font-sans`: `"Nunito", system-ui, …`. `--font-titulo` sigue en Fredoka.
- Escala de `tipografia.html`: título de página 28 → 40 px, sección o modal 21 → 26 px, nombre de
  producto Nunito 700 15 → 16 px, marca Nunito 800 12 px en mayúsculas con `tracking` 0,08 em,
  precio Nunito 800 17 → 20 px, texto 15 → 16 px, botones y chips Nunito 700 14 → 15 px.
- Radios: `--radius-tarjeta` 20 px, `--radius-control` 16 px, chip 9999 px.
- Agrega un token de sombra suave ciruela (p. ej. `--shadow-suave: 0 8px 22px rgb(84 47 96 / 0.12)`)
  y úsalo en lugar de `shadow-lg` y similares.
- Los colores no cambian. Nada de hex sueltos en componentes: todo como token.

### 2. Encabezado (opción A · Portada con saludo)
- Banda `crema` arriba con la parte inferior curva (radio grande abajo), logo circular con
  borde blanco, «Beauty by Stefy» en Fredoka y el subtítulo actual.
- Móvil: todo centrado. Escritorio: logo a la izquierda y texto al lado, como hoy.
- Buscador tipo píldora blanca, sin borde, con ícono de lupa a la izquierda y sombra suave.
  Placeholder: «¿Qué buscas hoy?».
- Chips de categoría blancos **sin borde**; el activo en `ciruela` con texto blanco. Los chips
  de subcategoría siguen el mismo estilo en tamaño menor, con el conteo.

### 3. Tarjeta de producto (opción B · Paleta de tonos)
- Fondo blanco, borde `malva` de 1,5 px, radio de tarjeta, foto cuadrada arriba.
- Separador punteado `lila` entre la foto y el texto.
- Si el producto tiene tonos: fila de hasta 3 puntos de color (14 px, borde blanco y anillo
  `malva` de 1 px) y «+N tonos». Si no tiene tonos: la presentación (`250 ml`).
- Marca (malva, mayúsculas, solo sobre blanco), nombre y precio en una **pastilla `lila`**.
- Mantén el «+» de agregar al pedido (tarea 14) de 44×44 px, redondo, `ciruela`, abajo a la
  derecha, en la misma fila que el precio. Mantén las insignias «Destacado» y «En tu pedido»
  con el nuevo estilo (píldoras).

### 4. Detalle y selector de tonos (opción A · Círculos de color)
- Tonos como círculos de 44 px con el color real, borde blanco de 3 px y anillo `malva` de 1 px;
  el elegido con anillo `ciruela` de 2,5 px. Encima, «Tono: **<nombre>**».
- Agotado: círculo gris (`agotado-fondo`) con una línea diagonal `agotado`, no seleccionable,
  y su nombre accesible incluye «agotado».
- Tono sin `color_hex`: chip con el nombre (no un círculo vacío).
- Pie: botón principal «Agregar a mi pedido» a todo el ancho, píldora `ciruela`, 52 px de
  alto. Debajo, «Pedir solo este por WhatsApp» como enlace subrayado (mínimo 44 px de alto).
- El botón de cerrar es redondo, fondo `lila`, 44 px. Separador punteado `lila` bajo la foto.

### 5. `/subir` (opción A, y B mientras sube)
- Arriba, la tarjeta del producto elegido: miniatura, código, nombre y «Cambiar».
- Zona de subida blanca con borde punteado `malva` de 2,5 px y radio grande: círculo `lila`
  con ícono de cámara, «Toma o elige la foto», la ayuda y dos botones: **Cámara**
  (`capture="environment"`, `ciruela`) y **Galería** (contorno `ciruela`). Mantén arrastrar y
  soltar en escritorio.
- Mientras sube: la vista previa como **polaroid** (marco blanco, leve rotación, sombra) con el
  código y la marca al pie, y la barra de progreso (pista blanca, relleno `ciruela`, % a la
  derecha) que ya existe. Al terminar: tarjeta blanca con el check `ciruela` y el mensaje de
  éxito actual. Con `prefers-reduced-motion`, sin rotación ni animaciones.

### 6. Mi pedido (botón flotante opción C · Barra inferior con total)
- Con el pedido vacío: el botón flotante «Escríbenos» de hoy, con el nuevo estilo de píldora.
- Con productos: en lugar del flotante, una **barra blanca fija abajo** (esquinas superiores
  redondeadas, sombra hacia arriba) con «N productos» y el total aproximado a la izquierda, y
  el botón «Ver pedido» (`ciruela`) a la derecha, que abre el panel.
- La barra no tapa contenido: agrega espacio inferior a la página mientras se muestra, y
  respeta `env(safe-area-inset-bottom)`. Se oculta mientras el detalle o el panel están
  abiertos.
- Panel «Mi pedido» como en `pedido.html`: líneas en tarjetas blancas sobre `lila`, control
  − / + en una píldora `lila`, pie blanco con el total en Fredoka y el botón de enviar.

### 7. Resto
Aplica los mismos tokens al panel de filtros, estados vacío / error / cargando, esqueletos, aviso
de caché y la página `/subir` completa, para que nada quede con el estilo anterior.

## Criterios de aceptación

- [ ] Capturas a 360 px y 1280 px de: portada con categorías, grilla (con un producto con
      tonos y otro sin tonos), detalle con tonos (uno agotado), panel de filtros, barra de
      pedido con 3 productos, panel «Mi pedido», `/subir` en reposo, subiendo y terminado.
      Pon al lado la maqueta correspondiente y señala cualquier diferencia que hayas decidido.
- [ ] Contraste según la tabla de `identidad.md`: `malva` como texto solo sobre blanco; nada de
      texto pequeño `malva` sobre `lila` o `crema`.
- [ ] Botones de al menos 44×44 px y sin scroll horizontal a 360, 390, 768 y 1280 px.
- [ ] Recorrido con teclado sin cambios (foco visible en los nuevos controles).
- [ ] Lighthouse móvil local: rendimiento ≥ 90, accesibilidad ≥ 95, sin CLS nuevo por la fuente
      (usa `font-display: swap` y pesos mínimos).
- [ ] JS inicial < 100 KB gzip; pega también el peso de las fuentes añadidas.
- [ ] `npm run build` y `npm run test` sin errores.

No hagas commit ni push.
