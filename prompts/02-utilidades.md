# Tarea 02 — Utilidades de formato, Cloudinary y WhatsApp

Lee `CLAUDE.md`, `docs/PRD.md` (§6, §7, §9) y `docs/datos-ejemplo/README.md`.

## Objetivo

Funciones puras, probadas con Vitest, que el resto de la app usa para interpretar la hoja y
construir URLs. Aquí se resuelven **todos** los casos sucios de los datos de ejemplo.

## `src/utils/formato.js`

| Función | Comportamiento |
|---|---|
| `limpiarTexto(v)` | `String(v ?? '')`, `trim`, espacios internos múltiples → uno. |
| `normalizar(v)` | `limpiarTexto` + minúsculas + sin tildes ni diacríticos (`NFD`). Para comparar y buscar. |
| `esSi(v)` | `true` si `normalizar(v) === 'si'`. Vacío → `false`. |
| `parsearPrecio(v)` | Extrae solo dígitos (`"$ 18.500"` → 18500, `"22.000"` → 22000), descartando decimales finales (`"25.000,00"` → 25000). Negativos, letras, cero o sin dígitos → `null`. Ver `02b`. |
| `formatearPrecio(n)` | COP con `Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 })`. `null` → `'Consultar precio'`. Reutiliza una sola instancia del formateador. |
| `normalizarHex(v)` | Acepta `#B3122E`, `B3122E`, `#abc`; devuelve `#RRGGBB` en mayúsculas o `null` si no es válido. |
| `etiquetaCanonica(valores)` | Recibe un arreglo de variantes de un mismo valor normalizado (p. ej. `['Esika', 'Ésika']`) y devuelve la más frecuente; en empate, la primera. |

## `src/utils/cloudinary.js`

- `imgUrl(codigo, ancho = 400)` → URL de entrega según `docs/PRD.md` §7 con
  `w_<ancho>,c_fill,f_auto,q_auto,d_catalogo:placeholder.png` y public ID `catalogo/<codigo>`.
- `imgSrcset(codigo, anchos = [200, 400, 800])` → cadena `srcset`.
- Si `VITE_CLOUDINARY_CLOUD` está vacío (desarrollo), ambas devuelven un placeholder local
  (`/placeholder.svg`, créalo en `public/`: rectángulo neutro con el ícono de una imagen).
- El código se codifica con `encodeURIComponent`.

## `src/utils/whatsapp.js`

- `enlaceWhatsApp({ numero, nombreVendedora, producto, tono, precio, urlProducto })` → URL
  `https://wa.me/<numero>?text=<mensaje codificado>`.
- Mensaje (plantilla exacta, saltos de línea reales):

  ```
  Hola <nombreVendedora>, me interesa este producto:
  • <nombre del producto> (<marca>)
  • Tono: <tono>            ← solo si hay tono
  • Precio: <precio formateado>
  <urlProducto>
  ```
- `numero` se limpia a solo dígitos. Si queda vacío, devuelve `null`.

## Pruebas (`tests/utils/*.test.js`)

Cubre **cada fila** de la tabla de `docs/datos-ejemplo/README.md` que dependa de estas funciones,
más los casos límite: `undefined`, `null`, cadena vacía, números ya numéricos.

## No hacer

- Lectura de CSV ni composables (tarea 03).

## Criterios de aceptación

- [ ] `npm run test` pasa con pruebas para las 10 funciones.
- [ ] `normalizar('Ésika ') === normalizar('esika')`.
- [ ] `parsearPrecio('$ 18.500') === 18500`, `parsearPrecio('') === null`.
- [ ] `formatearPrecio(25000)` produce el formato colombiano (`$ 25.000`, con el espacio que
      genere `Intl`; la prueba no debe depender del tipo exacto de espacio).
- [ ] `enlaceWhatsApp` omite la línea de tono cuando no hay tono.
