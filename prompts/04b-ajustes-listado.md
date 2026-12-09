# Tarea 04b — Ajustes del listado

Correcciones menores de la tarea 04 tras la revisión. Toca solo `CatalogoView.vue`,
`ProductoCard.vue` y sus pruebas.

## 1. Categoría desconocida en la URL

`/?cat=noexiste` muestra el título «Todos los productos» junto a «0 productos · Sin resultados».
Pasa cuando alguien comparte un enlace y luego las vendedoras renombran la categoría.

- Si `cat` no corresponde a ninguna categoría (una vez cargados los datos), se trata como «Todo»
  y se quita el param con `router.replace`.
- Igual con `sub`: si no existe dentro de la categoría elegida, se quita y se muestra la
  categoría completa.
- Mientras los datos cargan, no se limpia nada.

## 2. Encabezado dentro del botón

`ProductoCard` pone un `<h2>` dentro de un `<button>`: es HTML inválido (un botón solo admite
contenido de frase) y algunos lectores de pantalla lo anuncian mal. Cambia el nombre a `<span>`
con el mismo estilo. El nombre accesible del botón debe quedar «<nombre>, <marca>, <precio>»
(verifica con el árbol de accesibilidad), sin repetir la cantidad de tonos dos veces.

## 3. Paginación que se queda quieta

Si después de agregar una tanda el centinela sigue dentro del margen del observer (pantallas
altas o tarjetas bajas), `IntersectionObserver` no vuelve a disparar y la carga se detiene hasta
que la persona se aleja y vuelve. Tras cada tanda, en el siguiente `nextTick`, comprueba si el
centinela sigue visible y, si es así, carga la siguiente (con un tope de 3 tandas automáticas
seguidas para no cargar todo de golpe).

## Criterios de aceptación

- [ ] `/?cat=noexiste` termina en `/` con los 9 productos; `/?cat=rostro&sub=noexiste` termina en
      `/?cat=rostro` con 3 productos.
- [ ] No hay `<h2>` dentro de `button` en las tarjetas; prueba del nombre accesible.
- [ ] Prueba de la paginación con un centinela que sigue visible tras cargar (simulado).
- [ ] `npm run test` y `npm run build` pasan.
