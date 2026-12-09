# Tarea 07 — Pedir por WhatsApp

Lee `CLAUDE.md` y `docs/PRD.md` (RF-08, hoja `config` en §6). Usa `enlaceWhatsApp`
(tarea 02) y la `config` de `useCatalogo` (tarea 03).

## Objetivo

Que la clienta pida un producto con un toque, con el mensaje ya escrito, y que el mensaje lleve
un enlace que muestre la foto del producto.

## Qué hacer

1. **Botón en el detalle** (`BotonWhatsApp.vue`):
   - Texto: «Pedir a <nombreVendedora> por WhatsApp» (o «Pedir por WhatsApp» si no hay nombre),
     con el ícono de WhatsApp en SVG inline (sin librerías).
   - Fijo al pie del detalle en móvil (siempre alcanzable con el pulgar).
   - Abre `enlaceWhatsApp(...)` en una pestaña nueva (`target="_blank"`,
     `rel="noopener noreferrer"`).
   - `urlProducto` = `${location.origin}/p/${codigo}` (la ruta de la tarea 09).
   - Incluye el tono seleccionado si lo hay.
   - Si el producto tiene tonos disponibles y no se eligió ninguno, el botón sigue activo pero
     el mensaje dice «Tono: por definir».
2. **Botón flotante general** en el catálogo: «Escríbenos» → `wa.me/<numero>` con
   «Hola <nombreVendedora>, vi el catálogo y tengo una pregunta.». Se oculta mientras el detalle
   está abierto.
3. **Compartir producto** en el detalle: botón «Compartir» que usa `navigator.share` con la URL
   `/p/<codigo>` cuando existe, y si no, copia el enlace al portapapeles y muestra «Enlace
   copiado».
4. Si `config.whatsapp` falta o es inválido, ningún botón de WhatsApp se muestra (sin errores).

## Criterios de aceptación

- [ ] El enlace generado para LAB-001 con tono «Rojo pasión» decodifica exactamente a la
      plantilla de la tarea 02 (pegar el mensaje decodificado en el reporte).
- [ ] Con `config.csv` sin la fila `whatsapp`, no aparece ningún botón de WhatsApp.
- [ ] «Compartir» copia `http://localhost:5173/p/LAB-001` en escritorio.
- [ ] El botón fijo no tapa contenido del detalle (hay espacio inferior suficiente).
