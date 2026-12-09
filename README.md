# Beauty by Stefy — Catálogo virtual de maquillaje

Catálogo web público (SPA) para explorar productos de maquillaje, consultar tonos y precios, y pedir directamente por WhatsApp. Los datos provienen de Google Sheets publicado como CSV, las imágenes se sirven desde Cloudinary y la aplicación se despliega en Cloudflare Pages con Pages Functions.

## Requisitos

- Node.js 22+ (con npm)

## Cómo correrlo en local

```bash
npm install
npm run dev
```

En desarrollo local, `.env.development` apunta automáticamente a los CSV de ejemplo en `public/mock/` (estos archivos se excluyen automáticamente de `dist/` al construir para producción).

### Otros comandos

```bash
npm run build                    # Build de producción en dist/ (sin datos mock)
npm run preview                  # Vista previa local del build de producción
npm run test                     # Ejecuta las pruebas con Vitest
npx wrangler pages dev dist      # Prueba el build junto con las Pages Functions (usa .dev.vars)
```

## Despliegue (Cloudflare Pages)

1. Conecta el repositorio de GitHub en **Workers & Pages → Create → Pages → Connect to Git**.
2. Configura el build:
   - **Framework preset:** Vue (o None)
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - No se usa `wrangler.toml`, `_redirects` ni `404.html` (Cloudflare gestiona el fallback SPA y permite editar todas las variables desde el panel).
3. Configura las **7 variables de entorno** en *Settings → Variables and Secrets* (Production y Preview):

| Variable | Tipo | Uso |
|---|---|---|
| `VITE_CSV_PRODUCTOS` | Texto | URL del CSV publicado de la hoja `productos` (build y `/p/:codigo`) |
| `VITE_CSV_TONOS` | Texto | URL del CSV publicado de la hoja `tonos` |
| `VITE_CSV_CONFIG` | Texto | URL del CSV publicado de la hoja `config` |
| `VITE_CLOUDINARY_CLOUD` | Texto | Nombre de la cuenta (cloud name) en Cloudinary |
| `CLOUDINARY_API_KEY` | **Secreto** (Encrypt) | API Key de Cloudinary para `/api/firma-subida` |
| `CLOUDINARY_API_SECRET` | **Secreto** (Encrypt) | API Secret de Cloudinary para `/api/firma-subida` |
| `CLAVE_SUBIDA` | **Secreto** (Encrypt) | Clave de acceso simple para `/subir` |

4. En *Settings → Runtime*, deja activada la opción **Fail open** (por defecto en Pages). Así, si algún día se agota la cuota diaria gratuita de Functions (100.000 invocaciones/día), el catálogo estático sigue visible en vez de devolver una página de error.
5. Guarda y despliega. Cada cambio en variables de build requiere un redeploy; los cambios en Google Sheets o fotos desde `/subir` nunca requieren redeploy.

### Rutas que invocan Pages Functions (`public/_routes.json`)

El archivo `public/_routes.json` (copiado a `dist/_routes.json`) reemplaza al enrutamiento automático de Pages para que los archivos estáticos (`/assets/*`, `/logo.png`, íconos, `/placeholder.svg`) y rutas solo de SPA (`/subir`) se sirvan directamente sin consumir invocaciones de Functions (tráfico estático gratuito e ilimitado) y usando las cabeceras de `public/_headers`.

Solo invocan Functions estas tres rutas:

- `/` — middleware que convierte `og:image` y `og:url` de la portada a URLs absolutas con el dominio real.
- `/p/*` — inyecta los meta tags Open Graph de cada producto para la vista previa en WhatsApp.
- `/api/*` — genera la firma temporal de subida hacia Cloudinary (`/api/firma-subida`).

### Verificación tras desplegar

Reemplaza `<sitio>` por tu dominio `https://<proyecto>.pages.dev`:

1. **Catálogo (`/`):** abre `<sitio>/` desde el celular y escritorio; comprueba que cargan categorías, fotos, búsqueda, filtros y el botón «Escríbenos».
2. **Subir fotos (`/subir`):** abre `<sitio>/subir`, ingresa `CLAVE_SUBIDA`, prueba subir una foto de un producto y confirma que aparece en el catálogo.
3. **Enlace por producto (`/p/<codigo>`):** abre `<sitio>/p/LAB-001` en el navegador y confirma que redirige a `/?producto=LAB-001` con el detalle abierto.
4. **Meta tags Open Graph (vista previa de WhatsApp):**
   ```bash
   # Portada (og:image y og:url deben ser absolutos con tu dominio)
   curl -s <sitio>/ | grep og:

   # Producto activo (debe mostrar nombre, marca, precio e imagen 1200x630 f_jpg)
   curl -s <sitio>/p/LAB-001 | grep og:

   # Producto inexistente (debe mostrar el título genérico sin error)
   curl -s <sitio>/p/NOEXISTE | grep og:title
   ```
5. Comparte `<sitio>/p/LAB-001` en un chat de prueba de WhatsApp (o en el Facebook Sharing Debugger) para validar que aparece la foto y el nombre del producto.

## Documentación

- [PRD (alcance, modelo de datos y arquitectura)](docs/PRD.md)
- [Identidad visual — Beauty by Stefy](docs/marca/identidad.md)
- [Configuración de servicios externos](docs/configuracion-servicios.md)
- [Guía para las vendedoras](docs/guia-vendedoras.md)
- [Datos de ejemplo](docs/datos-ejemplo/README.md)
