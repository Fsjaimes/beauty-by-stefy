# Tarea 06 — Detalle del producto y selector de tonos

Lee `CLAUDE.md` y `docs/PRD.md` (RF-05, RF-06, §10 accesibilidad).

## Objetivo

Al tocar una tarjeta se abre el detalle del producto con sus tonos; el producto abierto queda en
la URL para poder compartirlo.

## `ProductoDetalle.vue`

- Se abre cuando la URL tiene `?producto=<codigo>`; la tarjeta solo hace
  `router.push({ query: { ...query, producto } })` (aquí **sí** `push`, para que el botón atrás
  del celular cierre el detalle).
- Cerrar (×, Esc, clic en el fondo, botón atrás) quita `producto` de la URL y devuelve el foco a
  la tarjeta de origen si existe.
- **Móvil:** pantalla completa deslizable. **Escritorio:** modal centrado, imagen a la izquierda.
- `role="dialog"`, `aria-modal="true"`, `aria-labelledby` al nombre, foco atrapado, scroll del
  fondo bloqueado.
- Contenido: imagen grande (`imgUrl(codigo, 800)` + `srcset`), marca, nombre, categoría › subcategoría (enlace que filtra por ella), presentación (si hay),
  precio, descripción, `SelectorTonos`, y un espacio reservado para el botón de WhatsApp
  (tarea 07).
- Código inexistente o inactivo en la URL: no se abre nada y se limpia el param sin error.
- Si los datos aún cargan, espera a tenerlos antes de decidir.

## `SelectorTonos.vue`

- Props: `tonos`; `v-model` con el tono seleccionado (o `null`).
- Cada tono: círculo con `colorHex` (o borde punteado si no hay color) + nombre.
- **No disponibles:** visibles **en gris** (círculo desaturado y texto atenuado), etiqueta
  «Agotado», `aria-disabled="true"`, no seleccionables.
- Grupo con `role="radiogroup"`, navegable con flechas.
- Al seleccionar un tono con `codigoImagen`, la imagen del detalle cambia a
  `imgUrl(codigoImagen, 800)`; si no tiene, vuelve a la principal.
- El tono seleccionado se refleja en la URL como `tono=<nombre normalizado>` y se restaura al
  abrir el enlace.
- Sin tonos: el componente no se renderiza.
- Muchos productos del catálogo tienen variantes que no son colores (aromas, «Rosas», «Aloe
  vera»). Si ningún tono del producto tiene `colorHex`, el título del selector dice «Variantes» en
  vez de «Tonos» y se muestran como chips de texto.

## Criterios de aceptación

- [ ] La descripción vacía de TON-001 no deja un bloque vacío.
- [ ] Abrir LAB-001 muestra 3 tonos; «Vino» en gris y no seleccionable.
- [ ] Seleccionar «Nude rosado» cambia la imagen a `LAB-001-02` (o placeholder en local).
- [ ] `/?producto=BAS-001&tono=220-beige-natural` (o el formato que definas) abre el detalle con
      ese tono marcado; documenta el formato en el reporte.
- [ ] `/?producto=BAS-002` (inactivo) y `/?producto=NOEXISTE` no rompen la app.
- [ ] El botón atrás del navegador cierra el detalle sin salir del catálogo.
- [ ] Teclado: Tab no sale del modal; Esc cierra; flechas recorren tonos.
- [ ] Capturas móvil y escritorio en el reporte.
