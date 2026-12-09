# Configuración de servicios externos

Pasos **manuales** que hace Frank (no el agente desarrollador). El agente trabaja con los datos
de ejemplo de `docs/datos-ejemplo/` hasta que estos pasos estén listos.

## 1. Google Sheets

0. Si ya existe la migración (tarea 12), importar `migracion/salida/productos.csv` en la hoja
   `productos` (*Archivo → Importar → Reemplazar la hoja actual*) y seguir desde el paso 2.
1. Crear un documento «Catálogo maquillaje» con las hojas `productos`, `tonos`, `config` y
   `listas`. Encabezados exactos en la fila 1 (ver `docs/PRD.md` §6 y los CSV de ejemplo).
2. Hoja `listas` (no se publica): columna A = marcas, B = categorías, C = subcategorías
   (taxonomía en `docs/PRD.md` §15).
3. Validación de datos (*Datos → Validación de datos*):
   - `productos.marca` → «Desplegable (de un intervalo)» = `listas!A2:A`.
   - `productos.categoria` → `listas!B2:B`; `productos.subcategoria` → `listas!C2:C`.
   - `productos.activo`, `productos.destacado`, `tonos.disponible` → desplegable `SI`, `NO`.
   - En todas: «Rechazar la entrada» si el dato no es válido.
4. Formato de `productos.precio`: *Formato → Número → Número sin decimales* o texto plano. Evitar
   formato de moneda (la app lo tolera, pero mejor no).
4b. Hoja `config`: el número real de WhatsApp de Stefy, con indicativo y sin `+` ni espacios
   (los CSV de `public/mock/` usan un número de prueba a propósito):

   | clave | valor |
   |---|---|
   | whatsapp | 573177045295 |
   | nombre_vendedora | Stefy |
   | nombre_catalogo | Beauty by Stefy |

   Si la hoja aplica formato de número y lo muestra como `5,73E+11`, poner la columna `valor`
   como *Texto sin formato* antes de escribirlo.
5. Inmovilizar la fila 1 y proteger la columna `codigo` con una advertencia
   (*Datos → Proteger hojas e intervalos → Mostrar advertencia*).
6. Publicar: *Archivo → Compartir → Publicar en la Web* → elegir la hoja → formato **CSV** →
   Publicar. Repetir para `productos`, `tonos` y `config` (no publicar `listas`). Guardar las
   tres URLs.
7. Compartir el documento (edición) solo con las dos vendedoras.

## 2. Cloudinary

1. Crear la cuenta gratuita y anotar el **cloud name**, **API key** y **API secret**
   (*Settings → API Keys*).
2. Crear la carpeta `catalogo` y subir `docs/marca/placeholder-cloudinary.png`. En el detalle
   del archivo, cambiar el **Public ID** a `catalogo/placeholder` (en el modo de carpetas
   dinámicas la carpeta no forma parte del public ID). Comprobar que abre
   `https://res.cloudinary.com/<cloud>/image/upload/catalogo/placeholder.png`.
3. No hace falta un upload preset sin firma: las subidas se firman en la Function
   `/api/firma-subida`, que fija `public_id`, carpeta y sobrescritura en el servidor.
4. (Opcional) En *Settings → Security* activar «Restricted media types» si se quiere limitar la
   entrega a lo usado.

## 3. Cloudflare Pages

1. Subir el repo a GitHub.
2. *Workers & Pages → Create → Pages → Connect to Git* → elegir el repo.
3. Build: framework **Vue** / comando `npm run build` / salida `dist`. La versión de Node la fija
   `.node-version` (22): el valor por defecto de Pages (Node 18) no sirve para Vite 8.
4. Variables de entorno (Production y Preview):

   | Variable | Tipo | Uso |
   |---|---|---|
   | `VITE_CSV_PRODUCTOS` | Texto | CSV publicado de `productos` (build y Function `/p/:codigo`) |
   | `VITE_CSV_TONOS` | Texto | CSV publicado de `tonos` |
   | `VITE_CSV_CONFIG` | Texto | CSV publicado de `config` |
   | `VITE_CLOUDINARY_CLOUD` | Texto | Nombre de cuenta en Cloudinary (build y Functions) |
   | `CLOUDINARY_API_KEY` | **Secreto** (Encrypt) | API Key de Cloudinary para `/api/firma-subida` |
   | `CLOUDINARY_API_SECRET` | **Secreto** (Encrypt) | API Secret de Cloudinary para `/api/firma-subida` |
   | `CLAVE_SUBIDA` | **Secreto** (Encrypt) | Clave de acceso simple a `/subir` |

   *(Cloudflare Pages inyecta las variables del panel tanto en el build como en `context.env` de las Functions, por lo que no hace falta duplicar `VITE_CSV_PRODUCTOS` como `CSV_PRODUCTOS`.)*

5. Guardar y desplegar. El sitio queda en `<proyecto>.pages.dev`.

## 4. Entregar a las vendedoras

- Enlace del catálogo y enlace de `/subir` con la clave.
- `docs/guia-vendedoras.md` (la genera la tarea 10).
