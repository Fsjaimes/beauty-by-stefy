# Tarea 16b — El detalle no hace scroll en escritorio con descripciones largas

Va junto con la tarea 16 (toca `ProductoDetalle.vue`, el mismo archivo).

## Problema (reproducido en producción a 1280×800 con SUE-007 «Esencia dual Lula»)

En escritorio el diálogo es una grilla de dos columnas con `md:max-h-[90dvh]` y
`md:overflow-hidden`. La fila de la grilla crece con el contenido, así que la columna de
información mide **922 px** dentro de un diálogo de **720 px**: `md:overflow-y-auto` nunca se
activa (`scrollHeight === clientHeight`), el resto queda recortado y el botón «Agregar a mi
pedido» queda fuera de la vista (borde inferior en 834 px con la ventana de 800 px). No hay
forma de llegar a él.

## Qué hacer

1. Que la fila de la grilla no crezca más que el diálogo: en escritorio, filas
   `minmax(0, 1fr)` (p. ej. `md:grid-rows-[minmax(0,1fr)]`) y `md:min-h-0` en la columna de
   información, para que su `overflow-y-auto` funcione dentro de los 90 dvh.
2. El pie con «Agregar a mi pedido», compartir y «Pedir solo este por WhatsApp» debe verse
   **siempre** en escritorio, sin hacer scroll: deja fijo el pie al fondo de la columna (como en
   móvil, `sticky bottom-0` con fondo `superficie`) y que solo se desplace el texto de arriba.
3. La foto de la izquierda queda fija (no se desplaza con el texto).
4. Respeta los saltos de línea de la descripción (`white-space: pre-line`): hoy «CÓMO SE USA 1.
   … 2. …» sale en un solo bloque. Solo saltos de línea, sin interpretar HTML.

## Criterios de aceptación

- [ ] Con SUE-007 (o una descripción de prueba de 1.500 caracteres) a 1280×800 y 1280×600: la
      columna de información hace scroll con la rueda y el teclado, y el botón «Agregar a mi
      pedido» se ve y se puede pulsar sin hacer scroll. Pega `scrollHeight`, `clientHeight` y el
      `getBoundingClientRect().bottom` del botón frente a la altura de la ventana.
- [ ] Un producto con descripción corta se ve igual que hoy (sin hueco ni barra de scroll).
- [ ] Móvil (360 px) sin cambios.
- [ ] Prueba en `ProductoDetalle.test.js` para el salto de línea de la descripción.
- [ ] `npm run build` y `npm run test` sin errores.

No hagas commit ni push.
