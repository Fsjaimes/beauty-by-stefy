# Tarea 02b — Corrección: precios con decimales y etiqueta canónica

Corrección de la tarea 02 tras la revisión. Lee `CLAUDE.md` y `docs/datos-ejemplo/README.md`.
Toca solo `src/utils/formato.js`, sus pruebas y `public/mock/`.

## 1. `parsearPrecio` multiplica por 100 los precios con decimales (bloqueante)

Google Sheets en configuración regional de Colombia muestra el formato «Número» por defecto como
`25.000,00`, y el CSV publicado exporta lo que se ve. Hoy:

| Entrada | Resultado actual | Esperado |
|---|---|---|
| `"25.000,00"` | 2500000 | 25000 |
| `"25000.5"` | 250005 | 25000 |
| `"$25,000.00"` | 2500000 | 25000 |
| `"-5000"` | 5000 | `null` |
| `"1e3"` | 13 | `null` |
| `0` / `"0"` | 0 | `null` |

Regla nueva:

1. `limpiarTexto`; si es número, úsalo directamente (`Math.round`, y `null` si no es finito o es
   ≤ 0).
2. Si el texto contiene `-` o letras distintas de un símbolo de moneda (`$`, `COP`, `cop`) →
   `null`.
3. Si termina en separador (`.` o `,`) seguido de **1 o 2 dígitos**, esa parte es decimal:
   se descarta. (Los separadores de miles en COP siempre agrupan 3 dígitos.)
4. Del resto, solo dígitos → número. Sin dígitos o resultado ≤ 0 → `null`.

Agrega a las pruebas **todas** las filas de la tabla anterior más las que ya existían.

## 2. `etiquetaCanonica` en empate elige la variante peor escrita

`etiquetaCanonica(['vogue', 'Vogue'])` devuelve `'vogue'` porque en empate gana la primera, y el
orden depende de las filas de la hoja. En empate, desempata así:

1. La que empieza con mayúscula.
2. Luego la que tiene más caracteres con tilde (`Ésika` antes que `Esika`).
3. Luego la primera.

Pruebas: `['vogue', 'Vogue'] → 'Vogue'`, `['Esika', 'Ésika'] → 'Ésika'`,
`['Ésika', 'esika', 'esika'] → 'esika'` (la frecuencia sigue mandando).

## 3. Sincronizar datos de ejemplo

`docs/datos-ejemplo/productos.csv` cambió (POL-001 ahora tiene precio `"29.900,00"`). Copia de
nuevo los CSV a `public/mock/`.

## Criterios de aceptación

- [ ] Todas las entradas de la tabla del punto 1 dan el resultado esperado.
- [ ] Los desempates del punto 2 se cumplen.
- [ ] `public/mock/productos.csv` idéntico a `docs/datos-ejemplo/productos.csv` (`diff` sin salida).
- [ ] `npm run test` y `npm run build` pasan.
