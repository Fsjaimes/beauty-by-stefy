# Tarea 16 — Agregar más sutil, compartir con ícono y encabezado con historias

Lee `CLAUDE.md` y `docs/marca/identidad.md`. Es un ajuste visual pequeño sobre el rediseño de
la tarea 15: el comportamiento no cambia y las pruebas existentes deben seguir pasando (ajusta
solo las que verifiquen una clase, una posición o un texto que esta tarea cambia, y dilo).

## 1. Botón «agregar» de la tarjeta (`ProductoCard.vue`)

Hoy es un círculo `ciruela` grande abajo a la derecha, en la fila del precio, y pesa más que el
precio. Debe ser **sutil** y pasar a la **esquina superior derecha de la foto**.

- Posición: sobre la foto, arriba a la derecha (espejo de la insignia «Destacado», que sigue
  arriba a la izquierda).
- Aspecto en reposo: círculo **blanco** de 32 px visibles, borde `malva` de 1 px, sombra
  suave, ícono «+» `ciruela` de trazo fino (unos 16 px). Nada de fondo `ciruela` en reposo.
- Área táctil: sigue siendo de **44×44 px** (el círculo visible de 32 px va centrado dentro
  de un botón transparente de 44 px). No cambies el tamaño de la tarjeta.
- Si el producto ya está en el pedido: el mismo círculo pasa a fondo `ciruela` con un ícono
  de check blanco, y `aria-label` «<nombre> está en tu pedido. Agregar otro». Este estado
  **reemplaza** a la insignia «En tu pedido» (quítala): una sola señal, en el mismo lugar.
- Al tocarlo, una animación breve de escala (≈150 ms) solo con
  `motion-safe`. Sigue sin abrir el detalle (`@click.stop`) y sigue apareciendo solo en
  productos sin tonos.
- Hover y foco visibles: hover con fondo `lila` en reposo; foco con el anillo `ciruela` de
  siempre.
- El precio queda solo en su fila, alineado a la izquierda.

## 2. Botón «Compartir» del detalle

Hoy es un botón con ícono y la palabra «Compartir». Debe ser **solo el ícono** y quedar en el
pie del detalle, junto al botón principal.

- Pie del detalle, de izquierda a derecha: «Agregar a mi pedido» (ocupa el resto del ancho) y,
  a su derecha, un botón redondo de **52×52 px**, fondo blanco, borde `ciruela` de 1,5 px,
  con el ícono de compartir `ciruela`. Debajo, centrado, el enlace «Pedir solo este por
  WhatsApp» como hoy.
- Sin texto visible: `aria-label="Compartir producto"` y `title="Compartir producto"`.
- Mismo comportamiento: `navigator.share` cuando existe; si no, copia el enlace `/p/<codigo>`
  y muestra «Enlace copiado» en el aviso `aria-live` que ya existe en el pie (no un aviso
  nuevo).
- Quita el botón «Compartir» de donde está hoy.
- En escritorio, el pie queda igual: botón principal y el redondo a su derecha.

## 3. Encabezado: «Categorías como historias» (opción B de `docs/marca/maquetas/encabezado.html`)

Reemplaza la portada crema de la tarea 15 por la opción B de la maqueta.

- **Fila de marca compacta** sobre `lila`: logo circular de 44 px con borde blanco y «Beauty by
  Stefy» en Fredoka a su lado. Sin banda crema ni subtítulo en móvil. En escritorio puede
  seguir el subtítulo a la derecha del nombre, en una línea.
- **Categorías como círculos de historias**, en una fila con scroll horizontal (sin barra
  visible, con `scroll-snap`):
  - Círculo blanco de 62 px con un ícono de línea `ciruela` (SVG en línea, trazo 1,8, sin
    librerías) y el nombre debajo (13 px, Nunito 700; 800 en el activo).
  - El activo lleva un anillo `ciruela` de 3 px alrededor del círculo; los demás, sin anillo.
  - Primer círculo «Todo» (ícono de cuadrícula). Luego las categorías de la hoja, en su orden.
  - Íconos para las 9 categorías actuales: Skincare (gota), Primer y fijadores (atomizador),
    Rostro (polvera), Labios (labios), Ojos (ojo), Brochas (brocha), Corporal (botella de
    loción), Capilar (peine), Accesorios (bolso). Una categoría nueva que no esté en esta
    lista usa un ícono genérico (destello), sin errores.
  - Cada círculo es un `<button>` con `aria-pressed`, como los chips de hoy; el área táctil
    incluye el nombre.
  - Nombres largos («Primer y fijadores») en dos líneas como máximo, centrados, sin cortar el
    círculo vecino (ancho de columna fijo de unos 72 px).
- **Buscador**: debajo de los círculos, radio de control (16 px), fondo blanco y borde
  `malva` de 1,5 px, lupa a la izquierda. Placeholder: «Buscar en <categoría>» con una
  categoría elegida, y «¿Qué buscas hoy?» en «Todo».
- **Subcategorías**: chips con contorno (borde `malva`, fondo transparente sobre `lila`,
  texto `ciruela`, que sí pasa contraste); el activo con borde `ciruela` y fondo blanco. Con
  su conteo, como hoy.
- El encabezado fijo al hacer scroll (que ya existe) usa la fila compacta: logo pequeño,
  nombre y los círculos reducidos a 44 px, o solo el nombre y la categoría activa si no
  caben. Que no tape más de un cuarto de la pantalla a 360 px.
- Actualiza `docs/marca/maquetas/README.md` y `docs/marca/identidad.md`: el encabezado elegido
  pasa a ser la opción B.

## Criterios de aceptación

- [ ] Capturas a 360 px y 1280 px: grilla con un producto sin tonos fuera del pedido, otro
      dentro del pedido y otro con tonos (sin botón), y el detalle con el pie nuevo.
- [ ] El botón de agregar mide 44×44 px de área táctil y el círculo visible 32 px (pega la
      medida de `getBoundingClientRect()` de ambos).
- [ ] Con teclado: Tab llega al botón de agregar de cada tarjeta y al de compartir, con foco
      visible; Enter los activa.
- [ ] Lector de pantalla: el de agregar anuncia «Agregar <nombre> a mi pedido» o «<nombre>
      está en tu pedido. Agregar otro»; el de compartir, «Compartir producto».
- [ ] «Compartir» en escritorio copia `http://localhost:5173/p/LAB-001` y muestra «Enlace
      copiado».
- [ ] Capturas del encabezado a 360 px y 1280 px con «Todo» activo y con «Labios» activo,
      y del encabezado fijo tras hacer scroll, al lado de la maqueta B.
- [ ] Las 9 categorías tienen su ícono y una categoría inventada en un CSV de prueba muestra
      el genérico.
- [ ] Con teclado se recorren los círculos y se ve el foco; el activo se anuncia como
      presionado.
- [ ] Sin scroll horizontal de la página a 360, 390, 768 y 1280 px (solo la fila de círculos
      se desplaza).
- [ ] `npm run build` y `npm run test` sin errores.

No hagas commit ni push.
