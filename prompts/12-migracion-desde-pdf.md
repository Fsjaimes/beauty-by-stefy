# Tarea 12 — Migración inicial desde el catálogo PDF

Lee `CLAUDE.md` y `docs/PRD.md` (§6 y §15). Esta tarea **no toca la app**: todo vive en
`scripts/migracion/` y su salida en `migracion/salida/` (agrégala a `.gitignore`).

## Contexto

- PDF: `/Users/sodeker/Downloads/Catalogo maquilleje completo.pdf` (477 páginas, 440 MB,
  1440×810 pt por página). **No lo copies al repo**; los scripts reciben la ruta como argumento.
- Herramientas disponibles en esta Mac: Swift con PDFKit/CoreGraphics (probado: extrae texto y
  renderiza páginas) y Python 3 sin librerías extra. No hay poppler, qpdf, ghostscript ni PyMuPDF.
  No instales nada sin pedirlo en el reporte.
- Lo que ya se sabe del PDF (revisión de la sesión de gestión):
  - Página 1: portada (compartida con otra marca; **no** se migra nada de ella). Páginas 2–3:
    menús.
  - **Páginas de sección:** texto corto con el nombre de la subcategoría (p. ej. p4 «TONICOS
    FACIALES», p150 «RUBOR»); las de categoría dicen «Volver al inicio» + nombre (p104 «ROSTRO»).
    La taxonomía completa está en `docs/PRD.md` §15. Ojos empieza en p262 y su primera
    subcategoría (p263–274) no tiene página propia: es «Sombras y pigmentos».
  - **Páginas de producto:** normalmente 3 productos de izquierda a derecha (352 páginas); también
    hay de 1, 2 y 4. Cada producto: foto arriba (recorte sobre fondo rosado), nombre debajo en 1–4
    líneas, a veces presentación (`260 Ml`, `90Ml`) y el precio (`22.000`).
  - Casos especiales: páginas de descripción larga (p13: «Esencia dual Lula» con variantes Rosas /
    Ácido hialurónico / Aloe vera), nombres de tonos mezclados con el nombre (p263: «Euphoria
    Tulip Pigmento Cremoso Naba»), errores de tipeo en el original («Niacnamida», «monctoc»),
    y la sección Bolsos (p474–477) con «Referencia 01…06» y un precio único («todas a 50.000»).
  - La marca suele ir al final del nombre («Tonico de rosas Dream On», «Suero facial Montoc de
    vitamina C»).

## Qué construir

### 1. Extracción de datos — `scripts/migracion/extraer.swift`
- Recorre las páginas, detecta secciones (categoría y subcategoría vigentes) y productos.
- Usa las **posiciones** del texto (PDFKit `PDFSelection`/`characterBounds` o líneas con su
  rectángulo), no solo el orden de `page.string`, para agrupar el texto de cada producto por
  columna y asociarlo con su foto.
- Por producto: página, posición (1, 2, 3…), nombre (líneas unidas, espacios limpios),
  presentación (regex de cantidad + unidad), precio (con `parsearPrecio`, portando la misma regla
  de `src/utils/formato.js`), categoría, subcategoría, rectángulo de la foto.
- Salida intermedia: `migracion/salida/extraccion.json`.

### 2. Fotos — mismo script o `scripts/migracion/fotos.swift`
- Recorta la foto de cada producto renderizando la página a alta resolución (lado mayor de la
  foto ≥ 800 px) y recortando el área sobre el nombre. Si puedes extraer la imagen incrustada
  original (XObject) con CoreGraphics y asociarla por posición, mejor: documenta qué método usaste.
- Guarda `migracion/salida/fotos/<CODIGO>.jpg` (calidad 0,85).

### 3. Normalización — `scripts/migracion/normalizar.py`
- **Códigos:** prefijo de 3 letras por subcategoría (tabla `scripts/migracion/prefijos.json`,
  única, sin ambigüedades: p. ej. TON Tónicos, SUE Sueros, LAB Labiales, LAP Lápiz de labios) +
  número de 3 dígitos en el orden del PDF. Deterministas: correr el script dos veces da los mismos
  códigos.
- **Marca:** diccionario `scripts/migracion/marcas.json` construido con las palabras finales más
  repetidas y revisado a mano (incluye variantes y erratas: «monctoc» → «Montoc», «Miis
  cosmetics» → «Miis»). Si no se reconoce la marca, queda vacía. **No** quites la marca del nombre.
- **Nombre:** capitalización legible (respeta siglas como SPF y marcas en mayúscula como
  SHEGLAM → Sheglam solo si está en el diccionario). No corrijas erratas del nombre
  automáticamente; anótalas como sugerencia en el reporte de dudosos.
- `activo = SI`, `destacado = NO`, `descripcion` solo si la página la trae de forma clara.
- Salida: `migracion/salida/productos.csv` con los encabezados exactos de `docs/PRD.md` §6, y
  `migracion/salida/listas.csv` (marcas, categorías, subcategorías) para la hoja `listas`.

### 4. Revisión — `migracion/salida/revision.html`
- Página autocontenida, liviana (fotos en miniatura de 200 px, `loading="lazy"`), agrupada por
  categoría › subcategoría: foto, código, nombre, marca, presentación, precio y página del PDF.
- Marca en color los **dudosos**: sin precio, sin foto, nombre de más de 8 palabras, marca vacía,
  precio fuera de 3.000–500.000, páginas de descripción y la sección Bolsos.
- `migracion/salida/dudosos.csv` con el mismo listado y el motivo.

### 5. Subida a Cloudinary — `scripts/migracion/subir.py` (no lo ejecutes)
- Lee credenciales de `.dev.vars`, sube cada foto como `catalogo/<CODIGO>` con subida firmada,
  `overwrite` e `invalidate`, reintentos y reanudación (salta las ya subidas). Modo `--simular`
  por defecto; solo sube con `--ejecutar`.
- **Frank lo ejecuta** cuando tenga la cuenta lista. Tú pruébalo solo en modo simulación.

### 6. README — `scripts/migracion/README.md`
Cómo correr cada paso, en qué orden, cuánto tarda y cómo importar el CSV en Google Sheets.

## Criterios de aceptación

- [ ] `productos.csv` tiene entre 1.100 y 1.200 filas y ninguna página de producto quedó sin
      procesar (reporta conteo por subcategoría y compáralo con el número de precios por sección).
- [ ] Muestra aleatoria de 40 productos (semilla fija) revisada a mano contra el PDF: nombre,
      precio, subcategoría y foto correctos en al menos 38. Pega la tabla de la muestra.
- [ ] Las 43 subcategorías de la taxonomía aparecen con al menos un producto, en el orden del PDF.
- [ ] Códigos únicos y deterministas (corre dos veces y compara con `diff`).
- [ ] `revision.html` abre en el navegador y pesa menos de 30 MB con sus miniaturas.
- [ ] `subir.py --simular` lista lo que subiría sin tocar la red.
- [ ] Ningún archivo nuevo dentro de `src/`; `npm run build` y `npm run test` siguen pasando.

## Reporte

Método de recorte de fotos, tiempos de cada paso, conteos, tabla de la muestra, cantidad de
dudosos por motivo y las decisiones que necesiten a Frank o a las vendedoras.
