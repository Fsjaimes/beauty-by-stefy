# Tarea 09 — Vista previa por producto en WhatsApp

Lee `CLAUDE.md` y `docs/PRD.md` (RF-10, criterio de éxito 4). Consulta la documentación actual
de Cloudflare Pages Functions (rutas dinámicas, `env.ASSETS`, `HTMLRewriter`, Cache API).

## Objetivo

Cuando una vendedora envía `https://<sitio>/p/LAB-001` por WhatsApp, la vista previa muestra la
foto, el nombre y el precio de ese producto, no la portada genérica. El bot de WhatsApp no
ejecuta JavaScript, por eso los meta tags se escriben en el servidor.

## Function `functions/p/[codigo].js`

1. Lee el CSV de productos (variable según lo que concluyó la tarea 08) y lo parsea (PapaParse
   funciona en el runtime; si prefieres un parser mínimo, pruébalo con los CSV de ejemplo,
   incluidas comillas y comas dentro de campos).
2. Cachea el CSV 5 minutos con la Cache API (o `cf.cacheTtl`) para no pedirlo en cada visita.
3. Busca el producto por código (normalizado) y que esté activo.
4. Obtiene el `index.html` de la app con `env.ASSETS.fetch(new URL('/', request.url))`.
5. Con `HTMLRewriter` reemplaza o inserta:
   - `<title>` → `<nombre> — <marca>`
   - `meta[name=description]` y `og:description` → `<precio formateado> · <descripción recortada a 150 caracteres>`
   - `og:title`, `og:url` (la URL `/p/<codigo>`), `og:type=product`
   - `og:image` → URL de Cloudinary de 1200×630 con fondo blanco y **`f_jpg`** (no `f_auto`: los
     bots no siempre aceptan WebP/AVIF), más `og:image:width`, `og:image:height`, `og:image:alt`
   - `twitter:card=summary_large_image`
6. Producto inexistente, inactivo o CSV caído → devuelve el `index.html` sin cambios (nunca un
   error al usuario).
7. Escapa todo texto de la hoja al insertarlo como atributo.
8. El navegador, al cargar `/p/<codigo>`, sigue la redirección del router (tarea 01) a
   `/?producto=<codigo>` y abre el detalle.

Reutiliza `formatearPrecio` e `imgUrl` si se pueden importar desde `src/utils/` sin arrastrar
código de Vue; si no, extrae lo común a un módulo compartido sin duplicar lógica.

## Pruebas

- Unitarias de la función que arma los meta tags (entrada: producto; salida: pares
  nombre/valor), incluyendo escape de `"` y `<`.
- Manual con `wrangler pages dev`: `curl -s localhost:8788/p/LAB-001 | grep og:` muestra los tags
  del producto; `curl -s localhost:8788/p/NOEXISTE | grep og:title` muestra el genérico.

## Criterios de aceptación

- [ ] Las dos verificaciones con `curl` anteriores, pegadas en el reporte.
- [ ] `/p/LAB-001` en el navegador termina con el detalle de LAB-001 abierto.
- [ ] Tras el despliegue (tarea 10): el depurador de Facebook (Sharing Debugger) o el envío real
      por WhatsApp muestra la foto y el nombre. Si no hay despliegue aún, deja este punto como
      pendiente explícito.
