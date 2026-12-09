# Tarea 13 — Mostrar la foto completa del producto

Lee `CLAUDE.md`, `docs/PRD.md` (§7 imágenes) y `docs/marca/identidad.md`.

## Problema

Las fotos reales tienen proporciones muy distintas (DES-023 es 400×818, TON-001 400×1041,
LOJ-002 400×187). Las tarjetas y el detalle usan un contenedor cuadrado con `object-cover`, así
que los productos altos o anchos se ven recortados y ampliados (solo se ve la mitad del frasco).

## Objetivo

Que en la tarjeta, el detalle y `/subir` se vea **el producto completo**, centrado en un cuadrado,
sin deformarlo y sin cambiar el tamaño de las tarjetas.

## Qué hacer

1. **Cloudinary hace el cuadrado** (`src/utils/cloudinary.js`):
   - `imgUrl(codigo, ancho)` pasa de `w_<ancho>,c_fill,...` a
     `w_<ancho>,h_<ancho>,c_pad,b_auto,f_auto,q_auto,d_catalogo:placeholder.png`.
     `c_pad` encaja la foto completa en el cuadrado y `b_auto` rellena con el color del borde de
     la foto (blanco en casi todas), así no aparecen franjas de otro color.
   - `imgSrcset` sigue igual (usa `imgUrl`).
   - Consulta la documentación actual de Cloudinary para `c_pad` y `b_auto` antes de cambiarlo.
2. **CSS como respaldo**: en `ProductoCard.vue`, `ProductoDetalle.vue` y `SubirView.vue` cambia
   `object-cover` por `object-contain` en las imágenes de producto, sobre fondo `superficie`.
   Así, si alguna imagen llega sin cuadrar (placeholder local, cloud vacío), tampoco se recorta.
   Revisa también el zoom `group-hover:scale-[1.02]` de la tarjeta: déjalo solo si no corta nada.
3. No toques `functions/p/[codigo].js`: la imagen OG ya usa `c_pad` a 1200×630.
4. Actualiza las pruebas de `tests/utils/cloudinary.test.js` a la nueva URL.

## Criterios de aceptación

- [ ] `imgUrl('DES-023', 400)` devuelve exactamente
      `https://res.cloudinary.com/<cloud>/image/upload/w_400,h_400,c_pad,b_auto,f_auto,q_auto,d_catalogo:placeholder.png/catalogo/DES-023`.
- [ ] Hoja de contacto (captura) con estos productos en la grilla real a 360 px y a 1280 px:
      DES-023, TON-001, TON-002, LOJ-001, LOJ-002, LOJ-003, LOJ-004, BRO-052, un producto sin
      foto. En todos se ve el producto completo, sin deformar y con las tarjetas del mismo alto.
- [ ] Captura del detalle abierto de DES-023 y LOJ-002 a 360 px.
- [ ] Ninguna foto muestra franjas de color raro por `b_auto`. Si alguna lo hace, repórtala con
      su código y una captura (no cambies a `b_white` sin preguntar).
- [ ] Lighthouse móvil en local: rendimiento sigue ≥ 90 y sin aviso nuevo de CLS.
- [ ] `npm run build` y `npm run test` sin errores.

Para probar con fotos reales en local, pon el cloud name en `.env.development.local`
(`VITE_CLOUDINARY_CLOUD=btcl0vqt`); ese archivo no se sube a git.

No hagas commit ni push.
