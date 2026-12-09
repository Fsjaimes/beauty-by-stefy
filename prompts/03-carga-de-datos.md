# Tarea 03 — Carga de datos: `useCatalogo`

Lee `CLAUDE.md`, `docs/PRD.md` (§6, §9 RF-07, §10) y `docs/datos-ejemplo/README.md`. Usa las
utilidades de la tarea 02; no dupliques su lógica.

## Objetivo

Un composable que descarga las tres hojas, las convierte en objetos limpios, une productos con
sus tonos y mantiene una caché local para mostrar algo al instante.

## API pública

```js
const {
  productos,      // computed<Producto[]> solo activos (lo que ve la clienta)
  todos,          // ref<Producto[]> incluidos inactivos (lo usa /subir, tarea 08)
  config,         // ref<{ whatsapp, nombreVendedora, nombreCatalogo }>
  marcas,         // computed<{ valor, etiqueta }[]> ordenadas A–Z (valor = normalizado)
  tipos,          // computed<{ valor, etiqueta }[]>
  rangoPrecios,   // computed<{ min, max }> ignorando precios null
  estado,         // ref<'cargando' | 'listo' | 'error'>
  desdeCache,     // ref<boolean> true si lo mostrado viene de la caché
  error,          // ref<string | null> mensaje para la UI
  recargar,       // () => Promise<void>
} = useCatalogo()
```

Estado **compartido** (singleton a nivel de módulo): varias vistas que llamen `useCatalogo()`
no deben disparar descargas repetidas.

## Forma de `Producto`

```js
{
  codigo, nombre, marca, marcaNorm, tipo, tipoNorm, linea, descripcion,
  precio,          // number | null
  activo,          // boolean
  destacado,       // boolean
  busqueda,        // normalizar(`${nombre} ${marca}`) para RF-02
  tonos: [{ tono, colorHex, codigoImagen, disponible }],
}
```

- Etiquetas de marca/tipo: usar `etiquetaCanonica` sobre todas las variantes de cada valor
  normalizado, y asignar esa etiqueta a cada producto (así `vogue ` se ve como `Vogue`).
- Filas sin `codigo` se descartan. Códigos duplicados: gana la primera fila y se registra un
  `console.warn`.
- Tonos de productos inexistentes se ignoran. Los de productos inactivos se conservan en `todos`
  (no se ven en el catálogo porque el producto tampoco se ve).
- `marcas`, `tipos` y `rangoPrecios` se calculan solo sobre los productos activos.

## Descarga y parseo

- `fetch` en paralelo de `VITE_CSV_PRODUCTOS`, `VITE_CSV_TONOS`, `VITE_CSV_CONFIG`.
- PapaParse con `header: true`, `skipEmptyLines: 'greedy'`, encabezados normalizados con
  `normalizar` (tolera `Código` vs `codigo`).
- Timeout de 10 s por petición (`AbortController`).
- Si `config` falla, la app sigue funcionando sin botón de WhatsApp.

## Caché (stale-while-revalidate)

- Clave `catalogo:v1` en `localStorage` con `{ guardadoEn, productos, config }` ya procesados.
- Al iniciar: si hay caché, se muestra de inmediato (`estado = 'listo'`, `desdeCache = true`) y
  se descarga en segundo plano; al llegar, se reemplaza y `desdeCache = false`.
- Si la descarga falla y hay caché: `estado` sigue `'listo'`, `error` con un mensaje para un aviso
  discreto.
- Si falla y no hay caché: `estado = 'error'`.
- Todo acceso a `localStorage` en `try/catch` (modo privado).

## Pruebas

`tests/composables/useCatalogo.test.js` con `fetch` simulado usando los CSV de
`docs/datos-ejemplo/`:
- 8 productos activos (BAS-002 fuera), tonos unidos, huérfano ignorado.
- Marcas sin duplicados por tildes/espacios.
- Caché: con caché + fallo de red → datos de caché y `error` con mensaje.
- Sin caché + fallo → `estado === 'error'`.

## Criterios de aceptación

- [ ] Las pruebas anteriores pasan.
- [ ] En `npm run dev`, un `console.log` temporal (quítalo al final) muestra los productos limpios.
- [ ] Una segunda llamada a `useCatalogo()` no repite las peticiones (verificable en la pestaña
      Network).
