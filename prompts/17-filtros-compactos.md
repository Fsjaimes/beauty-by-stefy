# Tarea 17 — Encabezado compacto: lupa en la marca y menos filas de filtros

Lee `CLAUDE.md`, `docs/marca/identidad.md` y `docs/marca/maquetas/filtros.html` (opción **A**
para el estado normal y opción **B** para el buscador abierto). Hazla **después** de las tareas
16 y 16b: parte del encabezado «categorías como historias» que dejó la 16.

## Problema

A 360×800, con una categoría elegida, los productos empiezan a unos **720 px**: casi toda la
primera pantalla son controles. Objetivo: que empiecen **a 300 px o menos**.

## Qué hacer

### 1. Fila de marca con lupa (estado normal, opción A)
- Logo de 36 px con borde blanco, «Beauty by Stefy» en Fredoka 20 px y, a la derecha, un botón
  redondo blanco de 44 px con la lupa (`aria-label="Buscar"`, `aria-expanded="false"`,
  `aria-controls` al buscador).
- El buscador grande que hay hoy debajo de los círculos **desaparece** en móvil.

### 2. Buscador abierto (como la fila de la opción B)
- Al tocar la lupa, **la misma fila** se transforma: logo de 44 px a la izquierda, el campo de
  búsqueda tipo píldora blanca ocupando el resto (lupa dentro, a la izquierda) y un botón
  redondo de 44 px con «×» a la derecha (`aria-label="Cerrar búsqueda"`). El nombre de la marca
  se oculta mientras está abierto.
- El campo recibe el foco al abrirse (el teclado del celular sale de una vez).
  Placeholder: «Buscar en <categoría>», o «¿Qué buscas hoy?» en «Todo».
- Transición corta (≈200 ms, solo `motion-safe`) de la lupa al campo, sin mover el resto de la
  página (la fila mide lo mismo abierta y cerrada: 44 px).
- Cerrar: «×» o Escape **borran la búsqueda** y vuelven al estado normal, con el foco de vuelta
  en la lupa. Si el campo pierde el foco con texto escrito, se queda abierto mostrando el texto.
- Si la página carga con `?q=` en la URL, el buscador arranca abierto con ese texto.
- Escritorio (≥ 768 px): el buscador queda **siempre abierto** en esa fila (hay espacio) y no
  se muestra la lupa ni la «×» de cerrar; la «×» de borrar texto sigue como hoy.

### 3. Categorías como historias, más compactas
- Círculos de 50 px (antes 62), ícono de 22 px, nombre de 12 px debajo, columna de 60 px.
  Nombres largos se abrevian solo si la hoja tiene uno corto; si no, máximo dos líneas.
- El activo con anillo `ciruela` de 2,5 px. Lo demás igual que en la tarea 16.

### 4. Botón de filtros al inicio de las subcategorías
- La fila de subcategorías empieza con el botón de filtros (abre el panel de hoy):
  - Sin filtros activos (marca, precio, orden distinto de «Destacados»): píldora blanca con el
    ícono de filtros y «Filtros».
  - Con filtros activos: píldora `ciruela` con el ícono y el número
    (`aria-label="Filtros, N activos"`).
- El botón «Filtros» que hoy está junto al buscador desaparece.
- Subcategorías con contorno como en la 16, con el conteo dentro («Tónicos 15»).

### 5. Fuera la fila de chips de filtros activos
- Quita la fila de chips («Skincare ×», «Tónicos ×», «Limpiar todo»): la categoría y la
  subcategoría ya se ven marcadas, y el resto lo cuenta el botón de filtros.
- «Limpiar todo» pasa al panel de filtros (junto a «Limpiar», o reemplazándolo si hacen lo
  mismo). Sin búsqueda ni filtros, el panel no lo muestra.
- Con una búsqueda activa, el título de la sección dice «Resultados para «<texto>»» como hoy.

### 6. Título y contador
- Título de la sección en Fredoka 18 px con el contador en pastilla blanca a la derecha, en una
  sola línea, sin margen extra.

### 7. Encabezado fijo al bajar
- Al hacer scroll, lo fijo es la fila de marca (con la lupa o el buscador abierto) y la fila de
  subcategorías con el botón de filtros; los círculos se van con el scroll. Fondo `lila` y
  sombra suave. A 360 px no puede pasar de 110 px de alto.

## Criterios de aceptación

- [ ] A 360×800 con «Skincare › Tónicos» elegido, el borde superior de la primera tarjeta queda
      en **≤ 300 px** (pega el `getBoundingClientRect().top`). Mismo dato en «Todo».
- [ ] Capturas a 360 px: estado normal, buscador abierto con teclado (sin texto y con texto),
      filtros con 0 y con 2 activos, encabezado fijo tras bajar; y a 1280 px el buscador
      siempre visible. Al lado de las maquetas A y B.
- [ ] Teclado: Tab llega a la lupa; Enter abre y enfoca el campo; Escape cierra, borra y
      devuelve el foco a la lupa. `aria-expanded` cambia.
- [ ] Abrir `/?cat=skincare&q=tonico` muestra el buscador abierto con «tonico».
- [ ] Botones de 44×44 px como mínimo y sin scroll horizontal de la página a 360, 390, 768 y
      1280 px.
- [ ] Las pruebas de filtros y búsqueda siguen pasando; agrega pruebas para abrir, cerrar con
      Escape (borra la búsqueda) y el número del botón de filtros.
- [ ] `npm run build` y `npm run test` sin errores.

No hagas commit ni push.
