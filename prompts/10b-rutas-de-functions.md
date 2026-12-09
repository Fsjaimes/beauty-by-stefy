# Tarea 10b — Que los archivos estáticos no pasen por las Functions

Corrección de la tarea 10. El resto de la 10 quedó bien (cabeceras, mocks fuera del build,
`og:image`/`og:url` absolutos, variables y guía); este ajuste es de costo y disponibilidad.

## El problema

`functions/_middleware.js` está en la raíz de `functions/`. Cuando Pages publica, genera un
`_routes.json` que manda **todas** las peticiones (`/*`) a las Functions, incluidos `/assets/*`,
`/logo.png`, los íconos y `/placeholder.svg`. El `return next()` temprano para `/assets/` no lo
evita: la invocación ya ocurrió y cuenta.

Según la documentación de Cloudflare Pages (*Functions → Routing → Functions invocation
routes* y *Pricing*):

- Las peticiones a archivos estáticos son gratis e ilimitadas **solo si no invocan Functions**.
- Cada invocación cuenta contra el límite diario del plan gratis de Workers (100.000/día).
- Agotado el límite, según el ajuste *Fail open / closed*, o se sirven los estáticos sin
  Functions (sin `/api/firma-subida` ni meta tags) o se devuelve una página de error.

Hoy una visita al catálogo cuesta ~6–8 invocaciones (HTML, JS, CSS, logo, íconos) en vez de 1.

## Qué hacer

1. Crea `public/_routes.json` (versión 1) para que **solo** invoquen Functions las rutas que lo
   necesitan:
   - `/` (portada: `og:image`/`og:url` absolutos del middleware),
   - `/p/*` (meta tags por producto),
   - `/api/*` (firma de subidas).

   Verifica en la documentación el formato, los límites (número de reglas, longitud) y la
   precedencia de `exclude` sobre `include`. Confirma que un `_routes.json` propio en la salida
   del build reemplaza al generado automáticamente.
2. Simplifica `functions/_middleware.js` si alguna rama deja de tener sentido (p. ej. el atajo de
   `/assets/`), sin cambiar lo que hace en las rutas incluidas.
3. Las cabeceras de seguridad y `Cache-Control` de `_headers` deben seguir aplicando a los
   estáticos (ya no pasan por el middleware). Compruébalo.
4. Documenta en la sección «Despliegue» del `README.md` qué rutas invocan Functions y por qué, y
   recomienda dejar **Fail open** en *Settings → Runtime* para que el catálogo siga visible si
   algún día se agota el límite.
5. **Prueba inestable:** `tests/composables/useCatalogo.test.js` («procesa 1.200 productos … en
   menos de 150 ms») falló una vez en la revisión al correr toda la suite y pasó al repetirla.
   Hazla robusta sin perder su intención: por ejemplo, calentar una vez y tomar la mediana de
   varias corridas, o subir el umbral con una justificación en un comentario.

## Verificación obligatoria

Con `npx wrangler pages dev dist` (con las variables de desarrollo), pega en el reporte:

- `curl -sI localhost:8788/assets/<archivo>.js` → `Cache-Control: public, max-age=31536000,
  immutable` y `X-Content-Type-Options: nosniff`, **sin** pasar por la Function (muestra cómo lo
  comprobaste: log de wrangler, cabecera de depuración temporal que luego quitas, etc.).
- `curl -s localhost:8788/ | grep og:` → `og:image` y `og:url` absolutos.
- `curl -s localhost:8788/p/LAB-001 | grep og:title` → el del producto.
- `POST /api/firma-subida` con clave de prueba → 200.
- `curl -s -o /dev/null -w "%{http_code}" localhost:8788/subir` → 200 (fallback SPA intacto).

## Criterios de aceptación

- [ ] `dist/_routes.json` existe tras `npm run build` e incluye solo `/`, `/p/*` y `/api/*`.
- [ ] Las cinco verificaciones anteriores pegadas en el reporte.
- [ ] `npm run test` pasa tres veces seguidas; `npm run build` limpio.
