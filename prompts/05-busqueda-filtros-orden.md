# Tarea 05 — Búsqueda, filtros, orden y URL

Lee `CLAUDE.md` y `docs/PRD.md` (RF-02, RF-03, RF-04, RF-06). Usa `useCatalogo` y
`normalizar` de `formato.js`.

## Objetivo

Que la clienta encuentre rápido lo que busca y que cualquier vista filtrada se pueda compartir
como enlace («todos los labiales Vogue»).

## `src/composables/useFiltros.js`

```js
const {
  busqueda,       // ref<string>
  marcas,         // ref<string[]> valores normalizados
  categoria,      // ref<string | null> valor normalizado (param `cat`, ya creado en la tarea 04)
  subcategoria,   // ref<string | null> (param `sub`)
  precioMin,      // ref<number | null>
  precioMax,      // ref<number | null>
  orden,          // ref<'destacados' | 'precio-asc' | 'precio-desc' | 'nombre'>
  resultados,     // computed<Producto[]>
  filtrosActivos, // computed<number> cantidad de filtros aplicados (sin contar orden)
  limpiar,        // () => void
} = useFiltros(productos)
```

### Reglas
- **Búsqueda:** cada palabra de `normalizar(busqueda)` debe estar en `producto.busqueda`
  (AND por palabras). Debounce de 200 ms.
- **Categoría/subcategoría:** una a la vez (vienen de la barra de la tarea 04; este composable
  pasa a ser su dueño). **Marcas:** OR entre las elegidas. AND entre filtros distintos.
- La búsqueda ignora la categoría elegida si no hay resultados en ella y lo indica: «No hay
  resultados en Rostro. Mostrando 3 en todo el catálogo» (con botón para volver a la categoría).
- **Precio:** productos con `precio === null` quedan fuera cuando hay rango activo.
- **Orden:**
  - `destacados` (por defecto): destacados primero, luego el orden de la hoja (el del PDF).
  - `precio-asc` / `precio-desc`: los `null` siempre al final.
  - `nombre`: A–Z con `localeCompare(…, 'es', { sensitivity: 'base' })`.

### Sincronización con la URL
- Query params: `q`, `cat`, `sub`, `marca` (separadas por coma), `min`, `max`, `orden`. Se omiten los
  vacíos y el orden por defecto.
- Se lee la URL al iniciar y se escribe con `router.replace` (sin llenar el historial), conservando
  otros params como `producto`.
- Valores desconocidos en la URL se ignoran sin error.
- **URLs legibles:** `cat`, `sub` y `marca` usan slugs (`normalizar` + espacios y símbolos →
  `-`): `?cat=primer-y-fijadores&sub=primer-facial`, no `primer+y+fijadores`. Al leer, acepta
  también el formato anterior de la tarea 04 para no romper enlaces ya compartidos. Pon
  `aSlug()` en `formato.js` con sus pruebas.

## `FiltrosPanel.vue`

- **Móvil:** barra con el buscador siempre visible + botón «Filtros (N)» que abre un panel
  inferior (bottom sheet) con marcas, rango de precio y orden; botones «Limpiar» y
  «Ver N productos».
- **Escritorio (≥ 1024 px):** barra lateral fija con los mismos controles.
- Marcas: lista con casillas y un buscador interno (hay decenas), ordenada por cantidad, con la
  cantidad visible; las 8 primeras visibles y «Ver todas» para el resto. Solo muestra marcas con
  productos dentro de la categoría elegida.
- Precio: dos campos numéricos (mín./máx.) con el rango real como placeholder; formato COP al
  perder el foco.
- Orden: `<select>` nativo.
- El panel móvil atrapa el foco, se cierra con Esc y devuelve el foco al botón que lo abrió.
- Chips de filtros activos sobre la grilla, cada uno con «×» para quitarlo.

## Pruebas

`tests/composables/useFiltros.test.js`: búsqueda sin tildes (`"esika"` encuentra «Ésika»),
combinaciones de filtros, `null` al final en ambos órdenes de precio, lectura y escritura de la
URL (router simulado).

## Criterios de aceptación

- [ ] Buscar «labial mate» devuelve LAB-001; «VOGUE» devuelve LAB-001 y LAB-003.
- [ ] Marca Samy + categoría Labios → solo LAB-002.
- [ ] Abrir `/?cat=labios&orden=precio-asc` muestra los productos de Labios ordenados por precio.
- [ ] Buscar «tonico» estando en Rostro muestra el aviso y TON-001.
- [ ] Sin resultados → `SinResultados` con «Limpiar filtros» funcionando.
- [ ] Los filtros sobreviven a recargar la página.
- [ ] Todo operable con teclado; capturas móvil (panel abierto) y escritorio en el reporte.
