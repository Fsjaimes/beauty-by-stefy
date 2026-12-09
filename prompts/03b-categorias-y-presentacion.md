# Tarea 03b — Modelo ampliado: categorías, subcategorías y presentación

La tarea 03 quedó aceptada, pero al revisar el último catálogo PDF cambió el modelo de datos:
son ~1.160 productos organizados en 8 categorías y 43 subcategorías. Lee de nuevo
`docs/PRD.md` (nota v2.1 al inicio, §6, RF-00, RF-03 y §15) y `docs/datos-ejemplo/README.md`.

Toca solo `src/utils/formato.js`, `src/composables/useCatalogo.js`, sus pruebas y `public/mock/`.

## Cambios en la hoja `productos`

- **Se quitan** `tipo` y `linea`.
- **Se agregan** `categoria`, `subcategoria` y `presentacion`.
- Encabezados nuevos: `codigo,nombre,marca,categoria,subcategoria,presentacion,precio,descripcion,activo,destacado`.

## `formato.js`

- `normalizarPresentacion(v)`: `limpiarTexto`; unidades a minúscula y separadas del número por un
  espacio: `260 Ml` → `260 ml`, `100Ml` → `100 ml`, `3.5 G` → `3.5 g`, `30ML` → `30 ml`. Reconoce
  `ml`, `g`, `gr` (→ `g`), `oz`, `kg`, `l`. Si no reconoce el patrón, devuelve el texto limpio sin
  cambiarlo. Vacío → `''`.
- Pruebas para cada ejemplo.

## `useCatalogo`

1. `Producto` pierde `tipo`, `tipoNorm` y `linea`, y gana:
   `categoria`, `categoriaNorm`, `subcategoria`, `subcategoriaNorm`, `presentacion`.
   Etiquetas canónicas con `etiquetaCanonica`, igual que la marca.
2. `tipos` se reemplaza por:

   ```js
   categorias, // computed<{
               //   valor, etiqueta, cantidad,
               //   subcategorias: { valor, etiqueta, cantidad }[]
               // }[]>
   ```

   - **Orden de primera aparición en la hoja** (no alfabético): el orden de la hoja es el del PDF
     y el que las vendedoras controlan. Igual para las subcategorías dentro de cada categoría.
   - `cantidad` cuenta solo productos activos. Categorías o subcategorías sin productos activos no
     aparecen.
   - Productos sin categoría van a una categoría «Otros» al final (solo si existe alguno).
   - Una subcategoría pertenece a la categoría con la que aparece; si la misma subcategoría
     aparece con dos categorías distintas, `console.warn` y se asigna a la primera.
3. `marcas` se mantiene, pero ordenada por cantidad de productos (desc) y luego A–Z, e incluye
   `cantidad`. Productos sin marca no generan opción.
4. `busqueda` incluye nombre, marca y subcategoría (normalizados), para que «tónico» encuentre
   los productos de la subcategoría Tónicos aunque el nombre diga «Tonico».
5. Sube la clave de caché a `catalogo:v2` (la forma cambió) y borra `catalogo:v1` si existe.

## Datos de ejemplo

`docs/datos-ejemplo/` cambió (nuevas columnas, TON-001, casos sucios nuevos en el README). Copia
de nuevo los CSV a `public/mock/` y ajusta las pruebas: ahora son **9 productos activos** de 10.

## Criterios de aceptación

- [ ] `categorias` con los datos de ejemplo: Labios (Labiales), Rostro (Base, Polvos compactos y
      sueltos, Rubor), Ojos (Pestañina, Sombras y pigmentos), Skincare (Tónicos), en ese orden y
      con sus cantidades.
- [ ] LAB-003 queda en Labios / Labiales pese a `labios` y `labiales `.
- [ ] `normalizarPresentacion` cumple todos los ejemplos.
- [ ] Buscar el texto normalizado «tonico» en `busqueda` encuentra TON-001.
- [ ] Prueba de rendimiento: generar 1.200 productos sintéticos (43 subcategorías) y procesarlos
      en menos de 150 ms en Vitest; reporta el tiempo medido.
- [ ] `diff` entre `docs/datos-ejemplo/*.csv` y `public/mock/*.csv` sin salida.
- [ ] `npm run test` y `npm run build` pasan.
