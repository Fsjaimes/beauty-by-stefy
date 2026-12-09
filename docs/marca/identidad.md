# Identidad visual — Beauty by Stefy

Logo: [`logo-original.png`](logo-original.png) (410×512, fondo crema, raster).

## Paleta (regla 60 / 30 / 10)

| Rol | Token | Hex | Proporción | Uso |
|---|---|---|---|---|
| Principal | `lila` | `#E5CBF8` | 60 % | Fondo general de la página, encabezado, panel de filtros, fondos de secciones. |
| Secundario | `malva` | `#8C6999` | 30 % | Chips sin seleccionar, bordes, íconos, botones secundarios, marca del producto, separadores. |
| Acento | `ciruela` | `#542F60` | 10 % | Botón «Pedir por WhatsApp», precio, chips seleccionados, foco, insignia «Destacado», enlaces. |
| Superficie | `superficie` | `#FFFFFF` | — | Fondo de tarjetas, del detalle y de la zona de la foto. |
| Neutro del logo | `crema` | `#FDF4DC` | — | Opcional: fondo detrás del logo y del encabezado de marca. |

### Por qué las tarjetas van en blanco

En maquillaje el color del producto **es** el producto. Una foto de un labial o de una base sobre
fondo lila se percibe con otro tono. Por eso el lila domina la página, pero la foto y el
contenido de cada tarjeta y del detalle van sobre `superficie` (blanco). El 60 % se mantiene
porque el lila ocupa el fondo, el encabezado y los paneles alrededor de las tarjetas.

## Contraste (WCAG 2.1, medido)

| Texto | Fondo | Ratio | Resultado |
|---|---|---|---|
| ciruela | lila | 7,29 | AA y AAA ✔ |
| ciruela | blanco | 10,76 | AA y AAA ✔ |
| blanco | ciruela | 10,76 | AA y AAA ✔ (texto de botones de acento) |
| malva | blanco | 4,57 | AA ✔ texto normal, justo en el límite |
| malva | crema | 4,24 | Solo texto grande (≥ 18,66 px negrita o ≥ 24 px) |
| malva | lila | 3,10 | **Solo texto grande, íconos y bordes.** Nunca texto normal. |

Reglas que salen de la tabla:

- **Texto de lectura:** siempre `ciruela` (sobre lila o blanco).
- **`malva` como texto:** solo sobre blanco, o en tamaño grande. Nunca texto pequeño sobre lila.
- **Botones principales:** fondo `ciruela`, texto blanco.
- **Foco visible:** anillo `ciruela` de 2 px con separación, sobre cualquier fondo.
- **Tonos agotados en gris:** gris neutro desaturado (no malva, para que no parezca un estado de
  la marca), verificado contra el blanco de la tarjeta.

## Tipografía

Opción A «Dulce y redonda» (v2.2, ver `maquetas/tipografia.html`):

- **Títulos y nombre del catálogo:** Fredoka 600 (Fontsource) — cercana al «STEFY» del logo.
- **Texto, precios y controles:** Nunito 400–800 (Fontsource, solo `latin`).
- **Escala (móvil → escritorio):** título de página 28 → 40 px; sección o modal 21 → 26 px;
  nombre de producto Nunito 700 15 → 16 px; marca Nunito 800 12 px en mayúsculas; precio
  Nunito 800 17 → 20 px; texto 15 → 16 px; botones y chips Nunito 700 14 → 15 px.
- **Radios:** tarjeta 20 px, control 16 px, chip 9999 px. Sombra suave ciruela en lugar de
  sombras grises.

## Componentes elegidos (v2.2)

Tarjeta «Paleta de tonos», encabezado «Categorías como historias» (opción B), detalle «Círculos de color»,
`/subir` «Nube punteada» con «Polaroid» mientras sube, y barra inferior con total para Mi
pedido. Referencia: `maquetas/README.md`.

## Logo: pendientes para Frank

El archivo actual sirve como provisional, pero para producción conviene pedir a quien lo diseñó:

1. **PNG con fondo transparente** de al menos 1024 px de alto (o SVG).
2. **Solo la cara** (para favicon, avatar del encabezado y miniaturas).
3. **Versión horizontal** (cara + «Beauty by Stefy» en una línea) para el encabezado en móvil.

Mientras tanto, la app usa `logo-original.png` en el avatar del encabezado y el nombre en texto (Fredoka) a su lado.
