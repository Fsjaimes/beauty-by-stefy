# Migración inicial desde el catálogo PDF — Beauty by Stefy

Scripts de uso único (fuera de la app Vue) para extraer productos, categorías, subcategorías y fotos
del catálogo PDF de Canva, normalizarlos al contrato de `docs/PRD.md` §6, generar la vista de
revisión para las vendedoras y subir las fotos a Cloudinary.

Todas las salidas se escriben en `migracion/salida/` (ignorado por Git).

## Requisitos previos (macOS)

- Swift (incluido en Xcode Command Line Tools; usa `PDFKit` y `CoreGraphics`).
- Python 3 (solo librería estándar; sin dependencias externas).
- Archivo PDF fuera del repositorio, por ejemplo:
  `/Users/sodeker/Downloads/Catalogo maquilleje completo.pdf`

## Archivos de esta carpeta

| Archivo | Propósito |
|---|---|
| `extraer.swift` | Lee texto con posiciones por palabra/columna y XObjects de imagen del PDF → `migracion/salida/extraccion.json` |
| `prefijos.json` | Tabla única de prefijos de 3 letras para las 43 subcategorías |
| `marcas.json` | Diccionario curado de marcas y variantes/erratas conocidas |
| `normalizar.py` | Genera códigos deterministas, infiere marca, normaliza presentaciones, produce `productos.csv`, `listas.csv`, `fotos_plan.json`, `dudosos.csv` y `revision.html` |
| `fotos.swift` | Extrae los XObjects originales con máscara alfa (`SMask`) y clip paths de Canva, omite las `X` rojas superpuestas de tonos agotados, compone sobre blanco (`#FFFFFF`), guarda fotos (≥ 800 px, JPEG 0,85), miniaturas (200 px) y `fotos_reporte.json` |
| `subir.py` | Sube `migracion/salida/fotos/<CODIGO>.jpg` a Cloudinary con los mismos parámetros firmados de `functions/api/firma-subida.js` (`asset_folder=catalogo`, `public_id=catalogo/<CODIGO>`, `overwrite=true`, `invalidate=true`, `allowed_formats`, `transformation`), firma SHA-1, reintentos y reanudación (`--simular` por defecto) |
| `test_subir.py` | Verifica la paridad de parámetros y firma SHA-1 entre `subir.py` y `functions/api/firma-subida.js` |

## Paso a paso y tiempos de referencia

Ejecuta todos los comandos desde la raíz del repositorio (`catalogo-maquillaje/`).

### 1. Compilar los binarios Swift (~3 s)

```bash
mkdir -p migracion/salida/.bin
swiftc -O -module-cache-path /tmp/swift-module-cache scripts/migracion/extraer.swift -o migracion/salida/.bin/extraer
swiftc -O -module-cache-path /tmp/swift-module-cache scripts/migracion/fotos.swift -o migracion/salida/.bin/fotos
```

### 2. Extraer datos y posiciones del PDF (~2 s)

```bash
migracion/salida/.bin/extraer \
  "/Users/sodeker/Downloads/Catalogo maquilleje completo.pdf" \
  migracion/salida/extraccion.json
```

### 3. Normalizar datos y generar el plan de fotos (~0,2 s)

```bash
python3 scripts/migracion/normalizar.py
```

Genera:
- `migracion/salida/productos.csv`
- `migracion/salida/listas.csv`
- `migracion/salida/fotos_plan.json`
- `migracion/salida/dudosos.csv`

### 4. Extraer fotos de producto y miniaturas (~28 s)

```bash
migracion/salida/.bin/fotos \
  "/Users/sodeker/Downloads/Catalogo maquilleje completo.pdf" \
  migracion/salida/fotos_plan.json \
  migracion/salida/fotos \
  migracion/salida/thumbs
```

Guarda `migracion/salida/fotos/<CODIGO>.jpg` (lado mayor 800–1200 px, fondo blanco `#FFFFFF`,
calidad 0,85) y `migracion/salida/thumbs/<CODIGO>.jpg` (200 px).

### 5. Generar `revision.html` autocontenido (~0,3 s)

```bash
python3 scripts/migracion/normalizar.py --solo-revision
```

Verifica en disco que todas las fotos existan y embebe las 1.189 miniaturas de 200 px en
`migracion/salida/revision.html` (~10 MB). Abre el archivo directamente en el navegador para revisar
con las vendedoras; usa el botón **«Solo dudosos»** y el filtro por motivo para corregir primero los
casos marcados (`sin_precio`, `precio_fuera_rango`, `posible_errata`, `bolsos`, etc.).

### 6. Subir fotos a Cloudinary (cuando la cuenta esté lista)

1. Crea `.dev.vars` en la raíz del proyecto (ignorado por Git) con:
   ```env
   VITE_CLOUDINARY_CLOUD=tu_cloud_name
   CLOUDINARY_API_KEY=tu_api_key
   CLOUDINARY_API_SECRET=tu_api_secret
   ```
2. Prueba primero en modo simulación (por defecto, sin red) y verifica la firma cruzada con `functions/api/firma-subida.js`:
   ```bash
   python3 scripts/migracion/test_subir.py
   python3 scripts/migracion/subir.py --simular
   ```
3. Cuando estés listo para subir las 1.189 fotos (~3–8 min según conexión; si se interrumpe puedes
   volver a correr el mismo comando y reanuda donde quedó gracias a `subida_estado.json`):
   ```bash
   python3 scripts/migracion/subir.py --ejecutar
   ```

## Cómo importar los CSV en Google Sheets

1. Abre el documento de Google Sheets del catálogo con las pestañas `productos`, `tonos`, `config`
   y `listas` (esta última **no** se publica como CSV).
2. **Hoja `listas`:**
   - Selecciona la pestaña `listas` → **Archivo › Importar › Subir** → elige
     `migracion/salida/listas.csv` → **Reemplazar la hoja actual**.
   - Verifica las columnas `marca`, `categoria` y `subcategoria` (y agrega la lista `SI` / `NO` si
     aún no está).
3. **Hoja `productos`:**
   - Revisa y corrige primero los casos de `migracion/salida/dudosos.csv` (sobre todo productos sin
     precio, la errata de `18.00` en `PST-005` y los nombres de `Bolsos`).
   - Selecciona la pestaña `productos` → **Archivo › Importar › Subir** → elige
     `migracion/salida/productos.csv` → **Reemplazar la hoja actual** → desmarca «Convertir texto a
     números, fechas y fórmulas» solo si prefieres revisar manualmente, o déjalo activado para que
     `precio` quede numérico (la columna `codigo` es texto `XXX-000` y no se altera).
   - **Importante:** una vez importados, los valores de la columna `codigo` son **inmutables** porque
     enlazan con `catalogo/<CODIGO>` en Cloudinary.
4. **Publicación:** verifica en **Archivo › Compartir › Publicar en la web** que `productos`,
   `tonos` y `config` estén publicadas en formato CSV (y que `listas` **no** esté publicada).
