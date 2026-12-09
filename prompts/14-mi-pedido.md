# Tarea 14 — «Mi pedido»: pedir varios productos en un solo mensaje

Lee `CLAUDE.md`, `docs/PRD.md` (RF-08 y RF-11, nuevo) y `docs/marca/identidad.md`. Usa
`useCatalogo`, `formato.js` y `whatsapp.js`. Hazla **después** de la tarea 13.

## Objetivo

Que la clienta arme una lista con varios productos (y tonos) y la envíe a Stefy en **un solo
mensaje de WhatsApp**. No es un carrito de compra: no hay pagos, ni stock, ni cuentas. Por eso
en la interfaz se llama **«Mi pedido»**, nunca «carrito» ni «comprar».

## Qué hacer

1. **Estado del pedido** (`src/composables/usePedido.js`):
   - Lista de líneas `{ codigo, tono, cantidad }`; la clave de una línea es `codigo + tono`
     (el mismo labial en dos tonos son dos líneas).
   - Guardado en `localStorage` con la clave `pedido:v1` (sobrevive a recargar la página).
     Datos corruptos o de otra versión → pedido vacío, sin errores.
   - Funciones: `agregar(codigo, tono)`, `cambiarCantidad(clave, n)` (1 a 20; en 0 se quita),
     `quitar(clave)`, `vaciar()`, y `totalUnidades` reactivo.
   - Al cruzarse con el catálogo: una línea cuyo producto ya no existe o está inactivo se quita
     y se avisa una vez («Quitamos 1 producto que ya no está en el catálogo»). Un tono que ya no
     está disponible se marca «agotado» en la lista, pero no se borra.
   - Estado compartido como módulo (sin Pinia), igual que el resto de composables.
2. **Agregar desde el detalle** (`ProductoDetalle.vue`):
   - Botón principal fijo al pie: **«Agregar a mi pedido»**. El botón actual de WhatsApp pasa a
     secundario: **«Pedir solo este por WhatsApp»** (mismo mensaje que hoy).
   - Si el producto tiene tonos disponibles y no hay tono elegido, «Agregar» pide elegirlo
     (mensaje junto al selector y foco en él); no agrega con «tono por definir».
   - Al agregar: aviso breve «Agregado a tu pedido» (`aria-live="polite"`) y el detalle sigue
     abierto. Si ya estaba, suma 1 a la cantidad.
3. **Agregar desde la tarjeta** (`ProductoCard.vue`): botón «+» de 44×44 px con
   `aria-label="Agregar <nombre> a mi pedido"`, solo para productos **sin tonos**. Los que tienen
   tonos abren el detalle como hoy. La tarjeta muestra una marca discreta «En tu pedido» cuando
   el producto ya está en la lista. Que el «+» no abra el detalle.
4. **Botón flotante**: con el pedido vacío sigue siendo «Escríbenos». Con productos pasa a
   **«Mi pedido (3)»** (total de unidades) y abre el panel del pedido.
5. **Panel «Mi pedido»** (`PedidoPanel.vue`): hoja inferior en móvil y panel lateral en
   escritorio, con el mismo comportamiento de foco, Escape y bloqueo de scroll que el panel de
   filtros. Por línea: miniatura, nombre, marca, tono, precio unitario, controles − / + con
   `aria-label` y «Quitar». Al pie:
   - **Total aproximado** = suma de precio × cantidad. Si alguna línea es «Consultar precio»,
     se muestra «+ productos con precio por consultar».
   - Botón **«Enviar pedido a <nombreVendedora> por WhatsApp»** y enlace «Vaciar pedido» que
     pide confirmación.
   - Pedido vacío: texto que explica cómo agregar productos.
6. **Mensaje** (`enlacePedidoWhatsApp` en `src/utils/whatsapp.js`, función pura):

   ```
   Hola Stefy, quiero pedir estos productos:
   1. Labial matte (Samy) · Tono: Rojo pasión · x2 · $ 30.000
   2. Sacapuntas doble (Montoc) · x1 · Consultar precio
   Total aproximado: $ 30.000 (+ productos con precio por consultar)
   Códigos: LAB-001, LOJ-001
   ```

   - Sin enlaces por producto (alargan mucho el mensaje). La línea «Códigos» le sirve a Stefy
     para buscar en la hoja.
   - Máximo 30 líneas: si hay más, el botón de enviar se desactiva con un aviso.
   - Sin `config.whatsapp` válido no se muestra ningún botón de WhatsApp (como en la tarea 07).
   - Enviar **no** vacía el pedido (la clienta puede volver y corregir); el panel ofrece
     «Vaciar pedido» después de enviar.
7. Nada de esto cambia `/p/:codigo`, `/subir` ni las Functions.

## Criterios de aceptación

- [ ] Pruebas de `usePedido` (agregar, sumar cantidad, mismo producto con dos tonos, límites
      1–20, persistencia, datos corruptos, producto que desaparece del catálogo).
- [ ] Pruebas de `enlacePedidoWhatsApp`: el mensaje del ejemplo decodifica exactamente igual
      (pégalo en el reporte), con y sin nombre de vendedora, y con más de 30 líneas.
- [ ] Recorrido completo a 360 px con capturas: agregar 2 productos sin tonos desde la tarjeta,
      1 con tono desde el detalle, cambiar cantidades, recargar la página (el pedido sigue),
      enviar.
- [ ] Recorrido solo con teclado y anuncios de lector de pantalla del panel.
- [ ] Botones de al menos 44×44 px, contraste según `identidad.md` y sin scroll horizontal a
      360, 390, 768 y 1280 px.
- [ ] JS inicial sigue < 100 KB gzip (pega los tamaños del build).
- [ ] `npm run build` y `npm run test` sin errores.

No hagas commit ni push.
