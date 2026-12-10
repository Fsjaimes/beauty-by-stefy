# Tarea 18 — Panel «Mi pedido» con fondo blanco

Lee `CLAUDE.md` y `docs/marca/identidad.md`. Solo toca `src/components/PedidoPanel.vue` (y su
prueba si hace falta).

## Problema

El panel de «Mi pedido» hoy tiene fondo `lila` (`bg-lila`, línea ~240) con las líneas del pedido
en tarjetas blancas. Se quiere el panel **blanco** (`superficie`), como hoja limpia.

## Qué hacer

1. **Fondo del panel:** `bg-lila` → `bg-superficie`, en móvil (hoja inferior) y escritorio
   (lateral). Se mantienen los radios, la sombra y el fondo oscurecido detrás.
2. **Líneas del pedido:** al quedar blanco sobre blanco, quita la `shadow-suave` de cada línea y
   sepáralas con un borde de 1,5 px `lila` (`rounded-tarjeta border-[1.5px] border-lila`). La
   miniatura conserva su borde `lila`.
3. **Botón cerrar «×»:** hoy es blanco con sombra; pásalo a `bg-lila` sin sombra, hover
   `lila-oscuro`. Sigue de 44×44 con su `aria-label`.
4. **Estado vacío:** la tarjeta blanca con sombra pasa a fondo `crema` sin sombra (o borde
   `lila`), para que no se pierda sobre el blanco.
5. **Pie (total y botones):** ya es blanco; quítale el `rounded-t-[28px]` y en vez de la sombra
   hacia arriba ponle un borde superior de 1,5 px `lila` (que se vea dónde termina la lista).
6. Avisos en `crema` (eliminados, límite de 30 líneas) y el selector de cantidad en `lila` se
   quedan igual; revisa que contrasten sobre blanco.
7. Nada de hex sueltos: solo tokens del tema.

## Criterios de aceptación

- [ ] Capturas a 360 px y a 1280 px con 3 líneas (una con tono), vacío y con el aviso de
      eliminados. El fondo del panel es blanco y cada línea se distingue con su borde.
- [ ] Contraste AA de todos los textos sobre blanco y sobre `crema` (`ciruela` y `malva` solo en
      texto grande o etiquetas en mayúscula como hoy).
- [ ] Foco visible en «×», «−», «+», «Quitar», «Enviar» y «Vaciar pedido».
- [ ] `npm run build` y `npm run test` sin errores.

No hagas commit ni push.
